import test from 'node:test';
import assert from 'node:assert/strict';
import { debounce } from '../src/debounce.mjs';

test('debounce schedules only the latest call in a burst', async () => {
  const calls = [];
  const run = debounce((value) => calls.push(value), 15);
  run('first');
  run('second');
  run('third');
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.deepEqual(calls, ['third']);
});

test('debounce preserves the latest receiver and arguments', async () => {
  const receiver = { prefix: 'saved' };
  let result;
  const run = debounce(function (suffix) {
    result = `${this.prefix}:${suffix}`;
  }, 5);
  run.call(receiver, 'state');
  await new Promise((resolve) => setTimeout(resolve, 15));
  assert.equal(result, 'saved:state');
});

test('cancel clears a pending call', async () => {
  let called = false;
  const run = debounce(() => { called = true; }, 10);
  run();
  assert.equal(run.pending(), true);
  run.cancel();
  assert.equal(run.pending(), false);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(called, false);
});

test('flush invokes a pending call immediately and returns its result', () => {
  const run = debounce((left, right) => left + right, 100);
  run(2, 3);
  assert.equal(run.flush(), 5);
  assert.equal(run.pending(), false);
  assert.equal(run.flush(), undefined);
});

test('flush and cancel are safe when there is no pending call', () => {
  const run = debounce(() => 'unused', 10);
  assert.equal(run.flush(), undefined);
  assert.equal(run.cancel(), undefined);
  assert.equal(run.pending(), false);
});

test('rejects invalid callbacks and timer delays', () => {
  assert.throws(() => debounce(null), /callback/);
  assert.throws(() => debounce(() => {}, -1), /delay/);
  assert.throws(() => debounce(() => {}, Infinity), /delay/);
  assert.throws(() => debounce(() => {}, 2_147_483_648), /delay/);
});
