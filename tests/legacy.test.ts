import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convertLegacy, guessIcon, isLegacySnapshot } from '../src/lib/legacy.ts';
import { createTask, parseData, emptyData } from '../src/lib/model.ts';
import { nextDueDate } from '../src/lib/schedule.ts';

const TODAY = '2026-12-01';
const now = new Date('2026-12-01T15:00:00Z');

/** Shape written by the original app (snapshot version 3). */
function legacySnapshot() {
  const base = {
    category: 'Maintenance', projectId: '', intervalDays: 0, intervalHours: 0, currentHours: null,
    warrantyUntil: '', modelNumber: '', supplies: [] as unknown[], entries: [] as unknown[], equipmentId: '', asset: '', notes: '',
  };
  return {
    version: 3,
    demo: false,
    projects: [{ id: 'p1' }, { id: 'p2' }],
    equipment: [{ id: 'eq-1', name: 'Hallway furnace', manufacturer: 'Carrier', model: '59SC5', serial: 'SECRET', photos: [] }],
    maintenance: [
      {
        ...base, id: 'm-air', title: 'Change / inspect HVAC air filter', asset: 'Heating & cooling system', templateKey: 'hvac-filter',
        intervalMonths: 1, equipmentId: 'eq-1', notes: 'Use MERV 11',
        supplies: [{ id: 's1', name: 'Air filter', size: '16x25x1', partNumber: 'FPR-1000', quantity: 1, onHand: 2, unitCents: 1299, store: 'Hardware store', url: 'https://example.com/air-filter', notes: '' }],
        entries: [
          { id: 'e1', date: '2026-10-03', hours: null, costCents: 1299, notes: 'Changed' },
          { id: 'e2', date: '2026-11-02', hours: null, costCents: 0, notes: '' },
        ],
      },
      { ...base, id: 'm-water', title: 'Replace refrigerator drinking-water filter', templateKey: 'fridge-water', intervalMonths: 4, firstDueDate: '2026-12-20' },
      { ...base, id: 'm-days', title: 'Rinse humidifier', intervalDays: 14 },
      { ...base, id: 'm-yearly', title: 'Inspect roofline', intervalMonths: 12 },
      { ...base, id: 'm-unscheduled', title: 'Check smoke alarms', intervalMonths: 1 },
      { ...base, id: 'm-hours', title: 'Generator oil change', intervalHours: 100, currentHours: 40 },
      'garbage',
    ],
  };
}

test('detects the original app formats', () => {
  assert.equal(isLegacySnapshot(legacySnapshot()), true);
  assert.equal(isLegacySnapshot({ version: 1, projects: [], maintenance: [] }), true);
  assert.equal(isLegacySnapshot({ version: 4, tasks: [] }), false);
  assert.equal(isLegacySnapshot(null), false);
});

test('converts maintenance routines, keeping history, notes and parts', () => {
  const result = convertLegacy(legacySnapshot(), [], TODAY, now);
  assert.equal(result.projects, 2);
  assert.equal(result.equipment, 1);
  assert.equal(result.unreadable, 1);
  assert.deepEqual(result.usageOnly, ['Generator oil change']);
  assert.equal(result.tasks.length, 5);

  const air = result.tasks.find((t) => t.id === 'm-air')!;
  assert.equal(air.icon, '🌬️');
  assert.equal(air.starterId, 'air-filter');
  assert.deepEqual([air.every, air.unit], [1, 'month']);
  assert.equal(air.history.length, 2);
  assert.equal(air.history.find((h) => h.id === 'e1')?.note, 'Cost $12.99 · Changed');
  assert.equal(air.link, 'https://example.com/air-filter');
  assert.match(air.notes, /Use MERV 11/);
  assert.match(air.notes, /size 16x25x1, part FPR-1000/);
  assert.match(air.notes, /Carrier 59SC5/);
  assert.doesNotMatch(air.notes, /SECRET/);
  assert.equal(nextDueDate(air, TODAY), '2026-12-02');

  const water = result.tasks.find((t) => t.id === 'm-water')!;
  assert.equal(water.icon, '💧');
  assert.equal(water.dueDate, '2026-12-20');

  const days = result.tasks.find((t) => t.id === 'm-days')!;
  assert.deepEqual([days.every, days.unit], [2, 'week']);
  const yearly = result.tasks.find((t) => t.id === 'm-yearly')!;
  assert.deepEqual([yearly.every, yearly.unit], [1, 'year']);
  const unscheduled = result.tasks.find((t) => t.id === 'm-unscheduled')!;
  assert.equal(nextDueDate(unscheduled, TODAY), TODAY);

  // Converted tasks are valid documents.
  assert.ok(parseData({ ...emptyData(), tasks: result.tasks }));
});

test('running the import twice does not duplicate tasks', () => {
  const first = convertLegacy(legacySnapshot(), [], TODAY, now);
  const second = convertLegacy(legacySnapshot(), first.tasks, TODAY, now);
  assert.equal(second.tasks.length, 0);
  assert.equal(second.alreadyImported, 5);
});

test('existing tasks are left alone and IDs never collide', () => {
  const mine = createTask({ name: 'Mine', icon: '🔧', every: 1, unit: 'month' }, { kind: 'unknown' }, TODAY, now);
  const result = convertLegacy(legacySnapshot(), [mine], TODAY, now);
  const ids = [mine, ...result.tasks].map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('guessIcon falls back to a wrench', () => {
  assert.equal(guessIcon('Test carbon-monoxide alarms'), '🚨');
  assert.equal(guessIcon('Clean dryer exhaust vent'), '🧺');
  assert.equal(guessIcon('Something unusual'), '🔧');
});
