# Data model — version 7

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
  version: 7;                  // 4–6 are upgraded on load; 1–3 were the original app's formats
  tasks: Task[];
  items: HomeItem[];
  profile?: HomeProfile;
}

interface Task {
  id: string;            // UUID
  name: string;          // 1–120 characters
  icon: string;          // an emoji
  every: number;         // whole number, 1–999
  unit: 'day' | 'week' | 'month' | 'year';
  notes: string;         // up to 5,000 characters
  link: string;          // '' or an http(s) URL (e.g. where to reorder)
  history: Completion[]; // any order; the newest date is the "last done"
  dueDate?: string;      // YYYY-MM-DD: a chosen next due date (see below)
  anchorDate?: string;   // YYYY-MM-DD: fixed schedule ("same dates every time") starting here
  supply?: string;       // what to buy, up to 200 characters
  spares?: number;       // 0–999 on hand; undefined = not tracked
  itemId?: string;       // linked HomeItem
  area?: string;         // e.g. "Kitchen & laundry"; default: the suggestion's group, else "Other"
  steps?: Step[];        // checklist, up to 40 { id, text } (text up to 200 characters)
  stepsDone?: string[];  // step IDs ticked this round; cleared by a completion at least as recent as the last
  starterId?: string;    // which built-in suggestion it came from
  createdAt: string;     // ISO timestamp
  updatedAt: string;     // ISO timestamp
}

interface Completion {
  id: string;
  date: string;       // YYYY-MM-DD, the user's local calendar date
  note?: string;      // up to 1,000 characters
  costCents?: number; // whole cents, 1 – 100,000,000
}

interface HomeItem {
  id: string;
  name: string;
  icon: string;
  model: string;           // up to 200 characters
  serial: string;          // up to 200 characters
  warrantyUntil?: string;  // YYYY-MM-DD
  link: string;            // manual or product page
  notes: string;           // e.g. paint color codes
  photos?: Photo[];        // up to 6: { id, dataUrl: data:image/jpeg|png|webp;base64,… (≤ 900,000 characters), date }
  createdAt: string;
  updatedAt: string;
}

interface HomeProfile {
  features: ('lawn' | 'gutters' | 'garage' | 'fireplace' | 'pool' | 'sump' | 'softener' | 'septic' | 'well')[];
  grass?: 'cool' | 'warm';
  zip?: string;   // 5 digits; stays on this device
  zone?: string;  // USDA hardiness zone looked up from the ZIP, e.g. "6b"
}
```

## Next due date

`schedule.ts#nextDueDate` decides when a task is next due:

1. If `dueDate` is set, it wins. It is set when a task is created as "Not sure" (due the day it was added), and by **Snooze** or **Change date**.
2. With `anchorDate` (a fixed schedule), the scheduled dates are `anchorDate` plus whole intervals. The latest completion counts for the scheduled date nearest to it, and the task is due on the following one. With no history, it's due on `anchorDate`.
3. Otherwise, the latest completion date plus the interval. Months and years are calendar months, clamped to the end of shorter months (Aug 31 + 4 months = Dec 31, Oct 31 + 4 months = Feb 28).
4. Otherwise (no history and no dates), the task is due today.

Recording a completion **on or after the latest completion** clears `dueDate`, so the normal schedule takes over. Logging an older date leaves a snooze in place.

Dates are local calendar dates, and arithmetic runs on whole UTC days, so time zones and daylight saving changes never shift a date.

Completing a task with tracked `spares` uses up one (never below 0).

## Order ahead

`shopping.ts#shoppingList` lists tasks that have a `supply`, have no spares on hand (0 or untracked), and are due within 21 days.

## History edits and year review

`updateCompletion` corrects a logged completion's date, note or cost; the schedule always follows from the history, so a corrected date moves the next due date.

`review.ts#yearReview` counts a year's completions, distinct jobs, spending and completions of jobs with a supply. A completion is *on time* when it is no more than 7 days after the date it was due, judged from the completion before it (or from the fixed schedule). A job's first completion isn't judged.

## Validation

`model.ts#parseData` checks every field and limit above, plus unique task, item and completion IDs. A task linked to an item that doesn't exist loses the link instead of failing. Unknown fields are dropped. A file with any invalid task is rejected as a whole, so a damaged backup can't partly replace good data. Version 4 documents are upgraded (no items or profile), as are version 5 (no ZIP or zone) and version 6 (no areas, steps or photos). A file whose version is newer than 7 gets a "made by a newer version" message.

## Calendar export

**Add to calendar** writes an iCalendar (`.ics`) file. It isn't stored. Each task becomes:

| Property | Value |
| --- | --- |
| `UID` | `<task id>@home-project-planner` |
| `DTSTART` / `DTEND` | all-day, on the next due date (today if overdue) |
| `RRULE` | `FREQ=DAILY/WEEKLY/MONTHLY/YEARLY` plus `INTERVAL`; `BYMONTHDAY=-1` when a monthly or yearly job falls on the last day of a month past the 28th |
| `SUMMARY` | icon and name |
| `DESCRIPTION` | frequency, notes, link and a link back to the app |
| `VALARM` | 9 AM on the day (`PT9H`), 6 PM the day before (`-PT6H`), or none |

With order reminders on, each task with a `supply` also gets an event with `UID` `<task id>-order@home-project-planner`, a week before each due date (from the next cycle if that week has already started). Every event carries a `SEQUENCE` taken from the export time, so calendars that honour it treat a re-export as an update.

Per-device preferences in `localStorage` (not task data, not in backups):

| Key (prefixed `home-project-planner:`) | Holds |
| --- | --- |
| `calendar-reminder` | chosen alert time |
| `calendar-order-reminders` | `'1'` / `'0'` |
| `calendar-exports` | per task: the exported series `{ start, every, unit }`, used to spot jobs whose next due date no longer matches the calendar |
| `last-backup` / `backup-snoozed-until` | when this device last made a backup, and the *Later* snooze |
| `seasonal-dismissed` | seasonal checklist cards dismissed, as `<starter id>:<year>` |
| `group-by` | `'due'` or `'area'` for the home list |
| `calendar-drift-dismissed` | the dismissed "moved" banner, so it only returns when something else moves |

## Hardiness zones

`src/lib/zone-data.ts` (generated by `scripts/build-zone-data.py`) maps each ZIP code in the 2023 USDA Plant Hardiness Zone Map (PRISM Climate Group, Oregon State University) to its zone. The table holds runs of consecutive covered ZIPs with the same zone, plus the 3-digit prefixes that have any data. ZIPs not in the source take the zone of the nearest lower covered ZIP in a covered prefix; uncovered prefixes have no zone. `zones.ts#frostDates` turns a zone into estimated average frost dates, and lawn jobs' `timing` sets their date relative to those.
