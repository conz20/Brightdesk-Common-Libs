# Native spelling compatibility adapter

## Purpose

The ten Brightdesk desktop products already have a dictionary-service response contract. The shared Rust language engine exposes a native Node-API interface with richer locale-aware tokenisation, but its text offsets are UTF-8 byte offsets. JavaScript editor selections use UTF-16 string indexes.

This adapter provides one tested conversion boundary so product interfaces do not each implement subtly different Unicode offset logic.

## Public functions

### `createNativeSpellingAdapter(nativeChecker, options?)`

Wraps an instance of the Engine's `NativeSpellChecker` and returns:

- `correct(word)` and `checkWord(word)`: delegate to native word checking.
- `suggest(word)`: delegate to native suggestions and cap the result to five by default.
- `checkText(locale, text)`: returns the existing product response shape:

```js
{
  locale,
  checkedCharacters,
  misspellingCount,
  truncated,
  misspellings: [
    { word, index, occurrences, suggestions }
  ]
}
```

`index` is a JavaScript UTF-16 index, not a UTF-8 byte offset. Repeated case-insensitive misspellings are grouped by the locale-aware lowercase form. The first occurrence supplies the displayed word and index.

### `createNativeSpellingFactory(nativeModule, options?)`

Creates the `spellFactory` function accepted by the existing product `DictionaryService`. The dictionary service must pass absolute local paths named `affPath` and `dicPath` after it has validated the manifest, integrity, source, licence and protected file state.

The adapter cannot establish dictionary provenance or approve distribution. Those checks remain the responsibility of Brightdesk-Localization and the product's existing protected dictionary-service boundary.

## Limits and validation

Defaults deliberately match the native engine contract:

- Maximum text: 200,000 UTF-8 bytes per check.
- Maximum unique misspellings: 200.
- Maximum suggestions per misspelling: 5.
- Document language must be an exact canonical BCP 47 language tag (for example, `en-AU`). Non-canonical casing, underscore separators and surrounding whitespace are rejected before the native checker is called.

The adapter rejects invalid Unicode surrogate sequences, out-of-range or non-character-boundary native offsets, spans that do not match the reported word, malformed native issue objects and non-local dictionary paths. Errors are surfaced to the calling product; the adapter does not silently adjust a bad span.

## Runtime and privacy boundary

- This module is a compatibility adapter, not a native binary loader.
- It makes no network requests and does not download dictionary files or models.
- The native checker reads local dictionary files supplied by the existing product dictionary service.
- Document text is passed only to the local native checker; it is not sent to a remote service.
- Products must package a verified native module before they can enable this adapter in customer builds.
- No product is considered migrated merely because it vendors this file. Runtime use, native build provenance, product tests and platform verification are all required.

## Verification

`test/spelling-adapter.test.mjs` checks Unicode offset conversion after emoji and accented text, repeated-word grouping, existing method compatibility, malformed UTF-8 offsets, incorrect source spans, the native text-size limit, truncation, native factory construction from local paths, and required Node-API method names.

Run:

```sh
npm run check
npm test
```
