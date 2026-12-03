/**
 * Calendar export (iCalendar / .ics). Each task becomes an all-day event on its next due
 * date that repeats on the task's interval, with an optional alert. It is a snapshot:
 * the calendar doesn't learn about completions made in the app afterwards.
 */
import { addDays } from './dates.ts';
import type { Task, Unit } from './model.ts';
import { daysBetween } from './dates.ts';
import { frequencyLabel, nextDueDate, occurrence } from './schedule.ts';

export type ReminderTime = 'morning' | 'evening-before' | 'none';

export const REMINDER_OPTIONS: ReadonlyArray<{ value: ReminderTime; label: string }> = [
  { value: 'morning', label: '9 AM on the day' },
  { value: 'evening-before', label: '6 PM the day before' },
  { value: 'none', label: 'No alert' },
];

/** Alert offsets from the start (midnight) of an all-day event. */
const TRIGGERS: Record<ReminderTime, string | null> = { morning: 'PT9H', 'evening-before': '-PT6H', none: null };

const FREQ: Record<Unit, string> = { day: 'DAILY', week: 'WEEKLY', month: 'MONTHLY', year: 'YEARLY' };

/** Order reminders come this many days before the job. */
export const ORDER_LEAD_DAYS = 7;

export interface CalendarOptions {
  reminder: ReminderTime;
  /** Also add an "order supplies" event a week before jobs that have a supply. */
  orderReminders?: boolean;
  /** Link back to the app, shown in each event. */
  appUrl?: string;
  now?: Date;
}

/** Escapes TEXT values (RFC 5545 §3.3.11). */
export function escapeText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Folds a content line to at most 75 octets, never splitting a character (RFC 5545 §3.1). */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = '';
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    const limit = parts.length === 0 ? 75 : 74; // continuation lines start with a space
    if (bytes + size > limit) {
      parts.push(current);
      current = '';
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const compactDate = (date: string) => date.replace(/-/g, '');
const stamp = (now: Date) => now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

function isLastDayOfMonth(date: string): boolean {
  return addDays(date, 1).slice(8) === '01';
}

export function recurrenceRule(task: Pick<Task, 'every' | 'unit'>, start: string): string {
  const parts = [`FREQ=${FREQ[task.unit]}`];
  if (task.every > 1) parts.push(`INTERVAL=${task.every}`);
  // The app clamps month-end dates (Jan 31 → Feb 28); a plain rule would skip short months.
  if ((task.unit === 'month' || task.unit === 'year') && Number(start.slice(8)) > 28 && isLastDayOfMonth(start)) {
    if (task.unit === 'year') parts.push(`BYMONTH=${Number(start.slice(5, 7))}`);
    parts.push('BYMONTHDAY=-1');
  }
  return parts.join(';');
}

/** First calendar date for a task: its next due date, or today when it's overdue. */
export function eventStart(task: Task, today: string): string {
  const due = nextDueDate(task, today);
  return due < today ? today : due;
}

function alarmLines(summary: string, reminder: ReminderTime): string[] {
  const trigger = TRIGGERS[reminder];
  return trigger
    ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(summary)}`, `TRIGGER;RELATED=START:${trigger}`, 'END:VALARM']
    : [];
}

/** Revision number so calendars that honour it treat a re-export as an update. */
const sequence = (now: Date) => Math.floor(now.getTime() / 60_000) % 2_000_000_000;

/** A repeating "order supplies" event a week before each due date (from the next cycle if that's already past). */
export function orderEventLines(task: Task, today: string, options: CalendarOptions): string[] {
  if (!task.supply) return [];
  const start = eventStart(task, today);
  let orderStart = addDays(start, -ORDER_LEAD_DAYS);
  if (orderStart < today) orderStart = addDays(occurrence(start, task.every, task.unit, 1), -ORDER_LEAD_DAYS);
  const summary = `📦 Order ${task.supply}`;
  const now = options.now ?? new Date();
  return [
    'BEGIN:VEVENT',
    `UID:${task.id}-order@home-project-planner`,
    `DTSTAMP:${stamp(now)}`,
    `SEQUENCE:${sequence(now)}`,
    `DTSTART;VALUE=DATE:${compactDate(orderStart)}`,
    `DTEND;VALUE=DATE:${compactDate(addDays(orderStart, 1))}`,
    `RRULE:${recurrenceRule(task, orderStart)}`,
    `SUMMARY:${escapeText(summary)}`,
    `DESCRIPTION:${escapeText(`For “${task.name}”, due about a week later. Skip it if you already have a spare.`)}`,
    'TRANSP:TRANSPARENT',
    ...alarmLines(summary, options.reminder),
    'END:VEVENT',
  ];
}

export function eventLines(task: Task, today: string, options: CalendarOptions): string[] {
  const start = eventStart(task, today);
  const now = options.now ?? new Date();
  const summary = `${task.icon} ${task.name}`.trim();
  const description = [
    frequencyLabel(task.every, task.unit) + '.',
    task.notes,
    task.link,
    options.appUrl ? `Mark it done in Home Planner: ${options.appUrl}` : 'Mark it done in Home Planner.',
  ]
    .filter(Boolean)
    .join('\n\n');
  const lines = [
    'BEGIN:VEVENT',
    `UID:${task.id}@home-project-planner`,
    `DTSTAMP:${stamp(now)}`,
    `SEQUENCE:${sequence(now)}`,
    `DTSTART;VALUE=DATE:${compactDate(start)}`,
    `DTEND;VALUE=DATE:${compactDate(addDays(start, 1))}`,
    `RRULE:${recurrenceRule(task, start)}`,
    `SUMMARY:${escapeText(summary)}`,
    `DESCRIPTION:${escapeText(description)}`,
    'TRANSP:TRANSPARENT',
  ];
  if (options.appUrl) lines.push(`URL:${options.appUrl}`);
  lines.push(...alarmLines(summary, options.reminder), 'END:VEVENT');
  if (options.orderReminders) lines.push(...orderEventLines(task, today, options));
  return lines;
}

export function calendarFile(tasks: readonly Task[], today: string, options: CalendarOptions): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Home Project Planner//Home Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Home maintenance',
    ...tasks.flatMap((task) => eventLines(task, today, options)),
    'END:VCALENDAR',
  ];
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

export function calendarFileName(tasks: readonly Pick<Task, 'name'>[]): string {
  if (tasks.length === 1) {
    const slug = tasks[0].name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
    return `${slug || 'task'}.ics`;
  }
  return 'home-maintenance.ics';
}

// ---------------------------------------------------------------------------
// Keeping the calendar in step. Each export is remembered per device; when a job's
// next due date no longer lands on the exported repeating series (done late, snoozed,
// interval changed), the app can suggest adding it again.

export interface ExportRecord {
  start: string;
  every: number;
  unit: Unit;
}

export function exportRecord(task: Task, today: string): ExportRecord {
  return { start: eventStart(task, today), every: task.every, unit: task.unit };
}

/** Whether a date is one of the series' dates. */
export function isOnSeries(record: ExportRecord, date: string): boolean {
  if (date < record.start) return false;
  const approx = { day: 1, week: 7, month: 30.44, year: 365.25 }[record.unit] * record.every;
  const estimate = Math.round(daysBetween(record.start, date) / approx);
  return [estimate - 1, estimate, estimate + 1].some((k) => k >= 0 && occurrence(record.start, record.every, record.unit, k) === date);
}

/** Exported jobs whose upcoming due date isn't in the calendar any more. Overdue jobs don't count. */
export function driftedTasks(tasks: readonly Task[], records: Readonly<Record<string, ExportRecord>>, today: string): Task[] {
  return tasks.filter((task) => {
    const record = records[task.id];
    if (!record) return false;
    const due = nextDueDate(task, today);
    if (due < today) return false;
    return record.every !== task.every || record.unit !== task.unit || !isOnSeries(record, due);
  });
}

/** Reads remembered exports, dropping anything malformed. */
export function parseExportRecords(text: string | null): Record<string, ExportRecord> {
  const records: Record<string, ExportRecord> = {};
  if (!text) return records;
  try {
    const raw: unknown = JSON.parse(text);
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return records;
    for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
      const v = value as Partial<ExportRecord> | null;
      if (v && typeof v.start === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.start) && Number.isInteger(v.every) && (v.every as number) >= 1 && ['day', 'week', 'month', 'year'].includes(v.unit as string)) {
        records[id] = { start: v.start, every: v.every as number, unit: v.unit as Unit };
      }
    }
  } catch {
    // Ignore unreadable preferences.
  }
  return records;
}
