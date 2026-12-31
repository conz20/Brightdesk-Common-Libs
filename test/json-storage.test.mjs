import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import {
  cloneJsonValue,
  readJsonValue,
  writeJsonValue
} from '../src/json-storage.mjs';

const browserSource = readFileSync(new URL('../src/browser/json-storage.js', import.meta.url), 'utf8');

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(String(key), String(value)); },
    removeItem(key) { values.delete(key); },
    values
  };
}

test('cloneJsonValue creates a detached JSON-compatible copy', () => {
  const value = { title: 'Draft', rows: [[1, 2], [3, 4]] };
  const copy = cloneJsonValue(value);
  copy.rows[0][0] = 99;
  assert.equal(value.rows[0][0], 1);
  assert.deepEqual(copy, { title: 'Draft', rows: [[99, 2], [3, 4]] });
});

test('cloneJsonValue rejects values that cannot be represented as JSON', () => {
  assert.throws(() => cloneJsonValue(undefined), /JSON-compatible value/i);
  const circular = {}; circular.self = circular;
  assert.throws(() => cloneJsonValue(circular), /JSON-compatible value/i);
});

test('readJsonValue prefers the primary key and falls back to an earlier version key', () => {
  const storage = createStorage({
    'brightdesk-docs-v2': JSON.stringify({ old: true }),
    'brightdesk-docs-v3': JSON.stringify({ current: true })
  });
  assert.deepEqual(readJsonValue(storage, 'brightdesk-docs-v3', { fallbackKeys: ['brightdesk-docs-v2'] }), { current: true });
  storage.removeItem('brightdesk-docs-v3');
  assert.deepEqual(readJsonValue(storage, 'brightdesk-docs-v3', { fallbackKeys: ['brightdesk-docs-v2'] }), { old: true });
});

test('readJsonValue returns a cloned default when every key is absent', () => {
  const storage = createStorage();
  const fallback = { docs: [] };
  const value = readJsonValue(storage, 'missing', { fallbackKeys: ['older'], fallbackValue: fallback });
  value.docs.push('new');
  assert.deepEqual(fallback, { docs: [] });
});

test('readJsonValue rejects corrupt JSON rather than silently overwriting it', () => {
  const storage = createStorage({ current: '{invalid' });
  assert.throws(() => readJsonValue(storage, 'current'), /invalid JSON stored under key current/i);
});

test('readJsonValue rejects duplicate top-level and nested JSON object keys', () => {
  const topLevel = createStorage({ current: '{"title":"first","title":"second"}' });
  assert.throws(() => readJsonValue(topLevel, 'current'), /duplicate object keys/i);

  const nested = createStorage({ current: '{"document":{"id":1,"id":2}}' });
  assert.throws(() => readJsonValue(nested, 'current'), /duplicate object keys/i);
});

test('readJsonValue rejects escaped-equivalent duplicate JSON keys', () => {
  const escapedKey = String.fromCharCode(92) + 'u0069d';
  const storage = createStorage({ current: '{"id":"first","' + escapedKey + '":"second"}' });
  assert.throws(() => readJsonValue(storage, 'current'), /duplicate object keys/i);
});

test('readJsonValue allows key-like text inside ordinary JSON string values', () => {
  const value = { description: 'This string contains "id":"other" and { braces }.', id: 'actual' };
  const storage = createStorage({ current: JSON.stringify(value) });
  assert.deepEqual(readJsonValue(storage, 'current'), value);
});

test('readJsonValue can apply a caller-provided data contract', () => {
  const storage = createStorage({ current: JSON.stringify({ title: 7 }) });
  const result = readJsonValue(storage, 'current', {
    fallbackValue: { title: 'New document' },
    validate: value => typeof value?.title === 'string'
  });
  assert.deepEqual(result, { title: 'New document' });
});

test('writeJsonValue stores a serialisable value and returns the storage key', () => {
  const storage = createStorage();
  const result = writeJsonValue(storage, 'brightdesk-docs-v3', { pages: [{ title: 'Draft' }] });
  assert.equal(result.key, 'brightdesk-docs-v3');
  assert.equal(result.characterCount, JSON.stringify({ pages: [{ title: 'Draft' }] }).length);
  assert.deepEqual(JSON.parse(storage.getItem('brightdesk-docs-v3')), { pages: [{ title: 'Draft' }] });
});

test('writeJsonValue propagates storage failures to the calling product', () => {
  const failingStorage = { setItem() { throw new Error('storage full'); } };
  assert.throws(() => writeJsonValue(failingStorage, 'data', { value: true }), /storage full/);
});

test('browser entry exposes the same JSON storage API without module or network access', () => {
  const context = vm.createContext({ document: {} });
  vm.runInContext(browserSource, context);
  const api = context.BrightdeskCommonLibs;
  assert.equal(typeof api.cloneJsonValue, 'function');
  assert.equal(typeof api.readJsonValue, 'function');
  assert.equal(typeof api.writeJsonValue, 'function');
  const storage = createStorage();
  api.writeJsonValue(storage, 'brightdesk-notes-v1', { title: 'Local note' });
  assert.equal(api.readJsonValue(storage, 'brightdesk-notes-v1').title, 'Local note');
});
