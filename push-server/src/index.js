// Azalea push backend — Cloudflare Worker.
// Stores PushSubscriptions + scheduled notifications in KV. A cron trigger
// (every 2 minutes) sends due notifications via Web Push.
//
// HTTP API (CORS-open, no auth — endpoints are unguessable per subscription):
//   POST /subscribe   body: { subscription, schedules } → stored at sub:<hash>
//   POST /unsubscribe body: { endpoint }               → deletes the record
//   GET  /vapid-key                                    → plain-text VAPID pub
//   GET  /health                                       → "ok"
//
// Free-plan budget (per day, resets 00:00 UTC): 1,000 KV lists, 1,000 writes,
// 100,000 reads. Each record's next due time is kept in KV *metadata*, which
// list() returns, so an idle tick costs one list and zero reads. Every-2-min
// cron = 720 lists. Do not go back to every minute (1,440 lists > 1,000).

import { sendPush, validKeys } from './webpush.js';

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const MAX_BODY_CHARS  = 128 * 1024;
const MAX_SENDS       = 20;   // free plan: 10 ms CPU per run (~0.4 ms/send) and 50 subrequests
const MAX_LEGACY      = 50;   // records without metadata read per run
const CONCURRENCY     = 5;    // Workers allow 6 open connections
const MAX_ATTEMPTS    = 5;
const RETRY_DELAYS    = [2 * MIN, 5 * MIN, 15 * MIN, 60 * MIN];

// Web Push services used by Chrome/Edge/Samsung, Firefox, Safari and Windows.
const PUSH_HOSTS = [
  'googleapis.com', 'google.com', 'push.services.mozilla.com',
  'push.apple.com', 'notify.windows.com',
];

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json', ...extra },
  });
}

async function endpointHash(endpoint) {
  // SHA-256 of the endpoint as the KV key. Stable, opaque, collision-safe.
  const buf = new TextEncoder().encode(endpoint);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
  let hex = '';
  for (let i = 0; i < hash.length; i++) hex += hash[i].toString(16).padStart(2, '0');
  return hex;
}

function validEndpoint(endpoint) {
  if (typeof endpoint !== 'string' || endpoint.length > 2048) return false;
  let u;
  try { u = new URL(endpoint); } catch { return false; }
  if (u.protocol !== 'https:' || u.port || u.username || u.password) return false;
  return PUSH_HOSTS.some(h => u.hostname === h || u.hostname.endsWith('.' + h));
}

async function validateSubscription(sub) {
  if (!sub || typeof sub !== 'object') return false;
  if (!validEndpoint(sub.endpoint)) return false;
  if (!sub.keys || typeof sub.keys.p256dh !== 'string' || typeof sub.keys.auth !== 'string') return false;
  return validKeys(sub.keys);
}

function validateSchedules(schedules) {
  if (!Array.isArray(schedules)) return [];
  const out = [];
  const now = Date.now();
  const maxFuture = now + 90 * DAY; // cap at 90 days
  for (const s of schedules.slice(0, 100)) {
    if (!s || typeof s !== 'object') continue;
    const t = Number(s.t);
    if (!Number.isFinite(t) || t < now - 60_000 || t > maxFuture) continue;
    out.push({
      t,
      tag:   String(s.tag   || 'azalea').slice(0, 64),
      title: String(s.title || 'Azalea').slice(0, 120),
      body:  String(s.body  || '').slice(0, 240),
    });
  }
  return out;
}

// Returns null for anything that isn't a JSON object of reasonable size.
async function readObject(request) {
  if (Number(request.headers.get('Content-Length')) > MAX_BODY_CHARS) return null;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_CHARS) return null;
    const data = JSON.parse(text);
    return data && typeof data === 'object' ? data : null;
  } catch { return null; }
}

// ── Records ────────────────────────────────────────────────────────────────
// `r` is the retry time of an item whose last send failed; `a` its attempts.
const dueAt = (s) => Number(s.r ?? s.t);

function putRecord(env, key, record) {
  const times = record.schedules.map(dueAt);
  const next = times.length ? Math.min(...times) : 0;             // 0 = nothing pending
  const last = times.length ? Math.max(...times) : 0;
  // Health-related data: keep it only a week past its last reminder.
  const ttl = Math.min(120 * DAY, Math.max(0, last - Date.now()) + 7 * DAY);
  return env.SUBS.put(key, JSON.stringify(record), {
    expirationTtl: Math.ceil(ttl / 1000),
    metadata: { n: next },
  });
}

function parseRecord(raw) {
  try {
    const r = JSON.parse(raw);
    if (!r || typeof r !== 'object' || !r.subscription) return null;
    const list = Array.isArray(r.schedules) ? r.schedules : [];
    return { ...r, schedules: list.filter(s => s && Number.isFinite(dueAt(s))) };
  } catch { return null; }
}

// A "log today" nudge is useless hours later; cycle events matter all day.
const lifetime = (s) => /^(daily-log|bbt)-/.test(s.tag) ? 3 * HOUR : DAY;

// ── Cron work ──────────────────────────────────────────────────────────────
async function processRecord(env, key, stats) {
  const now = Date.now();
  const { value: raw, metadata } = await env.SUBS.getWithMetadata(key);
  if (!raw) return;
  const record = parseRecord(raw);
  if (!record) { await env.SUBS.delete(key); return; }

  const due = record.schedules.filter(s => dueAt(s) <= now);
  if (!due.length) {
    // Record from before metadata existed: index it once, then it is free.
    if (!metadata) await putRecord(env, key, record);
    return;
  }
  const fresh = due.filter(s => now - Number(s.t) < lifetime(s));
  const sendNow = fresh.slice(0, Math.max(0, MAX_SENDS - stats.reserved));
  if (fresh.length && !sendNow.length) return;       // over budget: next tick
  stats.reserved += sendNow.length;
  stats.expired += due.length - fresh.length;

  // Claim BEFORE sending. If this write fails (daily quota) nothing is sent, so
  // a reminder can never repeat every tick; and a /subscribe or /unsubscribe
  // arriving during the sends is not overwritten afterwards.
  const later = record.schedules.filter(s => !due.includes(s) || (fresh.includes(s) && !sendNow.includes(s)));
  await putRecord(env, key, { ...record, schedules: later, updated: now });

  const retry = [];
  for (const item of sendNow) {
    try {
      const left = Math.ceil((lifetime(item) - (now - Number(item.t))) / 1000);
      await sendPush(record.subscription, {
        title: item.title,
        body:  item.body,
        tag:   item.tag,
        icon:  'icons/icon-192.png',
      }, env, { ttl: Math.max(60, left) });
      stats.sent++;
    } catch (e) {
      const code = e.statusCode;
      if (code === 404 || code === 410) {
        await env.SUBS.delete(key);
        stats.dropped++;
        return;
      }
      stats.errors++;
      console.warn('push send failed', code, e.message);
      const attempts = (item.a || 0) + 1;
      const transient = !code || code === 408 || code === 429 || code >= 500;
      if (transient && attempts < MAX_ATTEMPTS) {
        retry.push({ ...item, a: attempts, r: Date.now() + RETRY_DELAYS[attempts - 1] });
      }
    }
  }
  if (!retry.length) return;
  // Re-read: the user may have resubscribed (merge) or unsubscribed (stay gone).
  const cur = parseRecord(await env.SUBS.get(key));
  if (!cur) return;
  await putRecord(env, key, { ...cur, schedules: [...cur.schedules, ...retry] });
}

export default {
  // ─────────────── HTTP ───────────────
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch (e) {
      // e.g. the daily KV quota. Keep CORS so the page can see the status.
      console.error('request failed', e.message);
      return json({ error: 'unavailable' }, 503);
    }
  },

  // ─────────────── Cron — runs every 2 minutes ───────────────
  async scheduled(event, env, ctx) {
    const now = Date.now();
    const due = [], legacy = [];
    const stats = { processed: 0, reserved: 0, sent: 0, dropped: 0, errors: 0, expired: 0, failed: 0 };

    let cursor;
    do {
      const list = await env.SUBS.list({ prefix: 'sub:', cursor });
      for (const k of list.keys) {
        stats.processed++;
        const n = k.metadata?.n;
        if (typeof n !== 'number') legacy.push(k.name);
        else if (n > 0 && n <= now) due.push([n, k.name]);
      }
      cursor = list.list_complete ? null : list.cursor;
    } while (cursor);

    due.sort((a, b) => a[0] - b[0]); // oldest first, so a backlog drains fairly
    const queue = [...legacy.slice(0, MAX_LEGACY), ...due.slice(0, MAX_SENDS).map(d => d[1])];

    await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
      while (queue.length) {
        const key = queue.shift();
        try { await processRecord(env, key, stats); }
        catch (e) { stats.failed++; console.error('record failed', key, e.message); }
      }
    }));

    console.log('cron run', stats);
  },
};

async function handle(request, env) {
  const url = new URL(request.url);

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS });
  }

  if (url.pathname === '/health') {
    return new Response('ok', { headers: { ...CORS, 'Content-Type': 'text/plain' } });
  }

  if (url.pathname === '/vapid-key') {
    return new Response(env.VAPID_PUBLIC_KEY || '', {
      headers: { ...CORS, 'Content-Type': 'text/plain' },
    });
  }

  if (url.pathname === '/subscribe' && request.method === 'POST') {
    const data = await readObject(request);
    if (!data) return json({ error: 'invalid_json' }, 400);
    if (!await validateSubscription(data.subscription)) return json({ error: 'invalid_subscription' }, 400);
    const schedules = validateSchedules(data.schedules);
    const { endpoint, keys } = data.subscription;
    await putRecord(env, 'sub:' + await endpointHash(endpoint), {
      subscription: { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } },
      schedules,
      updated: Date.now(),
    });
    return json({ ok: true, scheduled: schedules.length });
  }

  if (url.pathname === '/unsubscribe' && request.method === 'POST') {
    const data = await readObject(request);
    if (!data) return json({ error: 'invalid_json' }, 400);
    if (typeof data.endpoint !== 'string') return json({ error: 'invalid_endpoint' }, 400);
    await env.SUBS.delete('sub:' + await endpointHash(data.endpoint));
    return json({ ok: true });
  }

  return json({ error: 'not_found' }, 404);
}
