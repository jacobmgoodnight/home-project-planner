import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completeTask, createTask, removeCompletion, setDueDate, updateTask } from '../src/lib/model.ts';
import type { Task } from '../src/lib/model.ts';
import { addInterval, dueLabel, frequencyLabel, groupTasks, nextDueDate, spanLabel, agoLabel, viewTask } from '../src/lib/schedule.ts';

const TODAY = '2026-12-01';
const now = new Date('2026-12-01T15:00:00Z');

function task(name: string, every: number, unit: Task['unit'], lastDone?: string): Task {
  return createTask({ name, icon: '🔧', every, unit }, lastDone ? { kind: 'date', date: lastDone } : { kind: 'unknown' }, TODAY, now);
}

test('addInterval handles every unit', () => {
  assert.equal(addInterval('2026-12-01', 3, 'day'), '2026-12-04');
  assert.equal(addInterval('2026-12-01', 2, 'week'), '2026-12-15');
  assert.equal(addInterval('2026-12-01', 4, 'month'), '2027-04-01');
  assert.equal(addInterval('2028-02-29', 1, 'year'), '2029-02-28');
});

test('air filter every month and water filter every 4 months schedule from the last time done', () => {
  const air = task('Replace HVAC air filter', 1, 'month', '2026-11-15');
  const water = task('Replace fridge water filter', 4, 'month', '2026-08-20');
  assert.equal(nextDueDate(air, TODAY), '2026-12-15');
  assert.equal(nextDueDate(water, TODAY), '2026-12-20');
});

test('a task with an unknown last date starts out due today and becomes overdue', () => {
  const t = task('Test smoke alarms', 1, 'month');
  assert.equal(nextDueDate(t, TODAY), TODAY);
  assert.equal(viewTask(t, TODAY).bucket, 'now');
  const later = viewTask(t, '2026-12-04');
  assert.equal(later.days, -3);
  assert.equal(dueLabel(later, '2026-12-04'), '3 days overdue');
});

test('a future last-done date is treated as today', () => {
  const t = task('Clean gutters', 6, 'month', '2026-12-25');
  assert.equal(t.history[0].date, TODAY);
});

test('completing a task restarts the schedule and clears a pinned date', () => {
  const t = task('Replace HVAC air filter', 1, 'month');
  assert.equal(t.dueDate, TODAY);
  const done = completeTask(t, TODAY, now);
  assert.equal(done.dueDate, undefined);
  assert.equal(done.history.length, 1);
  assert.equal(nextDueDate(done, TODAY), '2027-01-01');
  // The original task object is untouched (state updates stay immutable).
  assert.equal(t.history.length, 0);
});

test('logging an older completion keeps a snooze in place', () => {
  const t = setDueDate(task('Flush water heater', 1, 'year', '2026-06-01'), '2026-12-10', now);
  const backfilled = completeTask(t, '2025-06-01', now);
  assert.equal(backfilled.dueDate, '2026-12-10');
  assert.equal(nextDueDate(backfilled, TODAY), '2026-12-10');
});

test('snoozing pins the next due date until the next completion', () => {
  const t = task('Clean dishwasher filter', 1, 'month', '2026-11-01');
  const snoozed = setDueDate(t, '2026-12-08', now);
  assert.equal(nextDueDate(snoozed, TODAY), '2026-12-08');
  assert.equal(nextDueDate(completeTask(snoozed, '2026-12-05', now), TODAY), '2027-01-05');
});

test('removing the only completion falls back to due today', () => {
  const t = task('Clean range hood filter', 3, 'month', '2026-10-01');
  const removed = removeCompletion(t, t.history[0].id, now);
  assert.equal(removed.history.length, 0);
  assert.equal(nextDueDate(removed, TODAY), TODAY);
});

test('updateTask changes the schedule and validates input', () => {
  const t = task('Replace fridge water filter', 4, 'month', '2026-10-01');
  const changed = updateTask(t, { every: 6, name: '  Fridge   filter ', link: 'javascript:alert(1)' }, now);
  assert.equal(changed.every, 6);
  assert.equal(changed.name, 'Fridge filter');
  assert.equal(changed.link, '');
  assert.equal(nextDueDate(changed, TODAY), '2027-04-01');
  const pinned = updateTask(changed, { dueDate: '2027-01-15' }, now);
  assert.equal(nextDueDate(pinned, TODAY), '2027-01-15');
  assert.equal(nextDueDate(updateTask(pinned, { dueDate: null }, now), TODAY), '2027-04-01');
});

test('groupTasks sorts into due now, coming up and later', () => {
  const tasks = [
    task('Later task', 1, 'year', '2026-06-01'),
    task('Overdue task', 1, 'month', '2026-10-01'),
    task('Soon task', 1, 'month', '2026-11-05'),
    task('Due today', 1, 'week', '2026-11-24'),
  ];
  const groups = groupTasks(tasks, TODAY);
  assert.deepEqual(groups.now.map((v) => v.task.name), ['Overdue task', 'Due today']);
  assert.deepEqual(groups.soon.map((v) => v.task.name), ['Soon task']);
  assert.deepEqual(groups.later.map((v) => v.task.name), ['Later task']);
});

test('labels read naturally', () => {
  assert.equal(frequencyLabel(1, 'month'), 'Every month');
  assert.equal(frequencyLabel(4, 'month'), 'Every 4 months');
  assert.equal(frequencyLabel(1, 'year'), 'Every year');
  assert.equal(frequencyLabel(2, 'week'), 'Every 2 weeks');
  assert.equal(spanLabel(1), '1 day');
  assert.equal(spanLabel(20), '2 weeks');
  assert.equal(spanLabel(120), '4 months');
  assert.equal(spanLabel(800), '2 years');
  assert.equal(dueLabel({ days: 0, due: TODAY }, TODAY), 'Due today');
  assert.equal(dueLabel({ days: 1, due: '2026-12-02' }, TODAY), 'Due tomorrow');
  assert.equal(dueLabel({ days: 5, due: '2026-12-06' }, TODAY), 'In 5 days');
  assert.equal(dueLabel({ days: 31, due: '2027-01-01' }, TODAY, 'en-US'), 'Due Jan 1');
  assert.equal(dueLabel({ days: -1, due: '2026-11-30' }, TODAY), '1 day overdue');
  assert.equal(agoLabel('2026-12-01', TODAY), 'today');
  assert.equal(agoLabel('2026-11-30', TODAY), 'yesterday');
  assert.equal(agoLabel('2026-08-01', TODAY), '4 months ago');
});
