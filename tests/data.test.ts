import { test } from 'node:test';
import assert from 'node:assert/strict';
import { backupJson, classifyDataFile, parseDataFileText } from '../src/lib/backup.ts';
import { APP_ID, DATA_VERSION, completeTask, createTask, emptyData, normalizeLink, parseData } from '../src/lib/model.ts';
import { ICONS, STARTERS, STARTER_GROUPS } from '../src/lib/starters.ts';
import { FREQUENCY_PRESETS } from '../src/lib/schedule.ts';

const TODAY = '2026-12-01';
const now = new Date('2026-12-01T15:00:00Z');

function sampleData() {
  const air = createTask({ name: 'Replace HVAC air filter', icon: '🌬️', every: 1, unit: 'month', notes: '16x25x1', starterId: 'air-filter' }, { kind: 'date', date: '2026-11-20' }, TODAY, now);
  const water = createTask({ name: 'Replace fridge water filter', icon: '💧', every: 4, unit: 'month', link: 'https://example.com/filter' }, { kind: 'unknown' }, TODAY, now);
  return { ...emptyData(), tasks: [completeTask(air, TODAY, now, { note: 'MERV 11', costCents: 2400 }), water] };
}

test('a backup round-trips exactly', () => {
  const data = sampleData();
  const parsed = parseDataFileText(backupJson(data, now));
  assert.equal(parsed.kind, 'backup');
  if (parsed.kind === 'backup') assert.deepEqual(parsed.data, data);
});

test('parseData rejects damaged documents instead of guessing', () => {
  const good = JSON.parse(JSON.stringify(sampleData()));
  assert.ok(parseData(good));
  const cases: Array<(d: any) => void> = [
    (d) => { d.tasks[0].every = 0; },
    (d) => { d.tasks[0].every = 1.5; },
    (d) => { d.tasks[0].unit = 'fortnight'; },
    (d) => { d.tasks[0].history[0].date = '2026-02-30'; },
    (d) => { d.tasks[0].link = 'javascript:alert(1)'; },
    (d) => { d.tasks[1].id = d.tasks[0].id; },
    (d) => { d.tasks[0].name = '   '; },
    (d) => { d.tasks[0].history.push({ ...d.tasks[0].history[0] }); },
    (d) => { d.version = 3; },
    (d) => { d.tasks = {}; },
  ];
  for (const breakIt of cases) {
    const copy = JSON.parse(JSON.stringify(good));
    breakIt(copy);
    assert.equal(parseData(copy), null, breakIt.toString());
  }
});

test('parseData drops unknown fields and accepts a null due date', () => {
  const raw = JSON.parse(JSON.stringify(sampleData()));
  raw.tasks[0].surprise = true;
  raw.tasks[0].dueDate = null;
  const data = parseData(raw);
  assert.ok(data);
  assert.equal('surprise' in data.tasks[0], false);
  assert.equal(data.tasks[0].dueDate, undefined);
});

test('classifyDataFile explains what is wrong', () => {
  assert.equal(parseDataFileText('{not json').kind, 'invalid');
  assert.equal(classifyDataFile({ hello: 'world' }).kind, 'invalid');
  const newer = classifyDataFile({ app: APP_ID, version: DATA_VERSION + 1, tasks: [] });
  assert.equal(newer.kind, 'invalid');
  if (newer.kind === 'invalid') assert.match(newer.reason, /newer version/);
  assert.equal(classifyDataFile({ version: 3, demo: false, projects: [], maintenance: [], equipment: [] }).kind, 'invalid');
});

test('normalizeLink accepts bare domains and rejects other schemes', () => {
  assert.equal(normalizeLink(''), '');
  assert.equal(normalizeLink(' example.com/filter '), 'https://example.com/filter');
  assert.equal(normalizeLink('http://example.com'), 'http://example.com');
  assert.equal(normalizeLink('javascript:alert(1)'), null);
  assert.equal(normalizeLink('not a url'), null);
});

test('starter suggestions are complete and consistent', () => {
  const ids = new Set(STARTERS.map((s) => s.id));
  assert.equal(ids.size, STARTERS.length);
  const air = STARTERS.find((s) => s.id === 'air-filter');
  const water = STARTERS.find((s) => s.id === 'fridge-water-filter');
  assert.deepEqual([air?.every, air?.unit, air?.preselect], [1, 'month', true]);
  assert.deepEqual([water?.every, water?.unit, water?.preselect], [4, 'month', true]);
  for (const starter of STARTERS) {
    assert.ok(STARTER_GROUPS.includes(starter.group), starter.id);
    assert.ok(ICONS.includes(starter.icon), `${starter.id} icon is offered in the picker`);
    assert.ok(starter.tip.length > 10 && starter.tip.length < 120, `${starter.id} tip length`);
    assert.ok(FREQUENCY_PRESETS.some((p) => p.every === starter.every && p.unit === starter.unit), `${starter.id} frequency is a preset`);
  }
});
