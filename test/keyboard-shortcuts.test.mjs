import test from 'node:test';
import assert from 'node:assert/strict';
import {
  bindingMatchesEvent, bindingFromEvent, bindingsEqual, bindingKey,
  isEventFromEditableElement, resolveBindings, findBindingConflicts,
  formatBinding, formatBindings
} from '../src/keyboard-shortcuts.mjs';

test('keyboard shortcuts match by physical code and treat Ctrl and Meta as equivalent', () => {
  assert.equal(bindingMatchesEvent({ code: 'KeyZ', ctrl: true }, { code: 'KeyZ', metaKey: true }), true);
  assert.equal(bindingMatchesEvent({ code: 'KeyW' }, { code: 'KeyW', key: 'z' }), true);
  assert.equal(bindingMatchesEvent({ code: 'KeyZ', ctrl: true }, { code: 'KeyZ', ctrlKey: true, shiftKey: true }), false);
});

test('capturing a binding ignores a bare modifier and preserves the modifiers', () => {
  assert.equal(bindingFromEvent({ code: 'ShiftLeft', shiftKey: true }), null);
  assert.deepEqual(bindingFromEvent({ code: 'KeyD', ctrlKey: true, shiftKey: true }), {
    code: 'KeyD', ctrl: true, shift: true, alt: false
  });
});

test('binding equality and stable key normalise missing false modifiers', () => {
  assert.equal(bindingsEqual({ code: 'KeyA' }, { code: 'KeyA', ctrl: false, shift: false, alt: false }), true);
  assert.equal(bindingKey({ code: 'KeyA', ctrl: true, shift: true }), 'ctrl+shift+KeyA');
  assert.throws(() => bindingKey({}), /physical key code/);
});

test('editable targets are detected without blocking other controls', () => {
  assert.equal(isEventFromEditableElement({ target: { tagName: 'INPUT' } }), true);
  assert.equal(isEventFromEditableElement({ target: { tagName: 'DIV', isContentEditable: true } }), true);
  assert.equal(isEventFromEditableElement({ target: { tagName: 'BUTTON' } }), false);
  assert.equal(isEventFromEditableElement({ target: null }), false);
});

test('binding resolution prefers user overrides then preset then base', () => {
  const base = [{ code: 'KeyA' }];
  const preset = [{ code: 'KeyB' }];
  const override = [{ code: 'KeyC' }];
  assert.deepEqual(resolveBindings({ id: 'x', baseBindings: { x: base } }), base);
  assert.deepEqual(resolveBindings({ id: 'x', baseBindings: { x: base }, presetBindings: { x: preset } }), preset);
  assert.deepEqual(resolveBindings({ id: 'x', baseBindings: { x: base }, presetBindings: { x: preset }, overrides: { x: override } }), override);
});

test('global shortcuts conflict across surfaces and context-exclusive actions can share a key', () => {
  const global = { id: 'global.sidebar', surface: 'global' };
  const page = { id: 'pages.bold', surface: 'pages' };
  const sheet = { id: 'sheets.bold', surface: 'sheets' };
  const actions = [global, page, sheet];
  const getBindings = id => id === 'pages.bold' ? [{ code: 'KeyB', ctrl: true }] : [];
  assert.deepEqual(findBindingConflicts({ action: global, candidate: { code: 'KeyB', ctrl: true }, actions, bindingsForAction: getBindings }), ['pages.bold']);
  assert.deepEqual(findBindingConflicts({ action: page, candidate: { code: 'KeyB', ctrl: true }, actions, bindingsForAction: getBindings, actionsCoAvailable: () => false }), []);
});

test('shortcut formatting is platform-aware and handles unbound actions', () => {
  assert.equal(formatBinding({ code: 'KeyZ', ctrl: true, shift: true }, 'mac'), '⌘⇧Z');
  assert.equal(formatBinding({ code: 'KeyZ', ctrl: true, shift: true }, 'win32'), 'Ctrl+Shift+Z');
  assert.equal(formatBindings([], 'mac'), 'Unbound');
  assert.equal(formatBindings([{ code: 'Space' }, { code: 'ArrowLeft' }], 'linux'), 'Space / ←');
});
