# Brightdesk Common Libraries

Small, language-native shared libraries and contracts for Brightdesk products.

> **Status:** The first JavaScript JSON/storage utility is implemented with nine passing tests. Its browser-compatible entry is used by nine Brightdesk products through pinned, checked-in local copies. The remaining product (Lists) is not yet claimed and will not be counted until its own local integration and product checks pass. This repository remains private. A separate GitHub Packages npm distribution is prepared for an explicitly published GitHub Release; no package is published by ordinary pushes or pull requests.

## Implemented foundation

- `src/json-storage.mjs` provides JSON-compatible cloning, versioned JSON reads from a storage adapter and JSON writes.
- `src/index.mjs` exports the public module surface.
- `docs/JSON_STORAGE_API.md` defines the version 0.1 API and error behavior.
- `docs/CONSUMER_EVIDENCE.md` records verified adoption and local vendor evidence.
- `test/json-storage.test.mjs` contains the shared storage contract tests.
- `.github/workflows/quality.yml` checks the contract using Node.js 24.22.3 and pinned third-party actions.
- `.github/workflows/publish-github-package.yml` validates and publishes the scoped npm package to GitHub Packages only when a GitHub Release is explicitly published.

## Commands

~~~sh
npm ci --no-audit --no-fund
npm run verify
~~~

## GitHub Packages distribution

The package is named `@conz20/brightdesk-common-libs` and uses the GitHub npm registry at `https://npm.pkg.github.com`.

Publishing is deliberately release-gated:
- Pull requests and normal pushes run quality checks only.
- A GitHub Release publication triggers the package workflow.
- The workflow reruns Node.js, syntax and contract checks before publishing.
- The workflow uses the repository-scoped `GITHUB_TOKEN` with only `contents: read` and `packages: write` permissions.
- No personal access token, external registry credential, paid service or customer account is required.
- The package inherits the private repository boundary; do not make it public as part of this setup.

The package is prepared at version `0.1.0`, but this change does not publish it or create the Brightdesk 0.1.0 product release.

## Package boundary

Common Libraries owns small reusable primitives and their stable contracts. Product repositories retain their own state models, schema migrations, status messages, UI behavior and persistence decisions. The library must not import product code, Electron globals, Brightdesk-AI, paid services or network APIs.

The first helper intentionally requires a storage adapter. This makes it testable with a simple in-memory implementation and usable by browser storage, without coupling the package to a specific product or runtime.

## Offline consumer distribution

The browser-compatible classic-script entry is `src/browser/json-storage.js`. Product repositories vendor that exact file into their own source tree and pin its upstream Common-Libs commit and Git blob SHA in a local provenance record. The product loads the checked-in file before its renderer code. This keeps the helper available in offline desktop builds without a package registry, private Git download or runtime network request. See `docs/LOCAL_VENDORING.md`.

The GitHub Packages distribution is an additional developer/CI delivery route. It does not replace checked-in local vendoring and does not introduce a registry dependency into installed Brightdesk products.

## Compatibility policy

- Node.js tooling targets 24.22.3.
- Public function names, arguments, return values and error semantics are documented in `docs/JSON_STORAGE_API.md`.
- Any breaking API change requires a major version increment and migration notes.
- Add a focused contract test before changing behavior.
- Preserve JavaScript, TypeScript and Rust where their component boundaries call for them; this package does not attempt to standardize all ecosystem languages.
