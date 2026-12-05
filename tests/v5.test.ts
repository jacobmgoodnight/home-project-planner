import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatMoney, costsForYear, parseMoney, yearsWithCosts } from '../src/lib/costs.ts';
import { DATA_VERSION, addSpares, completeTask, createItem, createTask, emptyData, parseData, updateTask } from '../src/lib/model.ts';
import type { Task } from '../src/lib/model.ts';
import { nextDueDate, nextFixedDate, nextMonthDay } from '../src/lib/schedule.ts';
import { shoppingList } from '../src/lib/shopping.ts';
import { STARTERS, starterApplies, starterPreselected } from '../src/lib/starters.ts';
import { backupJson, parseDataFileText } from '../src/lib/backup.ts';

const TODAY = '2026-12-01';
const now = new Date('2026-12-01T15:00:00Z');
const make = (extra: Partial<Parameters<typeof createTask>[0]> = {}, lastDone?: string): Task =>
  createTask({ name: 'Job', icon: '🔧', every: 1, unit: 'year', ...extra }, lastDone ? { kind: 'date', date: lastDone } : { kind: 'unknown' }, TODAY, now);

test('fixed schedules stay on their dates when done late or early', () => {
  assert.equal(nextFixedDate('2026-04-01', 1, 'year', null), '2026-04-01');
  assert.equal(nextFixedDate('2026-04-01', 1, 'year', '2026-04-20'), '2027-04-01');
  assert.equal(nextFixedDate('2026-04-01', 1, 'year', '2027-03-25'), '2028-04-01');
  // Logged long before the first date: the first date is still due.
  assert.equal(nextFixedDate('2027-04-01', 1, 'year', '2026-04-05'), '2027-04-01');
  // Month ends never drift.
  assert.equal(nextFixedDate('2026-01-31', 1, 'month', '2026-02-28'), '2026-03-31');
  assert.equal(nextFixedDate('2026-01-05', 2, 'week', '2026-01-21'), '2026-02-02');
});

test('a seasonal task is due on its date, then the same date next year', () => {
  const feed = make({ anchorDate: '2027-04-20' });
  assert.equal(feed.dueDate, undefined);
  assert.equal(nextDueDate(feed, TODAY), '2027-04-20');
  assert.equal(nextDueDate(completeTask(feed, '2027-05-02', now), '2027-05-02'), '2028-04-20');
  const back = updateTask(feed, { anchorDate: null }, now);
  assert.equal(back.anchorDate, undefined);
});

test('nextMonthDay finds the next time a date comes round', () => {
  assert.equal(nextMonthDay(3, 20, TODAY), '2027-03-20');
  assert.equal(nextMonthDay(12, 1, TODAY), '2026-12-01');
  assert.equal(nextMonthDay(2, 29, TODAY), '2027-02-28');
});

test('completions record costs and use up spares', () => {
  const filter = make({ unit: 'month', supply: '16×25×1 filter', spares: 2 }, '2026-11-01');
  const done = completeTask(filter, TODAY, now, { costCents: 1299, note: 'MERV 8' });
  assert.equal(done.spares, 1);
  assert.equal(done.history[0].costCents, 1299);
  assert.equal(completeTask(make({ unit: 'month' }), TODAY, now).spares, undefined);
  assert.equal(completeTask({ ...filter, spares: 0 }, TODAY, now).spares, 0);
  assert.equal(addSpares({ ...filter, spares: undefined }, 4, now).spares, 4);
  assert.equal(updateTask(filter, { spares: null, supply: '  ' }, now).spares, undefined);
  assert.equal(updateTask(filter, { supply: '  ' }, now).supply, undefined);
});

test('order-ahead list shows supplies needed within three weeks', () => {
  const soon = make({ name: 'Air filter', unit: 'month', supply: 'Filter' }, '2026-11-10'); // due Dec 10
  const stocked = { ...soon, id: 'x', spares: 1 };
  const far = make({ name: 'Water filter', every: 4, unit: 'month', supply: 'Cartridge' }, '2026-11-20'); // due Mar 20
  const noSupply = make({ unit: 'month' }, '2026-11-10');
  const list = shoppingList([soon, stocked, far, noSupply], TODAY);
  assert.deepEqual(list.map((e) => [e.task.name, e.days]), [['Air filter', 9]]);
});

test('costs are totalled by year and job', () => {
  const a = completeTask(completeTask(make({ name: 'A', unit: 'month' }), '2026-03-01', now, { costCents: 1000 }), '2026-06-01', now, { costCents: 500 });
  const b = completeTask(make({ name: 'B' }), '2025-05-01', now, { costCents: 25000 });
  const year = costsForYear([a, b], 2026);
  assert.equal(year.totalCents, 1500);
  assert.deepEqual(year.byTask.map((r) => [r.task.name, r.cents, r.count]), [['A', 1500, 2]]);
  assert.deepEqual(yearsWithCosts([a, b]), [2026, 2025]);
  assert.equal(formatMoney(1500, 'en-US'), '$15');
  assert.equal(formatMoney(1299, 'en-US'), '$12.99');
  assert.equal(parseMoney('$1,200.50'), 120050);
  assert.equal(parseMoney(''), undefined);
  assert.equal(parseMoney('abc'), null);
  assert.equal(parseMoney('1.234'), null);
});

test('version 4 documents are upgraded and v5 extras validated', () => {
  const v4 = { app: 'home-project-planner', version: 4, tasks: [JSON.parse(JSON.stringify(make()))] };
  const upgraded = parseData(v4);
  assert.ok(upgraded);
  assert.equal(upgraded.version, DATA_VERSION);
  assert.deepEqual(upgraded.items, []);

  const furnace = createItem({ name: 'Furnace', icon: '🔥', model: '59SC5', warrantyUntil: '2030-05-01' }, now);
  const linked = { ...make(), itemId: furnace.id };
  const orphan = { ...make(), id: 'orphan', itemId: 'gone' };
  const data = { ...emptyData(), tasks: [linked, orphan], items: [furnace], profile: { features: ['lawn', 'pool'], grass: 'cool' } };
  const parsed = parseDataFileText(backupJson(data as typeof data & { profile: { features: ('lawn' | 'pool')[]; grass: 'cool' } }, now));
  assert.equal(parsed.kind, 'backup');
  if (parsed.kind === 'backup') {
    assert.equal(parsed.data.tasks[0].itemId, furnace.id);
    assert.equal(parsed.data.tasks[1].itemId, undefined, 'links to missing items are dropped');
    assert.deepEqual(parsed.data.profile, { features: ['lawn', 'pool'], grass: 'cool' });
    assert.equal(parsed.data.items[0].warrantyUntil, '2030-05-01');
  }
  const bad = JSON.parse(JSON.stringify(data));
  bad.profile.features = ['moat'];
  assert.equal(parseData(bad), null);
  const badItem = JSON.parse(JSON.stringify(data));
  badItem.items[0].warrantyUntil = 'soon';
  assert.equal(parseData(badItem), null);
  const badCost = JSON.parse(JSON.stringify({ ...emptyData(), tasks: [completeTask(make(), TODAY, now, { costCents: 100 })] }));
  badCost.tasks[0].history[0].costCents = -5;
  assert.equal(parseData(badCost), null);
});

test('home profile decides which suggestions apply', () => {
  const byId = (id: string) => STARTERS.find((s) => s.id === id)!;
  const profile = { features: ['lawn' as const, 'pool' as const], grass: 'cool' as const };
  assert.equal(starterApplies(byId('lawn-cool-fall'), profile), true);
  assert.equal(starterApplies(byId('lawn-warm-summer'), profile), false);
  assert.equal(starterApplies(byId('septic'), profile), false);
  assert.equal(starterApplies(byId('dishwasher-filter'), profile), true);
  assert.equal(starterPreselected(byId('pool-water'), profile), true);
  assert.equal(starterPreselected(byId('dishwasher-filter'), profile), false);
  assert.equal(starterPreselected(byId('air-filter'), undefined), true);
  assert.equal(starterApplies(byId('lawn-cool-fall'), { features: ['lawn'] }), false, 'no grass type, no feeding plan');
  for (const s of STARTERS.filter((x) => x.season)) assert.equal(s.unit === 'year' && s.every === 1, true, s.id);
});
