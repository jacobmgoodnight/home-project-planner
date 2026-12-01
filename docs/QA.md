# Testing checklist

`npm run check` runs the unit tests, the TypeScript check and the production build. GitHub Actions runs the same steps on pull requests and before deploying `main`.

Automated and headless-browser checks don't replace trying the app on a real phone. Only tick device checks after doing them.

## Unit tests (`tests/`)

- [x] Date handling: real-date validation, local "today", day differences across month, year and DST boundaries, month-end clamping, formatting
- [x] Scheduling: air filter every month, water filter every 4 months, "Not sure" is due today then overdue, a future last-done date is clamped to today, completion clears a chosen date, older completions keep a snooze, history removal, edits, grouping, labels
- [x] Data: backup round trip; damaged documents rejected (bad interval, unit, date, link, duplicate IDs, empty name, wrong version); unknown fields dropped; newer-version and non-backup files explained; link normalization; the built-in suggestion list is consistent
- [x] Save queue: rapid saves write only the newest; "saved" only after the newest lands; failures stay visible until a retry or a newer save succeeds
- [x] Old-data import: version detection; intervals, history, notes, parts, links and icons converted; serial numbers excluded; hours-only routines and unreadable entries reported; importing twice adds nothing; IDs never collide

## Scripted headless-browser checks (Chromium, December 1, 2026)

- [x] First run: air filter (every month) and fridge water filter (every 4 months) pre-checked; extra suggestions can be added; "when did you last do it" step; tasks saved and still there after a reload
- [x] One-tap done with undo message; tapping again the same day un-marks it
- [x] Details: done earlier with a note, snooze, change date, history removal with undo (the message shows inside the open sheet), edit, delete with confirmation and undo
- [x] Add a custom task, with icon and frequency filled in from a matching suggestion name
- [x] Back up to a file, restore it with confirmation; damaged backup rejected without changes
- [x] Old-app data on the device: offered on first run, imported with history, old database unchanged, full copy downloadable; the app never creates the old database (also with `indexedDB.databases()` unavailable)
- [x] Upgrade on the same URL: the old app's service worker hands over, its `hpp-home-project-planner-v11` cache is replaced, another app's cache is untouched, and an offline reload works
- [x] Layout at 320px and 390px wide and on desktop, in light and dark mode; no console errors

## Still needs a real device

- [ ] iPhone Safari: first run, Add to Home Screen, open from the Home Screen, offline launch, date pickers, bottom sheets and the keyboard, safe-area spacing
- [ ] Android Chrome: install prompt from the menu, app badge count, offline launch
- [ ] On a phone or computer that has **real data from the old app**: the import offer appears, the imported tasks look right, and *Download old app data* produces a complete file
- [ ] Backup on one device and restore on another
- [ ] VoiceOver / TalkBack pass over the list, the check buttons and the sheets
- [ ] Leave the app open past midnight and check that due labels update
