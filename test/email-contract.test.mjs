import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EMAIL_CONTRACT_VERSION,
  EMAIL_DELIVERY_STATES,
  normalizeEmailAddress,
  validateEmailRecipients,
  validateEmailAttachment,
  validateEmailDraft,
  validateEmailBatch,
  canTransitionEmailDeliveryState,
  normalizeEmailDeliveryOutcome
} from '../src/email-contract.mjs';

test('email contract exposes a stable version and explicit delivery states', () => {
  assert.equal(EMAIL_CONTRACT_VERSION, 1);
  assert.deepEqual(EMAIL_DELIVERY_STATES, [
    'draft', 'previewed', 'awaiting_confirmation', 'submitted',
    'accepted', 'rejected', 'unknown', 'cancelled', 'partially_completed'
  ]);
});

test('normalizes whitespace and domain casing without rewriting the local part', () => {
  assert.equal(normalizeEmailAddress('  Alex.Smith@EXAMPLE.COM  '), 'Alex.Smith@example.com');
});

test('rejects malformed addresses and header injection', () => {
  assert.equal(normalizeEmailAddress('not-an-address'), null);
  assert.equal(normalizeEmailAddress('alex@example.com\r\nBcc:other@example.com'), null);
  assert.equal(normalizeEmailAddress('alex @example.com'), null);
});

test('validates To, Cc and Bcc and warns about duplicates across recipient groups', () => {
  const result = validateEmailRecipients({
    to: [{ email: 'alex@example.com', name: 'Alex' }],
    cc: [{ email: 'TEAM@example.com' }],
    bcc: [{ email: 'team@EXAMPLE.com' }]
  });
  assert.equal(result.valid, true);
  assert.equal(result.recipients.to[0].email, 'alex@example.com');
  assert.equal(result.warnings.length, 1);
  assert.match(result.warnings[0], /duplicate/i);
});

test('requires at least one To recipient and enforces a recipient limit', () => {
  assert.equal(validateEmailRecipients({ to: [], cc: [], bcc: [] }).valid, false);
  const many = Array.from({ length: 3 }, (_, i) => ({ email: `person${i}@example.com` }));
  assert.equal(validateEmailRecipients({ to: many }, { maxRecipients: 2 }).valid, false);
});

test('rejects recipient display names containing header control characters', () => {
  const result = validateEmailRecipients({
    to: [{ email: 'alex@example.com', name: 'Alex\r\nBcc:bad@example.com' }]
  });
  assert.equal(result.valid, false);
});

test('validates attachment metadata without accepting paths or embedded file bytes', () => {
  const good = validateEmailAttachment({
    id: 'file-1',
    fileName: 'report.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 1024,
    source: 'user-selected-local-file'
  });
  assert.equal(good.valid, true);
  assert.equal(validateEmailAttachment({
    id: 'file-2', fileName: '../secret.pdf', mimeType: 'application/pdf',
    sizeBytes: 1024, source: 'user-selected-local-file'
  }).valid, false);
  assert.equal(validateEmailAttachment({
    id: 'file-3', fileName: 'report.pdf', mimeType: 'application/pdf',
    sizeBytes: 1024, source: 'user-selected-local-file', path: '/private/report.pdf'
  }).valid, false);
  assert.equal(validateEmailAttachment({
    id: 'file-4', fileName: 'large.pdf', mimeType: 'application/pdf',
    sizeBytes: 999999, source: 'user-selected-local-file'
  }, { maxBytes: 1000 }).valid, false);
});

test('validates a complete draft and rejects credentials in serialized draft data', () => {
  const draft = {
    senderId: 'sender-1',
    recipients: { to: [{ email: 'alex@example.com' }], cc: [], bcc: [] },
    subject: 'Your document',
    body: { format: 'text', content: 'Please see the attached document.' },
    attachments: [{
      id: 'file-1', fileName: 'report.pdf', mimeType: 'application/pdf',
      sizeBytes: 1024, source: 'user-selected-local-file'
    }]
  };
  assert.equal(validateEmailDraft(draft).valid, true);
  assert.equal(validateEmailDraft({ ...draft, accessToken: 'never-store-this' }).valid, false);
  assert.equal(validateEmailDraft({ ...draft, subject: 'Hello\r\nBcc:bad@example.com' }).valid, false);
  assert.equal(validateEmailDraft({ ...draft, body: { format: 'markdown', content: 'Hi' } }).valid, false);
});

test('requires explicit confirmation and validates every message in a bounded batch', () => {
  const draft = {
    senderId: 'sender-1',
    recipients: { to: [{ email: 'alex@example.com' }], cc: [], bcc: [] },
    subject: 'Hello',
    body: { format: 'text', content: 'Hello there' },
    attachments: []
  };
  assert.equal(validateEmailBatch({ drafts: [draft], explicitConfirmation: false }).valid, false);
  assert.equal(validateEmailBatch({ drafts: [draft], explicitConfirmation: true }).valid, true);
  assert.equal(validateEmailBatch({
    drafts: [draft, draft], explicitConfirmation: true, maxMessages: 1
  }).valid, false);
  assert.equal(validateEmailBatch({
    drafts: [{ ...draft, recipients: { to: [], cc: [], bcc: [] } }],
    explicitConfirmation: true
  }).valid, false);
});

test('delivery state transitions prevent sending before preview and confirmation', () => {
  assert.equal(canTransitionEmailDeliveryState('draft', 'previewed'), true);
  assert.equal(canTransitionEmailDeliveryState('previewed', 'awaiting_confirmation'), true);
  assert.equal(canTransitionEmailDeliveryState('awaiting_confirmation', 'submitted'), true);
  assert.equal(canTransitionEmailDeliveryState('draft', 'submitted'), false);
  assert.equal(canTransitionEmailDeliveryState('accepted', 'submitted'), false);
  assert.equal(canTransitionEmailDeliveryState('awaiting_confirmation', 'cancelled'), true);
});

test('provider acceptance is never represented as confirmed inbox delivery', () => {
  const result = normalizeEmailDeliveryOutcome({
    status: 'accepted',
    providerMessageId: 'provider-123'
  });
  assert.deepEqual(result, {
    status: 'accepted',
    providerMessageId: 'provider-123',
    errorCode: null,
    deliveryClaim: 'provider-accepted-not-inbox-confirmed'
  });
  assert.equal(normalizeEmailDeliveryOutcome({ status: 'delivered' }), null);
});

test('batch validation rejects credential-bearing batch metadata', () => {
  const draft = {
    senderId: 'sender-1',
    recipients: { to: [{ email: 'alex@example.com' }], cc: [], bcc: [] },
    subject: 'Hello',
    body: { format: 'text', content: 'Hello there' },
    attachments: []
  };
  assert.equal(validateEmailBatch({
    drafts: [draft], explicitConfirmation: true, refreshToken: 'secret'
  }).valid, false);
});

test('rejects API keys and private credentials from serialised draft and batch metadata', () => {
  const draft = {
    senderId: 'sender-1',
    recipients: { to: [{ email: 'alex@example.com' }], cc: [], bcc: [] },
    subject: 'Hello',
    body: { format: 'text', content: 'Hello there' },
    attachments: []
  };
  assert.equal(validateEmailDraft({ ...draft, apiKey: 'secret-value' }).valid, false);
  assert.equal(validateEmailDraft({ ...draft, privateKey: 'secret-value' }).valid, false);
  assert.equal(validateEmailBatch({
    drafts: [draft], explicitConfirmation: true, providerCredential: 'secret-value'
  }).valid, false);
});

test('does not preserve control characters in provider message identifiers', () => {
  const result = normalizeEmailDeliveryOutcome({
    status: 'accepted',
    providerMessageId: 'provider-123\\r\\nInjected: value'
  });
  assert.equal(result.providerMessageId, null);
});

test('delivery outcome claims match accepted, rejected and unknown provider states', () => {
  assert.equal(normalizeEmailDeliveryOutcome({ status: 'accepted' }).deliveryClaim,
    'provider-accepted-not-inbox-confirmed');
  assert.equal(normalizeEmailDeliveryOutcome({ status: 'rejected' }).deliveryClaim,
    'provider-rejected');
  assert.equal(normalizeEmailDeliveryOutcome({ status: 'unknown' }).deliveryClaim,
    'submission-outcome-unknown');
});
