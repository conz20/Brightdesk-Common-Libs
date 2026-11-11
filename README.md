# Brightdesk Common Libraries

Small, language-native shared libraries and contracts for Brightdesk products.

> **Status:** First JavaScript JSON/storage utility implemented with eight passing tests. Four product repositories contain a similar existing pattern, but none has been migrated to consume this package yet. It is private and unpublished.

## Implemented foundation

- `src/json-storage.mjs` provides JSON-compatible cloning, versioned JSON reads from a storage adapter and JSON writes.
- `src/index.mjs` exports the public module surface.
- `docs/JSON_STORAGE_API.md` defines the version 0.1 API and error behavior.
- `docs/CONSUMER_EVIDENCE.md` records the repeated storage/clone pattern observed in Pages, Sheets, Decks and Notes. It separates identified candidates from adopted consumers.
- `test/json-storage.test.mjs` contains eight contract tests covering cloning, unsupported values, primary/legacy keys, detached fallback data, malformed JSON, validation fallback, write round-trips and storage failure propagation.
- `.github/workflows/quality.yml` checks the contract using Node.js 24.22.2 and pinned third-party actions.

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

The browser-compatible classic-script entry is src/browser/json-storage.js. Product repositories may vendor that exact file into their own source tree and pin its upstream Common-Libs commit and Git blob SHA in a local provenance record. The product then loads the checked-in file before its renderer code. This keeps the helper available in offline desktop builds without a package registry, private Git download or runtime network request. See docs/LOCAL_VENDORING.md.

## Consumer acceptance

Pages, Sheets, Decks and Notes were identified as potential consumers because their current source contains repeated JSON clone, local-storage read and save helpers. These observations do not mean those products use this package. No consumer source or installer has been changed. Before adoption, establish an offline-safe distribution path, pin an exact package revision and add passing contract tests in at least two real consumer repositories.

## Compatibility policy

- Node.js tooling targets 24.22.2.
- Public function names, arguments, return values and error semantics are documented in `docs/JSON_STORAGE_API.md`.
- Any breaking API change requires a major version increment and migration notes.
- Add a focused contract test before changing behavior.
- Preserve JavaScript, TypeScript and Rust where their component boundaries call for them; this package does not attempt to standardize all ecosystem languages.
- No package is published, bundled or consumed by a customer product by this pull request.
