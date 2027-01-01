# Changelog

All notable changes to Azalea, newest first. Versions follow
[Semantic Versioning](https://semver.org): fixes bump the last number, new
features the middle one, and anything that breaks saved data or backups the first.

How to add an entry is in [CLAUDE.md](CLAUDE.md), section 12.

## 1.3.0 — 2026-12-31

### Added
- Log Low, High and Peak from ovulation tests such as Clearblue Advanced Digital.
  Peak moves your dates, like a positive test. High opens your fertile window early,
  or keeps it open. Learn explains what each result means.
- Egg-white mucus and a lasting temperature rise now help work out your ovulation
  day when there is no test result.

### Changed
- The fertile window is wider if your cycles vary by more than a week.
- Cycle length can be set from 18 to 60 days.
- A temperature rise is found even if you missed one reading before it.
- History says when predictions use a different number from your plain average.

### Fixed
- Bleeding in the middle of a cycle could hide your next period and upset your
  averages.
- If your cycles usually run over 40 days, predictions were far too early.
- The daily log said tests didn't change your dates, which stopped being true in 1.2.0.
- Temperatures imported in Celsius were rounded too much.

## 1.2.0 — 2026-12-31

### Changed
- Better predictions, rebuilt on larger and newer studies. Ovulation is now
  counted 13 days before your next period (12 in short cycles, 14 in long ones)
  instead of always 14, and the typical cycle is 29 days instead of 28. Dates you
  haven't personalised may move by up to two days.
- The fertile window stays open up to 3 days after the estimated ovulation day,
  because ovulation often comes later than any calendar predicts.
- A positive ovulation test moves your dates to match it.
- Your own averages use every cycle you have logged, and one odd cycle no longer
  throws them off.
- Learn explains how your dates are worked out, with sources.
- A late period stays late until you enter a new one. The app used to move on to
  an estimated new fertile window after about 9 days, which could hide a pregnancy.
- Marking, moving or erasing a period on the Calendar updates your dates by
  itself, with an undo. A start date you only typed in is added to History when
  the next period arrives.
- A positive ovulation test (today or yesterday) leads the Tracker banner. If it
  came much later than estimated, the app says how long an early negative pregnancy
  test may be unreliable.
- Bleeding less than 14 days after a period began counts as spotting, not a new
  cycle.
- The Calendar shows the expected period and the test day together when they fall
  on the same date, and a ring marks predicted ovulation.
- Only days up to today can be marked.
- History says "Start only" instead of "1 day", asks about gaps over 45 days
  instead of calling them irregular, and needs three cycles to say "regular".
- Larger tap targets, and very large text no longer gets cut off.

### Fixed
- Typing the year of your last period could blank your results.
- Importing a backup misread temperatures like 97,8, damaged accented letters
  saved by Excel, and failed if a note contained a line starting "date;".
- Saving a daily log could overwrite changes made in another tab.
- "Clear all data" could do nothing if offline support hadn't loaded.

### Security and privacy
- Turning reminders off while offline now deletes the server copy later.
- Importing a backup no longer turns reminders on or off.
- Reminder records no longer contain the start date of your period.
- The app no longer touches the offline files of other apps on the same address.

## Reminder server 1.1.0 — 2026-12-31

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
