# Offline product vendoring

This guide defines the offline distribution path for Brightdesk products that consume Common Libraries.

## Pin the source

1. Select a reviewed Common-Libs commit. Do not reference a moving branch name.
2. Copy the exact src/browser/json-storage.js file from that commit into the product repository at src/common-libs/json-storage.js.
3. Add src/common-libs/UPSTREAM.json with the source repository, 40-character commit, source path, API version and Git blob SHA for the copied file.
4. Add the script to the product HTML before app.js:

~~~html
<script src=common-libs/json-storage.js></script>
<script src=app.js></script>
~~~

5. Import the exposed methods from window.BrightdeskCommonLibs in product renderer code.

## Offline and runtime boundaries

- The checked-in file is included in the product's normal source packaging.
- Product installation and normal use do not fetch Common-Libs from GitHub or a package registry.
- The helper only receives the product's local storage adapter. It has no network or Electron dependency.
- Product-specific schemas, migrations, save messages and recovery behavior remain owned by each product.
- The vendor file must remain byte-for-byte identical to the pinned upstream source. Do not edit it locally.

## Updating a vendor snapshot

Select a new reviewed Common-Libs commit, replace the snapshot byte-for-byte, update the commit and blob SHA in UPSTREAM.json, and run the consumer contract tests plus the complete product test suite. Review the source diff as part of the consumer PR. Do not update vendor snapshots automatically from a moving branch.

## Adoption evidence

A product counts as a consumer only after its runtime code calls the vendored API and CI verifies the pinned file, its provenance and the product behavior. A provenance record without runtime use is not adoption.


## Main-process system-language helper

The Electron main-process helper is distributed separately from the browser storage helper:

1. Pin a reviewed Common-Libs commit.
2. Copy `src/system-language-preferences.mjs` byte-for-byte to `src/vendor/brightdesk-common-libs/system-language-preferences.mjs`.
3. Record its source path, API version, upstream commit and Git blob SHA in the product's existing `src/vendor/brightdesk-common-libs/UPSTREAM.json` provenance record. Keep the existing JSON-storage entry and add a separate file record rather than overwriting it.
4. Load it only from the Electron main process. After `app.whenReady()`, dynamically import the local file and call `detectPreferredSystemLanguages({ app })`.
5. Pass only model-language tags from Brightdesk-approved local speech packs to `selectPreferredLanguage`. Show non-exact fallback choices for user confirmation.

Example:

~~~js
app.whenReady().then(async () => {
  const { detectPreferredSystemLanguages } = await import(
    './vendor/brightdesk-common-libs/system-language-preferences.mjs'
  );
  const detected = detectPreferredSystemLanguages({ app });
  // Keep this in the local first-run setup flow; do not log or transmit it.
});
~~~

The helper is already inside the signed/packaged application as a checked-in source file. Do not fetch Common-Libs, language lists or model files from GitHub or a package registry during installation or runtime. A preference detection result is not proof that a recognition model exists for that language.
