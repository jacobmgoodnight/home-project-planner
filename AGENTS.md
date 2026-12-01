# Home Project Planner — notes for contributors and coding agents

Version 2 (December 2026) replaced the original multi-tab planner with a focused home maintenance app. The original code is in git history: the last commit before the rebuild is `265f5d4` on `main`.

## Product principles

- **One screen, one main action.** The home screen lists recurring jobs grouped into *Due now / Coming up / Later*, each with a one-tap done button. Add features as sheets reached from a job or the ⋯ menu. Don't add tabs, dashboards or extra navigation without a clear need.
- **Few words.** Keep labels short and plain. No disclaimers or explanations in the main UI. Put caveats in the README.
- **Nothing is created for the user without an action.** Suggested tasks appear only in the picker. *Replace HVAC air filter (monthly)* and *Replace fridge water filter (every 4 months)* are pre-checked on first run at the owner's request, but nothing is added until the user confirms. Never invent completions. "Not sure" means *due today*, not a made-up past date.
- **Every change is undoable or confirmed.** Done, snooze, edits, deletes, history removal, restores and imports all show an Undo message. Delete asks first, and restoring a backup confirms before replacing tasks.

## Data and persistence

- Stored in IndexedDB database `home-project-planner-v2`, object store `app`, key `data`, as `{ app: 'home-project-planner', version: 4, tasks }`. See `docs/DATA_MODEL.md`.
- `src/lib/model.ts#parseData` validates every stored document and backup file. Invalid data is **rejected, never guessed at**. If stored data can't be read, the app shows a recovery screen and doesn't overwrite it unless the user chooses *Start fresh*.
- If you change the stored shape, bump `DATA_VERSION`, add a migration from the previous version and tests, and update `docs/DATA_MODEL.md` and `CHANGELOG.md`.
- If IndexedDB is unavailable (e.g. some private-browsing modes), the app still runs, keeping data in memory, and shows a permanent warning that changes won't be kept.
- `src/lib/saver.ts` serializes whole-document saves. Only the newest document counts as saved. Failures show a *Try again* banner, and closing the tab with unsaved changes triggers the browser's warning.
- **The original app's database (`home-project-planner-v1`, store `snapshots`, key `main`) is read-only.** Never write to it or delete it, and never create it. `storage.ts#readLegacySnapshot` checks `indexedDB.databases()` first and aborts the upgrade transaction if the database doesn't exist. Importing old data (`src/lib/legacy.ts`) only adds tasks whose IDs aren't already present.
- Keep `src/lib/` free of DOM APIs and use only erasable TypeScript syntax (enforced by `erasableSyntaxOnly`), so Node can run the tests directly.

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
- Test UI changes in a real browser at 320px, 390px and desktop widths, in light and dark mode. Check that the first-run picker, done/undo, the details sheet, backup/restore and the old-data import still work.
- `docs/QA.md` lists what has been checked automatically and what still needs a real phone. Don't mark device checks as done without actually doing them.
- Keep `README.md`, `ROADMAP.md`, `CHANGELOG.md`, `docs/DATA_MODEL.md` and `docs/QA.md` current with each release.
