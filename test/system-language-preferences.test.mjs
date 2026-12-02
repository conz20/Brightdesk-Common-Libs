import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectPreferredSystemLanguages,
  normalizeLanguageIdentifier,
  selectPreferredLanguage,
} from '../src/system-language-preferences.mjs';

test('normalizes POSIX locale codesets and underscores', () => {
  assert.equal(normalizeLanguageIdentifier('en_AU.UTF-8'), 'en-AU');
});

test('preserves script and region distinctions', () => {
  assert.equal(normalizeLanguageIdentifier('zh_hant_tw'), 'zh-Hant-TW');
});

test('keeps Unicode extension subtags lowercase without mistaking them for a region', () => {
  assert.equal(normalizeLanguageIdentifier('en-US-u-ca-gregory'), 'en-US-u-ca-gregory');
});

test('maps a recognized POSIX script modifier into a BCP 47 script subtag', () => {
  assert.equal(normalizeLanguageIdentifier('sr_RS@latin'), 'sr-Latn-RS');
});

test('does not guess a language for C, POSIX or undetermined locales', () => {
  assert.equal(normalizeLanguageIdentifier('C.UTF-8'), null);
  assert.equal(normalizeLanguageIdentifier('POSIX'), null);
  assert.equal(normalizeLanguageIdentifier('und'), null);
});

test('rejects malformed locale identifiers', () => {
  assert.equal(normalizeLanguageIdentifier('en--AU'), null);
  assert.equal(normalizeLanguageIdentifier('not a locale'), null);
  assert.equal(normalizeLanguageIdentifier('../en-US'), null);
});

test('uses Electron native preferred languages and removes duplicate Linux variants', () => {
  const result = detectPreferredSystemLanguages({
    app: { getPreferredSystemLanguages: () => ['en-US', 'en-US', 'en', 'fr-CA', 'fr-CA'] },
    env: { LANG: 'de_DE.UTF-8' },
  });
  assert.deepEqual(result, {
    source: 'electron-native',
    preferences: ['en-US', 'en', 'fr-CA'],
  });
});

test('falls back to the ordered LANGUAGE list when Electron detection is unavailable', () => {
  const result = detectPreferredSystemLanguages({
    env: { LANGUAGE: 'fr_CA:en_AU:fr_CA', LANG: 'de_DE.UTF-8' },
  });
  assert.deepEqual(result, {
    source: 'process-environment',
    preferences: ['fr-CA', 'en-AU'],
  });
});

test('does not apply LANGUAGE when the effective locale is C or POSIX', () => {
  const result = detectPreferredSystemLanguages({
    env: { LANGUAGE: 'fr_CA:en_AU', LC_ALL: 'C.UTF-8', LANG: 'de_DE.UTF-8' },
  });
  assert.deepEqual(result, { source: 'unavailable', preferences: [] });
});

test('uses locale environment precedence when there is no LANGUAGE list', () => {
  const result = detectPreferredSystemLanguages({
    env: { LC_ALL: 'es_MX.UTF-8', LC_MESSAGES: 'fr_FR.UTF-8', LANG: 'en_AU.UTF-8' },
  });
  assert.deepEqual(result, { source: 'process-environment', preferences: ['es-MX'] });
});

test('reports unavailable rather than assuming English', () => {
  assert.deepEqual(detectPreferredSystemLanguages({ env: {} }), {
    source: 'unavailable',
    preferences: [],
  });
});

test('prefers an exact match for the first supported system language', () => {
  assert.deepEqual(
    selectPreferredLanguage(['fr-CA', 'en-AU'], ['en-AU', 'fr']),
    { preferred: 'en-AU', selected: 'en-AU', match: 'exact', requiresConfirmation: false },
  );
});

test('only selects a same-language fallback when no exact preferred language is available', () => {
  assert.deepEqual(
    selectPreferredLanguage(['fr-CA', 'en-AU'], ['fr', 'en']),
    { preferred: 'fr-CA', selected: 'fr', match: 'language-fallback', requiresConfirmation: true },
  );
});

test('marks a different region as a confirmation-requiring regional variant', () => {
  assert.deepEqual(
    selectPreferredLanguage(['pt-BR'], ['pt-PT']),
    { preferred: 'pt-BR', selected: 'pt-PT', match: 'regional-variant', requiresConfirmation: true },
  );
});

test('never silently substitutes a different writing script', () => {
  assert.equal(selectPreferredLanguage(['zh-Hant-TW'], ['zh-Hans-CN']), null);
});

test('does not collapse a specific language into its macrolanguage', () => {
  assert.equal(selectPreferredLanguage(['kmr'], ['ku']), null);
});

test('requires confirmation when the model capability omits a requested script', () => {
  assert.deepEqual(
    selectPreferredLanguage(['zh-Hant-TW'], ['zh']),
    { preferred: 'zh-Hant-TW', selected: 'zh', match: 'script-unspecified', requiresConfirmation: true },
  );
});

test('returns no selection when none of the preferred languages are available', () => {
  assert.equal(selectPreferredLanguage(['ja-JP', 'ko-KR'], ['en-US', 'fr']), null);
});

test('falls back safely when Electron language detection throws', () => {
  const result = detectPreferredSystemLanguages({
    app: { getPreferredSystemLanguages: () => { throw new Error('native API unavailable'); } },
    env: { LANG: 'ja_JP.UTF-8' },
  });
  assert.deepEqual(result, { source: 'process-environment', preferences: ['ja-JP'] });
});

test('removes invalid native preferences without inventing a fallback language', () => {
  const result = detectPreferredSystemLanguages({
    app: { getPreferredSystemLanguages: () => ['C', 'und', 'not a locale'] },
    env: {},
  });
  assert.deepEqual(result, { source: 'unavailable', preferences: [] });
});
