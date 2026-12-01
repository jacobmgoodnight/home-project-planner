# Roadmap

**Goal:** a home app you'll actually keep using. It should always be obvious what needs doing and quick to record that you did it. Each new feature has to earn its place on that one screen.

## Done in 2.0 — maintenance first (December 2026)

- [x] One-screen list grouped into Due now / Coming up / Later, with one-tap done and undo
- [x] First-run picker with 20 common jobs. Air filter (monthly) and fridge water filter (every 4 months) come pre-checked.
- [x] "When did you last do it?" step (Today / date / Not sure)
- [x] Job details: done earlier (with a note), snooze or change the date, history, tip, notes, reorder link, edit, delete
- [x] Custom jobs with any repeat interval in days, weeks, months or years
- [x] Backup to a file and restore, with validation and undo
- [x] Import from the previous version (on the device or from an old backup file), plus a full download of the old data
- [x] Installable and works offline. Light and dark themes. App badge and tab title show the number of jobs due.

## Next

1. **Reminders when the app is closed.** The simplest option is calendar export: one event per job with an alert, re-exported after changes. Real push notifications would need a small server or a native wrapper.
2. **Sharing with the household.** Two adults working from the same list, probably reusing the existing `hpp_*` Supabase tables. Conflicts must never be resolved silently.
3. **Supplies.** Filter size or part number on a job, a "need to buy" list built from what's due soon, and an "I have spares" count.
4. **Costs.** An optional cost on each completion, plus a yearly total per job.

## Later, only if needed

- Lightweight projects: one-off jobs with a checklist and a due date
- Equipment records (model, serial, warranty, manual) linked to jobs
- Usage-based jobs (hours or miles), which the old app supported and the import currently skips
- Photos and receipts

## Not planned

Accounts that are required to use the app, ads or tracking, AI-generated advice or prices, automatic purchases.
