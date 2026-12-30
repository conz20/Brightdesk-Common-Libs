import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOCAL_COORDINATION_CONTRACT_VERSION,
  LOCAL_COORDINATION_APP_IDS,
  LOCAL_COORDINATION_STORE_METHODS,
  validateLocalCoordinationEvent,
  assertLocalCoordinationStore
} from '../src/local-coordination-contract.mjs';

function makeEvent(overrides = {}) {
  return {
    contractVersion: 1,
    eventId: 'event-001',
    sourceApp: 'sheets',
    eventType: 'workbook.saved',
    entityType: 'document',
    entityId: 'doc-001',
    createdAt: '2026-12-31T10:00:00.000Z',
    payload: {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      byteLength: 4096,
      revision: 3
    },
    ...overrides
  };
}

test('exports the fixed ten-product coordination boundary', () => {
  assert.equal(LOCAL_COORDINATION_CONTRACT_VERSION, 1);
  assert.deepEqual(LOCAL_COORDINATION_APP_IDS, [
    'pages', 'sheets', 'slides', 'notes', 'database',
    'forms', 'lists', 'planner', 'todo', 'loop'
  ]);
});

test('accepts a bounded metadata-only event from a supported product', () => {
  const result = validateLocalCoordinationEvent(makeEvent());
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
  assert.equal(result.normalizedEvent.sourceApp, 'sheets');
  assert.equal(result.normalizedEvent.payload.byteLength, 4096);
});

test('rejects products outside the ten-app boundary', () => {
  const result = validateLocalCoordinationEvent(makeEvent({ sourceApp: 'unknown-app' }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.code === 'LOCAL_EVENT_INVALID_APP'));
});

test('rejects absolute paths, customer content and unknown payload fields', () => {
  for (const payload of [
    { filePath: '/Users/example/secret.docx' },
    { documentText: 'customer document text' },
    { formAnswers: 'private response data' },
    { credential: 'secret' }
  ]) {
    const result = validateLocalCoordinationEvent(makeEvent({ payload }));
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(error => error.code === 'LOCAL_EVENT_UNKNOWN_FIELD'));
  }
});

test('rejects nested payloads and oversized metadata', () => {
  const nested = validateLocalCoordinationEvent(makeEvent({ payload: { metadata: { state: 'saved' } } }));
  assert.equal(nested.valid, false);
  assert.ok(nested.errors.some(error => error.code === 'LOCAL_EVENT_UNKNOWN_FIELD'));

  const oversized = validateLocalCoordinationEvent(makeEvent({
    payload: { stage: 'a'.repeat(20_100) }
  }));
  assert.equal(oversized.valid, false);
  assert.ok(oversized.errors.some(error => error.code === 'LOCAL_EVENT_PAYLOAD_TOO_LARGE'));
});

test('rejects unsafe identifiers, malformed timestamps and event names', () => {
  for (const overrides of [
    { entityId: '../private/file.docx' },
    { createdAt: 'yesterday' },
    { eventType: 'Document Saved' }
  ]) {
    assert.equal(validateLocalCoordinationEvent(makeEvent(overrides)).valid, false);
  }
});

test('bounds progress and integer metadata values', () => {
  for (const payload of [
    { progress: 101 },
    { attempt: -1 },
    { byteLength: 1.5 },
    { width: 0 },
    { revision: Number.MAX_SAFE_INTEGER + 1 }
  ]) {
    const result = validateLocalCoordinationEvent(makeEvent({ payload }));
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(error => error.code === 'LOCAL_EVENT_INVALID_PAYLOAD_VALUE'));
  }
});

test('validates the local coordination adapter boundary', () => {
  const adapter = Object.fromEntries(LOCAL_COORDINATION_STORE_METHODS.map(method => [method, () => {}]));
  assert.equal(assertLocalCoordinationStore(adapter), adapter);
  assert.throws(() => assertLocalCoordinationStore({ publishEvent() {} }), /missing required method/);
  assert.throws(() => assertLocalCoordinationStore(null), /adapter object is required/);
});
