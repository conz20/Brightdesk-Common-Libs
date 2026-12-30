# Local media and background work contracts

> **Status:** Proposed API contract. The shared event-envelope validator is implemented in `src/local-coordination-contract.mjs`; the durable SQLite adapter and product integrations are separate implementation work.

Common Libraries owns small, framework-neutral contracts. It must not depend on Electron, browser globals, a product repository, a package registry at runtime, network APIs or Brightdesk-AI.

## Background work record

A product may use a shared record for long-running local operations such as import, export, thumbnail generation or archive verification.

Required metadata:

- schema version;
- product-generated opaque job ID and operation type;
- state: `queued`, `running`, `succeeded`, `failed` or `cancelled`;
- created and updated timestamps;
- bounded progress value and stage identifier;
- attempt number and a versioned checkpoint;
- optional stable idempotency key;
- a sanitised error code for failed work.

Do not put document text, form answers, prompts, credentials, cookies, API keys or absolute file paths into shared event payloads. Product-specific payloads remain inside product-owned local storage.

## Cross-product local coordination

The coordination event contract lets the ten products exchange small, versioned signals without sharing ownership of each other's documents or records. The canonical internal app IDs are `pages`, `sheets`, `slides`, `notes`, `database`, `forms`, `lists`, `planner`, `todo` and `loop`.

A product event contains a version, opaque event and entity IDs, source app, machine-readable event/entity types, a UTC timestamp and a flat metadata-only payload. The validator rejects unknown fields, nested payloads, unsafe identifiers, invalid values and events larger than 16 KiB. It does not accept document text, form answers, prompts, credentials, absolute paths or arbitrary customer content.

The local storage adapter contract is deliberately small:

- `publishEvent(event)` validates and durably appends one event, returning its local sequence number.
- `readPendingEvents(consumerApp)` returns bounded, not-yet-acknowledged events for that consumer.
- `acknowledgeEvents(consumerApp, throughSequence)` advances that consumer's durable cursor.
- `close()` releases the local database connection.

The SQLite implementation belongs in Brightdesk Engine; the products call it through their trusted main-process adapters. The shared database is local to the device. Use transactions and a concurrency-safe journal mode; keep document bytes, form answers, task bodies and product-specific records in each product's own storage. An event is a coordination signal, not telemetry, cloud sync or a substitute for a Planner or To Do task. The common validator and adapter-shape check do not themselves provide SQLite persistence.

## State rules

- Queued work may start or be cancelled.
- Running work may succeed, fail or be cancelled.
- Failed work may be retried only through an explicit, validated retry path.
- A succeeded or cancelled job is terminal unless a new job is created.
- Recovery must not assume that an operation is safe to repeat. Use checkpoints and idempotency protection where a multi-step local operation can be repeated.

## Media preview descriptor

A media descriptor may expose an opaque local asset key, detected media type, byte length, image dimensions, duration where relevant, and content digest. It must not expose absolute paths or assume a remote URL. The product resolves the opaque key through its own trusted local file service.

## Storage and distribution

- Reuse the storage-adapter boundary already established by the JSON storage API.
- Keep schemas versioned and validate data before returning it to a caller.
- Let the product own persistence migrations, user messages and data-recovery UX.
- Export browser-compatible source for offline vendoring.
- Every consumer pins a reviewed Common-Libs commit and exact blob SHA, then runs contract tests and its full product suite.

## Exclusions

This contract does not define hosted queues, cloud synchronisation, remote AI jobs, provider routing, user accounts, billing, telemetry or cross-device collaboration.
