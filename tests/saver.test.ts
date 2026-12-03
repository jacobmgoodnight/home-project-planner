import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSaver } from '../src/lib/saver.ts';
import type { SaveStatus } from '../src/lib/saver.ts';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

test('rapid saves write the newest value and report saved once', async () => {
  const written: number[] = [];
  const statuses: SaveStatus['kind'][] = [];
  let release: () => void = () => {};
  const saver = createSaver<number>(
    (value) => new Promise<void>((resolve) => { written.push(value); release = resolve; }),
    (status) => statuses.push(status.kind),
  );
  saver.save(1);
  saver.save(2);
  saver.save(3);
  assert.deepEqual(written, [1]);
  assert.equal(saver.hasUnsavedChanges(), true);
  release();
  await tick();
  assert.deepEqual(written, [1, 3], 'value 2 is superseded and never written');
  assert.equal(statuses.includes('saved'), false, 'not saved until the newest value lands');
  release();
  await tick();
  assert.equal(statuses.at(-1), 'saved');
  assert.equal(saver.hasUnsavedChanges(), false);
});

test('a failure stays visible until a retry succeeds', async () => {
  let fail = true;
  const written: string[] = [];
  const statuses: SaveStatus[] = [];
  const saver = createSaver<string>(
    async (value) => {
      if (fail) throw new Error('Quota exceeded');
      written.push(value);
    },
    (status) => statuses.push(status),
  );
  saver.save('a');
  await tick();
  assert.deepEqual(statuses.at(-1), { kind: 'error', message: 'Quota exceeded' });
  assert.equal(saver.hasUnsavedChanges(), true);
  fail = false;
  saver.retry();
  await tick();
  assert.deepEqual(written, ['a']);
  assert.deepEqual(statuses.at(-1), { kind: 'saved' });
  assert.equal(saver.hasUnsavedChanges(), false);
});

test('a newer successful save clears an older failure', async () => {
  let fail = true;
  const statuses: SaveStatus['kind'][] = [];
  const saver = createSaver<number>(async () => { if (fail) throw new Error('nope'); }, (s) => statuses.push(s.kind));
  saver.save(1);
  await tick();
  assert.equal(statuses.at(-1), 'error');
  fail = false;
  saver.save(2);
  await tick();
  assert.equal(statuses.at(-1), 'saved');
  assert.equal(saver.hasUnsavedChanges(), false);
});
