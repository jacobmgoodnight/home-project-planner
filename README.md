# Home Project Planner

**A simple home maintenance app: it remembers the recurring jobs that keep your home running and tells you what's due.**

[Open the app](https://jacobmgoodnight.github.io/home-project-planner/) · [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md) · [Data model](docs/DATA_MODEL.md) · [Testing checklist](docs/QA.md)

Version 2 is a ground-up rebuild of the original planner. The original tried to do everything at once (projects, budgets, equipment, sync) and was hard to use day to day. Version 2 starts with the part you use most, recurring maintenance, and keeps it to one screen.

## How it works

1. **Pick your jobs.** On first launch you get a list of common ones. *Replace HVAC air filter (every month)* and *Replace fridge water filter (every 4 months)* are already checked. Add others with one tap: smoke alarms, dishwasher filter, gutters, dryer vent and more. You can change how often each one repeats.
2. **Say when you last did each one**: *Today*, a date, or *Not sure*. If you're not sure, the job shows as due today so you can go check it.
3. **Tap the circle when you've done a job.** It moves to its next due date. Tap it again the same day to undo, or use *Undo* on the message that pops up.

The home screen groups jobs into **Due now** (overdue or due today), **Coming up** (next 7 days) and **Later**. Tap a job to see its details, where you can:

- **Done earlier**: log a past date, with an optional note such as "MERV 11, $24".
- **Snooze** (or **Change date** if it isn't due yet): push it to tomorrow, 3 days, a week, 2 weeks or a date you choose.
- See its **history**, remove an entry logged by mistake, and read a short **tip** (built-in jobs only).
- **Edit** the name, icon, repeat interval, notes (filter size, model number) and a reorder link, or **delete** the job (with undo).

### Scheduling rules

- Next due = most recent completion + the repeat interval. Months are calendar months: Jan 31 + 1 month is Feb 28 (or 29).
- A snoozed or manually changed date overrides that until the job is next completed.
- Logging an *older* completion never moves a snoozed date.
- A job with no history and no chosen date is due today.

## Coming from the previous version

The new app is served from the same address. On a device that used the old app, the first screen shows **"Found N tasks from the previous version"**. Choose **Review** and then **Bring over** to import your maintenance routines with their history, notes, part details and reorder links.

- The old data is **only read, never changed or deleted**. Projects, equipment, photos and receipts aren't in version 2 yet. They stay saved on the device, and **Menu → Download old app data** saves a complete copy as a file.
- Old JSON backups (versions 1–3) can be imported through **Menu → Restore from a file**.
- Routines tracked only by hours or miles aren't supported yet. The import screen lists any it skipped.
- Optional household sync from the old app isn't part of version 2 yet (see the [roadmap](ROADMAP.md)).

## Your data

- Everything is stored **on this device only**, in the browser's IndexedDB. Nothing is sent anywhere, and there's no account or tracking.
- Use **Menu → Back up to a file** now and then, and before switching phones. **Restore from a file** replaces this device's tasks after asking you to confirm, and can be undone right after.
- **iPhone:** add the app to your Home Screen (Share → Add to Home Screen). Safari may clear stored data for websites you haven't visited recently. Home Screen apps are counted separately, so their data stays as long as you keep using them. The app shows a dismissible tip about this.
- The app works offline once it has loaded.
- The app shares the `jacobmgoodnight.github.io` origin with other GitHub Pages apps, so scripts from those apps could read its local data. Only host trusted apps there.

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
| `src/lib/` | Pure, tested logic: dates (`dates.ts`), tasks and validation (`model.ts`), scheduling and labels (`schedule.ts`), built-in suggestions (`starters.ts`), import from the old app (`legacy.ts`), backup files (`backup.ts`), save queue (`saver.ts`) |
| `src/components/` | UI: task row, task details, add/edit form, suggestions picker, menu, import sheet, modal sheet, toast |
| `src/App.tsx` | App state, actions and screen layout |
| `src/storage.ts` | IndexedDB persistence and read-only access to the old app's database |
| `public/sw.js` | Offline support, limited to this app's own caches and URL scope |
| `tests/` | Unit tests (`node --test`) |
| `supabase/` | Schema used by the previous version's optional sync (still deployed, not used by version 2) |
