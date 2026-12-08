# Brightdesk Common Libraries

Small, language-native shared libraries and contracts for Brightdesk products.

> **Status:** The JSON/storage utility is implemented with eight passing tests and is consumed by nine products through pinned local copies. A provider-neutral email contract is under development in draft PR #17; it is not yet merged or consumed by any product. This repository remains private and unpublished.

## Implemented foundation

- `src/json-storage.mjs` provides JSON-compatible cloning, versioned JSON reads from a storage adapter and JSON writes.
- `src/index.mjs` exports the public module surface.
- `docs/JSON_STORAGE_API.md` defines the version 0.1 API and error behavior.
- `docs/CONSUMER_EVIDENCE.md` records verified adoption in Pages, Sheets, Decks, Notes, Database, Forms, Planner, To Do and Workspace, including the exact source revision and local vendor model.
- `test/json-storage.test.mjs` contains eight contract tests.
- `.github/workflows/quality.yml` checks the contract using Node.js 26.14.0 and pinned third-party actions.

## Email contract — draft PR #17

The new `src/email-contract.mjs` module defines versioned, provider-neutral data contracts and pure validation for sender identity metadata, To/Cc/Bcc recipients, attachment descriptors, drafts, explicit batch confirmation and delivery outcomes.

- `docs/EMAIL_CONTRACT_API.md` documents the proposed public API and security boundary.
- `test/email-contract.test.mjs` specifies the test-first acceptance contract.
- The contract rejects credential-bearing draft fields, raw attachment paths and embedded file bytes.
- Provider authentication, OS credential-vault access, network clients, local file reads and actual sending are deliberately excluded from Common-Libs.
- Gmail, personal Outlook.com and other providers require separately reviewed trusted runtime adapters.
- All ten products are intended consumers, but no email consumer adoption is claimed until each product vendors the reviewed exact artifact and passes its own tests.

Related work: [Common-Libs issue #16](https://github.com/conz20/Brightdesk-Common-Libs/issues/16), [Common-Libs PR #17](https://github.com/conz20/Brightdesk-Common-Libs/pull/17), [Pages issue #241](https://github.com/conz20/Brightdesk-Pages/issues/241) and [Pages PR #242](https://github.com/conz20/Brightdesk-Pages/pull/242).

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

The email contract is currently an ESM module only. A reviewed browser-compatible vendoring artifact and consumer integration instructions must be added before renderer-based products adopt it.

## Adoption evidence

Brightdesk Pages, Sheets, Decks, Notes, Database and Forms now call the shared JSON storage API from their renderer code. Each product packages a checked-in copy of `src/browser/json-storage.js`, verifies the exact upstream Git blob SHA, and has a consumer test covering the local script load order and storage-key behavior.

This is source-level and test-backed adoption through local vendoring, not a published npm dependency. The library remains private and unpublished. The remaining product (Lists) is not yet claimed as a consumer; its integration is awaiting successful exact-head CI and merge.

## Compatibility policy

- Node.js tooling targets 26.14.0.
- Public function names, arguments, return values and error semantics are documented in the relevant API specifications.
- Any breaking API change requires a major version increment and migration notes.
- Add a focused contract test before changing behavior.
- Preserve JavaScript, TypeScript and Rust where their component boundaries call for them; this package does not attempt to standardize all ecosystem languages.
- The Common-Libs package itself remains private and unpublished; browser helpers are locally vendored by consumers.

## Development toolchain

Brightdesk Common Libraries uses Node.js **26.14.0 LTS** for local development and automated contract checks. Its version is pinned in the package manifest, lockfile, runtime checker and GitHub-hosted quality workflow.
