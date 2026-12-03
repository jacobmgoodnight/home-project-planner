/**
 * Calendar export (iCalendar / .ics). Each task becomes an all-day event on its next due
 * date that repeats on the task's interval, with an optional alert. It is a snapshot:
 * the calendar doesn't learn about completions made in the app afterwards.
 */
import { addDays } from './dates.ts';
import type { Task, Unit } from './model.ts';
import { frequencyLabel, nextDueDate } from './schedule.ts';

export type ReminderTime = 'morning' | 'evening-before' | 'none';

export const REMINDER_OPTIONS: ReadonlyArray<{ value: ReminderTime; label: string }> = [
  { value: 'morning', label: '9 AM on the day' },
  { value: 'evening-before', label: '6 PM the day before' },
  { value: 'none', label: 'No alert' },
];

/** Alert offsets from the start (midnight) of an all-day event. */
const TRIGGERS: Record<ReminderTime, string | null> = { morning: 'PT9H', 'evening-before': '-PT6H', none: null };

const FREQ: Record<Unit, string> = { day: 'DAILY', week: 'WEEKLY', month: 'MONTHLY', year: 'YEARLY' };

export interface CalendarOptions {
  reminder: ReminderTime;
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

export function eventLines(task: Task, today: string, options: CalendarOptions): string[] {
  const due = nextDueDate(task, today);
  const start = due < today ? today : due;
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
    `DTSTAMP:${stamp(options.now ?? new Date())}`,
    `DTSTART;VALUE=DATE:${compactDate(start)}`,
    `DTEND;VALUE=DATE:${compactDate(addDays(start, 1))}`,
    `RRULE:${recurrenceRule(task, start)}`,
    `SUMMARY:${escapeText(summary)}`,
    `DESCRIPTION:${escapeText(description)}`,
    'TRANSP:TRANSPARENT',
  ];
  if (options.appUrl) lines.push(`URL:${options.appUrl}`);
  const trigger = TRIGGERS[options.reminder];
  if (trigger) {
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(summary)}`, `TRIGGER;RELATED=START:${trigger}`, 'END:VALARM');
  }
  lines.push('END:VEVENT');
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
