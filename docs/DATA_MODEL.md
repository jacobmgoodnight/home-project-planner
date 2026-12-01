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

The chosen alert time is remembered per device in `localStorage` (`home-project-planner:calendar-reminder`).
