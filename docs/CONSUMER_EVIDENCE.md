# Shared JSON/storage helper evidence

The first extracted shared primitive is the small JSON serialization and browser-storage boundary repeated across nine product repositories. The nine consumers below now call the shared API rather than maintaining their own JSON clone/read/write implementation.

| Consumer | Source location | Verified shared behavior | Adoption status |
|---|---|---|---|
| Brightdesk Pages | `src/app.js`, `src/index.html`, `src/vendor/brightdesk-common-libs/UPSTREAM.json` | Shared JSON clone, versioned local-storage read, local save and app-setup persistence | Integrated on `main`; pinned vendor, provenance record and consumer tests verified |
| Brightdesk Sheets | `src/app.js`, `src/index.html`, `src/vendor/brightdesk-common-libs/UPSTREAM.json` | Same shared clone/read/save boundary | Integrated on `main`; PR #29 merged after full product CI and README checks passed |
| Brightdesk Decks | `src/app.js`, `src/index.html`, `src/vendor/brightdesk-common-libs/UPSTREAM.json` | Same shared clone/read/save boundary | Integrated on `main`; PR #28 merged after full product CI and README checks passed |
| Brightdesk Notes | `src/app.js`, `src/index.html`, `src/vendor/brightdesk-common-libs/UPSTREAM.json` | Same shared clone/read/save boundary | Integrated on `main`; PR #27 merged after full product CI and README checks passed |
| Brightdesk Database | `src/app.js`, `src/index.html`, `src/vendor/brightdesk-common-libs/UPSTREAM.json` | Same shared clone/read/save boundary | Integrated on `main`; PR #28 merged after full product CI, licence, release-preflight, audit and README checks passed |
| Brightdesk Forms | `src/app.js`, `src/index.html`, `src/vendor/brightdesk-common-libs/UPSTREAM.json` | Same shared clone/read/save boundary | Integrated on `main`; PR #28 merged after full product CI, licence, release-preflight, audit and README checks passed |
| Brightdesk Planner | `src/app.js`, `src/index.html`, `src/vendor/brightdesk-common-libs/UPSTREAM.json` | Same shared clone/read/save boundary | Integrated on `main`; PR #16 merged after complete product CI and README checks passed |
| Brightdesk To Do | `src/app.js`, `src/index.html`, `src/vendor/brightdesk-common-libs/UPSTREAM.json` | Same shared clone/read/save boundary | Integrated on `main`; PR #14 merged after complete product CI and README checks passed |
| Brightdesk Workspace | `src/app.js`, `src/index.html`, `src/vendor/brightdesk-common-libs/UPSTREAM.json` | Same shared clone/read/save boundary | Integrated on `main`; PR #15 merged after complete product CI and README checks passed |

## What the products share

The product files previously repeated JSON-compatible cloning, reading the current document key with a legacy-key fallback, saving documents locally and persisting app setup. These small mechanics now use `cloneJsonValue`, `readJsonValue` and `writeJsonValue` from the shared helper.

Product-specific document models, schemas, migrations, setup behavior, save-status messages, UI and recovery decisions remain owned by each product. The shared library does not import product code.

## Offline distribution decision

Each consumer checks in a local copy of `src/browser/json-storage.js`, verifies the exact upstream Git blob SHA and the complete provenance record in a consumer contract test, and loads the file locally before `app.js`. All nine products now have an explicit `src/vendor/brightdesk-common-libs/UPSTREAM.json` provenance record on `main`.

The verified upstream source is:

- Repository: `conz20/Brightdesk-Common-Libs`
- Commit: `5adecbc4d1e4236a1587bd295addeb706f1aab86`
- Path: `src/browser/json-storage.js`
- API version: `0.1`
- Git blob SHA: `c32eed522d283bcf24aeda25729c79f655b37497`

This is a checked-in copy of Brightdesk-owned code, not a runtime package download or a forked implementation. Products continue to work offline and require no private Git credentials, package registry or network access to load the helper.

## Data compatibility and protection

The nine consumer migrations preserve the existing `brightdesk-docs-v3`, legacy `brightdesk-docs-v2` and `brightdesk-app-setup-v1` storage keys. Reading legacy v2 does not delete or rewrite that key; subsequent saves continue to use v3. Contract tests verify that malformed stored JSON is not silently overwritten.

## Further adoption gate

Nine consumers are now integrated. Lists is the one remaining product; it is not counted until its own current-head product and README checks pass and its PR is merged. Any further product must add the exact pinned vendor snapshot, load it locally before renderer code, update its own README, and pass consumer contract tests plus its complete product test suite. A provenance record alone is not adoption: the product's runtime code must call the shared API.
