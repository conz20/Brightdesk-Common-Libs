(function attachBrightdeskCommonLibs(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module !== null && module.exports) module.exports = api;
  if (root && typeof root.document === 'object') root.BrightdeskCommonLibs = Object.freeze(api);
})(typeof globalThis === 'object' ? globalThis : this, function buildJsonStorageApi() {
  'use strict';
  function requireStorageMethod(storage, method) {
    if (!storage || typeof storage[method] !== 'function') throw new TypeError('A storage object with ' + method + '() is required.');
  }
  function requireKey(key) {
    if (typeof key !== 'string' || key.trim().length === 0) throw new TypeError('A non-empty storage key is required.');
  }
  function rejectDuplicateJsonKeys(source) {
    let index = 0;

    function skipWhitespace() {
      while (index < source.length) {
        const code = source.charCodeAt(index);
        if (code === 9 || code === 10 || code === 13 || code === 32) index += 1;
        else break;
      }
    }

    function parseString() {
      const start = index;
      index += 1;
      while (index < source.length) {
        const code = source.charCodeAt(index);
        if (code === 92) {
          index += 2;
          continue;
        }
        index += 1;
        if (code === 34) return JSON.parse(source.slice(start, index));
      }
      return null;
    }

    function parseValue(depth) {
      if (depth > 128) throw new SyntaxError('Stored JSON exceeds the maximum nesting depth.');
      skipWhitespace();
      const code = source.charCodeAt(index);
      if (code === 123) return parseObject(depth + 1);
      if (code === 91) return parseArray(depth + 1);
      if (code === 34) {
        parseString();
        return;
      }
      while (index < source.length) {
        const current = source.charCodeAt(index);
        if (current === 44 || current === 125 || current === 93 ||
            current === 9 || current === 10 || current === 13 || current === 32) break;
        index += 1;
      }
    }

    function parseObject(depth) {
      index += 1;
      skipWhitespace();
      const keys = new Set();
      if (source.charCodeAt(index) === 125) {
        index += 1;
        return;
      }
      while (index < source.length) {
        skipWhitespace();
        if (source.charCodeAt(index) !== 34) return;
        const key = parseString();
        if (key === null) return;
        if (keys.has(key)) throw new SyntaxError('Stored JSON contains duplicate object keys.');
        keys.add(key);
        skipWhitespace();
        if (source.charCodeAt(index) !== 58) return;
        index += 1;
        parseValue(depth);
        skipWhitespace();
        if (source.charCodeAt(index) === 44) {
          index += 1;
          continue;
        }
        if (source.charCodeAt(index) === 125) {
          index += 1;
          return;
        }
        return;
      }
    }

    function parseArray(depth) {
      index += 1;
      skipWhitespace();
      if (source.charCodeAt(index) === 93) {
        index += 1;
        return;
      }
      while (index < source.length) {
        parseValue(depth);
        skipWhitespace();
        if (source.charCodeAt(index) === 44) {
          index += 1;
          continue;
        }
        if (source.charCodeAt(index) === 93) {
          index += 1;
          return;
        }
        return;
      }
    }

    parseValue(0);
  }

  function cloneJsonValue(value) {
    let serialized;
    try { serialized = JSON.stringify(value); }
    catch (error) { throw new TypeError('Value must be a JSON-compatible value: ' + error.message, { cause: error }); }
    if (typeof serialized !== 'string') throw new TypeError('Value must be a JSON-compatible value; it cannot serialize to undefined.');
    try { return JSON.parse(serialized); }
    catch (error) { throw new TypeError('Value must be a JSON-compatible value: ' + error.message, { cause: error }); }
  }
  function readJsonValue(storage, key, options = {}) {
    requireStorageMethod(storage, 'getItem');
    requireKey(key);
    const { fallbackKeys = [], fallbackValue = null, validate } = options;
    if (!Array.isArray(fallbackKeys) || fallbackKeys.some(item => typeof item !== 'string' || item.trim().length === 0)) {
      throw new TypeError('fallbackKeys must be an array of non-empty strings.');
    }
    if (validate !== undefined && typeof validate !== 'function') throw new TypeError('validate must be a function when supplied.');
    const orderedKeys = [...new Set([key, ...fallbackKeys])];
    let rawValue = null;
    let selectedKey = null;
    for (const candidateKey of orderedKeys) {
      const candidate = storage.getItem(candidateKey);
      if (candidate !== null && candidate !== undefined && candidate !== '') {
        rawValue = candidate;
        selectedKey = candidateKey;
        break;
      }
    }
    if (selectedKey === null) return cloneJsonValue(fallbackValue);
    let parsed;
    try {
      rejectDuplicateJsonKeys(rawValue);
      parsed = JSON.parse(rawValue);
    } catch (error) {
      throw new SyntaxError('Invalid JSON stored under key ' + selectedKey + ': ' + error.message, { cause: error });
    }
    if (validate && !validate(parsed)) return cloneJsonValue(fallbackValue);
    return parsed;
  }
  function writeJsonValue(storage, key, value) {
    requireStorageMethod(storage, 'setItem');
    requireKey(key);
    let serialized;
    try { serialized = JSON.stringify(value); }
    catch (error) { throw new TypeError('Value must be a JSON-compatible value: ' + error.message, { cause: error }); }
    if (typeof serialized !== 'string') throw new TypeError('Value must be a JSON-compatible value; it cannot serialize to undefined.');
    storage.setItem(key, serialized);
    return { key, characterCount: serialized.length };
  }
  return { cloneJsonValue, readJsonValue, writeJsonValue };
});
