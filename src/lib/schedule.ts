import { addDays, addMonths, daysBetween, formatDate } from './dates.ts';
import { lastDoneDate } from './model.ts';
import type { Task, Unit } from './model.ts';

export function addInterval(date: string, every: number, unit: Unit): string {
  switch (unit) {
    case 'day':
      return addDays(date, every);
    case 'week':
      return addDays(date, every * 7);
    case 'month':
      return addMonths(date, every);
    case 'year':
      return addMonths(date, every * 12);
  }
}

/** The k-th scheduled date of a fixed schedule (k may be negative). Months never drift. */
export function occurrence(anchor: string, every: number, unit: Unit, k: number): string {
  switch (unit) {
    case 'day':
      return addDays(anchor, k * every);
    case 'week':
      return addDays(anchor, k * every * 7);
    case 'month':
      return addMonths(anchor, k * every);
    case 'year':
      return addMonths(anchor, k * every * 12);
  }
}

const APPROX_DAYS: Record<Unit, number> = { day: 1, week: 7, month: 30.44, year: 365.25 };

/**
 * Next due date on a fixed schedule: the completion counts for the scheduled date
 * nearest to it, and the task is next due on the following scheduled date. So a lawn
 * feeding planned for Apr 1 and done Apr 20 is still next due on Apr 1 next year.
 */
export function nextFixedDate(anchor: string, every: number, unit: Unit, lastDone: string | null): string {
  if (!lastDone) return anchor;
  const estimate = Math.round(daysBetween(anchor, lastDone) / (APPROX_DAYS[unit] * every));
  let best = estimate;
  let bestDistance = Infinity;
  for (const k of [estimate - 1, estimate, estimate + 1]) {
    const distance = Math.abs(daysBetween(occurrence(anchor, every, unit, k), lastDone));
    if (distance < bestDistance) {
      best = k;
      bestDistance = distance;
    }
  }
  return occurrence(anchor, every, unit, Math.max(best + 1, 0));
}

/**
 * When the task is next due:
 * a pinned due date if there is one; on a fixed schedule, the next scheduled date after
 * the last completion; otherwise the last completion plus the interval.
 * A task with no history and no dates (e.g. its only entry was removed) is due today.
 */
export function nextDueDate(task: Task, today: string): string {
  if (task.dueDate) return task.dueDate;
  const last = lastDoneDate(task);
  if (task.anchorDate) return nextFixedDate(task.anchorDate, task.every, task.unit, last);
  return last ? addInterval(last, task.every, task.unit) : today;
}

/** The next time a month/day comes round, on or after today (clamped to short months, e.g. Feb 29 → Feb 28). */
export function nextMonthDay(month: number, day: number, today: string): string {
  const year = Number(today.slice(0, 4));
  for (const y of [year, year + 1]) {
    const first = `${y}-${String(month).padStart(2, '0')}-01`;
    const length = daysBetween(first, addMonths(first, 1));
    const date = addDays(first, Math.min(day, length) - 1);
    if (date >= today) return date;
  }
  return today;
}

/** "now" = overdue or due today, "soon" = within SOON_DAYS, "later" = after that. */
export type Bucket = 'now' | 'soon' | 'later';
export const SOON_DAYS = 7;

export interface TaskView {
  task: Task;
  due: string;
  /** Days until due; negative when overdue. */
  days: number;
  last: string | null;
  bucket: Bucket;
}

export function viewTask(task: Task, today: string): TaskView {
  const due = nextDueDate(task, today);
  const days = daysBetween(today, due);
  const bucket: Bucket = days <= 0 ? 'now' : days <= SOON_DAYS ? 'soon' : 'later';
  return { task, due, days, last: lastDoneDate(task), bucket };
}

export function groupTasks(tasks: Task[], today: string): Record<Bucket, TaskView[]> {
  const groups: Record<Bucket, TaskView[]> = { now: [], soon: [], later: [] };
  const views = tasks.map((task) => viewTask(task, today));
  views.sort((a, b) => a.days - b.days || a.task.name.localeCompare(b.task.name));
  for (const view of views) groups[view.bucket].push(view);
  return groups;
}

const UNIT_NAMES: Record<Unit, [string, string]> = {
  day: ['day', 'days'],
  week: ['week', 'weeks'],
  month: ['month', 'months'],
  year: ['year', 'years'],
};

/** "Every month", "Every 4 months". */
export function frequencyLabel(every: number, unit: Unit): string {
  return every === 1 ? `Every ${UNIT_NAMES[unit][0]}` : `Every ${every} ${UNIT_NAMES[unit][1]}`;
}

/** Common choices offered as one-tap options. */
export const FREQUENCY_PRESETS: ReadonlyArray<{ every: number; unit: Unit }> = [
  { every: 1, unit: 'week' },
  { every: 2, unit: 'week' },
  { every: 1, unit: 'month' },
  { every: 2, unit: 'month' },
  { every: 3, unit: 'month' },
  { every: 4, unit: 'month' },
  { every: 6, unit: 'month' },
  { every: 1, unit: 'year' },
  { every: 2, unit: 'year' },
  { every: 3, unit: 'year' },
];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** A rough, friendly length of time: "3 days", "2 weeks", "5 months", "1 year". */
export function spanLabel(days: number): string {
  const n = Math.abs(days);
  if (n < 14) return plural(n, 'day');
  if (n < 60) return plural(Math.floor(n / 7), 'week');
  if (n < 365) return plural(Math.round(n / 30.44), 'month');
  return plural(Math.floor(n / 365), 'year');
}

/** Status shown on a task: "3 days overdue", "Due today", "In 5 days", "Due Jan 4". */
export function dueLabel(view: Pick<TaskView, 'days' | 'due'>, today: string, locale?: string): string {
  const { days, due } = view;
  if (days < 0) return `${spanLabel(days)} overdue`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  if (days < 14) return `In ${days} days`;
  return `Due ${formatDate(due, today, locale)}`;
}

/** "today", "yesterday", "3 weeks ago". */
export function agoLabel(date: string, today: string): string {
  const days = daysBetween(date, today);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${spanLabel(days)} ago`;
}

/** Relative wording for a future date: "today", "tomorrow", "in 3 weeks". */
export function untilLabel(date: string, today: string): string {
  const days = daysBetween(today, date);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days < 0) return `${spanLabel(days)} ago`;
  return `in ${spanLabel(days)}`;
}
