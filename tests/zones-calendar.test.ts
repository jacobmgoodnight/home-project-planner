import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarFile, driftedTasks, exportRecord, isOnSeries, parseExportRecords } from '../src/lib/calendar.ts';
import { DATA_VERSION, completeTask, createTask, emptyData, parseData, setDueDate, updateTask } from '../src/lib/model.ts';
import { STARTERS, seasonMonthDay } from '../src/lib/starters.ts';
import * as table from '../src/lib/zone-data.ts';
import { dateForZone, frostDates, lookupZone, zoneForZip } from '../src/lib/zones.ts';

const TODAY = '2026-12-01';
const now = new Date('2026-12-01T15:00:00Z');

test('ZIP codes map to their 2023 USDA hardiness zones', async () => {
  // Expected values copied from the PRISM source files.
  const expected: Record<string, string> = {
    '00501': '7b', '04101': '6a', '33101': '11a', '43210': '6b', '59718': '5a',
    '80202': '6a', '85001': '10a', '96813': '12b', '99501': '5a', '00901': '13b',
  };
  for (const [zip, zone] of Object.entries(expected)) assert.equal(lookupZone(zip, table), zone, zip);
  assert.equal(await zoneForZip('43210'), '6b');
  assert.equal(lookupZone('00000', table), null, 'uncovered prefix');
  assert.equal(lookupZone('4321', table), null);
  assert.equal(lookupZone('abcde', table), null);
});

test('frost estimates shift with half zones and clamp extreme zones', () => {
  assert.deepEqual(frostDates('6a'), { spring: { month: 4, day: 15 }, fall: { month: 10, day: 20 } });
  assert.deepEqual(frostDates('6b'), { spring: { month: 4, day: 7 }, fall: { month: 10, day: 28 } });
  assert.deepEqual(frostDates('2a'), frostDates('3a'));
  assert.deepEqual(frostDates('12b'), frostDates('10b'));
  assert.deepEqual(dateForZone({ from: 'fall', days: -50 }, '6b'), { month: 9, day: 8 });
  assert.deepEqual(dateForZone({ from: 'spring', days: -30 }, '10b'), { month: 1, day: 1 }, 'stays within the year');
});

test('lawn plan dates follow the zone, with typical dates as the fallback', () => {
  const byId = (id: string) => STARTERS.find((s) => s.id === id)!;
  assert.deepEqual(seasonMonthDay(byId('lawn-cool-fall')), { month: 9, day: 5 });
  assert.deepEqual(seasonMonthDay(byId('lawn-cool-fall'), '6b'), { month: 9, day: 8 });
  assert.deepEqual(seasonMonthDay(byId('lawn-cool-preemergent'), '5a'), { month: 4, day: 12 });
  assert.deepEqual(seasonMonthDay(byId('lawn-warm-spring'), '8b'), { month: 4, day: 15 });
  assert.equal(seasonMonthDay(byId('air-filter'), '6b'), undefined);
  // Ordering within each plan stays sensible in every zone.
  for (const zone of ['3a', '5b', '6b', '7a', '8b', '9a', '10b']) {
    const cool = ['lawn-cool-preemergent', 'lawn-cool-spring', 'lawn-cool-fall', 'lawn-cool-aerate', 'lawn-cool-winterizer'];
    const warm = ['lawn-warm-preemergent', 'lawn-warm-spring', 'lawn-warm-summer', 'lawn-warm-fall'];
    // Warm-season grasses aren't grown in zones 3–4, so only check that plan from zone 5 up.
    for (const plan of Number.parseInt(zone, 10) >= 5 ? [cool, warm] : [cool]) {
      const days = plan.map((id) => { const md = seasonMonthDay(byId(id), zone)!; return md.month * 31 + md.day; });
      assert.deepEqual([...days].sort((a, b) => a - b), days, `${zone} ${plan[0]}`);
    }
  }
});

test('profile ZIP and zone are validated; version 5 documents upgrade', () => {
  const v5 = { app: 'home-project-planner', version: 5, tasks: [], items: [], profile: { features: ['lawn'], grass: 'cool' } };
  assert.equal(parseData(v5)?.version, DATA_VERSION);
  const good = { ...emptyData(), profile: { features: ['lawn'], grass: 'cool', zip: '43210', zone: '6b' } };
  assert.deepEqual(parseData(good)?.profile, { features: ['lawn'], grass: 'cool', zip: '43210', zone: '6b' });
  assert.equal(parseData({ ...good, profile: { features: [], zip: '4321' } }), null);
  assert.equal(parseData({ ...good, profile: { features: [], zone: '14a' } }), null);
});

const unfold = (ics: string) => ics.replace(/\r\n /g, '');

test('order reminders come a week before jobs that have a supply', () => {
  const filter = createTask({ name: 'Replace HVAC air filter', icon: '🌬️', every: 1, unit: 'month', supply: '16×25×1 filter' }, { kind: 'date', date: '2026-11-20' }, TODAY, now);
  const plain = createTask({ name: 'Test alarms', icon: '🚨', every: 1, unit: 'month' }, { kind: 'date', date: '2026-11-20' }, TODAY, now);
  const ics = unfold(calendarFile([filter, plain], TODAY, { reminder: 'morning', orderReminders: true, now }));
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 3);
  assert.match(ics, new RegExp(`UID:${filter.id}-order@home-project-planner\\r\\nDTSTAMP:[^\\r]+\\r\\nSEQUENCE:\\d+\\r\\nDTSTART;VALUE=DATE:20261213\\r\\n`));
  assert.match(ics, /SUMMARY:📦 Order 16×25×1 filter/);
  assert.doesNotMatch(unfold(calendarFile([filter], TODAY, { reminder: 'morning', now })), /-order@/);
  // Due in under a week: the first order reminder is for the following cycle.
  const soon = setDueDate(filter, '2026-12-04', now);
  assert.match(unfold(calendarFile([soon], TODAY, { reminder: 'none', orderReminders: true, now })), /-order@home-project-planner[\s\S]*?DTSTART;VALUE=DATE:20261228/);
});

test('drift: jobs whose next due date left the exported series are flagged', () => {
  const task = createTask({ name: 'Air filter', icon: '🌬️', every: 1, unit: 'month' }, { kind: 'date', date: '2026-11-20' }, TODAY, now);
  const record = exportRecord(task, TODAY); // starts Dec 20, monthly
  assert.equal(isOnSeries(record, '2027-03-20'), true);
  assert.equal(isOnSeries(record, '2027-03-21'), false);
  const records = { [task.id]: record };
  assert.deepEqual(driftedTasks([task], records, TODAY), []);
  // Done on time: still on the series.
  assert.deepEqual(driftedTasks([completeTask(task, '2026-12-20', now)], records, '2026-12-20'), []);
  // Done late: next due moves off the calendar.
  assert.equal(driftedTasks([completeTask(task, '2026-12-27', now)], records, '2026-12-27').length, 1);
  // Interval changed.
  assert.equal(driftedTasks([updateTask(task, { every: 2 }, now)], records, TODAY).length, 1);
  // Overdue and not yet done: the calendar already reminded, nothing to update.
  assert.deepEqual(driftedTasks([task], records, '2026-12-25'), []);
  // Unexported jobs are ignored.
  assert.deepEqual(driftedTasks([task], {}, TODAY), []);
});

test('remembered exports are read defensively', () => {
  assert.deepEqual(parseExportRecords(null), {});
  assert.deepEqual(parseExportRecords('nope'), {});
  assert.deepEqual(parseExportRecords('{"a":{"start":"2026-12-20","every":1,"unit":"month"},"b":{"start":"x","every":1,"unit":"month"}}'), {
    a: { start: '2026-12-20', every: 1, unit: 'month' },
  });
});
