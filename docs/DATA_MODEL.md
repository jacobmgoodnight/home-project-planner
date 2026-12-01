# Data model — version 4

The app stores one document in IndexedDB:

| | |
| --- | --- |
| Database | `home-project-planner-v2` |
| Object store | `app` |
| Key | `data` |

The same document, plus an `exportedAt` timestamp, is what **Back up to a file** writes.

```ts
interface HomeData {
  app: 'home-project-planner'; // identifies files written by this app
  version: 4;                  // 1–3 were the original app's formats
  tasks: Task[];
}

interface Task {
  id: string;            // UUID
  name: string;          // 1–120 characters
  icon: string;          // an emoji
  every: number;         // whole number, 1–999
  unit: 'day' | 'week' | 'month' | 'year';
  notes: string;         // up to 5,000 characters
  link: string;          // '' or an http(s) URL
  history: Completion[]; // any order; the newest date is the "last done"
  dueDate?: string;      // YYYY-MM-DD: a chosen next due date (see below)
  starterId?: string;    // which built-in suggestion it came from
  createdAt: string;     // ISO timestamp
  updatedAt: string;     // ISO timestamp
}

interface Completion {
  id: string;
  date: string;  // YYYY-MM-DD, the user's local calendar date
  note?: string; // up to 1,000 characters
}
```

## Next due date

`schedule.ts#nextDueDate` decides when a task is next due:

1. If `dueDate` is set, it wins. It is set when a task is created as "Not sure" (due the day it was added), and by **Snooze** or **Change date**.
2. Otherwise, the latest completion date plus the interval. Months and years are calendar months, clamped to the end of shorter months (Aug 31 + 4 months = Dec 31, Oct 31 + 4 months = Feb 28).
3. Otherwise (no history and no `dueDate`), the task is due today.

Recording a completion **on or after the latest completion** clears `dueDate`, so the normal schedule takes over. Logging an older date leaves a snooze in place.

Dates are local calendar dates, and arithmetic runs on whole UTC days, so time zones and daylight saving changes never shift a date.

## Validation

`model.ts#parseData` checks every field and limit above, plus unique task IDs and unique completion IDs within a task. Unknown fields are dropped. A file with any invalid task is rejected as a whole, so a damaged backup can't partly replace good data. A file whose version is newer than 4 gets a "made by a newer version" message.

## Importing from the original app (versions 1–3)

`legacy.ts#convertLegacy` reads the original app's snapshot. That's either the `home-project-planner-v1` database (`snapshots` store, `main` key) on the same device, or an old JSON backup.

| Original field | Becomes |
| --- | --- |
| `title` (or `asset`) | `name` |
| `intervalMonths` | months, or years when divisible by 12 |
| `intervalDays` | weeks when divisible by 7, otherwise days (years when divisible by 365) |
| `entries[]` | `history[]`, same IDs; cost and meter reading go into the note |
| `firstDueDate` (only when there's no history) | `dueDate`; with neither, due on the import date |
| `notes`, `asset`, `modelNumber`, linked equipment make/model, `supplies[]` | `notes` |
| first `supplies[].url` | `link` |
| `templateKey` | `starterId` (where a built-in suggestion matches) and the icon |

- Routines tracked only by hours or miles are skipped, and the import screen lists them.
- Projects, equipment, photos, receipts and serial numbers aren't imported. Snapshots marked `demo: true` (the old sample workspace) are ignored.
- Routines whose ID is already present are skipped, so importing twice is harmless.
- The original database is only ever read.
