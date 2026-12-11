# Brightdesk Common Libraries

Small, language-native shared libraries and contracts for Brightdesk products.

> **Status:** The first JavaScript JSON/storage utility is implemented with nine passing tests. Its browser-compatible entry is consumed by Brightdesk products through pinned, checked-in local copies. The provider-neutral email contract is implemented with focused regression coverage. The Ed25519 signed-release verifier is implemented on this review branch. Suite PR #185 now contains draft main-process verification, persistent anti-replay state and an owner-gated collector that uses the verifier indirectly through Release Tools' pinned signer and the Suite's vendored verifier; its production public-key allow-list remains empty, so no real release can pass final verification yet. This repository remains private and unpublished.

## Implemented foundations

- `src/json-storage.mjs` provides JSON-compatible cloning, versioned JSON reads from a storage adapter and JSON writes.
- `src/email-contract.mjs` defines the versioned, provider-neutral email sender, capability, draft, confirmation, batch and delivery-result contracts with pure validation helpers.
- `src/release-manifest-signature.cjs` provides bounded Ed25519 verification for exact manifest bytes using Node's built-in crypto only. It rejects unknown signing keys and malformed signatures before JSON is trusted. The detached envelope supports a reviewed public-key allow-list for key rotation. Its draft implementation and tests are under review in [PR #23](https://github.com/conz20/Brightdesk-Common-Libs/pull/23); no product runtime is yet claimed as a consumer.
- `src/index.mjs` exports the shared library surface.
- `docs/JSON_STORAGE_API.md`, `docs/EMAIL_DELIVERY_CONTRACT.md` and `docs/RELEASE_MANIFEST_SIGNATURE.md` define the versioned contracts and trusted-runtime boundaries.
- `docs/CONSUMER_EVIDENCE.md` records verified consumer adoption and provenance.
- `test/` contains contract tests for JSON storage, email delivery and signed release-manifest verification.
- `.github/workflows/quality.yml` checks the contracts using Node.js 26.14.0 and pinned third-party actions.

## Commands

~~~sh
npm ci --no-audit --no-fund
npm run check:node
npm run check
npm test
~~~

## Package boundary

Common Libraries owns small reusable primitives and their stable contracts. Product repositories retain their own state models, schema migrations, status messages, UI behavior and persistence decisions. The library must not import product code, Electron globals, Brightdesk-AI, paid services or network APIs.

The release signature helper uses Node's built-in cryptography but has no network, Electron, file-system or UI behavior. It verifies bytes supplied by a trusted caller; it never downloads a manifest or obtains a private key.

## Offline consumer distribution

The browser-compatible classic-script entry is `src/browser/json-storage.js`. Product repositories vendor that exact file into their own source tree and pin its upstream Common-Libs commit and Git blob SHA in a local provenance record. The main-process release verifier uses the separate `src/release-manifest-signature.cjs` entry and must be vendored into a trusted Node process, never a renderer. See `docs/LOCAL_VENDORING.md`.

## Compatibility policy

- Node.js tooling targets 26.14.0.
- Public function names, arguments, return values and error semantics are documented.
- Any breaking API change requires a major version increment and migration notes.
- Add a focused contract test before changing behavior.
- Preserve JavaScript, TypeScript and Rust where their component boundaries call for them; this package does not attempt to standardize all ecosystem languages.
- The Common-Libs repository remains private and unpublished; products use exact, reviewed, locally vendored source snapshots.

## Email contract boundary

The email contract is a pure shared schema and validation layer. It is not a browser mail client. Provider OAuth, OS credential-vault access, network submission, attachment-file access and user-confirmation binding remain separate, security-reviewed implementation work. See `docs/EMAIL_DELIVERY_CONTRACT.md`.

## Proposed first release-verifier consumer

[Brightdesk Suite PR #185](https://github.com/conz20/Brightdesk-suite/pull/185) is the first trusted-main-process consumer. It vendors the exact verifier from this branch, pins the upstream commit and Git blob SHA, validates the canonical Release Tools v1 manifest, adds a bounded persistent anti-replay store and exposes a manual signed-catalogue check in the Apps screen. That PR remains draft and unmerged, so this is proposed consumer work, not accepted runtime adoption. Its production public-key allow-list is deliberately empty; it makes no network request until an owner-approved public key is pinned. No customer release is yet verified through this path.

[Brightdesk Release Tools PR #16](https://github.com/conz20/Brightdesk-Release-Tools/pull/16) also vendors the verifier in its draft signing tests so it can self-verify detached signatures before writing them. Neither draft consumer makes Common-Libs a customer runtime network dependency: both use checked-in source snapshots.

## Release-signature boundary

The release verifier accepts only a signed detached Ed25519 envelope and a caller-supplied allow-list of public keys. It authenticates the exact manifest bytes, not the freshness of the information. Consumers must enforce the release-manifest schema, compare against the installed version and persist anti-downgrade state. Private signing keys belong only in the protected release workflow, never in customer software.
