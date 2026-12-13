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

## Reusable command, undo and redo patterns

- Upstream source release: `storytold/artcraft`, tag `artcraft-v0.41.1`.
- Immutable source commit: `07ebde1454d4bc99f0d9add90618fb4d871f6b1d`.
- Relevant source files:
  - `frontend/libs/components/video-editor/src/lib/commands/base-command.ts` (blob `bb93e8c49c517e3fd5476e083301bdf2c8bc02a3`)
  - `frontend/libs/components/video-editor/src/lib/commands/batch-command.ts` (blob `91400dee17eda160937bc8080f8830b8c4b66f9c`)
  - `frontend/libs/components/video-editor/src/lib/core/managers/commands.ts` (blob `9e9c85c5843132f2015525ab22f78abc643c7680`)
- Brightdesk adaptation: `src/command-history.mjs`.
- Licence option selected: MIT. The complete upstream MIT notice is retained in `licenses/UPSTREAM-CODE-MIT.txt`.

The adapted module provides a bounded in-memory command history and grouped synchronous commands. It keeps editor-specific selection snapshots, ripple behavior, timeline models, React/Zustand state and provider features out of Common Libraries. Its batch implementation adds failure rollback and aggregate error reporting. Commands must be reversible, exception-atomic, synchronous in-memory edits; asynchronous file, network, print, dictation and background work belongs outside this history.
