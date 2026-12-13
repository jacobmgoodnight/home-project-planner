# Testing checklist

`npm run check` runs the unit tests, the TypeScript check and the production build. GitHub Actions runs the same steps on pull requests and before deploying `main`.

Automated and headless-browser checks don't replace trying the app on a real phone. Only tick device checks after doing them.

## Unit tests (`tests/`)

- [x] Date handling: real-date validation, local "today", day differences across month, year and DST boundaries, month-end clamping, formatting
- [x] Scheduling: air filter every month, water filter every 4 months, "Not sure" is due today then overdue, a future last-done date is clamped to today, completion clears a chosen date, older completions keep a snooze, history removal, edits, grouping, labels
- [x] Data: backup round trip; damaged documents rejected (bad interval, unit, date, link, duplicate IDs, empty name, wrong version); unknown fields dropped; newer-version and non-backup files explained; link normalization; the built-in suggestion list is consistent
- [x] Save queue: rapid saves write only the newest; "saved" only after the newest lands; failures stay visible until a retry or a newer save succeeds
- [x] Version 5: fixed schedules (late, early and much-earlier completions; no month-end drift), next seasonal date, spares used up on completion, order-ahead window, yearly cost totals and money parsing, version 4 upgrade, item/profile/cost validation, missing-item links dropped, profile-based suggestions
- [x] Hardiness zones: 10 real ZIPs (including Alaska, Hawaii and Puerto Rico) match the PRISM source; invalid and uncovered ZIPs return no zone; frost estimates for half zones and extreme zones; lawn dates from the zone keep each plan in order (cool-season plan in zones 3–10, warm-season in 5–10); version 5 → 6 upgrade; ZIP/zone validation
- [x] Order reminders a week ahead (or from the next cycle when the job is due within a week); calendar drift: done on time stays in step, done late or interval changed is flagged, overdue and unexported jobs ignored; remembered exports read defensively
- [x] 2.4: history corrections move the schedule and validate dates; checklist steps tick, reset on completion and keep IDs through edits; areas default from suggestions; seasonal cards appear from 30 days before to 14 days after and respect dismissals; year review counts, punctuality and spending; backup nudge timing and snooze; version 7 photo/step validation and v6 upgrade; update check reads the module script
- [x] Calendar export: one repeating all-day event per job on its next due date, overdue jobs start today, recurrence for every unit and month ends, alert options, text escaping, 75-octet line folding, CRLF line endings

## Scripted headless-browser checks (Chromium, December 1, 2026)

- [x] First run: air filter (every month) and fridge water filter (every 4 months) pre-checked; extra suggestions can be added; "when did you last do it" step; tasks saved and still there after a reload
- [x] One-tap done with undo message; tapping again the same day un-marks it
- [x] Details: done earlier with a note, snooze, change date, history removal with undo (the message shows inside the open sheet), edit, delete with confirmation and undo
- [x] Add a custom task, with icon and frequency filled in from a matching suggestion name
- [x] Back up to a file, restore it with confirmation; damaged backup rejected without changes
- [x] Home profile (lawn with cool-season grass, gutters, pool): matching jobs and the lawn plan pre-checked, seasonal jobs start on their next date
- [x] Supply on a job: Order ahead card with Buy and Got it; logging the job with a cost uses the spare and shows spending in details and in Menu → Costs
- [x] Home info: quick add, edit with warranty date, link a job to it, shown in the job's details
- [x] Custom job with "Same dates every time"; data saved by version 4 loads after the upgrade
- [x] ZIP 43210 shows zone 6b and local lawn dates; adding ZIP 59718 later moves the six lawn jobs that still had suggested dates
- [x] Order-supplies switch in Add to calendar; the file has the order event; snoozing an exported job shows the "moved" banner, and Update re-exports just that job (banner gone, also after a reload)
- [x] 2.4 walkthrough (clock set to Sep 10): Fall prep card added with its checklist; backup banner cleared by backing up; search by supply and by checklist text; By area grouping; history entry edited; Home info photo added, viewed and shown as a thumbnail; Your year numbers; update banner and Reload
- [x] Add to calendar from the menu (choose jobs and alert time, which is remembered) and from a job's details; the downloaded file contains the expected events
- [x] Upgrade on the same URL: the old app's service worker hands over, its `hpp-home-project-planner-v11` cache is replaced, another app's cache is untouched, and an offline reload works
- [x] Layout at 320px and 390px wide and on desktop, in light and dark mode; no console errors

## Still needs a real device

- [ ] iPhone Safari: first run, Add to Home Screen, open from the Home Screen, offline launch, date pickers, bottom sheets and the keyboard, safe-area spacing
- [ ] Android Chrome: install prompt from the menu, app badge count, offline launch
- [ ] Calendar file opens and adds events with working alerts in iPhone Calendar (Safari and Home Screen app), Google Calendar and Outlook
- [ ] Re-exporting a job (Update) replaces the old event instead of duplicating it in iPhone Calendar, Google Calendar and Outlook
- [ ] Backup on one device and restore on another
- [ ] VoiceOver / TalkBack pass over the list, the check buttons and the sheets
- [ ] Leave the app open past midnight and check that due labels update
- [ ] Taking a label photo with the iPhone camera (and the photo library) in the Home Screen app; backup size with several photos
- [ ] After a real release, the "new version" banner appears in the open Home Screen app and Reload picks it up
