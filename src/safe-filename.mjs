// SPDX-License-Identifier: MIT
//
// Brightdesk-owned, framework-neutral filename helpers. Safe-component
// filtering, output length bounds and Windows reserved-name handling are
// adapted from a permissively licensed upstream download-name helper.
// Provenance and the selected MIT licence are recorded in THIRD_PARTY_NOTICES.md.

const DEFAULT_MAX_STEM_BYTES = 200;
const DEFAULT_MAX_EXTENSION_BYTES = 32;
const MAX_COMPONENT_BYTES = 240;
const DEFAULT_FALLBACK_NAME = 'file';
const DEFAULT_FALLBACK_EXTENSION = 'bin';
const UNSAFE_CHARACTERS = new Set([
  '/', '\\', "'", '"', '`', '%', '<', '>', '|', ':', '*', '?', '\0'
]);
const RESERVED_WINDOWS_NAMES = new Set([
  'CON', 'PRN', 'AUX', 'NUL', 'CONIN$', 'CONOUT$', 'CLOCK$',
  'COM¹', 'COM²', 'COM³', 'LPT¹', 'LPT²', 'LPT³'
]);

function utf8ByteLength(value) {
  let length = 0;
  for (const character of value) {
    const codePoint = character.codePointAt(0);
    if (codePoint <= 0x7f) length += 1;
    else if (codePoint <= 0x7ff) length += 2;
    else if (codePoint <= 0xffff) length += 3;
    else length += 4;
  }
  return length;
}

function truncateUtf8(value, maxBytes) {
  let result = '';
  let bytes = 0;
  for (const character of value) {
    const nextBytes = utf8ByteLength(character);
    if (bytes + nextBytes > maxBytes) break;
    result += character;
    bytes += nextBytes;
  }
  return result;
}

function validateLimit(value, label) {
  if (!Number.isInteger(value) || value < 1 || value > MAX_COMPONENT_BYTES) {
    throw new RangeError(`${label} must be an integer from 1 to ${MAX_COMPONENT_BYTES} bytes.`);
  }
  return value;
}

function isReservedWindowsName(value) {
  const stem = value.split('.', 1)[0].trimEnd().toUpperCase();
  return RESERVED_WINDOWS_NAMES.has(stem) ||
    ['COM', 'LPT'].some(prefix => /^[1-9]$/.test(stem.slice(prefix.length)) && stem.startsWith(prefix));
}

function sanitizeComponentValue(value, maxBytes, fallback) {
  let safe = Array.from(value)
    .filter(character => !UNSAFE_CHARACTERS.has(character) && !/\p{Cc}/u.test(character))
    .join('')
    .replace(/\.{2,}/gu, '_')
    .trim()
    .replace(/^[.\s]+|[.\s]+$/gu, '');

  safe = truncateUtf8(safe, maxBytes)
    .trim()
    .replace(/^[.\s]+|[.\s]+$/gu, '');

  if (!safe || safe === '_') safe = truncateUtf8(fallback, maxBytes);
  if (isReservedWindowsName(safe)) {
    safe = truncateUtf8(`file_${safe}`, maxBytes);
  }
  return safe || truncateUtf8(fallback, maxBytes);
}

/**
 * Sanitizes one filename component, not a path. Separators and shell-unsafe
 * characters are removed, repeated dots are replaced, and reserved Windows
 * device names are prefixed. Output is bounded in UTF-8 bytes.
 */
export function sanitizeFilenameComponent(value, options = {}) {
  if (typeof value !== 'string') {
    throw new TypeError('Filename component must be a string.');
  }
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('Filename component options must be an object.');
  }
  const maxBytes = validateLimit(options.maxBytes ?? DEFAULT_MAX_STEM_BYTES, 'maxBytes');
  return sanitizeComponentValue(value, maxBytes, DEFAULT_FALLBACK_NAME);
}

/**
 * Builds a safe basename from a display name and a simple file extension.
 * The returned string never contains a directory separator.
 */
export function buildSafeFilename(options = {}) {
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new TypeError('Filename options must be an object.');
  }
  const {
    name,
    extension,
    maxStemBytes = DEFAULT_MAX_STEM_BYTES,
    maxExtensionBytes = DEFAULT_MAX_EXTENSION_BYTES
  } = options;
  if (typeof name !== 'string') {
    throw new TypeError('Filename name must be a string.');
  }
  if (typeof extension !== 'string') {
    throw new TypeError('Filename extension must be a string.');
  }
  validateLimit(maxStemBytes, 'maxStemBytes');
  validateLimit(maxExtensionBytes, 'maxExtensionBytes');

  const stem = sanitizeComponentValue(name, maxStemBytes, DEFAULT_FALLBACK_NAME);
  let safeExtension = sanitizeComponentValue(extension, maxExtensionBytes, '');
  safeExtension = safeExtension.replace(/^\.+|\.+$/gu, '');
  if (!/^[a-z0-9]+(?:[._+-][a-z0-9]+)*$/i.test(safeExtension)) {
    safeExtension = DEFAULT_FALLBACK_EXTENSION;
  }

  return `${stem}.${safeExtension}`;
}
