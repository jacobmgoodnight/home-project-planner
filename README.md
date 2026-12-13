# Home Project Planner

**A simple home maintenance app: it remembers the recurring jobs that keep your home running and tells you what's due.**

[Open the app](https://jacobmgoodnight.github.io/home-project-planner/) · [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md) · [Data model](docs/DATA_MODEL.md) · [Testing checklist](docs/QA.md)

Version 2 is a ground-up rebuild of the original planner. The original tried to do everything at once (projects, budgets, equipment, sync) and was hard to use day to day. Version 2 starts with the part you use most, recurring maintenance, and keeps it to one screen.

## How it works

1. **Tell it what your home has**: lawn (and grass type), gutters, garage door opener, fireplace, pool, sump pump, water softener, septic tank, well water. That decides which jobs are suggested.
2. **Pick your jobs.** *Replace HVAC air filter (every month)* and *Replace fridge water filter (every 4 months)* are always checked, as is everything tied to what you said your home has. Uncheck anything you don't want, add others with one tap, and change how often each one repeats.
3. **Say when you last did each one**: *Today*, a date, or *Not sure*. If you're not sure, the job shows as due today so you can go check it. Seasonal jobs skip this and start on their next seasonal date.
4. **Tap the circle when you've done a job.** It moves to its next due date. Tap it again the same day to undo, or use *Undo* on the message that pops up.

The home screen groups jobs into **Due now** (overdue or due today), **Coming up** (next 7 days) and **Later**. Tap a job to see its details, where you can:

- **Log details**: record the date, **what it cost** and a note. Tap any **history** entry later to correct its date, cost or note.
- **Checklist**: jobs can have steps to tick off (for example *Fall prep*). The ticks reset when the job is done.
- **Snooze** (or **Change date** if it isn't due yet): push it to tomorrow, 3 days, a week, 2 weeks or a date you choose.
- See its **history**, remove an entry logged by mistake, and read a short **tip** (built-in jobs only).
- Track **what you need** (e.g. "16×25×1 MERV 8 filter") and how many spares you have. Doing the job uses one up.
- See the **home info** it's linked to, such as the furnace's model number and warranty date.
- **Edit** the name, icon, schedule, supply, linked home info, notes and a reorder link, or **delete** the job (with undo).
- **Calendar**: download this job as a repeating calendar event with an alert.

### Lawn plan

If you have a lawn, pick your grass type and the suggestions include a yearly feeding plan:

| Cool-season (fescue, bluegrass, ryegrass) | Warm-season (Bermuda, zoysia, St. Augustine, centipede) |
| --- | --- |
| Crabgrass preventer · around Mar 20 | Crabgrass preventer · around Mar 1 |
| Light spring feeding · around May 1 | Spring feeding · around Apr 20 |
| Fall feeding (the big one) · around Sep 5 | Summer feeding · around Jun 20 |
| Aerate & overseed · around Sep 15 | Last feeding · around Sep 1 |
| Winterizer · around Nov 1 | |

Both include *Service lawn mower* around Mar 1. Those are typical mid-US dates.

**Local dates:** enter your ZIP code in the home profile and the plan is timed for your area instead. The app looks up your USDA hardiness zone (e.g. 6b), estimates your average last spring and first fall frost, and sets each job relative to them. For example, crabgrass preventer goes on about 10 days before the last spring frost, and cool-season fall feeding about 7 weeks before the first fall frost. The ZIP lookup table ships with the app (about 11 KB compressed), so your ZIP code never leaves the device. Adding a ZIP later moves lawn jobs that still have their suggested dates; dates you changed yourself stay put. Zones describe winter lows, so frost dates are estimates. The tips give soil-temperature cues, and every date can be edited.

Hardiness zone data: 2023 USDA Plant Hardiness Zone Map, ZIP code data from the [PRISM Climate Group, Oregon State University](https://prism.oregonstate.edu/phzm/). `scripts/build-zone-data.py` rebuilds `src/lib/zone-data.ts` from the published files.

### Order ahead

Give a job a supply and leave its spares at 0, and an **Order ahead** card appears on the home screen 3 weeks before it's due, with **Buy** (your reorder link) and **Got it** (adds a spare). Doing the job uses up a spare, so the reminder comes back next time you're out.

### Home info, costs and your year

- **Menu → Home info**: appliances and anything else worth remembering: model, serial, warranty date, manual link, notes such as paint color codes, and up to 6 **photos** (e.g. the model/serial label). Photos are shrunk on the phone before saving. Link jobs to an entry from the job's edit form; the job's details then show it, and tapping it opens the entry.
- **Menu → Costs**: what you've logged per year, with a total and a breakdown by job.
- **Menu → Your year**: jobs done, how many were on time (within a week of due), money spent, supplies used, the busiest month and the most-done job.

### Finding things

- **Search** (magnifier in the header, from 5 jobs up) matches names, notes, supplies, areas, checklist steps and linked home info.
- **By date / By area** switches the home list between due-date sections and areas such as *Kitchen & laundry* or *Lawn*. A job's area comes from its suggestion group unless you set one in the edit form.

### Seasonal checklists

*Spring check* (around Apr 1) and *Fall prep* (around Oct 1) are yearly jobs with a checklist of 7 quick checks each. A card suggests them on the home screen from a month before until two weeks after their date; dismiss it and it won't come back that year. They're also in Suggestions.

### Scheduling rules

- Next due = most recent completion + the repeat interval. Months are calendar months: Jan 31 + 1 month is Feb 28 (or 29).
- A snoozed or manually changed date overrides that until the job is next completed.
- Logging an *older* completion never moves a snoozed date.
- **Same dates every time** (seasonal jobs, set in the edit form): the job keeps its calendar dates. A completion counts for the nearest scheduled date, so feeding the lawn on Apr 20 for an Apr 1 date is still next due Apr 1 next year.
- A job with no history and no chosen date is due today.

## Calendar reminders

**Menu → Add to calendar** turns jobs into repeating all-day events in your phone's or computer's calendar. Each event starts on the job's next due date and has an alert at **9 AM on the day** or **6 PM the day before**. You get reminders even when the app is closed. Each job's details also have a **Calendar** button for adding just that one.

- **Order reminders:** with *Remind me to order supplies* on, jobs that have a supply get a second repeating event, "📦 Order 16×25×1 filter", a week before each due date.
- **Keeping it in step:** your calendar doesn't know when you mark a job done in the app. The app remembers what it added to this device's calendar, and when a job's next due date no longer matches (done late, snoozed, interval changed) a banner says so. **Update** re-exports just those jobs. Most calendars replace the old event, because it has the same ID; if you see a duplicate, delete the older one.
- Google Calendar ignores alerts in imported files and uses its own default notifications.

## Your data

- Everything is stored **on this device only**, in the browser's IndexedDB. Nothing is sent anywhere, and there's no account or tracking. Version 2 doesn't read the original app's data.
- Use **Menu → Back up to a file** now and then, and before switching phones. A backup includes jobs, history, costs, home info (with photos) and your home profile. The home screen reminds you a week after you start, then whenever your last backup on this device is a month old (*Later* snoozes it for a week). **Restore from a file** replaces everything on this device after asking you to confirm, and can be undone right after.
- **iPhone:** add the app to your Home Screen (Share → Add to Home Screen). Safari may clear stored data for websites you haven't visited recently. Home Screen apps are counted separately, so their data stays as long as you keep using them. The app shows a dismissible tip about this.
- The app works offline once it has loaded.
- The app shares the `jacobmgoodnight.github.io` origin with other GitHub Pages apps, so scripts from those apps could read its local data. Only host trusted apps there.

## Updates

The app works offline, so an open Home Screen app keeps running the version it started with. When it comes back to the foreground it checks for a newer release and shows **A new version of the app is ready — Reload**.

## Development

Requires **Node.js 22.6+** (tests use Node's built-in TypeScript type stripping) and npm.

```bash
npm install
npm run dev      # local dev server
npm run check    # unit tests + TypeScript + production build
```

The GitHub Actions workflow (`.github/workflows/verify-deploy.yml`) runs the tests, type check and build on pull requests, and deploys to GitHub Pages on pushes to `main`.

### Project layout

| Path | What's there |
| --- | --- |
| `src/lib/` | Pure, tested logic: dates (`dates.ts`), tasks and validation (`model.ts`), scheduling and labels (`schedule.ts`), built-in suggestions and the lawn plan (`starters.ts`), order ahead (`shopping.ts`), costs (`costs.ts`), calendar export (`calendar.ts`), backup files (`backup.ts`), save queue (`saver.ts`) |
| `src/components/` | UI: task row, task details, add/edit form, suggestions picker (with home profile), order ahead, home info, costs, calendar sheet, menu, modal sheet, toast |
| `src/App.tsx` | App state, actions and screen layout |
| `src/storage.ts` | IndexedDB persistence, preferences and file downloads |
| `public/sw.js` | Offline support, limited to this app's own caches and URL scope |
| `tests/` | Unit tests (`node --test`) |
| `supabase/` | Schema used by the previous version's optional sync (still deployed, not used by version 2) |
