# CLAUDE.md — Fertility & Cycle Tracker

Instructions for continuing development on this app. Read this fully before
making changes — it captures the intent, constraints, and design philosophy
that shaped the v1 implementation.

## 1. Purpose

A focused fertility tracker for people actively trying to conceive (TTC). It
turns menstrual cycle data into actionable predictions — fertile window,
ovulation day, earliest reliable pregnancy test date — and pairs those
predictions with educational content sourced from reputable medical bodies.

It is intentionally **not** a general period-tracking, wellness, social, or
pregnancy app. The target user is someone who has decided to try for a child
and wants a clear, honest tool to time it well.

## 2. Who it's for

- People (and their partners) actively trying to conceive.
- People with limited medical literacy — explanations must be plain English.
- People who may have irregular cycles — the app must degrade gracefully and
  point them toward OPKs / BBT / a clinician when calendar math is unreliable.

## 3. How it's used

1. User opens the app, sees the **Tracker** tab and a context-aware reminder
   banner at the top.
2. User enters the first day of their last period. Cycle, period and luteal
   lengths are pre-filled with typical values.
3. User taps **Calculate my fertile window** — results, phase timeline, and
   reminder banner update.
4. User can switch to **Calendar** to mark actual period or ovulation days.
   Logged days override predictions and feed back into the cycle stats.
5. **History** shows past cycles and surfaces pattern insights once at least
   two cycles are logged.
6. **Learn** is reference content the user can browse or search any time.

## 4. Architecture

- **App: one file, no build.** [fertility-tracker.html](fertility-tracker.html)
  holds the HTML, CSS and vanilla JS. No bundler, framework or package manager.
- **No third-party requests.** The Tabler icons in use are embedded as CSS masks
  (`.ti-*` rules). To add one, copy its SVG from tabler.io/icons into the same
  pattern. Don't link the CDN: a dead link once hid every icon.
- **Installable PWA.** [service-worker.js](service-worker.js) handles offline use
  and incoming notifications; [manifest.json](manifest.json) handles install.
- **Data stays in `localStorage`** under `azalea-fertility-v1`. New fields must be
  optional so old saves load. CSV is the backup format: new columns go last.
- **Reminder server.** [push-server](push-server) is a Cloudflare Worker with KV
  storage. It holds a push address plus reminder times and text while
  notifications are on, nothing else. The privacy text in Settings must match.
- **Theme.** Colours are CSS variables per theme. Midnight and Auto-dark hold the
  same values in two blocks; change both. Phase colours are fixed: pink =
  period/ovulation, green = fertile, amber = luteal, purple = test, blue =
  follicular. Small text must keep 4.5:1 contrast in every theme.

### How dates flow (read before touching predictions)
- `getCycleData()` gives the cycle starting at the "last period" input.
- `getCurrentCycle()` gives the cycle to show today: always the one that began
  with the last period entered. Once the next is due, `late` stays true until the
  user enters one. **Never tell the user a predicted period has happened**, and
  never roll on to an invented cycle: a late period can mean pregnancy.
- Logged days lead. `followCalendar()` keeps the "last period" date in step with
  Calendar edits, so the two can't disagree.
- `refreshAll()` redraws everything. Call it after any change to inputs or logs,
  so the banner, cards, calendar and reminders can't disagree.
- `addDays()` uses calendar dates. Never add multiples of 24 hours: it breaks
  when the clocks change.

## 5. Core features (current state)

- **Tracker** — phase banner (with period-started buttons when due), result
  cards, phase timeline, and the daily log: mucus, OPK, BBT in °F, mood, notes,
  for any past day.
- **Cycle** — the four inputs, and stats labelled `default`, `manual` or
  `logged`. The labels are critical UX; do not remove.
- **Calendar** — period, ovulation and erase modes. Logged days are solid,
  predicted days dashed.
- **History** — cycles with status and per-cycle atypical marking, pattern
  insights, BBT chart, past daily logs.
- **Learn** — searchable accordions from the `learnData` array. Every entry ends
  with a `Sources:` line.
- **Settings** — install, themes, opening tab, notifications, CSV backup,
  printable summary, clear all data, What's new.

## 6. Development philosophy

These are load-bearing — every change should respect them.

### a. Useful features, not bloat
The v1 features were selected from a review of Clue, Flo, Glow, and Natural
Cycles. The user explicitly rejected community forums, AI chatbots, generic
wellness tracking, and pregnancy mode. Before adding a feature, ask: does
this directly help someone time conception or understand their cycle? If
not, it does not belong here.

### b. Plain language by default
The target user may have no medical background. Every technical term gets a
plain-English explanation, either inline or behind a `?` help link. The
"Cycle basics" guide category exists specifically to teach the fundamentals
without jargon. New content must follow this standard.

### c. Source transparency
Every educational claim cites a reputable source. Acceptable sources used in
v1: ACOG, Mayo Clinic, Cleveland Clinic, NHS, NEJM (Wilcox et al. 1995 for
the fertile window method), Harvard (Chavarro et al. for the fertility diet),
WHO, AUA, NIMH, FDA, peer-reviewed journals (Fertil Steril, Human
Reproduction, Andrology). Do not add unsourced advice. Do not cite blogs,
influencer content, or commercial fertility brands as primary sources. Exception:
a test maker's instructions may be cited for what its own results mean.

### d. Predicted vs logged
A foundational UX principle. Anything the app *predicted* from inputs must
be visually distinguishable from anything the user *confirmed* by logging.
The faded-vs-solid calendar styling, the `default / manual / logged` source
labels on cycle stats, and the disclaimer banner all enforce this.

### e. Honest about limitations
This app must always be clear that:
- Estimates degrade with irregular cycles.
- Calendar math is a starting point, not a confirmation.
- OPKs and BBT are more reliable than calendar prediction for pinpointing
  ovulation.
- The app is not a medical device — the footer disclaimer must stay.

### f. Calculation methods (do not change without a source)
- **Ovulation day**, best source first:
  1. A day the user logged.
  2. The day after the first Peak or positive test (Behre 2000, Johnson 2018).
  3. Mucus and temperature, moving the estimate part of the way: 80% toward the
     last egg-white day, 70% toward the day before a lasting temperature rise, or
     55% + 35% with both (Stanford 2020, Yong 1989). Mucus alone only moves later.
  4. Next period − typical luteal. "Luteal" means days from ovulation to the next
     period: 13, or 12 for cycles ≤ 25 days and 14 for ≥ 32 (Johnson 2018, 949
     women; Bull 2019, 612,613 cycles). Not 14 for everyone: that runs early.
- **Reach:** 2 and 3 only count within 7 days of the estimate, or 10 if cycles vary.
- **Fertile window** = 5 days before ovulation through ovulation day (Wilcox 1995),
  plus 3 days if only estimated, 2 from body signs, 1 from a test. If recent cycles
  differ by more than 7 days and nothing better is known: 7 before to 5 after.
- **High test or egg-white mucus** today or yesterday opens the window, or keeps it
  open 2 more days. It never moves the ovulation day or hides a late period.
- **Personal averages** lean on typical values while data is thin: cycle length
  counts 29 days as one extra cycle and limits outliers (and the 29) to 7 days from
  the median; luteal counts the typical value as two extra cycles.
- **Periods:** two bleeds starting under 18 days apart are one period and one spell
  of spotting. Gaps of 46–60 days count only if most gaps are that long.
- **Earliest pregnancy test** = ovulation day + 14 days (ACOG, NHS).
- A positive or Peak test far from the estimate never moves dates: it may be a false surge
  or an early pregnancy, and must not hide a late period.
- **Normal cycle range** = 21–35 days (ACOG, WHO). Short < 24, long > 35
  used for History badge thresholds.
- **Normal luteal phase** = 12–14 days; under 10 days is flagged as
  potentially needing clinician review.

## 7. Deliberately excluded (and why)

These were proposed during the design review and explicitly rejected. Do
not silently add them; if the user changes their mind, discuss first.

| Feature | Why excluded |
|---|---|
| Community / forums / peer chat | Moderation burden; rarely stays on topic for a TTC app |
| AI chatbot / symptom checker | Existing Guide content covers what users ask; quality of competing chatbots is uneven and often behind paywall |
| Generic nutrition / habit / sleep tracking | Out of scope; focused TTC users don't miss it |
| Pregnancy mode | Separate scope — could be a future tab once TTC features are solid, not part of v1 |

## 8. Possible follow-ups

1. **Multi-month calendar view** for planning ahead.
2. **Scale the reminder server.** KV's free write limit suits roughly 300 users
   with daily reminders on. Past that, move to a Durable Object with alarms.
3. **Rate limiting** on the server's `/subscribe` endpoint.

## 9. Things not to do

- Don't introduce a build step, framework, or package manager without
  discussing first. The single-file design is a feature, not a constraint.
- Don't remove source citations from Guide / Best Practices content.
- Don't replace plain-language explanations with medical jargon.
- Don't add tracking, analytics, ads, or third-party scripts.
- Don't add medical-advice features (diagnosis, drug dosing, treatment
  recommendations) — the app educates and estimates; it does not
  prescribe.
- Don't soften the "not a medical device" footer disclaimer.

## 10. File layout

```
CLAUDE.md               this file
CHANGELOG.md            release history
fertility-tracker.html  the app
service-worker.js       offline + notifications
manifest.json, icons/   install details
index.html              redirect to the app
tests/app.test.js       app logic tests
tests/maths.test.js     every calculation, checked against a second version
push-server/            Cloudflare Worker, with tests in test/
message (1).txt         original chat that shaped v1; keep for context
```

## 11. Working on it

- Preview: serve the folder over http (the service worker needs it), then open
  `fertility-tracker.html`. Turning on notifications in a preview registers with
  the **live** reminder server, so stub it or leave them off.
- Test: `node tests/app.test.js`, `node tests/maths.test.js`, and `npm test` inside `push-server`.
- The app is live on GitHub Pages at https://jacobsplitstak.github.io/azalea/.
  **Pushing `main` publishes to users.** The Worker deploys separately with
  `npm run deploy` in `push-server`.
- Never commit or print `push-server/vapid.txt` (private key).

## 12. Updating the changelog

Every change a user could notice gets an entry, in the same commit.

1. Add a line to the top section of [CHANGELOG.md](CHANGELOG.md), under Added,
   Changed, Fixed or Security and privacy. If the top version is already
   released, start a new `## x.y.z — Unreleased` section.
2. Say what the user will notice, in plain English, not which function changed.

When releasing:

1. Replace "Unreleased" with the date.
2. In `fertility-tracker.html`, set `APP_VERSION` and add a short entry at the top
   of the `CHANGELOG` array. That shows "Azalea was updated" once to each user.
3. Bump `CACHE_VERSION` in `service-worker.js` if any cached file changed.
4. Run all three test suites, then push `main`.

Keep entries short. Check today's date with `date` first.

## 13. Test rounds (owner's protocol, shared with SPLITSTAK and MahmJong)

Use this for a big change or when asked for a full test.

1. **Test.** Several agents with different jobs: QA (random taps, bad input),
   design and accessibility, data and reminders, and beginner play-throughs.
   They report only. Keep briefs tight, since agents use a lot of the plan.
   They must never contact the live reminder server.
2. **Fix.** Confirm each finding, then fix all real ones before testing again.
   Keep a findings list so nothing is lost if a usage limit cuts a round off;
   after an interruption, fix what is already known before testing more.
3. **Circle check.** If an area was patched in the last two rounds, don't patch
   it a third time. Simplify it or add an automated test.
4. **Repeat** until a round comes back clean.

Stay on purpose (section 1). Explain results to the owner in plain words.
