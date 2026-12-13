import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeFilenameComponent, buildSafeFilename } from '../src/safe-filename.mjs';

test('removes path and shell-unsafe characters from a filename component', () => {
  assert.equal(sanitizeFilenameComponent('report/../draft\\final:"x"?.docx'), 'report_draftfinalx.docx');
});

test('trims leading and trailing spaces and dots and avoids empty names', () => {
  assert.equal(sanitizeFilenameComponent('  .notes.txt.  '), 'notes.txt');
  assert.equal(sanitizeFilenameComponent(' . / \\ " '), 'file');
});

test('replaces repeated dots and prevents path traversal components', () => {
  assert.equal(sanitizeFilenameComponent('notes....backup'), 'notes_backup');
  assert.equal(sanitizeFilenameComponent('..'), 'file');
  assert.equal(sanitizeFilenameComponent('', { maxBytes: 1 }), 'f');
});

test('protects Windows reserved device names including suffixed names', () => {
  for (const name of ['CON', 'con.txt', 'PRN.log', 'AUX', 'NUL.data', 'COM1.txt', 'LPT9', 'COM¹.bin', 'CONIN$.txt']) {
    assert.match(sanitizeFilenameComponent(name), /^file_/i);
  }
});

test('keeps ordinary Unicode characters and truncates only at code-point boundaries', () => {
  const result = sanitizeFilenameComponent('文書'.repeat(100), { maxBytes: 24 });
  assert.equal(Buffer.byteLength(result, 'utf8') <= 24, true);
  assert.equal([...result].length, 8);
});

test('builds a safe filename with a separately sanitized extension', () => {
  assert.equal(buildSafeFilename({ name: '  quarterly/report?  ', extension: '.docx' }), 'quarterlyreport.docx');
  assert.equal(buildSafeFilename({ name: 'archive', extension: 'tar.gz' }), 'archive.tar.gz');
});

test('uses a neutral fallback for invalid or unsafe extension values', () => {
  assert.equal(buildSafeFilename({ name: 'document', extension: '../' }), 'document.bin');
  assert.equal(buildSafeFilename({ name: '   ', extension: '' }), 'file.bin');
});

test('bounds filename stem and extension lengths independently', () => {
  const filename = buildSafeFilename({ name: 'a'.repeat(500), extension: 'x'.repeat(80) });
  const [stem, extension] = filename.split('.');
  assert.equal(Buffer.byteLength(stem, 'utf8') <= 200, true);
  assert.equal(Buffer.byteLength(extension, 'utf8') <= 32, true);
});

test('rejects malformed arguments and invalid limits', () => {
  assert.throws(() => sanitizeFilenameComponent(null), /string/i);
  assert.throws(() => sanitizeFilenameComponent('name', { maxBytes: 0 }), /maxBytes/i);
  assert.throws(() => buildSafeFilename(null), /object/i);
  assert.throws(() => buildSafeFilename({ name: 7, extension: 'txt' }), /name/i);
});
