# JSON storage API — version 0.1

The first Common Libraries module provides three small functions. It has no browser dependency; consumers pass a storage object that implements the required Web Storage methods.

## cloneJsonValue(value)

Returns a detached copy using JSON serialization and parsing. It supports JSON-compatible values only. Dates become strings, and unsupported values such as undefined or circular references are rejected. This deliberately matches the behavior of the existing product helper that uses JSON.parse(JSON.stringify(value)).

## readJsonValue(storage, key, options)

Reads a JSON value from a storage adapter.

- storage must provide getItem(key).
- key is checked first.
- options.fallbackKeys are checked in order when the primary value is absent or empty.
- options.fallbackValue is deep-cloned and returned when no key has data.
- options.validate, when supplied, must be a function. A false result returns the cloned fallback value.
- Malformed JSON and objects containing duplicate keys (including escaped-equivalent names) raise a SyntaxError. The helper does not silently choose one conflicting value or replace corrupt data.
- Storage exceptions are allowed to propagate so the product can present its own status message.

## writeJsonValue(storage, key, value)

Serializes a JSON-compatible value and calls storage.setItem(key, serializedValue). It returns the key and serialized character count. Serialization and storage errors are propagated to the caller.

## Browser usage

The browser entry is a classic script at src/browser/json-storage.js. It exposes the same API as window.BrightdeskCommonLibs and does not require a module loader, package registry or network access.

~~~html
<script src=common-libs/json-storage.js></script>
<script src=app.js></script>
~~~

~~~js
const { readJsonValue, writeJsonValue } = window.BrightdeskCommonLibs;
const initialState = { documents: [] };
const documents = readJsonValue(window.localStorage, 'brightdesk-docs-v3', {
  fallbackKeys: ['brightdesk-docs-v2'],
  fallbackValue: initialState,
  validate: value => value !== null && typeof value === 'object' && !Array.isArray(value)
});
try {
  writeJsonValue(window.localStorage, 'brightdesk-docs-v3', { documents });
} catch (error) {
  // The product owns its own save-status UI and recovery behavior.
  console.error('Could not save locally', error);
}
~~~

For offline product builds, vendor the exact browser entry into the consumer repository and record its upstream commit and Git blob SHA. See docs/LOCAL_VENDORING.md.

The ESM package entry re-exports the same implementation for Node.js tooling and tests. The package remains private and unpublished.
