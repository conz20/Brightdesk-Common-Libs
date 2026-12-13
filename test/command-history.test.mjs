import test from 'node:test';
import assert from 'node:assert/strict';
import { BatchCommand, CommandHistory } from '../src/command-history.mjs';

function command({ label, log, failExecute = false, failUndo = false } = {}) {
  return {
    execute() {
      log.push('execute:' + label);
      if (failExecute) throw new Error('execute failed: ' + label);
      return label;
    },
    undo() {
      log.push('undo:' + label);
      if (failUndo) throw new Error('undo failed: ' + label);
    }
  };
}

test('executes a command and moves it through undo and redo history', () => {
  const log = [];
  const history = new CommandHistory();
  const item = command({ label: 'insert', log });

  assert.equal(history.execute(item), 'insert');
  assert.deepEqual(log, ['execute:insert']);
  assert.deepEqual(history.getSnapshot(), {
    canUndo: true, canRedo: false, undoCount: 1, redoCount: 0, limit: 100
  });

  assert.equal(history.undo(), true);
  assert.deepEqual(log, ['execute:insert', 'undo:insert']);
  assert.equal(history.canUndo(), false);
  assert.equal(history.canRedo(), true);

  assert.equal(history.redo(), true);
  assert.deepEqual(log, ['execute:insert', 'undo:insert', 'execute:insert']);
  assert.equal(history.canUndo(), true);
  assert.equal(history.canRedo(), false);
});

test('uses an explicit redo implementation when a command provides one', () => {
  const log = [];
  const item = {
    execute() { log.push('execute'); },
    undo() { log.push('undo'); },
    redo() { log.push('redo'); }
  };
  const history = new CommandHistory();
  history.execute(item);
  history.undo();
  history.redo();
  assert.deepEqual(log, ['execute', 'undo', 'redo']);
});

test('a successful new command clears the redo branch', () => {
  const log = [];
  const history = new CommandHistory();
  history.execute(command({ label: 'first', log }));
  history.undo();
  history.execute(command({ label: 'second', log }));
  assert.equal(history.canRedo(), false);
  assert.equal(history.getSnapshot().undoCount, 1);
});

test('a failed command does not enter history or clear a valid redo branch', () => {
  const log = [];
  const history = new CommandHistory();
  history.execute(command({ label: 'first', log }));
  history.undo();

  assert.throws(
    () => history.execute(command({ label: 'broken', log, failExecute: true })),
    /execute failed: broken/
  );
  assert.equal(history.canUndo(), false);
  assert.equal(history.canRedo(), true);
});

test('failed undo keeps the command in the undo stack', () => {
  const log = [];
  const history = new CommandHistory();
  history.execute(command({ label: 'broken', log, failUndo: true }));
  assert.throws(() => history.undo(), /undo failed: broken/);
  assert.equal(history.canUndo(), true);
  assert.equal(history.canRedo(), false);
});

test('history is bounded and drops the oldest undo entry', () => {
  const log = [];
  const history = new CommandHistory({ limit: 2 });
  history.execute(command({ label: 'one', log }));
  history.execute(command({ label: 'two', log }));
  history.execute(command({ label: 'three', log }));
  assert.equal(history.getSnapshot().undoCount, 2);
  history.undo();
  history.undo();
  assert.deepEqual(log.slice(-2), ['undo:three', 'undo:two']);
  assert.equal(history.canUndo(), false);
});

test('empty undo and redo are harmless and return false', () => {
  const history = new CommandHistory();
  assert.equal(history.undo(), false);
  assert.equal(history.redo(), false);
});

test('clear discards undo and redo history without executing commands', () => {
  const log = [];
  const history = new CommandHistory();
  history.execute(command({ label: 'one', log }));
  history.undo();
  history.clear();
  assert.equal(history.canUndo(), false);
  assert.equal(history.canRedo(), false);
  assert.deepEqual(log, ['execute:one', 'undo:one']);
});

test('rejects invalid commands and invalid history limits', () => {
  assert.throws(() => new CommandHistory({ limit: 0 }), /positive integer/);
  assert.throws(() => new CommandHistory({ limit: 10001 }), /maximum/);
  const history = new CommandHistory();
  assert.throws(() => history.execute({ execute() {} }), /undo\(\)/);
});

test('rejects asynchronous commands to keep edit history deterministic', () => {
  const history = new CommandHistory();
  const asyncCommand = {
    execute() { return Promise.resolve(); },
    undo() {}
  };
  assert.throws(() => history.execute(asyncCommand), /synchronous/);
});

test('batch command executes in order and undoes in reverse order', () => {
  const log = [];
  const batch = new BatchCommand([
    command({ label: 'first', log }),
    command({ label: 'second', log })
  ]);
  const history = new CommandHistory();
  history.execute(batch);
  history.undo();
  history.redo();
  assert.deepEqual(log, [
    'execute:first', 'execute:second',
    'undo:second', 'undo:first',
    'execute:first', 'execute:second'
  ]);
});

test('batch execution rolls back completed commands when a later command fails', () => {
  const log = [];
  const batch = new BatchCommand([
    command({ label: 'first', log }),
    command({ label: 'second', log, failExecute: true })
  ]);
  assert.throws(() => batch.execute(), /execute failed: second/);
  assert.deepEqual(log, ['execute:first', 'execute:second', 'undo:first']);
});

test('batch rollback reports the original and rollback failures together', () => {
  const log = [];
  const batch = new BatchCommand([
    command({ label: 'first', log, failUndo: true }),
    command({ label: 'second', log, failExecute: true })
  ]);
  assert.throws(() => batch.execute(), error =>
    error instanceof AggregateError && error.errors.length === 2
  );
});

test('batch command requires at least one valid command', () => {
  assert.throws(() => new BatchCommand([]), /at least one/);
  assert.throws(() => new BatchCommand([{}]), /execute\(\)/);
});

 
test('batch undo restores completed child undos if a later undo fails', () => {
  const log = [];
  const batch = new BatchCommand([
    command({ label: 'first', log, failUndo: true }),
    command({ label: 'second', log }),
    command({ label: 'third', log })
  ]);
  batch.execute();
  assert.throws(() => batch.undo(), /undo failed: first/);
  assert.deepEqual(log, [
    'execute:first', 'execute:second', 'execute:third',
    'undo:third', 'undo:second', 'undo:first',
    'execute:second', 'execute:third'
  ]);
});
