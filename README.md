# Brightdesk Common Libraries

Small, language-native shared libraries and contracts for Brightdesk products.

> **Status:** The first JavaScript JSON/storage utility is implemented with eight passing tests. Its browser-compatible entry is now used by nine Brightdesk products through pinned, checked-in local copies. This repository remains private and unpublished.

## Implemented foundation

- `src/json-storage.mjs` provides JSON-compatible cloning, versioned JSON reads from a storage adapter and JSON writes.
- `src/index.mjs` exports the public module surface, including the native spelling compatibility adapter.
- `docs/JSON_STORAGE_API.md` defines the version 0.1 API and error behavior.
- `docs/CONSUMER_EVIDENCE.md` records verified adoption in Pages, Sheets, Decks, Notes, Database, Forms, Planner, To Do and Workspace, including the exact source revision and local vendor model.
- `test/json-storage.test.mjs` contains eight contract tests covering cloning, unsupported values, primary/legacy keys, detached fallback data, malformed JSON, validation fallback, write round-trips and storage failure propagation.
- `src/spelling-adapter.cjs` adapts the Brightdesk Engine Node-API checker to the existing product dictionary-service contract.
- `docs/SPELLING_ENGINE_ADAPTER.md` documents UTF-8-to-UTF-16 offset conversion, bounds, validation and runtime boundaries.
- `test/spelling-adapter.test.mjs` covers Unicode offsets, duplicate grouping, input limits, invalid spans, truncation, local dictionary paths and required file extensions.
- `.github/workflows/quality.yml` checks the contracts using Node.js 24.22.2 and pinned third-party actions.

## Commands

~~~sh
npm ci --no-audit --no-fund
npm run check:node
npm run check
npm test
~~~

## Package boundary

Common Libraries owns small reusable primitives and their stable contracts. Product repositories retain their own state models, schema migrations, status messages, UI behavior and persistence decisions. The library must not import product code, Electron globals, Brightdesk-AI, paid services or network APIs.

The first helper intentionally requires a storage adapter. This makes it testable with a simple in-memory implementation and usable by browser storage, without coupling the package to a specific product or runtime.

## Offline consumer distribution

The browser-compatible classic-script entry is `src/browser/json-storage.js`. Product repositories vendor that exact file into their own source tree and pin its upstream Common-Libs commit and Git blob SHA in a local provenance record. The product loads the checked-in file before its renderer code. This keeps the helper available in offline desktop builds without a package registry, private Git download or runtime network request. See `docs/LOCAL_VENDORING.md`.

## Adoption evidence

Brightdesk Pages, Sheets, Decks, Notes, Database and Forms now call the shared JSON storage API from their renderer code. Each product packages a checked-in copy of `src/browser/json-storage.js`, verifies the exact upstream Git blob SHA, and has a consumer test covering the local script load order and storage-key behavior.

This is source-level and test-backed adoption through local vendoring, not a published npm dependency. The library remains private and unpublished. The remaining product (Lists) is not yet claimed as a consumer; its integration is awaiting successful exact-head CI and merge.

## Compatibility policy

- Node.js tooling targets 24.22.2.
- Public function names, arguments, return values and error semantics are documented in `docs/JSON_STORAGE_API.md`.
- Any breaking API change requires a major version increment and migration notes.
- Add a focused contract test before changing behavior.
- Preserve JavaScript, TypeScript and Rust where their component boundaries call for them; this package does not attempt to standardize all ecosystem languages.
- The Common-Libs package itself remains private and unpublished; the browser helper is locally vendored by the nine verified consumers.

## Native spelling compatibility adapter

The native spelling adapter is a shared compatibility layer for the Rust-based Brightdesk Engine. It converts native UTF-8 byte offsets into JavaScript UTF-16 indexes and preserves the established product dictionary-service response shape.

- The adapter is source-level compatibility code; it does not package or load native binaries itself.
- It accepts only absolute local `.aff` and `.dic` dictionary paths supplied by the existing product dictionary service.
- The product's current dictionary manifest, source, licence, checksum, file protection and official Brightdesk-only update checks remain in force.
- It does not download dictionaries, use a package registry at runtime, or send document text over a network.
- No product is considered migrated until it vendors a pinned adapter revision, packages the reviewed native addon, uses the adapter at runtime and passes its own Unicode, product and platform tests.

See `docs/SPELLING_ENGINE_ADAPTER.md` and `docs/LOCAL_VENDORING.md` before integrating it into a product.
