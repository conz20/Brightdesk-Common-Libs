'use strict';

/** Version of the metadata-only app-to-app coordination event contract. */
export const LOCAL_COORDINATION_CONTRACT_VERSION = 1;

/** Canonical internal app IDs used by the ten Brightdesk customer products. */
export const LOCAL_COORDINATION_APP_IDS = Object.freeze([
  'pages', 'sheets', 'slides', 'notes', 'database',
  'forms', 'lists', 'planner', 'todo', 'loop'
]);

export const LOCAL_COORDINATION_EVENT_LIMITS = Object.freeze({
  maxEventBytes: 16 * 1024,
  maxEventIdLength: 128,
  maxEventTypeLength: 64,
  maxEntityIdLength: 128,
  maxEntityTypeLength: 32,
  maxPayloadFields: 24,
  maxStringValueLength: 128,
  maxPendingEvents: 1_000
});

/**
 * Required methods for a product-owned adapter backed by Brightdesk's local store.
 * The adapter implementation owns SQLite connections, transactions and cursors.
 */
export const LOCAL_COORDINATION_STORE_METHODS = Object.freeze([
  'publishEvent',
  'readPendingEvents',
  'acknowledgeEvents',
  'close'
]);

const APP_IDS = new Set(LOCAL_COORDINATION_APP_IDS);
const TOP_LEVEL_FIELDS = Object.freeze([
  'contractVersion', 'eventId', 'sourceApp', 'eventType', 'entityType',
  'entityId', 'createdAt', 'payload'
]);
const ID_FIELDS = new Set(['assetId', 'boardId', 'documentId', 'formId', 'itemId', 'recordId']);
const TOKEN_FIELDS = new Set(['contentType', 'operation', 'stage', 'state', 'status']);
const INTEGER_LIMITS = Object.freeze({
  attempt: { min: 0, max: 1_000_000 },
  byteLength: { min: 0, max: Number.MAX_SAFE_INTEGER },
  count: { min: 0, max: 1_000_000_000 },
  durationMs: { min: 0, max: Number.MAX_SAFE_INTEGER },
  height: { min: 1, max: 1_000_000 },
  revision: { min: 0, max: Number.MAX_SAFE_INTEGER },
  schemaVersion: { min: 1, max: 1_000_000 },
  width: { min: 1, max: 1_000_000 }
});
const PAYLOAD_FIELDS = new Set([
  'assetId', 'attempt', 'boardId', 'byteLength', 'contentType', 'count',
  'digest', 'documentId', 'durationMs', 'formId', 'height', 'itemId',
  'mimeType', 'operation', 'ownerApp', 'progress', 'recordId', 'revision',
  'schemaVersion', 'sourceApp', 'stage', 'state', 'status', 'width'
]);
const IDENTIFIER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const EVENT_TYPE_PATTERN = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+){1,3}$/;
const ENTITY_TYPE_PATTERN = /^[a-z][a-z0-9-]{0,31}$/;
const TOKEN_PATTERN = /^[a-z][a-z0-9._:-]{0,63}$/;
const MIME_TYPE_PATTERN = /^[A-Za-z0-9!#$&^_.+-]{1,127}\/[A-Za-z0-9!#$&^_.+-]{1,127}$/;
const SHA256_PATTERN = /^[a-f0-9]{64}$/;

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function addError(errors, code, path, message) {
  errors.push({ code, path, message });
}

function isCanonicalUtcTimestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  const milliseconds = Date.parse(value);
  return Number.isFinite(milliseconds) && new Date(milliseconds).toISOString() === value;
}

function validatePayload(payload, errors) {
  if (!isPlainObject(payload)) {
    addError(errors, 'LOCAL_EVENT_INVALID_PAYLOAD', 'payload', 'Payload must be a plain metadata object.');
    return null;
  }

  const keys = Object.keys(payload);
  if (keys.length > LOCAL_COORDINATION_EVENT_LIMITS.maxPayloadFields) {
    addError(errors, 'LOCAL_EVENT_TOO_MANY_FIELDS', 'payload', 'Payload contains too many metadata fields.');
  }

  for (const key of keys) {
    const value = payload[key];
    const fieldPath = 'payload.' + key;
    if (!PAYLOAD_FIELDS.has(key)) {
      addError(errors, 'LOCAL_EVENT_UNKNOWN_FIELD', fieldPath, 'Only approved, non-content metadata fields are permitted.');
      continue;
    }

    if (ID_FIELDS.has(key)) {
      if (typeof value !== 'string' || !IDENTIFIER_PATTERN.test(value)) {
        addError(errors, 'LOCAL_EVENT_INVALID_PAYLOAD_VALUE', fieldPath, 'The value must be a bounded opaque identifier.');
      }
      continue;
    }

    if (TOKEN_FIELDS.has(key)) {
      if (typeof value !== 'string' || value.length > LOCAL_COORDINATION_EVENT_LIMITS.maxStringValueLength || !TOKEN_PATTERN.test(value)) {
        addError(errors, 'LOCAL_EVENT_INVALID_PAYLOAD_VALUE', fieldPath, 'The value must be a short machine-readable token.');
      }
      continue;
    }

    if (key === 'ownerApp' || key === 'sourceApp') {
      if (typeof value !== 'string' || !APP_IDS.has(value)) {
        addError(errors, 'LOCAL_EVENT_INVALID_PAYLOAD_VALUE', fieldPath, 'The app ID is not part of the supported Brightdesk product set.');
      }
      continue;
    }

    if (key === 'mimeType') {
      if (typeof value !== 'string' || !MIME_TYPE_PATTERN.test(value)) {
        addError(errors, 'LOCAL_EVENT_INVALID_PAYLOAD_VALUE', fieldPath, 'The MIME type is invalid.');
      }
      continue;
    }

    if (key === 'digest') {
      if (typeof value !== 'string' || !SHA256_PATTERN.test(value)) {
        addError(errors, 'LOCAL_EVENT_INVALID_PAYLOAD_VALUE', fieldPath, 'The content digest must be a lowercase SHA-256 value.');
      }
      continue;
    }

    if (key === 'progress') {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) {
        addError(errors, 'LOCAL_EVENT_INVALID_PAYLOAD_VALUE', fieldPath, 'Progress must be a finite number between 0 and 100.');
      }
      continue;
    }

    const integerLimit = INTEGER_LIMITS[key];
    if (integerLimit && (!Number.isSafeInteger(value) || value < integerLimit.min || value > integerLimit.max)) {
      addError(errors, 'LOCAL_EVENT_INVALID_PAYLOAD_VALUE', fieldPath, 'The integer is outside the supported safe range.');
    }
  }

  try {
    const serialized = JSON.stringify(payload);
    if (typeof serialized !== 'string' || new TextEncoder().encode(serialized).byteLength > LOCAL_COORDINATION_EVENT_LIMITS.maxEventBytes) {
      addError(errors, 'LOCAL_EVENT_PAYLOAD_TOO_LARGE', 'payload', 'The event payload exceeds the 16 KiB limit.');
    }
  } catch {
    addError(errors, 'LOCAL_EVENT_INVALID_PAYLOAD', 'payload', 'Payload must contain only serialisable metadata values.');
  }

  return { ...payload };
}

/**
 * Validates an app-to-app event before it is written to the shared local event log.
 * Payloads are deliberately flat and metadata-only: document text, form answers,
 * prompts, credentials, absolute paths and arbitrary customer content are excluded.
 */
export function validateLocalCoordinationEvent(input) {
  const errors = [];
  if (!isPlainObject(input)) {
    return {
      valid: false,
      normalizedEvent: null,
      errors: [{ code: 'LOCAL_EVENT_INVALID_OBJECT', path: '', message: 'Event must be a plain object.' }]
    };
  }

  for (const key of Object.keys(input)) {
    if (!TOP_LEVEL_FIELDS.includes(key)) {
      addError(errors, 'LOCAL_EVENT_UNKNOWN_FIELD', key, 'This field is not part of the current coordination contract.');
    }
  }

  if (input.contractVersion !== LOCAL_COORDINATION_CONTRACT_VERSION) {
    addError(errors, 'LOCAL_EVENT_UNSUPPORTED_VERSION', 'contractVersion', 'The event contract version is not supported.');
  }
  if (typeof input.eventId !== 'string' || input.eventId.length > LOCAL_COORDINATION_EVENT_LIMITS.maxEventIdLength || !IDENTIFIER_PATTERN.test(input.eventId)) {
    addError(errors, 'LOCAL_EVENT_INVALID_ID', 'eventId', 'Event ID must be a bounded opaque identifier.');
  }
  if (typeof input.sourceApp !== 'string' || !APP_IDS.has(input.sourceApp)) {
    addError(errors, 'LOCAL_EVENT_INVALID_APP', 'sourceApp', 'Source app must be one of the ten Brightdesk customer products.');
  }
  if (typeof input.eventType !== 'string' || input.eventType.length > LOCAL_COORDINATION_EVENT_LIMITS.maxEventTypeLength || !EVENT_TYPE_PATTERN.test(input.eventType)) {
    addError(errors, 'LOCAL_EVENT_INVALID_TYPE', 'eventType', 'Event type must be a short machine-readable name.');
  }
  if (typeof input.entityType !== 'string' || input.entityType.length > LOCAL_COORDINATION_EVENT_LIMITS.maxEntityTypeLength || !ENTITY_TYPE_PATTERN.test(input.entityType)) {
    addError(errors, 'LOCAL_EVENT_INVALID_ENTITY_TYPE', 'entityType', 'Entity type must be a short lowercase identifier.');
  }
  if (typeof input.entityId !== 'string' || input.entityId.length > LOCAL_COORDINATION_EVENT_LIMITS.maxEntityIdLength || !IDENTIFIER_PATTERN.test(input.entityId)) {
    addError(errors, 'LOCAL_EVENT_INVALID_ENTITY_ID', 'entityId', 'Entity ID must be a bounded opaque identifier.');
  }
  if (!isCanonicalUtcTimestamp(input.createdAt)) {
    addError(errors, 'LOCAL_EVENT_INVALID_TIMESTAMP', 'createdAt', 'Timestamp must be a canonical UTC ISO-8601 value.');
  }

  const normalizedPayload = validatePayload(input.payload, errors);
  const eventBytes = (() => {
    try { return new TextEncoder().encode(JSON.stringify(input)).byteLength; }
    catch { return Number.POSITIVE_INFINITY; }
  })();
  if (eventBytes > LOCAL_COORDINATION_EVENT_LIMITS.maxEventBytes) {
    addError(errors, 'LOCAL_EVENT_TOO_LARGE', '', 'The complete event exceeds the 16 KiB limit.');
  }

  const normalizedEvent = errors.length === 0
    ? Object.freeze({
        contractVersion: LOCAL_COORDINATION_CONTRACT_VERSION,
        eventId: input.eventId,
        sourceApp: input.sourceApp,
        eventType: input.eventType,
        entityType: input.entityType,
        entityId: input.entityId,
        createdAt: input.createdAt,
        payload: Object.freeze(normalizedPayload)
      })
    : null;

  return { valid: errors.length === 0, normalizedEvent, errors };
}

/** Checks and returns a product's local coordination adapter without wrapping it. */
export function assertLocalCoordinationStore(adapter) {
  if (!adapter || typeof adapter !== 'object') {
    throw new TypeError('A local coordination adapter object is required.');
  }
  for (const method of LOCAL_COORDINATION_STORE_METHODS) {
    if (typeof adapter[method] !== 'function') {
      throw new TypeError('Local coordination adapter is missing required method ' + method + '().');
    }
  }
  return adapter;
}
