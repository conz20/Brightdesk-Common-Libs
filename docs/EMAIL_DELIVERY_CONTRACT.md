# Brightdesk email delivery contract

**Contract version:** 1  
**Implementation:** `src/email-contract.mjs`  
**Tracking:** [Brightdesk-Common-Libs issue #16](https://github.com/conz20/Brightdesk-Common-Libs/issues/16) and [Brightdesk-Pages issue #241](https://github.com/conz20/Brightdesk-Pages/issues/241)

## Purpose and boundary

This module defines the common, provider-neutral data contract and pure validation used by the ten existing Brightdesk products: Pages, Sheets, Decks, Notes, Database, Forms, Lists, Planner, To Do and Workspace.

It is not an email application, mailbox, account system, mail server, SMTP relay or Microsoft 365 integration. It does not connect to providers, perform OAuth, store credentials, open files, send messages or make network requests. It has no Electron dependency.

The module must be consumed by a trusted local process. Do not add it to the browser-global JSON-storage bundle or expose credentials or raw transport objects to any renderer.

## Public functions

| Function | Purpose |
|---|---|
| `normalizeEmailAddress(address, options)` | Basic syntax validation and normalisation. It does not prove that a mailbox exists or can receive mail. Internationalised local parts require explicit provider capability. |
| `normalizeSenderIdentity(input)` | Allow-listed sender identity metadata: local ID, provider ID, sender address, display name, connection state and granted permission labels. |
| `normalizeProviderCapabilities(input)` | Validates allowed authentication methods, supported message features and bounded provider limits. |
| `validateEmailDraft(draft, capabilities)` | Validates sender ID, To/Cc/Bcc, subject/body fields and metadata-only attachments. Returns errors and duplicate-recipient warnings. |
| `serializeEmailDraft(draft, capabilities)` | Serialises only the allow-listed versioned draft fields. Rejects credential, path, byte-buffer and unknown fields. |
| `validateSendConfirmation(draft, confirmation, capabilities)` | Checks that the explicit confirmation matches the draft ID, sender and recipient/attachment counts. |
| `validateBatchRequest(request, capabilities)` | Checks bounded messages, one consistent sender, unique draft IDs and a matching explicit batch confirmation. |
| `canTransitionEmailDeliveryState(from, to)` | Enforces the allowed draft → preview → confirmation → submission → outcome lifecycle; ambiguous results cannot silently return to submission. |
| `normalizeDeliveryResult(result)` | Returns only a safe delivery outcome and provider reference. Unknown results remain unknown. |

## Provider capability declaration

A provider adapter advertises only the features it has tested and supports:

- Provider ID and approved authentication method labels (`oauth2-pkce`, `smtp-oauth2`, `provider-api` or the separately reviewed `secure-app-password` path).
- Cc, Bcc, HTML body, attachments, batch-send and internationalised-address support.
- Maximum recipients, attachment count, per-attachment and aggregate attachment sizes, and batch message count.

Capability limits are bounded by the shared contract. A product must not infer support from the provider's name or guess a limit. The live adapter must maintain a dated provider capability catalogue with the provider's authoritative documentation URL and tested status.

## Draft and attachment rules

A draft identifies a sender through an opaque local `senderId`. It contains To/Cc/Bcc recipient arrays, a single-line subject, plain-text and/or supported HTML body, and attachment descriptors.

An attachment descriptor contains only `attachmentId`, `fileName`, `contentType` and `sizeBytes`. It must not contain a filesystem path, raw bytes, a data URL, a file handle or a provider upload object. The product's trusted main process resolves the opaque attachment ID to a user-selected file at send time, re-checks the file identity and size, and applies symlink/path and MIME safeguards before reading it.

The common validator rejects C0/C1 control characters in header values, display names, file names, sender metadata and provider references; it also rejects malformed addresses, unsafe file names, duplicate attachment IDs, oversize messages and credential/path-shaped fields. Authentication capability declarations must be non-empty, non-blank string labels from the allow-list; malformed entries are rejected instead of silently discarded. Duplicate recipient addresses are warnings so the compose UI can ask the user to review them. A syntax-valid address is not a guarantee of deliverability.

HTML is validated only as text and is **not sanitised** by this module. The product must apply an allow-list HTML sanitiser before preview and submission and must also build a safe plain-text alternative.

## Confirmation and delivery semantics

The UI must preview the selected sender, recipients, subject, message and attachment list before the user confirms. The trusted product process must retain the exact canonical draft snapshot shown in that preview and compare it with the draft that is submitted after confirmation; matching only draft ID, sender ID and recipient/attachment counts is not enough to prove the content was unchanged. The process must also bind the confirmation object to the genuine user interaction; a boolean received from an untrusted renderer is not, by itself, a security control.

Batch confirmation must include the same opaque `batchId` as the reviewed request, the selected sender ID, exact message count and recipient count. Batch sending must have a bounded recipient/message count, explicit sender and recipient preview, provider-aware throttling, per-message outcomes, and a working pause/cancel path. Do not retry ambiguous submissions automatically.

The message lifecycle is explicit: draft → previewed → awaiting-confirmation → submitted → accepted, rejected or unknown. A user may cancel before submission. Partial is a batch-level terminal outcome. An ambiguous unknown result may be reconciled to accepted or rejected, but must not be silently re-submitted because that can create duplicate email. **Accepted means the provider accepted the submission request; it does not prove delivery to the recipient's inbox.** If the provider result cannot be established, report unknown.

## Security responsibilities that remain outside this module

- OAuth 2.0 Authorization Code with PKCE where available; validate state and exact redirects. Never embed a confidential client secret in a desktop binary.
- Store tokens only in the operating system credential vault. Fail closed if secure storage is unavailable. Do not put tokens or passwords in renderer storage, settings exports, documents, logs, diagnostics or GitHub.
- Request send-only scopes where available. Do not read/synchronise inboxes, contacts or calendars.
- Use provider-documented TLS submission, respect quotas and rate limits, and never attempt to bypass provider anti-abuse controls.
- Keep the local-first document boundary: the provider receives only the message and files the user explicitly chooses to send. Brightdesk must not upload documents to a Brightdesk cloud service.
- Require an explicit send action. No hidden tracking, read receipts, background campaigns, silent retries or automatic send after Share/Export/Save.

## Adoption and packaging

After this contract is reviewed and accepted, each product should vendor the exact tested `src/email-contract.mjs` file from a pinned Common-Libs commit and record the source commit and blob SHA. Do not load it from GitHub or a package registry at runtime. Each product owns its content conversion and email entry points but must use the same shared validation, confirmation and result contract.

Consumer adoption is not complete until all ten product repositories have provenance pins, contract tests and passing packaged Windows, macOS and Linux checks. This pull request supplies only the pure shared contract; provider connection, compose UI, send runtime, mail merge execution and product-by-product adoption remain future work.
