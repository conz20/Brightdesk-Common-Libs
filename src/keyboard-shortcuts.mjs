// SPDX-License-Identifier: MIT
// Adapted from general keyboard-binding utilities in an MIT-licensed upstream
// application source release. Copyright attribution is retained in
// THIRD_PARTY_NOTICES.md. Product-specific action registries and presets are
// intentionally not included; each Brightdesk product owns those definitions.

const MODIFIER_CODES = new Set([
  'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight',
  'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight'
]);

const CODE_LABELS = Object.freeze({
  Space: 'Space', Escape: 'Esc', Delete: 'Del', Backspace: '⌫',
  Enter: 'Enter', Tab: 'Tab', Home: 'Home', End: 'End',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  Backquote: '`', Backslash: '\\', Minus: '-', Equal: '=',
  NumpadAdd: '+', NumpadSubtract: '-'
});

/** Match a binding by physical KeyboardEvent.code and exact modifiers. */
export function bindingMatchesEvent(binding, event) {
  if (!binding || !event || binding.code !== event.code) return false;
  const ctrlOrMeta = Boolean(event.ctrlKey || event.metaKey);
  return Boolean(binding.ctrl) === ctrlOrMeta
    && Boolean(binding.shift) === Boolean(event.shiftKey)
    && Boolean(binding.alt) === Boolean(event.altKey);
}

/** Capture a binding from a keydown event; a bare modifier returns null. */
export function bindingFromEvent(event) {
  if (!event || typeof event.code !== 'string' || !event.code || MODIFIER_CODES.has(event.code)) {
    return null;
  }
  return {
    code: event.code,
    ctrl: Boolean(event.ctrlKey || event.metaKey),
    shift: Boolean(event.shiftKey),
    alt: Boolean(event.altKey)
  };
}

export function bindingsEqual(left, right) {
  return Boolean(left && right)
    && left.code === right.code
    && Boolean(left.ctrl) === Boolean(right.ctrl)
    && Boolean(left.shift) === Boolean(right.shift)
    && Boolean(left.alt) === Boolean(right.alt);
}

/** Stable serialisable key for maps, conflict checks and UI keys. */
export function bindingKey(binding) {
  if (!binding || typeof binding.code !== 'string' || !binding.code) {
    throw new TypeError('A binding must include a non-empty physical key code.');
  }
  return [binding.ctrl ? 'ctrl' : '', binding.shift ? 'shift' : '', binding.alt ? 'alt' : '', binding.code]
    .filter(Boolean)
    .join('+');
}

/** Ignore ordinary shortcuts while the user is entering text. */
export function isEventFromEditableElement(event) {
  const target = event?.target;
  if (!target) return false;
  const tag = typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable === true) return true;
  return typeof target.getAttribute === 'function' && target.getAttribute('role') === 'textbox';
}

/** Resolve user overrides over preset bindings over product defaults. */
export function resolveBindings({ id, overrides = {}, presetBindings = {}, baseBindings = {} } = {}) {
  if (typeof id !== 'string' || !id) throw new TypeError('Action id is required.');
  const selected = overrides[id] ?? presetBindings[id] ?? baseBindings[id] ?? [];
  return Array.isArray(selected) ? selected.map(binding => ({ ...binding })) : [];
}

/**
 * Find collisions on the same surface; global bindings collide with every
 * surface. Pass actionsCoAvailable when a product has mutually-exclusive
 * context gates and wants to allow deliberate key sharing.
 */
export function findBindingConflicts({ action, candidate, actions, bindingsForAction, actionsCoAvailable = () => true } = {}) {
  if (!action || !candidate || !Array.isArray(actions) || typeof bindingsForAction !== 'function') {
    throw new TypeError('action, candidate, actions and bindingsForAction are required.');
  }
  return actions.filter(other => {
    if (!other || other.id === action.id) return false;
    const sameSurface = other.surface === action.surface;
    const involvesGlobal = action.surface === 'global' || other.surface === 'global';
    if (!sameSurface && !involvesGlobal) return false;
    if (!actionsCoAvailable(action, other)) return false;
    const bindings = bindingsForAction(other.id);
    return Array.isArray(bindings) && bindings.some(binding => bindingsEqual(binding, candidate));
  }).map(other => other.id);
}

function codeLabel(code) {
  if (CODE_LABELS[code]) return CODE_LABELS[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

function isMacPlatform(platform) {
  if (platform === 'mac' || platform === 'darwin') return true;
  if (platform) return false;
  return typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.platform || '');
}

/** Human-readable shortcut tokens, with macOS symbols when requested/detected. */
export function formatBindingTokens(binding, platform) {
  if (!binding || typeof binding.code !== 'string' || !binding.code) {
    throw new TypeError('A binding must include a non-empty physical key code.');
  }
  const mac = isMacPlatform(platform);
  const tokens = [];
  if (binding.ctrl) tokens.push(mac ? '⌘' : 'Ctrl');
  if (binding.shift) tokens.push(mac ? '⇧' : 'Shift');
  if (binding.alt) tokens.push(mac ? '⌥' : 'Alt');
  tokens.push(codeLabel(binding.code));
  return tokens;
}

export function formatBinding(binding, platform) {
  return formatBindingTokens(binding, platform).join(isMacPlatform(platform) ? '' : '+');
}

export function formatBindings(bindings, platform) {
  if (!Array.isArray(bindings) || bindings.length === 0) return 'Unbound';
  return bindings.map(binding => formatBinding(binding, platform)).join(' / ');
}
