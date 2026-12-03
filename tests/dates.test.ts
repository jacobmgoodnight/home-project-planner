import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, addMonths, daysBetween, formatDate, isDateString, todayString } from '../src/lib/dates.ts';

test('isDateString accepts real dates only', () => {
  assert.equal(isDateString('2026-12-01'), true);
  assert.equal(isDateString('2028-02-29'), true);
  assert.equal(isDateString('2026-02-29'), false);
  assert.equal(isDateString('2026-13-01'), false);
  assert.equal(isDateString('2026-1-01'), false);
  assert.equal(isDateString(''), false);
  assert.equal(isDateString(20261201), false);
  assert.equal(isDateString('0099-01-01'), false);
});

test('todayString uses the local calendar date', () => {
  assert.equal(todayString(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
  assert.equal(todayString(new Date(2026, 11, 31, 0, 1)), '2026-12-31');
});

test('daysBetween and addDays cross month, year and DST boundaries', () => {
  assert.equal(daysBetween('2026-12-01', '2026-12-08'), 7);
  assert.equal(daysBetween('2026-12-08', '2026-12-01'), -7);
  assert.equal(daysBetween('2026-03-07', '2026-03-09'), 2);
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(addDays('2026-11-01', -1), '2026-10-31');
});

test('addMonths clamps to the end of shorter months', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2028-01-31', 1), '2028-02-29');
  assert.equal(addMonths('2026-08-31', 4), '2026-12-31');
  assert.equal(addMonths('2026-10-31', 4), '2027-02-28');
  assert.equal(addMonths('2028-02-29', 12), '2029-02-28');
  assert.equal(addMonths('2026-12-01', 1), '2027-01-01');
});

test('formatDate adds the year only when it could be ambiguous', () => {
  assert.equal(formatDate('2027-01-04', '2026-12-01', 'en-US'), 'Jan 4');
  assert.equal(formatDate('2027-12-04', '2026-12-01', 'en-US'), 'Dec 4, 2027');
  assert.equal(formatDate('2026-12-04', '2026-12-01', 'en-US', true), 'Fri, Dec 4');
});
