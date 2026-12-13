# Changelog

## 2.4.0 — 2026-12-13 — Safer data, easier daily use, a look back

**Protecting your data**
- **Backup reminder:** a week after you start, then when this device's last backup is a month old. *Later* snoozes it for a week, and the menu shows when you last backed up.
- **"A new version is ready" banner** with Reload, so an open Home Screen app picks up updates.

**Easier daily use**
- **Correct history:** tap a logged entry to change its date, cost or note.
- **Photos in Home info:** up to 6 per entry (e.g. the model/serial label), shrunk on the phone. The linked job shows a thumbnail and opens the entry.
- **Search** across names, notes, supplies, areas, checklist steps and linked home info.
- **By date / By area** view, with an optional area on each job.
- **Checklists:** any job can have steps to tick off; ticks reset when it's done.

**A look back**
- **Your year:** jobs done, on-time rate, money spent, supplies used, busiest month and most-done job.
- **Seasonal checklists:** *Spring check* and *Fall prep* (7 steps each), suggested on the home screen around the right time of year and also in Suggestions.

Data format version 7 (task `area`, `steps`, `stepsDone`; home info `photos`). Versions 4–6 are upgraded automatically.

## 2.3.0 — 2026-12-03 — Local lawn dates and smarter calendar reminders

- **Lawn dates for your ZIP code.** Enter a ZIP in the home profile and the lawn plan is timed from your USDA hardiness zone's estimated frost dates instead of mid-US averages. The lookup table (2023 USDA zones by ZIP, from the PRISM Climate Group) ships with the app and loads only when needed, so the ZIP never leaves the device. Adding a ZIP later moves lawn jobs that still have their suggested dates.
- **Order reminders in the calendar.** *Add to calendar* can add "📦 Order …" events a week before jobs that have a supply.
- **Calendar out of date?** The app remembers what it added to this device's calendar. When a job's next date no longer matches (done late, snoozed, interval changed), a banner offers **Update**, which re-exports just those jobs.
- The suggestions flow can now be finished without adding jobs (for example, to just set the ZIP code).
- Data format version 6 (profile gains `zip` and `zone`). Versions 4 and 5 are upgraded automatically.

## 2.2.0 — 2026-12-01 — Home profile, lawn plan, supplies, home info, costs

- **Home profile:** suggestions now start with "What does your home have?" (lawn and grass type, gutters, garage door opener, fireplace, pool, sump pump, water softener, septic tank, well water). Matching jobs are suggested and pre-checked. Adds pool, septic and well-water jobs.
- **Lawn plan:** yearly feeding plans for cool- and warm-season grass (crabgrass preventer, seasonal feedings, aeration and overseeding, winterizer).
- **Same dates every time:** a schedule option (used by the lawn plan) where jobs keep their calendar dates instead of counting from when they were last done.
- **Supplies and order ahead:** each job can name what it needs and track spares. An *Order ahead* card shows 3 weeks before a job is due when no spare is on hand, with *Buy* and *Got it*. Doing the job uses a spare.
- **Home info:** appliances and other details (model, serial, warranty date, manual link, notes such as paint colors), linkable to jobs.
- **Costs:** *Log details* records what a job cost. Job details show this year's spending, and *Menu → Costs* totals it by year and job.
- Data format version 5. Version 4 data and backups are upgraded automatically.

## 2.1.0 — 2026-12-01 — Calendar reminders

- **Add to calendar** (menu) turns chosen jobs into repeating all-day calendar events on their next due dates, with an alert at 9 AM on the day, 6 PM the day before, or none. Each job's details also have a **Calendar** button for adding just that one.
- Removed the import of the original app's data at the owner's request; old backups are no longer accepted.
- Messages no longer cover a sheet's buttons.

## 2.0.0 — 2026-12-01 — Rebuilt as a focused maintenance app

A ground-up rebuild. The original app (projects, budgets, equipment, household sync and the iOS preview) is replaced by a simple maintenance app that keeps everything on one screen.

### New
- One-screen list of recurring jobs: **Due now**, **Coming up**, **Later**. Tap the circle to mark a job done, and tap again the same day to undo.
- First-run picker with 20 common jobs. *Replace HVAC air filter (every month)* and *Replace fridge water filter (every 4 months)* are pre-checked, and you can change how often each one repeats.
- "When did you last do it?" step: Today, a date, or Not sure (due today).
- Job details: done earlier with a note, snooze or change the date, history with removal, tips, notes, reorder link, edit and delete. Every change can be undone.
- Backup and restore with strict validation. Damaged files are rejected without changing anything.
- Import from the previous version, either from this device's stored data or from an old backup file. History, notes, part sizes and links come along. The old data is never modified, and you can download a complete copy of it.
- New icon, light and dark themes, installable PWA, offline support, and the number of jobs due on the app badge and tab title.

### Data
- New storage: IndexedDB `home-project-planner-v2`, document format version 4 (see `docs/DATA_MODEL.md`).
- The original `home-project-planner-v1` database is read only. It is never created, written or deleted.
- The service worker still only touches this app's caches (`hpp-home-project-planner-*` and the original `home-project-planner-v1…v10`).

### Removed for now
- Projects, budgets, equipment records, attachments and household sync. These may return one at a time (see `ROADMAP.md`). The Supabase `hpp_*` schema is still deployed but unused.
- The Capacitor iOS preview, which was never verified on a device.

### Verification
- 30 unit tests covering dates, scheduling, validation, backups, the save queue and old-data conversion.
- Scripted checks in headless Chromium: first run, done/undo, details, backup/restore, invalid files, old-data import, an upgrade from the old app's service worker on the same URL, offline reload, and 320px, 390px and desktop layouts in light and dark mode.
- **Not yet checked on a real iPhone or Android phone.** See `docs/QA.md`.

## 2026-10-29 — Reliability, data safety and practical usability

### Reliability and security
- Service-worker cache isolation and strict fetch scope; unrelated GitHub Pages apps' caches are no longer deleted.
- Serialized revision-aware IndexedDB writes with accurate save state, Retry, failure messaging and unload protection.
- Local recovery checkpoint before destructive workspace operations; guarded restore.
- Cloud conflicts pause synchronization, display root-level record differences and allow exports of both complete versions. Cloud acceptance now requires a durable local write.
- No Supabase database or Auth changes and no snapshot schema migration.

### Everyday experience
- Lightweight global search from the existing header.
- Simpler project Plan form, collapsible advanced controls and mobile editor tabs.
- Under-$100 filter uses known remaining estimated costs; dependency cycle protection.
- Today shows optional unscheduled maintenance and parts shortages without another dashboard.
- Guided setup accepts optional real first due dates, editable month intervals, equipment links and part numbers.

### Verification
- Automated Node regression tests for caches, queue failures, cloud differences, search, costs and dependencies.
- GitHub Actions validates tests, TypeScript, and production build on PR.
- **Manual testing pending:** real Windows/iPhone sync and email sign-in, simultaneous offline edits, accessibility/320px layouts and actual storage/quota failures.

### Limitations
- Sync is optional and foreground-polling, not instantaneous background push.
- Differences are displayed at the root-record level; there is no automatic per-field conflict merge.
- Local recovery is **one** checkpoint on the same device, not historical or off-device backup.
- Existing v1/v2/v3 backups remain supported.
