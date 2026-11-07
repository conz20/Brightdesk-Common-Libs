# Brightdesk Common Libraries

Reusable, language-specific foundations shared by Brightdesk products.

<badge>Bootstrap repository — implementation not yet present</badge>

## Purpose

Provide small, stable libraries for functionality that multiple Brightdesk products genuinely share. Keep shared code independent from individual product repositories and publish clear ownership and compatibility rules.

## Current status

The verified repository currently contains only this README. No package manifest, source library, tests, release metadata or published package has been confirmed. This repository is not yet a usable shared library collection.

## Candidate library areas

- Shared data contracts and schema validation.
- Configuration and safe local settings.
- Structured logging and diagnostic redaction.
- File-system helpers, atomic writes and backup/restore primitives.
- Inter-process communication message schemas.
- Common error types and result handling.
- Import/export helpers where the same behaviour is needed by multiple products.

Each candidate must be justified by at least two real consumers before extraction. Avoid creating a large catch-all library.

## Boundaries

- Native performance primitives belong in Brightdesk-Engine.
- Visual components and design tokens belong in Brightdesk-Design-System.
- Font assets and licence metadata belong in Brightdesk-Fonts.
- Locale catalogues and regional formatting belong in Brightdesk-Localization.
- Product-specific domain logic stays with its product.
- AI-only utilities remain in Brightdesk-AI.

## Initial acceptance gate

Define package names, supported languages, API stability rules and versioning. Add focused tests, licence checks and at least one consumer contract test before calling a library reusable. Preserve each product's existing implementation until the shared replacement passes the same behavioural tests.

No package should be published or consumed until its source, tests, compatibility and licence status are verified.