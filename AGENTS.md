# Home Project Planner — notes for contributors and coding agents

Version 2 (December 2026) replaced the original multi-tab planner with a focused home maintenance app. The original code is in git history: the last commit before the rebuild is `265f5d4` on `main`.

## Product principles

- **One screen, one main action.** The home screen lists recurring jobs grouped into *Due now / Coming up / Later*, each with a one-tap done button. Add features as sheets reached from a job or the ⋯ menu. Don't add tabs, dashboards or extra navigation without a clear need.
- **Few words.** Keep labels short and plain. No disclaimers or explanations in the main UI. Put caveats in the README.
- **Nothing is created for the user without an action.** Suggested tasks appear only in the picker. Jobs tied to a home profile answer (lawn plan, pool and so on) are pre-checked there, because the user just said they have that thing. *Replace HVAC air filter (monthly)* and *Replace fridge water filter (every 4 months)* are pre-checked on first run at the owner's request, but nothing is added until the user confirms. Never invent completions. "Not sure" means *due today*, not a made-up past date.
- **Every change is undoable or confirmed.** Done, snooze, edits, deletes, history removal and restores all show an Undo message. Delete asks first, and restoring a backup confirms before replacing tasks.

## Data and persistence

- Stored in IndexedDB database `home-project-planner-v2`, object store `app`, key `data`, as `{ app: 'home-project-planner', version: 7, tasks, items, profile? }`. `parseData` upgrades versions 4–6. See `docs/DATA_MODEL.md`.
- `src/lib/model.ts#parseData` validates every stored document and backup file. Invalid data is **rejected, never guessed at**. If stored data can't be read, the app shows a recovery screen and doesn't overwrite it unless the user chooses *Start fresh*.
- If you change the stored shape, bump `DATA_VERSION`, add a migration from the previous version and tests, and update `docs/DATA_MODEL.md` and `CHANGELOG.md`.
- If IndexedDB is unavailable (e.g. some private-browsing modes), the app still runs, keeping data in memory, and shows a permanent warning that changes won't be kept.
- `src/lib/saver.ts` serializes whole-document saves. Only the newest document counts as saved. Failures show a *Try again* banner, and closing the tab with unsaved changes triggers the browser's warning.
- Version 2 deliberately doesn't import the original app's data. The owner decided v1 data doesn't need carrying over. Leave the old `home-project-planner-v1` database alone: don't write to it or delete it.
- Home info photos are stored inside the document as compressed JPEG data URLs (`src/photos.ts`, max 1600px, ≤ 900,000 characters, 6 per item). They make backups bigger; keep the limits.
- The backup reminder (`lib/backup-reminder.ts`), seasonal card dismissals and the By date/By area choice are per-device `localStorage` prefs, not task data.
- Keep `src/lib/` free of DOM APIs and use only erasable TypeScript syntax (enforced by `erasableSyntaxOnly`), so Node can run the tests directly.

## Suggestions and lawn plan

- `src/lib/starters.ts` holds the catalog. `needs` ties a job to a profile feature; `grass` picks the cool- or warm-season lawn plan; `season` makes it a yearly job on a fixed date (`anchorDate`, from `nextMonthDay`).
- `timing` makes a lawn job relative to the zone's estimated last spring or first fall frost (`src/lib/zones.ts`). Without a ZIP code the fixed `season` date is used.
- `src/lib/zone-data.ts` is **generated** by `scripts/build-zone-data.py` from the 2023 USDA PHZM ZIP files (PRISM Climate Group, Oregon State University). Don't edit it by hand. It's loaded with a dynamic `import()` so it stays out of the main bundle. Never send the ZIP code anywhere; the lookup is offline by design.
- When the zone changes, `App.applySuggestions` moves only lawn jobs whose anchor still matches the previously suggested date.
- Frequencies and tips are household starting points, not manufacturer or agronomy rules. Keep tips short, practical and hedged ("about", "shift the date for your area").

## Updates

- `src/updates.ts` shows "A new version of the app is ready" when the service worker takes over from an older one, or when the live page's module script differs from the running one (checked on returning to the foreground, at most every 30 minutes). Ordinary releases don't change `sw.js`, so don't rely on the service worker alone.

## Calendar export

- `src/lib/calendar.ts` writes RFC 5545 `.ics` files: one all-day `VEVENT` per task, starting on its next due date (today if overdue), with an `RRULE` matching the interval and an optional `VALARM`. Lines end in CRLF and are folded at 75 octets.
- `UID` is `<task id>@home-project-planner`, so exporting a job again refers to the same event.
- With order reminders on, a task with a `supply` also gets `<task id>-order@home-project-planner`, a week before each due date.
- It's a snapshot, not a subscription. The app remembers each export per device (`localStorage` `home-project-planner:calendar-exports`) and `driftedTasks` flags jobs whose upcoming due date left the exported series, so the home screen can offer **Update**. Don't promise that calendar dates follow completions automatically; a live feed would need a server.

## Shared GitHub Pages origin

- The app is served from `jacobmgoodnight.github.io/home-project-planner/`, an origin shared with other apps.
- The service worker uses the cache prefix `hpp-home-project-planner-`. On activation it may delete only caches with that prefix and the original app's exact `home-project-planner-v1` … `v10` names. **Never delete other caches.** It only handles requests inside its own registration scope.
- Bump the `CACHE` version in `public/sw.js` when the caching logic changes. Asset URLs are content-hashed, so ordinary releases don't need a bump.
- Prefix `localStorage` keys with `home-project-planner:` (see `storage.ts#readPref`). Use them only for per-device conveniences, never for task data.

## Supabase (previous version's optional sync)

- The original app's `hpp_*` schema (`supabase/home-project-planner.sql`) is still deployed in the shared Supabase project `rwqclcpmtuebxndadkxv`. Version 2 does not use it.
- If sync comes back, the old rules still apply. **Never modify `gw_*`, `hdb_*` or other apps' tables, auth settings or redirect URLs without new approval from the owner.** Ship only the publishable key in the frontend. Protect tables with RLS and checked RPCs. Bind sync to a specific project, user and household. On conflicts, keep both copies and ask the user; never merge silently.

## Verification

- `npm run check` runs the unit tests (`node --test`), the TypeScript check and the production build. CI runs the same steps and deploys `main` to GitHub Pages. Check that both the `verify` and `deploy` jobs pass for the latest `main` commit.
- Test UI changes in a real browser at 320px, 390px and desktop widths, in light and dark mode. Check that the first-run picker, done/undo, the details sheet, calendar export and backup/restore still work.
- `docs/QA.md` lists what has been checked automatically and what still needs a real phone. Don't mark device checks as done without actually doing them.
- Keep `README.md`, `ROADMAP.md`, `CHANGELOG.md`, `docs/DATA_MODEL.md` and `docs/QA.md` current with each release.
