'use strict';

const path = require('node:path');

const DEFAULT_MAX_TEXT_BYTES = 200_000;
const DEFAULT_MAX_UNIQUE_MISSPELLINGS = 200;
const DEFAULT_MAX_SUGGESTIONS = 5;

function positiveInteger(value, fallback, name) {
  const selected = value === undefined ? fallback : value;
  if (!Number.isSafeInteger(selected) || selected < 1) {
    throw new TypeError(`${name} must be a positive safe integer.`);
  }
  return selected;
}

function canonicalLocale(value) {
  const error = 'A canonical BCP 47 language tag is required.';
  if (typeof value !== 'string' || value.length === 0 || value.trim() !== value) {
    throw new TypeError(error);
  }

  let canonical;
  try {
    const tags = Intl.getCanonicalLocales(value);
    if (tags.length !== 1) throw new RangeError(error);
    canonical = tags[0];
  } catch {
    throw new TypeError(error);
  }
  if (canonical !== value) throw new TypeError(error);
  return canonical;
}

function buildUtf8OffsetMap(text) {
  const offsets = new Map([[0, 0]]);
  let byteOffset = 0;
  let utf16Offset = 0;

  for (const character of text) {
    const codePoint = character.codePointAt(0);
    if (codePoint >= 0xd800 && codePoint <= 0xdfff) {
      throw new TypeError('Text must contain valid Unicode scalar values; unpaired UTF-16 surrogates are not supported.');
    }
    byteOffset += Buffer.byteLength(character, 'utf8');
    utf16Offset += character.length;
    offsets.set(byteOffset, utf16Offset);
  }

  return offsets;
}

function utf16OffsetAt(offsets, byteOffset, field) {
  if (!Number.isSafeInteger(byteOffset) || byteOffset < 0 || !offsets.has(byteOffset)) {
    throw new RangeError(`Native ${field} offset is not at a UTF-8 character boundary.`);
  }
  return offsets.get(byteOffset);
}

function validateNativeIssue(issue, offsets, text) {
  if (!issue || typeof issue !== 'object' || Array.isArray(issue) ||
      typeof issue.word !== 'string' || !issue.word ||
      !Array.isArray(issue.suggestions) ||
      issue.suggestions.some(item => typeof item !== 'string')) {
    throw new TypeError('The native spelling engine returned an invalid spelling issue.');
  }

  const start = utf16OffsetAt(offsets, issue.start, 'start');
  const end = utf16OffsetAt(offsets, issue.end, 'end');
  if (start >= end || text.slice(start, end) !== issue.word) {
    throw new Error('A native spelling issue span does not match the source text.');
  }

  return { start, word: issue.word, suggestions: issue.suggestions };
}

/**
 * Adapts Brightdesk's provider-neutral Node-API SpellChecker to the stable
 * dictionary-service shape consumed by the ten desktop products.
 *
 * Native checkText offsets are UTF-8 bytes; the product contract uses
 * JavaScript UTF-16 string indexes. This adapter is the only conversion point.
 */
function createNativeSpellingAdapter(nativeChecker, options = {}) {
  if (!nativeChecker ||
      typeof nativeChecker.checkWord !== 'function' ||
      typeof nativeChecker.suggest !== 'function' ||
      typeof nativeChecker.checkText !== 'function') {
    throw new TypeError('The native spelling checker must expose checkWord, suggest and checkText.');
  }

  const maxTextBytes = positiveInteger(options.maxTextBytes, DEFAULT_MAX_TEXT_BYTES, 'maxTextBytes');
  const maxUniqueMisspellings = positiveInteger(
    options.maxUniqueMisspellings,
    DEFAULT_MAX_UNIQUE_MISSPELLINGS,
    'maxUniqueMisspellings'
  );
  const maxSuggestions = positiveInteger(options.maxSuggestions, DEFAULT_MAX_SUGGESTIONS, 'maxSuggestions');

  function checkText(locale, text) {
    const documentLocale = canonicalLocale(locale);
    if (typeof text !== 'string') {
      throw new TypeError('Text to check must be a string.');
    }

    const byteLength = Buffer.byteLength(text, 'utf8');
    if (byteLength > maxTextBytes) {
      throw new RangeError(`Spell checking is limited to ${maxTextBytes.toLocaleString('en-US')} UTF-8 bytes at a time.`);
    }

    const offsets = buildUtf8OffsetMap(text);
    const nativeIssues = nativeChecker.checkText(documentLocale, text);
    if (!Array.isArray(nativeIssues)) {
      throw new TypeError('The native spelling engine returned an invalid issue list.');
    }

    const misspellings = new Map();
    let truncated = false;

    for (const rawIssue of nativeIssues) {
      const issue = validateNativeIssue(rawIssue, offsets, text);
      const key = issue.word.toLocaleLowerCase(documentLocale);
      const existing = misspellings.get(key);
      if (existing) {
        existing.occurrences += 1;
        continue;
      }

      if (misspellings.size >= maxUniqueMisspellings) {
        truncated = true;
        continue;
      }

      misspellings.set(key, {
        word: issue.word,
        index: issue.start,
        occurrences: 1,
        suggestions: issue.suggestions.slice(0, maxSuggestions)
      });
    }

    return {
      locale: documentLocale,
      checkedCharacters: text.length,
      misspellingCount: misspellings.size,
      truncated,
      misspellings: [...misspellings.values()]
    };
  }

  function correct(word) {
    return nativeChecker.checkWord(word);
  }

  function suggest(word) {
    const suggestions = nativeChecker.suggest(word);
    if (!Array.isArray(suggestions) || suggestions.some(item => typeof item !== 'string')) {
      throw new TypeError('The native spelling engine returned invalid suggestions.');
    }
    return suggestions.slice(0, maxSuggestions);
  }

  return Object.freeze({
    engine: 'brightdesk-native',
    correct,
    checkWord: correct,
    suggest,
    checkText
  });
}

/**
 * Creates the spellFactory expected by an existing DictionaryService.
 * The service must pass verified, local absolute affix/dictionary paths.
 */
function createNativeSpellingFactory(nativeModule, options = {}) {
  if (!nativeModule || typeof nativeModule.NativeSpellChecker !== 'function') {
    throw new TypeError('The native module must export NativeSpellChecker.');
  }

  return dictionary => {
    const affPath = dictionary?.affPath;
    const dicPath = dictionary?.dicPath;
    if (!dictionary || typeof dictionary !== 'object' ||
        typeof affPath !== 'string' || !path.isAbsolute(affPath) ||
        path.extname(affPath).toLowerCase() !== '.aff' ||
        typeof dicPath !== 'string' || !path.isAbsolute(dicPath) ||
        path.extname(dicPath).toLowerCase() !== '.dic') {
      throw new TypeError('The dictionary service must provide local .aff and .dic file paths.');
    }

    const checker = new nativeModule.NativeSpellChecker(affPath, dicPath);
    return createNativeSpellingAdapter(checker, options);
  };
}

module.exports = {
  DEFAULT_MAX_TEXT_BYTES,
  DEFAULT_MAX_UNIQUE_MISSPELLINGS,
  DEFAULT_MAX_SUGGESTIONS,
  createNativeSpellingAdapter,
  createNativeSpellingFactory
};
