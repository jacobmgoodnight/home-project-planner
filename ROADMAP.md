# Roadmap

**Goal:** a home app you'll actually keep using. It should always be obvious what needs doing and quick to record that you did it. Each new feature has to earn its place on that one screen.

## Done — maintenance first (2.0–2.4, December 2026)

- [x] One-screen list grouped into Due now / Coming up / Later, with one-tap done and undo
- [x] First-run picker with 20 common jobs. Air filter (monthly) and fridge water filter (every 4 months) come pre-checked.
- [x] "When did you last do it?" step (Today / date / Not sure)
- [x] Job details: done earlier (with a note), snooze or change the date, history, tip, notes, reorder link, edit, delete
- [x] Custom jobs with any repeat interval in days, weeks, months or years
- [x] Backup to a file and restore, with validation and undo
- [x] Installable and works offline. Light and dark themes. App badge and tab title show the number of jobs due.
- [x] Calendar reminders: repeating events with alerts, exported as an `.ics` file (2.1)
- [x] Home profile that tailors suggestions; lawn feeding plans for cool- and warm-season grass; "same dates every time" schedules (2.2)
- [x] Supplies with spares and an *Order ahead* reminder; home info (models, warranties, manuals, paint colors); costs per completion with yearly totals (2.2)
- [x] Lawn plan timed by ZIP code (offline USDA hardiness zones); order reminders in the calendar; "moved since you added it to your calendar" banner with one-tap update (2.3)
- [x] Backup reminder and new-version banner; editable history; Home info photos; search and By area view; checklists; Your year; seasonal Spring/Fall checklists (2.4)

## Next

1. **Sharing with the household.** Two adults working from the same list, probably reusing the existing `hpp_*` Supabase tables. Conflicts must never be resolved silently.
2. **Backup to iCloud/Google Drive** with one tap (share sheet), so backups don't sit in Downloads.

## Later, only if needed

- Lightweight projects: one-off jobs with a checklist and a due date
- Usage-based jobs (hours or miles)
- Live calendar feed or push notifications (needs a small server)
- Receipt photos on completions

## Not planned

Accounts that are required to use the app, ads or tracking, AI-generated advice or prices, automatic purchases.
