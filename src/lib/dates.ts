/**
 * Calendar dates are plain `YYYY-MM-DD` strings in the user's local time zone.
 * Arithmetic happens on whole UTC days so daylight-saving changes never shift a date.
 */

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

function parts(date: string): [number, number, number] | null {
  const match = DATE_PATTERN.exec(date);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900 || year > 2999) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return [year, month, day];
}

/** True for real calendar dates such as `2026-02-28` (rejects `2026-02-30`). */
export function isDateString(value: unknown): value is string {
  return typeof value === 'string' && parts(value) !== null;
}

function utcDays(date: string): number {
  const p = parts(date);
  if (!p) throw new RangeError(`Invalid date: ${date}`);
  return Date.UTC(p[0], p[1] - 1, p[2]) / DAY_MS;
}

function fromUtcDays(days: number): string {
  return new Date(days * DAY_MS).toISOString().slice(0, 10);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** The local calendar date of `now`. */
export function todayString(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  return utcDays(to) - utcDays(from);
}

export function addDays(date: string, days: number): string {
  return fromUtcDays(utcDays(date) + days);
}

/** Adds calendar months, clamping to the end of shorter months (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(date: string, months: number): string {
  const p = parts(date);
  if (!p) throw new RangeError(`Invalid date: ${date}`);
  const [year, month, day] = p;
  const first = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(day, lastDay));
  return first.toISOString().slice(0, 10);
}

function asUtcDate(date: string): Date {
  return new Date(utcDays(date) * DAY_MS);
}

/**
 * Short human date: "Mon, Dec 1" style, adding the year when the date is not within
 * roughly the next/previous ten months so it can never be ambiguous.
 */
export function formatDate(date: string, today: string, locale?: string, withWeekday = false): string {
  const distance = Math.abs(daysBetween(today, date));
  const options: Intl.DateTimeFormatOptions = { timeZone: 'UTC', month: 'short', day: 'numeric' };
  if (withWeekday) options.weekday = 'short';
  if (distance > 300) options.year = 'numeric';
  return new Intl.DateTimeFormat(locale, options).format(asUtcDate(date));
}

/** Month and day only, for yearly dates: "Mar 20". */
export function formatMonthDay(date: string, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(asUtcDate(date));
}

/** Long form for headings: "Tuesday, December 1". */
export function formatLongDate(date: string, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }).format(asUtcDate(date));
}
