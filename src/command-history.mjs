// SPDX-License-Identifier: MIT
//
// This module adapts the general command/undo/redo and grouped-command
// patterns from a permissively licensed upstream editor. Attribution and
// the selected MIT licence are retained in THIRD_PARTY_NOTICES.md.

function validateCommand(command, label = 'command') {
  if (!command || typeof command !== 'object' || Array.isArray(command)) {
    throw new TypeError(`${label} must be an object with execute() and undo() methods.`);
  }
  if (typeof command.execute !== 'function' || typeof command.undo !== 'function') {
    throw new TypeError(`${label} must provide execute() and undo() methods.`);
  }
  if (command.redo !== undefined && typeof command.redo !== 'function') {
    throw new TypeError(`${label}.redo must be a function when provided.`);
  }
  return command;
}

function invokeSynchronous(operation, methodName) {
  const result = operation();
  if (result !== null && result !== undefined && typeof result.then === 'function') {
    // Avoid an unhandled rejection if a caller accidentally returns a Promise.
    Promise.resolve(result).catch(() => {});
    throw new TypeError(`${methodName}() must be synchronous; asynchronous work belongs outside edit history.`);
  }
  return result;
}

function throwBatchError(primaryError, rollbackErrors, action) {
  if (rollbackErrors.length === 0) throw primaryError;
  throw new AggregateError(
    [primaryError, ...rollbackErrors],
    `Batch command ${action} failed and one or more rollback operations also failed.`
  );
}

function runBatch(commands, action, rollbackAction) {
  const completed = [];
  const results = [];

  for (const command of commands) {
    const operation = action === 'redo'
      ? (typeof command.redo === 'function' ? command.redo : command.execute)
      : command[action];
    try {
      results.push(invokeSynchronous(operation.bind(command), action));
      completed.push(command);
    } catch (error) {
      const rollbackErrors = [];
      for (const finished of completed.reverse()) {
        try {
          invokeSynchronous(finished[rollbackAction].bind(finished), rollbackAction);
        } catch (rollbackError) {
          rollbackErrors.push(rollbackError);
        }
      }
      throwBatchError(error, rollbackErrors, action);
    }
  }

  return results;
}

/**
 * Groups synchronous edit commands into one undo/redo step.
 *
 * Every child command must implement execute() and undo(); redo() is optional
 * and defaults to execute(). A child execute()/redo() method must either finish
 * successfully or leave its own state unchanged when it throws. The batch
 * automatically undoes all earlier successful children if a later child fails.
 */
export class BatchCommand {
  #commands;

  constructor(commands) {
    if (!Array.isArray(commands) || commands.length === 0) {
      throw new TypeError('BatchCommand requires at least one command.');
    }
    this.#commands = commands.map((command, index) =>
      validateCommand(command, `commands[${index}]`)
    );
  }

  execute() {
    return runBatch(this.#commands, 'execute', 'undo');
  }

  undo() {
    const undone = [];
    for (const command of [...this.#commands].reverse()) {
      try {
        invokeSynchronous(command.undo.bind(command), 'undo');
        undone.push(command);
      } catch (error) {
        const rollbackErrors = [];
        for (const completed of undone.reverse()) {
          const operation = typeof completed.redo === 'function' ? completed.redo : completed.execute;
          try {
            invokeSynchronous(operation.bind(completed), 'redo');
          } catch (rollbackError) {
            rollbackErrors.push(rollbackError);
          }
        }
        throwBatchError(error, rollbackErrors, 'undo');
      }
    }
    return true;
  }

  redo() {
    return runBatch(this.#commands, 'redo', 'undo');
  }
}

/**
 * Bounded, in-memory history for synchronous document-edit commands.
 *
 * The history stores command objects, not document snapshots or file data.
 * Commands must own their own reversible state and must not perform network,
 * filesystem, microphone, printer or other asynchronous operations.
 */
export class CommandHistory {
  #undoStack = [];
  #redoStack = [];
  #limit;

  constructor({ limit = 100 } = {}) {
    if (!Number.isInteger(limit) || limit < 1) {
      throw new TypeError('Command history limit must be a positive integer.');
    }
    if (limit > 10_000) {
      throw new RangeError('Command history limit exceeds the maximum of 10000 entries.');
    }
    this.#limit = limit;
  }

  execute(command) {
    validateCommand(command);
    const result = invokeSynchronous(command.execute.bind(command), 'execute');
    this.#undoStack.push(command);
    if (this.#undoStack.length > this.#limit) this.#undoStack.shift();
    this.#redoStack.length = 0;
    return result;
  }

  undo() {
    if (this.#undoStack.length === 0) return false;
    const command = this.#undoStack[this.#undoStack.length - 1];
    invokeSynchronous(command.undo.bind(command), 'undo');
    this.#undoStack.pop();
    this.#redoStack.push(command);
    return true;
  }

  redo() {
    if (this.#redoStack.length === 0) return false;
    const command = this.#redoStack[this.#redoStack.length - 1];
    const operation = typeof command.redo === 'function' ? command.redo : command.execute;
    invokeSynchronous(operation.bind(command), 'redo');
    this.#redoStack.pop();
    this.#undoStack.push(command);
    if (this.#undoStack.length > this.#limit) this.#undoStack.shift();
    return true;
  }

  canUndo() {
    return this.#undoStack.length > 0;
  }

  canRedo() {
    return this.#redoStack.length > 0;
  }

  clear() {
    this.#undoStack.length = 0;
    this.#redoStack.length = 0;
  }

  getSnapshot() {
    return Object.freeze({
      canUndo: this.canUndo(),
      canRedo: this.canRedo(),
      undoCount: this.#undoStack.length,
      redoCount: this.#redoStack.length,
      limit: this.#limit
    });
  }
}
