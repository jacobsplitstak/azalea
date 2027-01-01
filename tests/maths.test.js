// Checks the app's maths against a second version written separately, which counts plain
// day numbers instead of dates. Run: node tests/maths.test.js
// If you change a calculation in the app, change it here too, from CLAUDE.md 6f.
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'app.test.js'), 'utf8');
const vm = require('vm');
const load = new Function('fs', 'vm', src.slice(src.indexOf('function load('), src.indexOf('const sorted=')) + 'return load')(fs, vm);
const N = k => Math.round(Date.parse(k + 'T00:00Z') / 864e5), K = n => new Date(n * 864e5).toISOString().slice(0, 10);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sum = a => a.reduce((x, y) => x + y, 0);
const mid = a => { a = a.slice().sort((x, y) => x - y); return a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2] + a[a.length / 2 - 1]) / 2; };

function expected({ logged, daily, skipped, lp, today }) {
  const days = t => Object.keys(logged).filter(k => logged[k] === t).map(N).sort((a, b) => a - b);
  // bleeds as [first, last, number of days marked]
  const bleeds = [];
  for (const d of days('period')) { const b = bleeds.at(-1); if (b && d - b[1] < 4) { b[1] = d; b[2]++; } else bleeds.push([d, d, 1]); }
  const P = [];
  for (const b of bleeds) {
    if (!P.length || b[0] - P.at(-1)[0] >= 18) { P.push(b); continue; }
    const a = P.at(-1), extra = (b[1] - b[0]) - (a[1] - a[0]), nx = bleeds[bleeds.indexOf(b) + 1], has = x => lp >= x[0] && lp <= x[1] && logged[K(lp)] === 'period';
    const past = []; for (let i = 1; i < P.length - 1; i++) past.push(P[i][0] - P[i-1][0]);
    const usual = mid([29, ...past]), from = P.length > 1 ? P.at(-2)[0] : a[0] - lp > 9 ? lp : null;
    let later;
    if (extra > 1 || extra < -1) later = extra > 1;
    else if (from !== null && a[0] - from <= Math.max(45, usual + 7)) later = Math.abs(b[0] - from - usual) + 5 < Math.abs(a[0] - from - usual);
    else if (has(a) || has(b)) later = has(b);
    else later = !!nx && Math.abs(nx[0] - b[0] - usual) < Math.abs(nx[0] - a[0] - usual);
    if (later) P[P.length - 1] = b;
  }
  const skip = p => Object.keys(skipped).some(k => (N(k) >= p[0] && N(k) <= p[1] && logged[k] === 'period') || Math.abs(N(k) - p[0]) <= 3);
  const all = P.slice(1).map((p, i) => skip(P[i]) ? null : p[0] - P[i][0]).filter(x => x !== null);
  const normal = all.filter(x => x >= 18 && x <= 45), long = all.filter(x => x >= 46 && x <= 60);
  const gaps = long.length > 1 && long.length >= normal.length ? all.filter(x => x >= 18 && x <= 60) : normal;
  let cl = 29;
  if (gaps.length) { const m = mid(gaps); cl = clamp(Math.round(sum([29, ...gaps].map(x => clamp(x, m - 7, m + 7))) / (gaps.length + 1)), 18, 60); }
  const full = P.filter(p => !skip(p) && p[2] > 1 && !(today - p[1] >= 0 && today - p[1] <= 1));
  const pl = full.length ? clamp(Math.round(sum(full.map(p => p[1] - p[0] + 1)) / full.length), 2, 10) : 5;
  const opk = (a, b) => { const k = Object.keys(daily).filter(k => ['positive', 'peak'].includes(daily[k].opk)).map(N).filter(d => d >= a && d < b).sort((x, y) => y - x); if (!k.length) return null; let d = k[0]; for (const x of k) if (d - x <= 2) d = x; else break; return d; };
  const typ = cl < 26 ? 12 : cl > 31 ? 14 : 13, L = [];
  P.forEach((p, i) => {
    if (i && skip(P[i-1])) return;
    const from = i ? P[i-1][0] : p[0] - 60, o = days('ovulation').filter(d => d > from && p[0] - d >= 8 && p[0] - d <= 20).pop();
    const q = o === undefined ? opk(from, p[0]) : null, v = o !== undefined ? p[0] - o : q !== null ? p[0] - q - 1 : 0;
    if (v >= 8 && v <= 20) L.push(v);
  });
  const ll = Math.round((sum(L) + 2 * typ) / (L.length + 2));
  const stats = [cl, pl, ll];
  // this cycle
  const recent = gaps.slice(-12), vary = recent.length > 1 && Math.max(...recent) - Math.min(...recent) > 7, reach = vary ? 10 : 7;
  const next = P.find(p => p[0] - lp >= 10), own = days('ovulation').filter(d => d > lp && d <= lp + 60 && d <= today && (!next || d < next[0])).pop();
  const out = (ov, a, b, due, from) => [K(ov - a), K(ov), K(ov + b), K(ov + 14), K(due), from];
  if (own !== undefined) return { stats, dates: out(own, 5, 0, own + ll, 'logged') };
  const est = lp + Math.max(1, cl - ll), hit = opk(est - reach, est + reach + 1);
  if (hit !== null && hit > lp && hit <= today) return { stats, dates: out(hit + 1, 5, 1, hit + 1 + ll, 'test') };
  const inReach = d => d > lp && d <= today && Math.abs(d - est) <= reach, egg = d => (daily[K(d)] || {}).mucus === 'eggwhite';
  let peak = null; for (let d = est + reach; d >= est - reach; d--) if (inReach(d) && egg(d)) { peak = d; break; }
  if (peak !== null && ![1, 2, 3].some(n => peak + n <= today && (daily[K(peak + n)] || {}).mucus && !egg(peak + n))) peak = null;
  // temperature: cycle ends at the next start more than 9 days on, or after 60 days
  const nextStart = P.map(p => p[0]).find(x => x - lp > 9), end = nextStart !== undefined ? nextStart - 1 : lp + 59;
  const T = Object.keys(daily).filter(k => daily[k].bbt).map(k => [N(k), +daily[k].bbt]).filter(([d]) => d >= lp && d <= end).sort((a, b) => a[0] - b[0]);
  const usualTemp = T.length ? mid(T.map(x => x[1])) : 0; for (let i = T.length - 1; i >= 0; i--) if (T[i][1] - usualTemp > 1.2) T.splice(i, 1);
  let warm = null;
  for (let i = 6; i < T.length - 2 && warm === null; i++) {
    const top = Math.max(...T.slice(i - 6, i).map(x => x[1])), h = [T[i], T[i+1], T[i+2]];
    if (h[2][0] === h[0][0] + 2 && h[0][0] - T[i-6][0] <= 9 && inReach(h[0][0] - 1) && h.every(x => x[1] > top + .001) && h.some(x => x[1] - top >= .359)) warm = h[0][0] - 1;
  }
  if (warm === null && peak !== null && peak < est) peak = null;
  let c;
  if (peak === null && warm === null) c = { ov: est, a: vary ? 7 : 5, b: vary ? 5 : 3, due: lp + cl, from: 'calendar' };
  else {
    const m = peak - est, t = warm - est, ov = est + Math.round(warm === null ? .8 * m : peak === null ? .7 * t : .55 * m + .35 * t);
    c = { ov, a: 5, b: 2, due: ov + ll, from: warm === null ? 'mucus' : peak === null ? 'temp' : 'signs' };
  }
  let start = c.ov - c.a, stop = c.ov + c.b;
  const sign = d => d > lp && (egg(d) || ((daily[K(d)] || {}).opk === 'high' && ![1, 2, 3, 4, 5, 6, 7].some(n => ['peak', 'positive'].includes((daily[K(d - n)] || {}).opk))));
  if ((c.from === 'calendar' || c.from === 'mucus') && today < c.due && (sign(today) || sign(today - 1))) {
    const last = sign(today) ? today : today - 1; let first = last;
    while (sign(first - 1) || sign(first - 2)) first = sign(first - 1) ? first - 1 : first - 2;
    start = Math.min(start, first); stop = Math.max(stop, Math.min(last + 2, c.due - 1));
  }
  return { stats, dates: [K(start), K(c.ov), K(stop), K(c.ov + 14), K(c.due), c.from] };
}
module.exports = { expected, load, N, K };

if (require.main === module) {
  let seed = +process.argv[2] || 3; const rnd = n => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) % n; }, pick = a => a[rnd(a.length)];
  const app = load(path.join(__dirname, '../fertility-tracker.html')), from = {}; let bad = 0; const runs = 3000;
  for (let i = 0; i < runs && bad < 5; i++) {
    const logged = {}, daily = {}, skipped = {}, usual = 20 + rnd(i % 4 ? 18 : 38), jitter = 1 + rnd(12); let d = N('2025-01-01') + rnd(700), lp = d;
    for (let j = rnd(8); j >= 0; j--) {
      lp = d; const len = 1 + rnd(6); for (let q = 0; q < len; q++) if (q === 0 || rnd(6)) logged[K(d + q)] = 'period';
      if (!rnd(6)) skipped[K(d)] = 'stress';
      const c = Math.max(15, usual + rnd(jitter) - (jitter >> 1)), ov = d + Math.max(6, c - 13 + rnd(7) - 3);
      if (!rnd(5)) logged[K(ov)] = pick(['ovulation', 'ovulation', 'period']);
      const style = rnd(8);
      if (style & 1) for (let q = -5; q < 3; q++) if (rnd(8)) daily[K(ov + q)] = { ...daily[K(ov + q)], opk: q < -3 ? pick(['low', 'negative']) : q < -1 ? pick(['high', 'low']) : q === -1 ? pick(['peak', 'positive', 'high']) : pick(['peak', 'low', 'negative']) };
      if (style & 2) for (let q = -6; q < 4; q++) if (rnd(6)) daily[K(ov + q)] = { ...daily[K(ov + q)], mucus: q < -3 ? 'creamy' : q < 1 ? 'eggwhite' : pick(['sticky', 'dry', 'eggwhite']) };
      if (style & 4) for (let q = -10; q < 8; q++) if (rnd(15)) daily[K(ov + q)] = { ...daily[K(ov + q)], bbt: String((97.2 + (q > 0 ? .5 : 0) + rnd(4) / 10 + (rnd(30) ? 0 : 2)).toFixed(1)) };
      d += c;
    }
    const today = lp + rnd(45);
    for (const o of [logged, daily]) for (const k in o) if (N(k) > today) delete o[k];
    const got = JSON.parse(app.run(`(() => {
      for (const o of [loggedDays, dailyLogs, skippedCycles]) for (const k in o) delete o[k];
      Object.assign(loggedDays, ${JSON.stringify(logged)}); Object.assign(dailyLogs, ${JSON.stringify(daily)}); Object.assign(skippedCycles, ${JSON.stringify(skipped)});
      getToday = () => new Date('${K(today)}T10:00'); document.getElementById('lastPeriod').value = '${K(lp)}';
      recalcFromInputs(); const s = deriveStats(), c = getCycleData();
      return JSON.stringify({ stats: [s.cycleLen, s.periodLen, s.lutealLen], dates: [c.fwStart, c.ov, c.fwEnd, c.testDate, c.nextPeriod].map(dKey).concat(c.ovFrom) });
    })()`));
    const want = expected({ logged, daily, skipped, lp, today }); from[want.dates[5]] = (from[want.dates[5]] || 0) + 1;
    if (JSON.stringify(got) !== JSON.stringify(want)) { bad++; console.log('DIFFERENT', i, '\n app ', JSON.stringify(got), '\n want', JSON.stringify(want), '\n', JSON.stringify({ logged, daily, skipped, lp: K(lp), today: K(today) }).slice(0, 1500)); }
  }
  console.log(bad ? 'FAILED' : 'maths: ' + runs + ' random histories agree', JSON.stringify(from)); process.exit(bad ? 1 : 0);
}
