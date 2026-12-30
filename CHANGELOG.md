# Changelog

All notable changes to Azalea, newest first. Versions follow
[Semantic Versioning](https://semver.org): fixes bump the last number, new
features the middle one, and anything that breaks saved data or backups the first.

How to add an entry is in [CLAUDE.md](CLAUDE.md), section 12.

## Reminder server 1.1.0 — Not yet deployed

- Checks every 2 minutes and reads only due records, to stay inside Cloudflare's
  free daily limits. Every-minute checks ran out around 16:40 UTC.
- Failed sends are retried, and a storage error can no longer repeat a reminder.
- The reminder server accepts only known push services, limits request size, and
  deletes records a week after their last reminder (was 120 days).

## 1.1.0 — 2026-12-30

### Added
- "My period started today" button when a period is due, with undo.
- When you log a new period, the app offers to start your new cycle from it.
- Ovulation test (OPK) results in the daily log, and editing of past days.
- Temperature (BBT) chart with a cautious "possible temperature shift" note.
- List of past daily logs in History.
- Printable cycle summary for a doctor. Written notes are left out.
- Mark any past cycle as atypical from History.
- "What's new" in Settings, and this changelog.
- Automated tests for the app and the reminder server.

### Changed
- When a period is late, the app says it was expected and when to test. It used
  to state "You are currently on your period" from a prediction alone.
- A logged ovulation day now updates that cycle's test date and next period.
- Reminders cover the current and next cycle.
- Predicted days have dashed borders, so they don't rely on colour alone.
- Health information re-checked. Corrected: implantation timing, OPK
  instructions, lubricants, and supplement advice (unproven doses removed).
- Slow connections open the saved copy after 4 seconds.
- First run no longer pre-fills today as the last period.

### Fixed
- Icons were missing everywhere because the icon link was dead. They are now
  built in, work offline, and need no third-party request.
- Dates were a day early after the autumn clock change.
- The banner and the result cards could show different ovulation dates.
- Marking a cycle atypical, missing one day of a period, or logging only start
  days could distort averages.
- After midnight, yesterday's log could be saved as today's.
- "Saved" appeared even when a temperature was rejected or storage was full.
- Two open copies of the app could overwrite each other.
- Backups now restore manual settings and theme, read files re-saved by a
  spreadsheet app, and report when nothing could be imported.
- Text contrast, small touch targets, the cut-off Settings tab, and keyboard and
  screen reader use.

### Security and privacy
- A tampered backup file could run code inside the app. Fixed.
- "Clear all data" now also deletes the reminder copy on the server.
- The privacy text now says that reminder times and text are stored on the
  server while notifications are on. It used to say nothing was sent.

## 1.0.0 — 2026-05-25

- First release as an installable app: predictions, calendar, history, Learn
  library, five themes, saved data, CSV backup, offline use, and reminders that
  arrive while the app is closed.
