import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldNudgeBackup } from '../src/lib/backup-reminder.ts';
import { DATA_VERSION, completeTask, createItem, createTask, emptyData, makeSteps, parseData, toggleStep, updateCompletion, updateItem, updateTask } from '../src/lib/model.ts';
import type { Task } from '../src/lib/model.ts';
import { onTimePercent, yearReview } from '../src/lib/review.ts';
import { nextDueDate } from '../src/lib/schedule.ts';
import { STARTERS, seasonalFirstDate, seasonalSuggestion, taskArea } from '../src/lib/starters.ts';

const TODAY = '2026-12-13';
const now = new Date('2026-12-13T15:00:00Z');
const make = (extra: Partial<Parameters<typeof createTask>[0]> = {}, lastDone?: string): Task =>
  createTask({ name: 'Job', icon: '🔧', every: 1, unit: 'month', ...extra }, lastDone ? { kind: 'date', date: lastDone } : { kind: 'unknown' }, TODAY, now);

test('history entries can be corrected and the schedule follows', () => {
  const task = completeTask(make({}, '2026-11-01'), '2026-12-01', now, { costCents: 1500, note: 'old' });
  const entry = task.history.find((e) => e.date === '2026-12-01')!;
  const fixed = updateCompletion(task, entry.id, { date: '2026-12-10', note: '  MERV 11 ', costCents: 2400 }, now);
  const updated = fixed.history.find((e) => e.id === entry.id)!;
  assert.deepEqual([updated.date, updated.note, updated.costCents], ['2026-12-10', 'MERV 11', 2400]);
  assert.equal(nextDueDate(fixed, TODAY), '2027-01-10');
  const cleared = updateCompletion(fixed, entry.id, { note: '', costCents: null }, now).history.find((e) => e.id === entry.id)!;
  assert.equal(cleared.note, undefined);
  assert.equal(cleared.costCents, undefined);
  assert.equal(updateCompletion(fixed, entry.id, { date: '2026-13-01' }, now).history.find((e) => e.id === entry.id)!.date, '2026-12-10');
});

test('checklist steps tick off and reset when the job is done', () => {
  const task = make({ steps: ['- Shut off outdoor faucets', 'Test alarms', '  ', 'Test alarms'] });
  assert.deepEqual(task.steps!.map((s) => s.text), ['Shut off outdoor faucets', 'Test alarms', 'Test alarms']);
  const ticked = toggleStep(task, task.steps![0].id, now);
  assert.deepEqual(ticked.stepsDone, [task.steps![0].id]);
  assert.equal(toggleStep(ticked, task.steps![0].id, now).stepsDone, undefined);
  assert.equal(completeTask(ticked, TODAY, now).stepsDone, undefined);
  // Editing keeps IDs (and ticks) for unchanged steps.
  const edited = updateTask(ticked, { steps: ['Shut off outdoor faucets', 'Check weatherstripping'] }, now);
  assert.equal(edited.steps![0].id, task.steps![0].id);
  assert.deepEqual(edited.stepsDone, [task.steps![0].id]);
  assert.equal(updateTask(edited, { steps: [] }, now).steps, undefined);
  assert.equal(makeSteps(Array.from({ length: 60 }, (_, i) => `Step ${i}`)).length, 40);
});

test('areas come from the job or its suggestion group', () => {
  assert.equal(taskArea({ starterId: 'air-filter' }), 'Air & heating');
  assert.equal(taskArea({ starterId: 'fall-prep' }), 'Whole house');
  assert.equal(taskArea({ area: 'Garage', starterId: 'air-filter' }), 'Garage');
  assert.equal(taskArea({}), 'Other');
  assert.equal(updateTask(make(), { area: ' Basement ' }, now).area, 'Basement');
  assert.equal(updateTask(make({ area: 'Basement' }), { area: '' }, now).area, undefined);
});

test('seasonal checklists are suggested around their date, once a year', () => {
  assert.equal(seasonalSuggestion([], '2026-07-15', []), undefined);
  assert.equal(seasonalSuggestion([], '2026-09-05', [])?.starter.id, 'fall-prep');
  assert.equal(seasonalSuggestion([], '2026-10-10', [])?.date, '2026-10-01');
  assert.equal(seasonalSuggestion([], '2026-10-20', []), undefined);
  assert.equal(seasonalSuggestion([], '2026-03-10', [])?.starter.id, 'spring-check');
  assert.equal(seasonalSuggestion([], '2026-09-05', ['fall-prep:2026']), undefined);
  assert.equal(seasonalSuggestion([make({ starterId: 'fall-prep' })], '2026-09-05', []), undefined);
  assert.equal(seasonalFirstDate('2026-10-01', '2026-09-05'), '2026-10-01');
  assert.equal(seasonalFirstDate('2026-10-01', '2026-10-10'), '2026-10-01');
  for (const s of STARTERS.filter((x) => x.group === 'Seasonal')) assert.ok(s.steps && s.steps.length >= 5 && s.season, s.id);
});

test('year in review counts jobs, punctuality and spending', () => {
  let filter = make({ name: 'Air filter', supply: 'Filter' }, '2025-12-01');
  for (const [date, cost] of [['2026-01-03', 1200], ['2026-02-02', 0], ['2026-03-20', 1200]] as const) filter = completeTask(filter, date, now, { costCents: cost });
  let gutters = make({ name: 'Gutters', every: 6 }, '2026-04-01');
  gutters = completeTask(gutters, '2026-10-05', now, { costCents: 15000 });
  const review = yearReview([filter, gutters], 2026);
  assert.equal(review.completions, 5);
  assert.equal(review.jobs, 2);
  assert.equal(review.onTime, 3, 'Jan 3, Feb 2 and Oct 5 within a week of due');
  assert.equal(review.late, 1, 'Mar 20 was due Mar 2');
  assert.equal(review.spentCents, 17400);
  assert.equal(review.suppliesUsed, 3);
  assert.equal(review.top?.task.name, 'Air filter');
  assert.deepEqual(review.busiestMonth, { month: 1, count: 1 });
  assert.equal(onTimePercent(review), 75);
  assert.equal(onTimePercent(yearReview([], 2026)), null);
});

test('backup nudges: a week after starting, then monthly, with snooze', () => {
  const tasks = [{ createdAt: '2026-12-01T10:00:00.000Z' }];
  assert.equal(shouldNudgeBackup([], { last: null, snoozedUntil: null }, TODAY), false);
  assert.equal(shouldNudgeBackup(tasks, { last: null, snoozedUntil: null }, '2026-12-05'), false);
  assert.equal(shouldNudgeBackup(tasks, { last: null, snoozedUntil: null }, TODAY), true);
  assert.equal(shouldNudgeBackup(tasks, { last: '2026-12-01', snoozedUntil: null }, TODAY), false);
  assert.equal(shouldNudgeBackup(tasks, { last: '2026-11-01', snoozedUntil: null }, TODAY), true);
  assert.equal(shouldNudgeBackup(tasks, { last: '2026-11-01', snoozedUntil: '2026-12-20' }, TODAY), false);
});

test('version 7: photos, steps and areas are validated; version 6 upgrades', () => {
  const photo = { id: 'p1', dataUrl: 'data:image/jpeg;base64,/9j/4AAQ', date: TODAY };
  const item = updateItem(createItem({ name: 'Furnace', icon: '🔥' }, now), { name: 'Furnace', icon: '🔥', photos: [photo, { ...photo, id: 'p2', dataUrl: 'javascript:alert(1)' }] }, now);
  assert.deepEqual(item.photos, [photo]);
  const task = toggleStep(make({ steps: ['One', 'Two'], area: 'Kitchen & laundry' }), 'nope', now);
  const data = { ...emptyData(), tasks: [task], items: [item] };
  const parsed = parseData(JSON.parse(JSON.stringify(data)));
  assert.ok(parsed);
  assert.equal(parsed.version, DATA_VERSION);
  assert.deepEqual(parsed.items[0].photos, [photo]);
  assert.equal(parsed.tasks[0].area, 'Kitchen & laundry');
  const bad = JSON.parse(JSON.stringify(data));
  bad.items[0].photos[0].dataUrl = 'data:text/html;base64,PGgxPg==';
  assert.equal(parseData(bad), null);
  const badSteps = JSON.parse(JSON.stringify(data));
  badSteps.tasks[0].steps.push({ ...badSteps.tasks[0].steps[0] });
  assert.equal(parseData(badSteps), null);
  assert.equal(parseData({ app: 'home-project-planner', version: 6, tasks: [], items: [] })?.version, DATA_VERSION);
});

test('update check reads the page’s module script', async () => {
  const { mainScript } = await import('../src/updates.ts');
  const base = 'https://example.com/home-project-planner/';
  assert.equal(
    mainScript('<script type="module" crossorigin src="/home-project-planner/assets/index-AbC.js"></script>', base),
    'https://example.com/home-project-planner/assets/index-AbC.js',
  );
  assert.equal(mainScript('<script src="./assets/index-X.js" type="module"></script>', base), 'https://example.com/home-project-planner/assets/index-X.js');
  assert.equal(mainScript('<p>no script</p>', base), null);
});
