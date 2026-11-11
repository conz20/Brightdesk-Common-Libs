# Shared JSON/storage helper evidence

The first candidate for extraction is the small JSON serialization and browser-storage boundary used by four product repositories.

| Candidate consumer | Source location | Observed repeated behavior | Adoption status |
|---|---|---|---|
| Brightdesk Pages | src/app.js, around lines 45–76 | JSON deep clone; versioned local-storage read; local save; app setup JSON persistence | Identified, not yet migrated |
| Brightdesk Sheets | src/app.js, around lines 45–76 | Same clone/read/save shape | Identified, not yet migrated |
| Brightdesk Decks | src/app.js, around lines 45–76 | Same clone/read/save shape | Identified, not yet migrated |
| Brightdesk Notes | src/app.js, around lines 45–76 | Same clone/read/save shape | Identified, not yet migrated |

The product files also contain product-specific document setup and installed-product behavior. Those parts are deliberately excluded from this library. The helper only covers JSON-compatible cloning and a storage adapter's getItem/setItem operations.

## Offline distribution decision

Use a checked-in vendor snapshot of src/browser/json-storage.js in each consuming product. The consumer records the exact upstream Common-Libs commit, source path and Git blob SHA in a local provenance file. The renderer loads the local copy as a classic script before its product shell. This makes the shared implementation available to offline desktop builds without private Git credentials during install, a package registry or any runtime network request.

The vendor snapshot is a copy of Brightdesk-owned source, not a forked implementation. Updates must replace it from a reviewed Common-Libs commit and update the provenance record and consumer contract tests together.

## Migration gate

The browser distribution entry is now provided and tested in Common-Libs. Product adoption still requires a reviewed vendor snapshot, a pinned upstream revision, and passing contract tests in at least two real consumer repositories. These repositories are not considered adopted until their product code actually calls the vendored API.
