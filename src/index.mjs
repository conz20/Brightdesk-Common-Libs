export { cloneJsonValue, readJsonValue, writeJsonValue } from './json-storage.mjs';
import spellingAdapter from './spelling-adapter.cjs';

export const {
  createNativeSpellingAdapter,
  createNativeSpellingFactory,
  DEFAULT_MAX_TEXT_BYTES,
  DEFAULT_MAX_UNIQUE_MISSPELLINGS,
  DEFAULT_MAX_SUGGESTIONS
} = spellingAdapter;
