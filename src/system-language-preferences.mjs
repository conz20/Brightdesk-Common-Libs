const SCRIPT_MODIFIERS = new Map([
  ['arabic', 'Arab'],
  ['cyrillic', 'Cyrl'],
  ['devanagari', 'Deva'],
  ['hebrew', 'Hebr'],
  ['latin', 'Latn'],
  ['simplified', 'Hans'],
  ['traditional', 'Hant'],
]);

const C_LOCALE = /^(?:c|posix)(?:[._-].*)?$/i;

function canonicalCase(parts) {
  return parts.map((part, index) => {
    if (index === 0) return part.toLowerCase();
    if (/^[a-z]{4}$/i.test(part)) return part[0].toUpperCase() + part.slice(1).toLowerCase();
    if (/^(?:[a-z]{2}|\d{3})$/i.test(part)) return part.toUpperCase();
    return part.toLowerCase();
  });
}

function isValidLanguageTag(parts) {
  if (parts.length === 0 || !/^[a-z]{2,8}$/i.test(parts[0])) return false;
  if (parts.some((part) => !/^[a-z0-9]{1,8}$/i.test(part))) return false;

  let index = 1;
  if (parts[index] && /^[a-z]{4}$/i.test(parts[index])) index += 1;
  if (parts[index] && /^(?:[a-z]{2}|\d{3})$/i.test(parts[index])) index += 1;
  while (parts[index] && (/^[a-z0-9]{5,8}$/i.test(parts[index]) || /^\d[a-z0-9]{3}$/i.test(parts[index]))) {
    index += 1;
  }
  while (parts[index] && /^[0-9a-wy-z]$/i.test(parts[index])) {
    index += 1;
    const start = index;
    while (parts[index] && /^[a-z0-9]{2,8}$/i.test(parts[index])) index += 1;
    if (index === start) return false;
  }
  if (parts[index] && /^x$/i.test(parts[index])) {
    index += 1;
    const start = index;
    while (parts[index] && /^[a-z0-9]{1,8}$/i.test(parts[index])) index += 1;
    if (index === start) return false;
  }
  return index === parts.length;
}

/**
 * Normalize an OS locale identifier to a conservative BCP 47 form.
 * Returns null for C/POSIX, invalid or non-language locale identifiers.
 */
export function normalizeLanguageIdentifier(input) {
  if (typeof input !== 'string') return null;
  let value = input.trim();
  if (!value || value.length > 255 || /\s/.test(value)) return null;

  // POSIX locale identifiers may include a codeset and an @ modifier.
  const modifierIndex = value.indexOf('@');
  const modifier = modifierIndex >= 0 ? value.slice(modifierIndex + 1).toLowerCase() : '';
  if (modifierIndex >= 0) value = value.slice(0, modifierIndex);
  const codesetIndex = value.indexOf('.');
  if (codesetIndex >= 0) value = value.slice(0, codesetIndex);
  if (!value || C_LOCALE.test(value)) return null;

  value = value.replaceAll('_', '-');
  const parts = value.split('-');
  if (parts.some((part) => part.length === 0)) return null;

  const modifierScript = SCRIPT_MODIFIERS.get(modifier);
  if (modifierScript && parts.length > 0 && !parts.slice(1).some((part) => /^[a-z]{4}$/i.test(part))) {
    const insertionIndex = parts.length > 1 && /^(?:[a-z]{2}|\d{3})$/i.test(parts[1]) ? 1 : parts.length;
    parts.splice(insertionIndex, 0, modifierScript);
  }

  if (!isValidLanguageTag(parts)) return null;
  const extensionIndex = parts.findIndex((part, index) => index > 0 && part.length === 1);
  const coreParts = extensionIndex >= 0 ? parts.slice(0, extensionIndex) : parts;
  const extensionParts = extensionIndex >= 0 ? parts.slice(extensionIndex).map((part) => part.toLowerCase()) : [];
  const normalized = [...canonicalCase(coreParts), ...extensionParts].join('-');
  if (normalized.toLowerCase() === 'und') return null;
  return normalized;
}

function uniqueLanguages(values) {
  const seen = new Set();
  const languages = [];
  for (const value of values) {
    const normalized = normalizeLanguageIdentifier(value);
    if (normalized && !seen.has(normalized.toLowerCase())) {
      seen.add(normalized.toLowerCase());
      languages.push(normalized);
    }
  }
  return languages;
}

function environmentLanguagePreferences(env) {
  const effectiveLocale = env.LC_ALL || env.LC_MESSAGES || env.LANG || '';
  // GNU gettext's LANGUAGE list must not override an explicitly selected C/POSIX locale.
  if (!C_LOCALE.test(effectiveLocale)) {
    const languageList = typeof env.LANGUAGE === 'string' ? env.LANGUAGE.split(':') : [];
    const normalizedList = uniqueLanguages(languageList);
    if (normalizedList.length > 0) return normalizedList;
  }

  for (const key of ['LC_ALL', 'LC_MESSAGES', 'LANG']) {
    const normalized = normalizeLanguageIdentifier(env[key]);
    if (normalized) return [normalized];
    if (typeof env[key] === 'string' && C_LOCALE.test(env[key].trim())) return [];
  }
  return [];
}

/**
 * Detect ordered user language preferences.
 * Call after Electron's ready event; Electron uses native OS APIs on all
 * supported desktop platforms. Environment parsing is a fallback for CLI/tests.
 */
export function detectPreferredSystemLanguages({ app, env = process.env } = {}) {
  if (app && typeof app.getPreferredSystemLanguages === 'function') {
    try {
      const nativeLanguages = app.getPreferredSystemLanguages();
      const preferences = Array.isArray(nativeLanguages) ? uniqueLanguages(nativeLanguages) : [];
      if (preferences.length > 0) {
        return { source: 'electron-native', preferences };
      }
    } catch {
      // Fall through without logging locale preferences or system details.
    }
  }

  const preferences = environmentLanguagePreferences(env ?? {});
  return {
    source: preferences.length > 0 ? 'process-environment' : 'unavailable',
    preferences,
  };
}

function languageParts(tag) {
  const parts = tag.split('-');
  const extensionIndex = parts.findIndex((part, index) => index > 0 && part.length === 1);
  const coreParts = extensionIndex >= 0 ? parts.slice(0, extensionIndex) : parts;
  return {
    language: coreParts[0].toLowerCase(),
    script: coreParts.find((part) => /^[A-Z][a-z]{3}$/.test(part)) ?? null,
    region: coreParts.find((part) => /^(?:[A-Z]{2}|\d{3})$/.test(part)) ?? null,
  };
}

/**
 * Select a language capability using system preference order.
 * The caller must supply only resources already admitted for local use.
 * Non-exact matches always require explicit user confirmation.
 */
export function selectPreferredLanguage(preferences, availableLanguageTags) {
  const normalizedPreferences = uniqueLanguages(preferences ?? []);
  const available = uniqueLanguages(availableLanguageTags ?? []);
  if (normalizedPreferences.length === 0 || available.length === 0) return null;

  // Prefer an exact match from the user's ordered preference list before any fallback.
  for (const preferred of normalizedPreferences) {
    const exact = available.find((candidate) => candidate.toLowerCase() === preferred.toLowerCase());
    if (exact) return { preferred, selected: exact, match: 'exact', requiresConfirmation: false };
  }

  // Only fall back within the same language. Never cross an explicitly different script.
  for (const preferred of normalizedPreferences) {
    const requested = languageParts(preferred);
    const compatible = available
      .map((candidate, index) => ({ candidate, index, parts: languageParts(candidate) }))
      .filter(({ parts }) => parts.language === requested.language)
      .filter(({ parts }) => !(requested.script && parts.script && requested.script !== parts.script));

    if (compatible.length === 0) continue;

    compatible.sort((left, right) => {
      const score = ({ parts }) => {
        let value = 0;
        if (requested.script && parts.script === requested.script) value += 4;
        else if (!requested.script && !parts.script) value += 3;
        else value += 1;
        if (requested.region && parts.region === requested.region) value += 2;
        else if (!requested.region && !parts.region) value += 1;
        return value;
      };
      return score(right) - score(left) || left.index - right.index;
    });

    const selected = compatible[0].candidate;
    const selectedParts = languageParts(selected);
    let match = 'language-fallback';
    if (requested.script && selectedParts.script && requested.script !== selectedParts.script) continue;
    if (requested.region && selectedParts.region && requested.region !== selectedParts.region) match = 'regional-variant';
    else if (requested.script !== selectedParts.script) match = 'script-unspecified';
    return { preferred, selected, match, requiresConfirmation: true };
  }
  return null;
}
