/**
 * ZIP code → USDA hardiness zone → rough frost dates, used to time the lawn plan.
 * Zones measure winter lows, not frost dates, so the dates are estimates ("about"),
 * and every lawn job's date can still be edited.
 */
import { addDays } from './dates.ts';

export interface ZoneTable {
  ZONE_RUNS: string;
  COVERED_PREFIXES: string;
}

interface Decoded {
  starts: number[];
  zones: number[];
}

const cache = new WeakMap<ZoneTable, Decoded>();

function decode(table: ZoneTable): Decoded {
  const cached = cache.get(table);
  if (cached) return cached;
  const starts: number[] = [];
  const zones: number[] = [];
  let position = 0;
  for (const match of table.ZONE_RUNS.matchAll(/(\d+)([a-z])/g)) {
    position += Number(match[1]);
    starts.push(position);
    zones.push(match[2].charCodeAt(0) - 97);
  }
  const decoded = { starts, zones };
  cache.set(table, decoded);
  return decoded;
}

export const isZip = (value: string) => /^\d{5}$/.test(value);
export const isZone = (value: unknown): value is string => typeof value === 'string' && /^(1[0-3]|[1-9])[ab]$/.test(value);

/** "6b" for a ZIP code in the table, or null when the area isn't covered. */
export function lookupZone(zip: string, table: ZoneTable): string | null {
  if (!isZip(zip) || table.COVERED_PREFIXES[Number(zip.slice(0, 3))] !== '1') return null;
  const { starts, zones } = decode(table);
  const target = Number(zip);
  let low = 0;
  let high = starts.length - 1;
  let found = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (starts[mid] <= target) {
      found = mid;
      low = mid + 1;
    } else high = mid - 1;
  }
  if (found < 0) return null;
  const index = zones[found];
  return `${Math.floor(index / 2) + 1}${index % 2 ? 'b' : 'a'}`;
}

/** Loads the ~30 KB table on first use, so it stays out of the main bundle. */
export async function zoneForZip(zip: string): Promise<string | null> {
  const table = await import('./zone-data.ts');
  return lookupZone(zip, table);
}

export interface MonthDay {
  month: number;
  day: number;
}

/**
 * Typical average last spring and first fall frost for the middle of each zone,
 * from widely published zone frost-date tables. Colder "a" halves shift spring later
 * and fall earlier by a few days; warmer "b" halves the other way.
 */
const FROST: Record<number, { spring: MonthDay; fall: MonthDay }> = {
  3: { spring: { month: 5, day: 16 }, fall: { month: 9, day: 19 } },
  4: { spring: { month: 5, day: 3 }, fall: { month: 9, day: 29 } },
  5: { spring: { month: 4, day: 18 }, fall: { month: 10, day: 17 } },
  6: { spring: { month: 4, day: 11 }, fall: { month: 10, day: 24 } },
  7: { spring: { month: 3, day: 28 }, fall: { month: 11, day: 6 } },
  8: { spring: { month: 3, day: 20 }, fall: { month: 11, day: 17 } },
  9: { spring: { month: 2, day: 17 }, fall: { month: 12, day: 4 } },
  10: { spring: { month: 1, day: 30 }, fall: { month: 12, day: 15 } },
};

const REFERENCE_YEAR = 2025; // not a leap year, so month/day arithmetic is stable
const toDate = ({ month, day }: MonthDay) => `${REFERENCE_YEAR}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
const toMonthDay = (date: string): MonthDay => ({ month: Number(date.slice(5, 7)), day: Number(date.slice(8, 10)) });

/** Estimated average frost dates for a zone; zones 1–2 use zone 3, frost-free zones 11–13 use zone 10. */
export function frostDates(zone: string): { spring: MonthDay; fall: MonthDay } {
  const number = Math.min(10, Math.max(3, Number.parseInt(zone, 10)));
  const shift = zone.endsWith('a') ? 4 : -4;
  const base = FROST[number];
  return {
    spring: toMonthDay(addDays(toDate(base.spring), shift)),
    fall: toMonthDay(addDays(toDate(base.fall), -shift)),
  };
}

/** A date relative to the spring or fall frost, e.g. 10 days before the last spring frost. */
export interface FrostTiming {
  from: 'spring' | 'fall';
  days: number;
}

export function dateForZone(timing: FrostTiming, zone: string): MonthDay {
  const frost = frostDates(zone)[timing.from];
  const date = addDays(toDate(frost), timing.days);
  // Keep the result within the reference year (e.g. very early springs in zone 10).
  return toMonthDay(date.startsWith(`${REFERENCE_YEAR}-`) ? date : date < `${REFERENCE_YEAR}` ? `${REFERENCE_YEAR}-01-01` : `${REFERENCE_YEAR}-12-31`);
}
