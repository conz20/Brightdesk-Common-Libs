# Offline product vendoring

This guide defines the offline distribution path for Brightdesk products that consume Common Libraries.

## Browser-compatible helpers

1. Select a reviewed Common-Libs commit. Do not reference a moving branch name.
2. Copy the exact `src/browser/json-storage.js` file from that commit into the product repository at `src/common-libs/json-storage.js`.
3. Add `src/common-libs/UPSTREAM.json` with the source repository, 40-character commit, source path, API version and Git blob SHA for the copied file.
4. Add the script to the product HTML before `app.js`.
5. Import the exposed methods from `window.BrightdeskCommonLibs` in product renderer code.

## Trusted main-process helpers

The signed-release verifier is different from browser helpers. It uses Node's built-in `crypto` module and must run only in a trusted Electron main process or another trusted Node.js process.

1. Select a reviewed Common-Libs commit containing `src/release-manifest-signature.cjs`.
2. Copy that exact file into the consuming repository at `src/common-libs/release-manifest-signature.cjs`.
3. Record the upstream repository, exact commit, source path, API version and exact Git blob SHA in the product's existing vendor-provenance record.
4. Load the file from the trusted main process. Never expose it through `contextBridge`, a renderer script, or an untrusted page.
5. Pass the exact downloaded manifest bytes, detached signature bytes and an allow-list of bundled public keys. Use the returned manifest only when verification succeeds.

Do not bundle or copy private signing keys. Public keys are not secrets, but their key IDs and rotation policy must be reviewed and pinned.

## Offline and runtime boundaries

- Checked-in vendor files are included in normal product packaging.
- Product installation and ordinary use do not fetch Common-Libs from GitHub or a package registry.
- Browser storage helpers only receive product-local storage adapters. The release verifier has no network or Electron dependency; its caller owns transport and trusted-window boundaries.
- Product-specific schemas, migrations, status messages and persistence decisions remain owned by each product.
- A vendor file must remain byte-for-byte identical to the pinned upstream source. Do not edit it locally.

## Updating a vendor snapshot

Select a new reviewed Common-Libs commit, replace the snapshot byte-for-byte, update the commit and blob SHA in the provenance record, and run consumer contract tests plus the complete product test suite. Review the source diff as part of the consumer PR. Do not update vendor snapshots automatically from a moving branch.

## Adoption evidence

A product counts as a consumer only after trusted runtime code calls the vendored API and CI verifies the pinned file, its provenance and the product behavior. A provenance record without runtime use is not adoption.
