# Brightdesk Common Libraries third-party notices

## Reusable keyboard-binding and playback coordination utilities

- Upstream source release: `storytold/artcraft`, tag `artcraft-v0.41.1`.
- Immutable source commit: `07ebde1454d4bc99f0d9add90618fb4d871f6b1d`.
- Relevant source files:
  - `frontend/libs/components/keybinds/src/lib/matcher.ts` (blob `c472af55544c71660028217c34b554bfed34d9c7`)
  - `frontend/libs/components/keybinds/src/lib/format.ts` (blob `d39875697b833165a6ff68e3dccec959f76ce48b`)
  - `frontend/libs/components/audio-player/src/lib/audio-playback-controller.ts` (blob `bc0ae3e5d1fe2fb12ce06d42affff0f0e1a62781`)
- Brightdesk adaptations:
  - `src/keyboard-shortcuts.mjs`
  - `src/audio-playback-controller.mjs`
- Licence option selected: MIT. The complete upstream MIT notice is retained in `licenses/UPSTREAM-CODE-MIT.txt`.

The keyboard utilities were adapted into framework-neutral ECMAScript modules. They preserve physical-key matching, cross-platform Ctrl/Meta handling, modifier capture, editable-field detection, binding resolution, conflict checking and platform-aware formatting. Product-specific action registries, creative-editor presets, React components and persistence stores were not copied.

The audio utility coordinates one active local audio player at a time. It contains no media loader, URL fetching, CDN/CORS behavior, service integration or UI framework dependency.

The upstream project is not a Brightdesk product or runtime dependency. No upstream product name, logos, provider marks, account flows, remote APIs, fonts or other branded assets are included in these utilities. The copyright notice remains because it is required by the selected MIT licence.

## Brightdesk release handling

Retain this notice and the accompanying MIT licence text in source distributions and release materials that include these adapted files. Do not treat the MIT licence as a grant to use upstream trademarks, provider logos or separately licensed third-party assets.


## Shape geometry helpers

- Upstream source release: `storytold/artcraft`, tag `artcraft-v0.41.1`.
- Immutable source commit: `07ebde1454d4bc99f0d9add90618fb4d871f6b1d`.
- Relevant source files:
  - `frontend/libs/components/video-editor/src/lib/graphics/definitions/rectangle.ts` (blob `3b99a3726960bcff7da5271b10156a4fe263bb73`)
  - `frontend/libs/components/video-editor/src/lib/graphics/definitions/ellipse.ts` (blob `ab2ba164112ef630647cd73dc2f6d49c7440898c`)
  - `frontend/libs/components/video-editor/src/lib/graphics/definitions/polygon.ts` (blob `854bf22ea0989d480ea05ef607866202e2de67ab`)
  - `frontend/libs/components/video-editor/src/lib/graphics/definitions/star.ts` (blob `00dd45460447855301f93eb0c5ba8eae4dfdb5c7`)
- Brightdesk adaptation: `src/shape-geometry.mjs`.
- Licence option selected: MIT. The complete upstream MIT notice is retained in `licenses/UPSTREAM-CODE-MIT.txt`.

The Brightdesk module adapts only shape-geometry concepts: bounded rectangle and ellipse paths, regular polygon/star vertex construction and rounded polygon corners. It replaces the source editor's React parameter definitions, Canvas Path2D renderer, fill/stroke state, theme and graphic registry with pure SVG path output. No upstream product UI, branding or editor state is copied. The owning Brightdesk product supplies its own accessible shape controls, serialization, rendering and undo/redo integration.


## Cubic-Bezier motion and scalar interpolation helpers

- Upstream source release: `storytold/artcraft`, tag `artcraft-v0.41.1`.
- Immutable source commit: `07ebde1454d4bc99f0d9add90618fb4d871f6b1d`.
- Relevant source file: `frontend/libs/components/video-editor/src/lib/animation/bezier.ts` (blob `12fab4bad4fa983a7e1f1c02ce3cce11cb805e78`).
- Brightdesk adaptation: `src/motion-curves.mjs`.
- Licence option selected: MIT. The complete upstream MIT notice is retained in `licenses/UPSTREAM-CODE-MIT.txt`.

The adaptation keeps only cubic scalar evaluation, default one-third tangent handles, bounded time-to-progress solving and scalar step/linear/Bezier interpolation. It does not include the upstream video timeline, media-time WASM, editor keyframe CRUD, React state, playback system or any hosted/provider service.


## Local waveform peak and bar-geometry helpers

- Upstream source release: `storytold/artcraft`, tag `artcraft-v0.41.1`.
- Immutable source commit: `07ebde1454d4bc99f0d9add90618fb4d871f6b1d`.
- Relevant source files:
  - `artcraft-native/src/ui/waveform.rs` (blob `4b66929525425f2245e445d59471385fa0375870`)
  - `artcraft-native/src/backend/audio.rs` (blob `8b155ae0f13fc73bbbcdc484287e3323e7efc787`)
- Brightdesk adaptation: `src/audio-waveform.mjs`.
- Licence option selected: MIT. The complete upstream MIT notice is retained in `licenses/UPSTREAM-CODE-MIT.txt`.

The Brightdesk adaptation keeps only max-peak resampling, normalized bar geometry, played/unplayed flags and elapsed-time formatting. It accepts already-decoded local peak arrays. It does not download audio, decode audio files, create playback devices, seek tracks, use remote URLs, render an egui widget or import ArtCraft theme/icons/UI. The caller owns decoding, storage, playback, UI and accessibility.


## de Casteljau cubic-curve subdivision

- Upstream source release: `storytold/artcraft`, tag `artcraft-v0.41.1`.
- Immutable source commit: `07ebde1454d4bc99f0d9add90618fb4d871f6b1d`.
- Relevant source file: `frontend/libs/components/video-editor/src/lib/animation/keyframes.ts` (blob `7cac75e0cb3bde3fa1bf92f00c1336645cf981bf`).
- Brightdesk adaptation: `splitCubicBezierAtProgress` in `src/motion-curves.mjs`.
- Licence option selected: MIT. The complete upstream MIT notice is retained in `licenses/UPSTREAM-CODE-MIT.txt`.

The adaptation includes only finite two-dimensional point interpolation and the de Casteljau q/r/s subdivision steps. It excludes ArtCraft media-time wrappers, UUID creation, animation channel/keyframe CRUD, editor state and timeline integration.


## Normalized cubic-Bezier handle bridge

- Upstream source release: `storytold/artcraft`, tag `artcraft-v0.41.1`.
- Immutable source commit: `07ebde1454d4bc99f0d9add90618fb4d871f6b1d`.
- Relevant source file: `frontend/libs/components/video-editor/src/lib/animation/curve-bridge.ts` (blob `c18103de09284c8d051c17fe26f62e1986d9efc9`).
- Brightdesk adaptation: `getNormalizedBezierForScalarSegment` and `getScalarSegmentHandlesFromNormalizedBezier` in `src/motion-curves.mjs`.
- Licence option selected: MIT. The complete upstream MIT notice is retained in `licenses/UPSTREAM-CODE-MIT.txt`.

The adaptation preserves the general normalized-control conversion, X clamping and flat-segment reference-span behavior. It does not copy media-time rounding, video timeline types, React curve-picker UI or animation channel storage.


## Aspect-ratio formatting helper

- Upstream source release: `storytold/artcraft`, tag `artcraft-v0.41.1`.
- Immutable source commit: `07ebde1454d4bc99f0d9add90618fb4d871f6b1d`.
- Relevant source file: `frontend/libs/components/video-editor/src/lib/utils/geometry.ts` (blob `d97a8a8455808d79cfb36e9b7df0d8d9e7f58aca`).
- Brightdesk adaptation: `src/aspect-ratio.mjs`.
- Licence option selected: MIT. The complete upstream MIT notice is retained in `licenses/UPSTREAM-CODE-MIT.txt`.

The adaptation keeps the generic Euclidean greatest-common-divisor reduction while adding strict positive safe-integer validation. It outputs a simplified pixel ratio only; it does not alter dimensions, crop, scale or decode assets.


## CSS gradient parser (vendored MIT component)

- Upstream project: `rafaelcaricio/gradient-parser`, tag `v1.2.0`.
- Immutable upstream commit: `b1f68a1d85444cf25ba4c4fa82af8d0069d55c0e`.
- Vendored upstream ESM file: `build/esm.mjs` (blob `aadbdaf9812be6bbe75d70d60379adcf3e517173`).
- ArtCraft discovery path: `frontend/libs/components/video-editor/src/lib/gradients/parser.ts` (blob `bceac28632a497b48f908472d053975ba59b3b5f`), which explicitly attributes its TypeScript adaptation to the same project.
- Brightdesk wrapper: `src/css-gradient-parser.mjs`.
- Brightdesk vendored source: `src/vendor/gradient-parser-1.2.0.mjs`.
- Full upstream MIT text: `licenses/gradient-parser-MIT.txt`.

The upstream ESM parser/stringifier is vendored unchanged under its original MIT licence; Brightdesk adds a small input-bounded wrapper and product-facing export names. This transfer does not include ArtCraft's gradient palette presets, theme values, rendering canvas, or editor controls.


## Portable safe filename-component helper

- Upstream source release: `storytold/artcraft`, tag `artcraft-v0.41.1`.
- Immutable source commit: `07ebde1454d4bc99f0d9add90618fb4d871f6b1d`.
- Source file: `crates/desktop/artcraft/src/core/state/app_preferences/preferred_download_filename.rs` (blob `9cc0e736b52eb400f34a0a41aa0ae1bf711f72be`).
- Brightdesk adaptation: `src/safe-filename.mjs`.
- Licence option selected: MIT. The complete upstream MIT notice is retained in `licenses/UPSTREAM-CODE-MIT.txt`.

Brightdesk adapts only the generic unsafe-character filtering, traversal-like dot neutralization, UTF-8 filename length bound and Windows reserved-device-name guard. It uses a neutral `file_` prefix and fallback rather than any upstream product name. ArtCraft's custom download-name preferences, model slugs, date tokens, serialization types, account/provider logic and product UI are excluded.

The helper returns a basename only. It is not a path validator or filesystem sandbox and does not replace trusted destination resolution, safe file-creation policy or collision handling.
