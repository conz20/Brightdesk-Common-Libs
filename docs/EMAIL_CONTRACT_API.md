# Provider-neutral email contract — version 1

**Status:** Implemented on the open PR #17 branch; not merged or consumed by products.
**Related:** Common-Libs issue #16; Pages issue #241 and Pages PR #242.

## Purpose

This module defines data-only contracts and pure validation for email composition and delivery across the ten Brightdesk products. It is not an email client or a sending implementation.

## Public API

The ESM entry is `src/email-contract.mjs`, exported as `brightdesk-common-libs/email-contract` and from the package root.

- `EMAIL_CONTRACT_VERSION`: current schema version (1).
- `EMAIL_DELIVERY_STATES`: explicit draft, preview, confirmation, submission, provider outcome and cancellation states.
- `normalizeEmailAddress(value)`: trims whitespace, preserves the local part, lowercases the domain, and rejects malformed addresses or control characters. This is a conservative syntax check, not proof that a mailbox exists.
- `validateEmailRecipients({to, cc, bcc}, options)`: requires at least one To address, checks address and display-name syntax, enforces a bounded recipient count and warns about duplicates across groups.
- `validateEmailAttachment(attachment, options)`: validates only safe metadata (identifier, filename, MIME type, byte size and user-selected-local-file source). It rejects raw paths and embedded file bytes. Actual file selection, path resolution and file reads belong in the trusted desktop process.
- `validateEmailDraft(draft, options)`: validates sender identity, recipients, subject, text/HTML body and bounded attachment metadata. It rejects credential-bearing fields and returns a normalized data-only draft.
- `validateEmailBatch({drafts, explicitConfirmation}, options)`: validates a bounded batch and requires explicit confirmation.
- `canTransitionEmailDeliveryState(from, to)`: enforces the allowed state machine.
- `normalizeEmailDeliveryOutcome(outcome)`: accepts only accepted, rejected or unknown provider outcomes. It never labels provider acceptance as confirmed inbox delivery.

## Default limits

- 100 recipients across To/Cc/Bcc per message.
- 10 attachment descriptors per message.
- 25 MiB total attachment metadata size per message.
- 500 messages per batch.

These are conservative contract defaults, not claims about provider limits. Provider adapters must negotiate and enforce lower limits when required.

## Security boundary

Common-Libs must remain pure and must not contain OAuth tokens, passwords, SMTP credentials, provider network clients, Electron APIs, file-system access or send operations. The renderer may hold only validated draft metadata. A separately reviewed trusted main-process runtime must own authentication, credential-vault access, local file reads and network submission.

The module does not sanitize HTML body content, prove recipient existence, verify attachment bytes or send messages. Those are separate responsibilities with their own tests and security review.

## Provider scope

The contract is provider-neutral. Gmail API send-only OAuth, personal Outlook.com OAuth2/SMTP and other documented provider submission methods are separate adapters. Recipient addresses are independent of sender provider: any syntactically valid destination may receive a message, but a sender can be used only through an authentication/submission method supported by that provider.

## Consumer integration

All ten products use the same contract and security boundary while retaining their own content conversion and email entry points:

Pages, Sheets, Decks, Notes, Database, Forms, Lists, Planner, To Do and Workspace.

A product is not a verified consumer until it vendors a reviewed exact commit, records provenance, calls the contract in its runtime path and passes its own consumer tests. The PR does not yet establish any consumer adoption.
