# Command history API

## Purpose

This module provides a small framework-neutral command history for synchronous document and presentation edits. It adapts the general command pattern and grouped-command ideas from a permissively licensed editor implementation, while keeping Brightdesk's API language-native and independent of that editor's UI and state model.

## API

Import `CommandHistory` and `BatchCommand` from `brightdesk-common-libs/command-history`, or from the package root.

A command must provide:

- `execute()` to apply the edit.
- `undo()` to reverse that edit.
- Optional `redo()` when replay needs different logic; otherwise `execute()` is used again.

`CommandHistory` provides:

| Method | Behaviour |
| --- | --- |
| `new CommandHistory({ limit = 100 })` | Creates bounded in-memory history. Limit must be an integer from 1 to 10,000. |
| `execute(command)` | Executes a command and records it only after success. A successful new edit clears the redo branch. |
| `undo()` | Reverses the latest edit and returns `true`; returns `false` when empty. |
| `redo()` | Replays the latest undone edit and returns `true`; returns `false` when empty. |
| `canUndo()` / `canRedo()` | Reports whether the corresponding operation is available. |
| `clear()` | Discards both stacks without changing document content. |
| `getSnapshot()` | Returns a frozen status object with counts and the configured limit. |

`BatchCommand` groups multiple commands as one user-visible history entry. It executes children in order, undoes them in reverse order, and redoes in order. If a later child fails during execution or redo, already completed children are rolled back. If rollback also fails, an `AggregateError` preserves the primary and rollback failures. A failed batch undo attempts to restore the children it had already undone.

## Example

```js
import { BatchCommand, CommandHistory } from 'brightdesk-common-libs/command-history';

const history = new CommandHistory({ limit: 100 });

const insertText = {
  execute() { editor.insertText('Hello'); },
  undo() { editor.deleteRange(0, 5); }
};

history.execute(insertText);
history.undo();
history.redo();

const addTwoItems = new BatchCommand([insertText, anotherEdit]);
history.execute(addTwoItems);
```

The example is illustrative; each product must implement its own document-aware command state and exact undo ranges.

## Safety and integration rules

- Commands are synchronous. Do not put network requests, filesystem work, resource downloads, microphone capture, speech recognition, print submission or other long-running operations into edit history.
- A command's `execute()`, `redo()` or `undo()` must either finish successfully or leave its own state unchanged when it throws. The batch can roll back earlier successful children, but it cannot repair a child that partially mutated its state before throwing.
- Keep document models, cell references, selection state, persistence, autosave and UI messages in the owning product.
- Store only command objects in this history. It does not serialize document state, save snapshots, create recovery archives or replace a product's persistence layer.
- Keep memory bounded. A command may hold references to old/new values, so products must avoid retaining unnecessarily large binary payloads.
- Integrate one product at a time, with product-specific tests covering editing, undo, redo, branching after undo, batch failure and document save/reopen behavior.

## Current adoption status

This is a shared library foundation only. No customer product is claimed as an integrated consumer by this change. Brightdesk Sheets keeps its existing snapshot-based history until its own migration is separately designed and tested.
