# Brightdesk Common Libraries

Small, language-native shared libraries and contracts for Brightdesk products.

> **Status:** The first JavaScript JSON/storage utility is implemented with eight passing tests. Its browser-compatible entry is now used by nine Brightdesk products through pinned, checked-in local copies. This repository remains private and unpublished.

## Implemented foundation

- `src/json-storage.mjs` provides JSON-compatible cloning, versioned JSON reads from a storage adapter and JSON writes.
- `src/index.mjs` exports the public module surface.
- `src/system-language-preferences.mjs` reads the preferred desktop-language list from an injected Electron app adapter, normalizes locale identifiers and safely matches approved model-language capabilities. It has 20 focused contract tests; it does not import Electron or access the network.
- `docs/SYSTEM_LANGUAGE_PREFERENCES_API.md` documents the API, Electron 45.2.1 platform behavior, first-run use and privacy boundaries.
- `docs/JSON_STORAGE_API.md` defines the version 0.1 API and error behavior.
- `docs/CONSUMER_EVIDENCE.md` records verified adoption in Pages, Sheets, Decks, Notes, Database, Forms, Planner, To Do and Workspace, including the exact source revision and local vendor model.
- `test/json-storage.test.mjs` contains eight contract tests covering cloning, unsupported values, primary/legacy keys, detached fallback data, malformed JSON, validation fallback, write round-trips and storage failure propagation.
- `.github/workflows/quality.yml` checks the contract using Node.js 26.14.0 and pinned third-party actions.

## Commands

~~~sh
npm ci --no-audit --no-fund
npm run check:node
npm run check
npm test
~~~

## Package boundary

Common Libraries owns small reusable primitives and their stable contracts. Product repositories retain their own state models, schema migrations, status messages, UI behavior and persistence decisions. The library must not import product code, Electron globals, Brightdesk-AI, paid services or network APIs.

Shared helpers remain independent of product code and remote services. The system-language API receives the Electron app object by injection, so the library itself does not import Electron or become dependent on a particular desktop host.

## Offline consumer distribution

The browser-compatible classic-script entry is `src/browser/json-storage.js`. Product repositories vendor that exact file into their own source tree and pin its upstream Common-Libs commit and Git blob SHA in a local provenance record. The product loads the checked-in file before its renderer code. This keeps the helper available in offline desktop builds without a package registry, private Git download or runtime network request. See `docs/LOCAL_VENDORING.md`.

## Adoption evidence

Brightdesk Pages, Sheets, Decks, Notes, Database and Forms now call the shared JSON storage API from their renderer code. Each product packages a checked-in copy of `src/browser/json-storage.js`, verifies the exact upstream Git blob SHA, and has a consumer test covering the local script load order and storage-key behavior.

This is source-level and test-backed adoption through local vendoring, not a published npm dependency. The library remains private and unpublished. The remaining product (Lists) is not yet claimed as a consumer; its integration is awaiting successful exact-head CI and merge.

## Compatibility policy

- Node.js tooling targets 26.14.0.
- Public function names, arguments, return values and error semantics are documented in `docs/JSON_STORAGE_API.md`.
- Any breaking API change requires a major version increment and migration notes.
- Add a focused contract test before changing behavior.
- Preserve JavaScript, TypeScript and Rust where their component boundaries call for them; this package does not attempt to standardize all ecosystem languages.
- The Common-Libs package itself remains private and unpublished; the browser helper is locally vendored by the nine verified consumers.


## Development toolchain

Brightdesk Common Libraries uses Node.js **26.14.0 LTS** for local development and automated contract checks. Its version is pinned in the package manifest, lockfile, runtime checker and GitHub-hosted quality workflow.
