import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarFile, calendarFileName, escapeText, foldLine, recurrenceRule } from '../src/lib/calendar.ts';
import { createTask, setDueDate } from '../src/lib/model.ts';

const TODAY = '2026-12-01';
const now = new Date('2026-12-01T15:00:00Z');
const air = createTask({ name: 'Replace HVAC air filter', icon: '🌬️', every: 1, unit: 'month', notes: '16x25x1, MERV 8; buy 2' }, { kind: 'date', date: '2026-11-15' }, TODAY, now);
const water = createTask({ name: 'Replace fridge water filter', icon: '💧', every: 4, unit: 'month' }, { kind: 'unknown' }, TODAY, now);

const unfold = (ics: string) => ics.replace(/\r\n /g, '');

test('each task becomes a repeating all-day event on its next due date', () => {
  const ics = unfold(calendarFile([air, water], TODAY, { reminder: 'morning', appUrl: 'https://example.com/app/', now }));
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 2);
  assert.match(ics, new RegExp(`UID:${air.id}@home-project-planner`));
  assert.match(ics, /DTSTART;VALUE=DATE:20261215\r\nDTEND;VALUE=DATE:20261216\r\nRRULE:FREQ=MONTHLY\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261201\r\nDTEND;VALUE=DATE:20261202\r\nRRULE:FREQ=MONTHLY;INTERVAL=4\r\n/);
  assert.match(ics, /SUMMARY:🌬️ Replace HVAC air filter/);
  assert.match(ics, /DESCRIPTION:Every month\.\\n\\n16x25x1\\, MERV 8\; buy 2\\n\\nMark it done in Home Planner: https:\/\/example.com\/app\//);
  assert.match(ics, /TRIGGER;RELATED=START:PT9H/);
  assert.match(ics, /DTSTAMP:20261201T150000Z/);
  // No bare line feeds: every line ends with CRLF.
  assert.equal(/[^\r]\n/.test(ics), false);
});

test('overdue tasks start today; alerts follow the chosen time', () => {
  const overdue = setDueDate(water, '2026-11-20', now);
  const ics = unfold(calendarFile([overdue], TODAY, { reminder: 'evening-before', now }));
  assert.match(ics, /DTSTART;VALUE=DATE:20261201/);
  assert.match(ics, /TRIGGER;RELATED=START:-PT6H/);
  assert.doesNotMatch(unfold(calendarFile([overdue], TODAY, { reminder: 'none', now })), /VALARM/);
});

test('recurrence rules cover every unit and month ends', () => {
  assert.equal(recurrenceRule({ every: 2, unit: 'week' }, '2026-12-01'), 'FREQ=WEEKLY;INTERVAL=2');
  assert.equal(recurrenceRule({ every: 1, unit: 'year' }, '2026-12-01'), 'FREQ=YEARLY');
  assert.equal(recurrenceRule({ every: 1, unit: 'month' }, '2026-01-31'), 'FREQ=MONTHLY;BYMONTHDAY=-1');
  assert.equal(recurrenceRule({ every: 1, unit: 'year' }, '2028-02-29'), 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1');
  assert.equal(recurrenceRule({ every: 3, unit: 'day' }, '2026-12-31'), 'FREQ=DAILY;INTERVAL=3');
});

test('text is escaped and long lines are folded without splitting characters', () => {
  assert.equal(escapeText('a,b;c\\d\ne'), 'a\\,b\;c\\\\d\\ne');
  const long = 'DESCRIPTION:' + '💧'.repeat(40);
  const folded = foldLine(long);
  for (const line of folded.split('\r\n')) assert.ok(new TextEncoder().encode(line).length <= 75);
  assert.equal(folded.replace(/\r\n /g, ''), long);
});

test('file names', () => {
  assert.equal(calendarFileName([air]), 'replace-hvac-air-filter.ics');
  assert.equal(calendarFileName([air, water]), 'home-maintenance.ics');
});
