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
