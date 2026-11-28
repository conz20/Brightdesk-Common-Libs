import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  createNativeSpellingAdapter,
  createNativeSpellingFactory
} = require('../src/spelling-adapter.cjs');

function byteOffset(text, utf16Offset) {
  return Buffer.byteLength(text.slice(0, utf16Offset), 'utf8');
}

function fakeChecker(checkText) {
  return {
    checkWord(word) {
      return word === 'hello';
    },
    suggest(word) {
      return word === 'wurld' ? ['world', 'wold'] : [];
    },
    checkText
  };
}

test('maps UTF-8 byte offsets to JavaScript UTF-16 offsets and groups repeated misspellings', () => {
  const text = '💡 café Wurld and wurld';
  const first = text.indexOf('Wurld');
  const second = text.lastIndexOf('wurld');
  const checker = fakeChecker((locale, received) => {
    assert.equal(locale, 'en-AU');
    assert.equal(received, text);
    return [
      { start: byteOffset(text, first), end: byteOffset(text, first + 5), word: 'Wurld', suggestions: ['world', 'wold'] },
      { start: byteOffset(text, second), end: byteOffset(text, second + 5), word: 'wurld', suggestions: ['world'] }
    ];
  });
  const adapter = createNativeSpellingAdapter(checker);
  const result = adapter.checkText('en-AU', text);

  assert.equal(result.locale, 'en-AU');
  assert.equal(result.checkedCharacters, text.length);
  assert.equal(result.misspellingCount, 1);
  assert.equal(result.truncated, false);
  assert.deepEqual(result.misspellings, [{
    word: 'Wurld',
    index: first,
    occurrences: 2,
    suggestions: ['world', 'wold']
  }]);
});

test('preserves the existing single-word correct and suggestion methods', () => {
  const adapter = createNativeSpellingAdapter(fakeChecker(() => []));
  assert.equal(adapter.correct('hello'), true);
  assert.equal(adapter.correct('wurld'), false);
  assert.deepEqual(adapter.suggest('wurld'), ['world', 'wold']);
});

test('rejects native offsets that split a UTF-8 character', () => {
  const adapter = createNativeSpellingAdapter(fakeChecker(() => [
    { start: 1, end: 5, word: 'bad', suggestions: [] }
  ]));
  assert.throws(() => adapter.checkText('en-AU', '😀bad'), /UTF-8 character boundary/i);
});

test('rejects native issue spans that do not match the returned word', () => {
  const adapter = createNativeSpellingAdapter(fakeChecker(() => [
    { start: 0, end: 3, word: 'bad', suggestions: [] }
  ]));
  assert.throws(() => adapter.checkText('en-AU', 'cat'), /does not match the source text/i);
});

test('enforces the shared engine UTF-8 byte input limit before calling native code', () => {
  let calls = 0;
  const adapter = createNativeSpellingAdapter(fakeChecker(() => { calls += 1; return []; }));
  assert.throws(() => adapter.checkText('en-AU', 'a'.repeat(200_001)), /200,000 UTF-8 bytes/i);
  assert.equal(calls, 0);
});

test('caps unique misspellings and reports truncation without losing earlier entries', () => {
  const text = Array.from({ length: 201 }, (_, index) => `bad${index.toString().padStart(3, '0')}`).join(' ');
  const issues = [];
  let offset = 0;
  for (const word of text.split(' ')) {
    issues.push({ start: offset, end: offset + word.length, word, suggestions: [] });
    offset += word.length + 1;
  }
  const adapter = createNativeSpellingAdapter(fakeChecker(() => issues));
  const result = adapter.checkText('en-AU', text);
  assert.equal(result.misspellingCount, 200);
  assert.equal(result.misspellings.length, 200);
  assert.equal(result.truncated, true);
});

test('native spelling factory constructs the checker with protected local paths', () => {
  class NativeSpellChecker {
    constructor(affPath, dicPath) {
      this.paths = [affPath, dicPath];
    }
    checkWord(word) { return word === 'hello'; }
    suggest() { return []; }
    checkText() { return []; }
  }
  const factory = createNativeSpellingFactory({ NativeSpellChecker });
  const checker = factory({
    aff: 'affix text',
    dic: 'dictionary text',
    affPath: '/local/dictionaries/en-AU/dictionary.aff',
    dicPath: '/local/dictionaries/en-AU/dictionary.dic'
  });
  assert.equal(checker.correct('hello'), true);
});

test('native spelling factory rejects missing or non-local dictionary paths', () => {
  class NativeSpellChecker {}
  const factory = createNativeSpellingFactory({ NativeSpellChecker });
  assert.throws(() => factory({ aff: 'x', dic: 'y' }), /local \.aff and \.dic file paths/i);
});

test('requires the exact native methods used by the Brightdesk Node-API contract', () => {
  assert.throws(() => createNativeSpellingAdapter({ checkWord() {} }), /checkWord, suggest and checkText/i);
});

test('rejects unpaired UTF-16 surrogates before invoking the native checker', () => {
  let calls = 0;
  const adapter = createNativeSpellingAdapter(fakeChecker(() => { calls += 1; return []; }));
  for (const invalidText of [
    'bad' + String.fromCharCode(0xd800) + 'word',
    'bad' + String.fromCharCode(0xdc00) + 'word'
  ]) {
    assert.throws(() => adapter.checkText('en-AU', invalidText), /valid Unicode scalar values/i);
  }
  assert.equal(calls, 0);
});


test('native spelling factory rejects absolute paths with the wrong dictionary extensions', () => {
  class NativeSpellChecker {}
  const factory = createNativeSpellingFactory({ NativeSpellChecker });
  for (const dictionary of [
    {
      aff: 'affix text',
      dic: 'dictionary text',
      affPath: '/local/dictionaries/en-AU/dictionary.txt',
      dicPath: '/local/dictionaries/en-AU/dictionary.dic'
    },
    {
      aff: 'affix text',
      dic: 'dictionary text',
      affPath: '/local/dictionaries/en-AU/dictionary.aff',
      dicPath: '/local/dictionaries/en-AU/dictionary.txt'
    }
  ]) {
    assert.throws(() => factory(dictionary), /local \.aff and \.dic file paths/i);
  }
});


test('rejects non-canonical BCP 47 locale tags before invoking the native checker', () => {
  let calls = 0;
  const adapter = createNativeSpellingAdapter(fakeChecker(() => {
    calls += 1;
    return [];
  }));

  for (const locale of ['en_AU', 'en-au', ' en-AU', 'en-AU ']) {
    assert.throws(
      () => adapter.checkText(locale, 'Brightdesk'),
      /canonical BCP 47 language tag/i,
      locale
    );
  }
  assert.equal(calls, 0);
});

test('passes an exact canonical BCP 47 locale to the native checker', () => {
  let receivedLocale;
  const adapter = createNativeSpellingAdapter(fakeChecker(locale => {
    receivedLocale = locale;
    return [];
  }));

  const result = adapter.checkText('en-AU', 'Brightdesk');
  assert.equal(receivedLocale, 'en-AU');
  assert.equal(result.locale, 'en-AU');
});
