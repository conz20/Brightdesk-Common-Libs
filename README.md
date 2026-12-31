# Brightdesk Common Libraries

> **Portfolio contract:** This repository follows the [Brightdesk Portfolio Charter](https://github.com/conz20/Brightdesk-suite/blob/main/docs/architecture/BRIGHTDESK_PORTFOLIO_CHARTER.md) alongside its repository-specific requirements.


Small, language-native shared libraries and contracts for Brightdesk products.

> **Status:** The first JavaScript JSON/storage utility is implemented with nine passing tests. Its browser-compatible entry is now used by nine Brightdesk products through pinned, checked-in local copies. This repository remains private and unpublished.

## Implemented foundation

- `src/json-storage.mjs` provides JSON-compatible cloning, versioned JSON reads from a storage adapter and JSON writes.
- `src/email-contract.mjs` defines the versioned, provider-neutral email sender, capability, draft, confirmation, batch and delivery-result contracts with pure validation helpers. It contains no provider connection, credentials, network transport or Electron dependency.
- `src/shape-geometry.mjs` creates bounded SVG path geometry for rectangles, ellipses, regular polygons and stars; it is UI- and renderer-independent.
- `src/motion-curves.mjs` evaluates bounded linear, step and cubic-Bezier scalar segments, splits curves exactly, and converts between tangent handles and normalized curve-editor controls.
- `src/audio-waveform.mjs` converts local normalized audio peaks into bounded waveform bars and playback-progress geometry.
- `src/aspect-ratio.mjs` reduces positive integer pixel dimensions into a simple width:height ratio.
- `src/css-gradient-parser.mjs` provides bounded parsing and serialization for linear, radial and conic CSS gradient syntax.
- `docs/CSS_GRADIENT_PARSER_API.md` documents the parser, supported gradient families and product safety boundary.
- `test/css-gradient-parser.test.mjs` covers common gradient families, multi-layer input, round-trip serialization and malformed input.
- `docs/ASPECT_RATIO_API.md` describes supported inputs and pixel-ratio formatting.
- `test/aspect-ratio.test.mjs` covers common, coprime, large and invalid dimensions.
- `docs/AUDIO_WAVEFORM_API.md` documents peak resampling, bar dimensions and limits.
- `test/audio-waveform.test.mjs` covers peak reduction, geometry bounds, progress and malformed input.
- `docs/MOTION_CURVES_API.md` documents curve solving, limits and use from product-owned animation systems.
- `test/motion-curves.test.mjs` covers endpoint, interpolation, custom-tangent, clamping and invalid-input behavior.
- `docs/SHAPE_GEOMETRY_API.md` documents supported parameters, bounds and product integration ownership.
- `test/shape-geometry.test.mjs` covers shape paths, bounds, parameter limits and invalid inputs.
- `src/index.mjs` exports the public module surface.
- `docs/JSON_STORAGE_API.md` defines the version 0.1 API and error behavior.
- `docs/CONSUMER_EVIDENCE.md` records verified adoption in Pages, Sheets, Decks, Notes, Database, Forms, Planner, To Do and Workspace, including the exact source revision and local vendor model.
- `test/json-storage.test.mjs` contains nine contract tests covering cloning, unsupported values, primary/legacy keys, detached fallback data, malformed JSON, validation fallback, write round-trips and storage failure propagation.
- `test/email-contract.test.mjs` contains 23 focused contract tests covering safe sender metadata, provider capability limits, typed authentication declarations, address validation, C0/C1 header controls, recipient duplication, metadata-only attachments, explicit confirmation, bounded batch IDs, credential-field rejection and delivery-state normalisation.
- `docs/EMAIL_DELIVERY_CONTRACT.md` documents the provider-neutral boundary and the trusted-runtime responsibilities.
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

The first helper intentionally requires a storage adapter. This makes it testable with a simple in-memory implementation and usable by browser storage, without coupling the package to a specific product or runtime.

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


## Email contract boundary

The email contract is a pure shared schema and validation layer. Products must use it from a trusted local process and vendor the reviewed source at a pinned commit. It is not a browser mail client and must not be added to the renderer's browser-global bundle. Provider OAuth, OS credential-vault access, network submission, attachment-file access and user-confirmation binding remain separate, security-reviewed implementation work. See `docs/EMAIL_DELIVERY_CONTRACT.md`.

## Project #4 activity notifications

This repository's GitHub Actions workflow can send a minimal activity notification to the Brightdesk Project #4 monitor in `Brightdesk-Assets`. It covers approved repository activity events, including issues, pull requests, reviews, checks, releases and completed workflows. The sender runs on GitHub-hosted runners with read-only `GITHUB_TOKEN` permissions and uses the separate `BRIGHTDESK_PROJECT4_DISPATCH_TOKEN` secret only to notify `Brightdesk-Assets`. Payloads contain the approved repository name and activity category, not issue or pull-request text, commit messages, file paths, check output, artifacts or customer content.

This is maintainer-only automation, not a customer-facing feature or runtime dependency. Delivery remains inactive until the owner configures the dispatch secret and verifies an end-to-end event.
