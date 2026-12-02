# System language preference API

**API version:** 0.1  
**Status:** implemented and unit-tested; product integration remains separate.

## Purpose

This module reads the ordered preferred-language list already exposed by the desktop host and matches it against language tags supplied by the caller. It does not perform speech recognition, identify spoken language from audio, download resources or decide whether a model is trusted.

Brightdesk products must pass only language tags from model packs that have already passed Brightdesk's local-delivery, licence, integrity, platform and recognition-quality admission checks.

## Electron integration

Electron 45.2.1 documents app.getPreferredSystemLanguages() for Windows, macOS and Linux. It returns preferred system languages in user preference order. Electron uses native Windows globalization preferences (with a Windows UI-language API fallback), NSLocale preferred languages on macOS, and GLib language names on Linux.

Call after the Electron ready event:

~~~js
const { app } = require('electron');
const {
  detectPreferredSystemLanguages,
  selectPreferredLanguage
} = require('./vendor/brightdesk-common-libs/system-language-preferences.mjs');

app.whenReady().then(() => {
  const detected = detectPreferredSystemLanguages({ app });
  const choice = selectPreferredLanguage(detected.preferences, approvedModelLanguageTags);
  // Display the detected preference and model choice in first-run setup.
});
~~~

The helper receives the Electron app object by injection. It does not import Electron, so tests and other hosts can supply a compatible adapter without loading the desktop runtime.

## Return values

detectPreferredSystemLanguages returns:

- source: electron-native when Electron supplies the list;
- source: process-environment when the Linux/CLI fallback is used;
- source: unavailable when no safe preference could be detected;
- preferences: an ordered, de-duplicated array of normalized BCP 47 tags.

On Linux, Electron may return duplicate variants such as en-US, en-US, en, en. The helper removes exact duplicates while preserving order.

The environment fallback reads LANGUAGE first when the effective locale is not C/POSIX, followed by LC_ALL, LC_MESSAGES and LANG. It strips POSIX codesets, handles underscores, and recognizes common script modifiers such as @latin and @cyrillic. An unavailable result stays unavailable; the helper does not assume English.

selectPreferredLanguage returns null when there is no supported match. Exact matches are returned without a confirmation requirement. Same-language regional or script-unspecified fallbacks are explicitly marked requiresConfirmation: true. A known script mismatch is rejected, and specific language identifiers are never collapsed into a macrolanguage.

## Privacy and product rules

- The helper reads only the host's preferred-language list or locale environment values.
- It does not inspect files, browser history, contacts, keyboard input or microphone audio.
- It does not send, store or log the user's language preferences.
- A display-language preference is only a setup suggestion. The user may speak a different language and must be able to select another.
- A non-exact fallback must be shown clearly and confirmed by the user.
- Never automatically install a model solely because an upstream model card claims language coverage.
- No audio, transcript or document content may be sent to a remote service.

## Known boundaries

This utility does not install model packs. It only selects among caller-supplied capabilities. First-run UI, approved model-pack discovery, secure download and shared pack storage are separate integration tasks owned by Brightdesk-Voice and the consuming products.
