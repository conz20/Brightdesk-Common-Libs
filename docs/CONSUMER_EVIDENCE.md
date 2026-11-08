# Shared JSON/storage helper evidence

The first candidate for extraction is the small JSON serialization and browser-storage boundary used by four product repositories.

| Candidate consumer | Source location | Observed repeated behavior | Adoption status |
|---|---|---|---|
| Brightdesk Pages | src/app.js, around lines 46–76 | JSON deep clone; versioned local-storage read; local save; app setup JSON persistence | Identified, not yet migrated |
| Brightdesk Sheets | src/app.js, around lines 46–76 | Same clone/read/save shape | Identified, not yet migrated |
| Brightdesk Decks | src/app.js, around lines 46–76 | Same clone/read/save shape | Identified, not yet migrated |
| Brightdesk Notes | src/app.js, around lines 46–76 | Same clone/read/save shape | Identified, not yet migrated |

The product files also contain product-specific document setup and installed-product behavior. Those parts are deliberately excluded from this library. The helper only covers JSON-compatible cloning and a storage adapter's getItem/setItem operations.

## Migration gate

These four repositories are evidence that a repeated pattern exists, not proof that they already consume this package. Do not update product source until a supported distribution and offline build approach is selected. The shared package must be pinned, locally available to product builds, and verified with at least two real consumer contract tests before it is described as adopted.
