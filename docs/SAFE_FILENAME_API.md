# Safe filename API

The `safe-filename` module creates portable filename components and complete basenames for local exports. It does not accept or return directory paths.

## Functions

| Function | Purpose |
|---|---|
| `sanitizeFilenameComponent(value, { maxBytes? })` | Removes unsafe characters, neutralizes repeated dots, handles reserved Windows names and limits the UTF-8 byte length. |
| `buildSafeFilename({ name, extension, maxStemBytes?, maxExtensionBytes? })` | Creates a safe `stem.extension` basename with separately bounded parts. |

## Rules

- Path separators, control characters, quotes and other unsafe filename punctuation are removed.
- Repeated dot sequences are replaced, and leading/trailing spaces or dots are trimmed.
- Windows device basenames such as `CON`, `PRN`, `AUX`, `NUL`, `COM1` and `LPT9` are prefixed with `file_`.
- Unicode is retained. Truncation respects Unicode code-point boundaries and measures UTF-8 bytes.
- Default stem and extension budgets are 200 and 32 bytes respectively.
- Invalid or empty stems use `file`; invalid or empty extensions use `bin`.
- Extensions may contain letters, digits and simple internal dot, underscore, plus or hyphen separators.

## Example

```js
import { buildSafeFilename } from 'brightdesk-common-libs/safe-filename';

const filename = buildSafeFilename({
  name: 'Quarterly report / final',
  extension: '.docx'
});
// 'Quarterly report  final.docx'
```

This is a filename-component utility, not a path validator or filesystem sandbox. Callers must still resolve and constrain destination directories through their trusted local file service, use safe file-creation semantics, and avoid trusting a sanitized display name as proof that a write is contained. It does not decide overwrite policy, resolve collisions, inspect file contents or preserve the original filename as metadata.
