import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EMAIL_CONTRACT_VERSION,
  EMAIL_DELIVERY_STATES,
  normalizeEmailAddress,
  normalizeSenderIdentity,
  normalizeProviderCapabilities,
  validateEmailDraft,
  serializeEmailDraft,
  validateSendConfirmation,
  validateBatchRequest,
  normalizeDeliveryResult,
  canTransitionEmailDeliveryState
} from '../src/email-contract.mjs';

function makeCapabilities(overrides = {}) {
  return {
    providerId: 'gmail',
    authMethods: ['oauth2-pkce', 'provider-api'],
    supportsCc: true,
    supportsBcc: true,
    supportsHtml: true,
    supportsAttachments: true,
    supportsBatchSend: true,
    supportsInternationalizedEmail: false,
    maxRecipientsPerMessage: 50,
    maxAttachmentCount: 5,
    maxAttachmentBytes: 10_000_000,
    maxTotalAttachmentBytes: 20_000_000,
    maxBatchMessages: 25,
    ...overrides
  };
}

function makeDraft(overrides = {}) {
  return {
    draftId: 'draft-1',
    senderId: 'sender-1',
    to: [{ address: 'reader@example.com', displayName: 'Reader' }],
    cc: [],
    bcc: [],
    subject: 'A Brightdesk document',
    textBody: 'Please find the document attached.',
    htmlBody: '<p>Please find the document attached.</p>',
    attachments: [],
    ...overrides
  };
}

test('email contract exports a stable version and explicit lifecycle states', () => {
  assert.equal(EMAIL_CONTRACT_VERSION, 1);
  assert.ok(EMAIL_DELIVERY_STATES.includes('draft'));
  assert.ok(EMAIL_DELIVERY_STATES.includes('awaiting-confirmation'));
  assert.ok(EMAIL_DELIVERY_STATES.includes('accepted'));
  assert.ok(EMAIL_DELIVERY_STATES.includes('unknown'));
  assert.ok(!EMAIL_DELIVERY_STATES.includes('delivered'));
});

test('email address normalisation trims safely and preserves display casing', () => {
  assert.deepEqual(normalizeEmailAddress('  Reader.Name+pages@example.com  '), {
    valid: true,
    address: 'Reader.Name+pages@example.com',
    normalized: 'reader.name+pages@example.com'
  });
});

test('email address validation rejects header injection and malformed addresses', () => {
  assert.equal(normalizeEmailAddress('reader@example.com\r\nBcc:other@example.com').valid, false);
  assert.equal(normalizeEmailAddress('reader@@example.com').valid, false);
  assert.equal(normalizeEmailAddress('.reader@example.com').valid, false);
  assert.equal(normalizeEmailAddress('reader..name@example.com').valid, false);
});

test('internationalised domains are accepted while internationalised local parts are capability-gated', () => {
  assert.equal(normalizeEmailAddress('reader@例え.テスト').valid, true);
  assert.equal(normalizeEmailAddress('用户@example.com').valid, false);
  assert.equal(normalizeEmailAddress('用户@example.com', { allowInternationalizedLocalPart: true }).valid, true);
});

test('sender identity exposes safe metadata only and rejects credential material', () => {
  const result = normalizeSenderIdentity({
    id: 'sender-1',
    providerId: 'gmail',
    emailAddress: 'writer@gmail.com',
    displayName: 'Brightdesk Writer',
    connectionState: 'connected',
    grantedScopes: ['gmail.send']
  });
  assert.equal(result.valid, true);
  assert.deepEqual(result.identity, {
    id: 'sender-1',
    providerId: 'gmail',
    emailAddress: 'writer@gmail.com',
    displayName: 'Brightdesk Writer',
    connectionState: 'connected',
    grantedScopes: ['gmail.send']
  });

  const unsafe = normalizeSenderIdentity({
    id: 'sender-1',
    providerId: 'gmail',
    emailAddress: 'writer@gmail.com',
    connectionState: 'connected',
    refreshToken: 'never-allow-this'
  });
  assert.equal(unsafe.valid, false);
  assert.ok(unsafe.errors.some(error => error.code === 'EMAIL_FORBIDDEN_FIELD'));
});

test('provider capabilities are bounded and reject unknown authentication methods', () => {
  const valid = normalizeProviderCapabilities(makeCapabilities());
  assert.equal(valid.valid, true);
  assert.equal(valid.capabilities.providerId, 'gmail');
  assert.equal(valid.capabilities.maxBatchMessages, 25);

  const unsafe = normalizeProviderCapabilities(makeCapabilities({
    authMethods: ['plain-password'],
    maxAttachmentBytes: Number.MAX_SAFE_INTEGER
  }));
  assert.equal(unsafe.valid, false);
  assert.ok(unsafe.errors.some(error => error.code === 'EMAIL_UNSUPPORTED_AUTH_METHOD'));
  assert.ok(unsafe.errors.some(error => error.code === 'EMAIL_CAPABILITY_LIMIT'));
});

test('provider attachment size limits are accepted without allowing attachment bytes', () => {
  const valid = normalizeProviderCapabilities(makeCapabilities());
  assert.equal(valid.valid, true);
  assert.equal(valid.capabilities.maxAttachmentBytes, 10_000_000);
  assert.equal(valid.capabilities.maxTotalAttachmentBytes, 20_000_000);

  const unsafe = normalizeProviderCapabilities(makeCapabilities({ attachmentBytes: 128 }));
  assert.equal(unsafe.valid, false);
  assert.ok(unsafe.errors.some(error => error.code === 'EMAIL_FORBIDDEN_FIELD'));
});

test('valid email drafts normalise recipients and keep attachment references metadata-only', () => {
  const result = validateEmailDraft(makeDraft({
    to: [{ address: ' Reader@Example.com ', displayName: 'Reader' }],
    attachments: [{
      attachmentId: 'att-1',
      fileName: 'Quarterly report.docx',
      contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      sizeBytes: 2048
    }]
  }), makeCapabilities());
  assert.equal(result.valid, true);
  assert.equal(result.normalizedDraft.to[0].address, 'Reader@Example.com');
  assert.equal(result.normalizedDraft.attachments[0].attachmentId, 'att-1');
  assert.equal('filePath' in result.normalizedDraft.attachments[0], false);
});

test('email drafts reject subject header injection and missing primary recipients', () => {
  const injected = validateEmailDraft(makeDraft({ subject: 'Hello\r\nBcc: attacker@example.com' }), makeCapabilities());
  assert.equal(injected.valid, false);
  assert.ok(injected.errors.some(error => error.code === 'EMAIL_INVALID_HEADER_VALUE'));

  const empty = validateEmailDraft(makeDraft({ to: [] }), makeCapabilities());
  assert.equal(empty.valid, false);
  assert.ok(empty.errors.some(error => error.code === 'EMAIL_RECIPIENT_REQUIRED'));
});

test('email drafts warn on duplicates across To, Cc and Bcc', () => {
  const result = validateEmailDraft(makeDraft({
    to: [{ address: 'reader@example.com' }],
    cc: [{ address: 'READER@example.com' }]
  }), makeCapabilities());
  assert.equal(result.valid, true);
  assert.ok(result.warnings.some(warning => warning.code === 'EMAIL_DUPLICATE_RECIPIENT'));
});

test('email drafts reject provider capabilities the sender does not support', () => {
  const result = validateEmailDraft(makeDraft({
    cc: [{ address: 'copy@example.com' }],
    htmlBody: '<p>hello</p>'
  }), makeCapabilities({ supportsCc: false, supportsHtml: false }));
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.code === 'EMAIL_UNSUPPORTED_CC'));
  assert.ok(result.errors.some(error => error.code === 'EMAIL_UNSUPPORTED_HTML'));
});

test('email drafts require at least one message body and enforce attachment size limits', () => {
  const emptyBody = validateEmailDraft(makeDraft({ textBody: '', htmlBody: '' }), makeCapabilities());
  assert.equal(emptyBody.valid, false);
  assert.ok(emptyBody.errors.some(error => error.code === 'EMAIL_BODY_REQUIRED'));

  const oversized = validateEmailDraft(makeDraft({
    attachments: [{
      attachmentId: 'att-big',
      fileName: 'large.pdf',
      contentType: 'application/pdf',
      sizeBytes: 12_000_000
    }]
  }), makeCapabilities({ maxAttachmentBytes: 10_000_000 }));
  assert.equal(oversized.valid, false);
  assert.ok(oversized.errors.some(error => error.code === 'EMAIL_ATTACHMENT_TOO_LARGE'));
});

test('email drafts reject attachment paths, traversal and credential-shaped fields', () => {
  const path = validateEmailDraft(makeDraft({
    attachments: [{
      attachmentId: 'att-1',
      fileName: '../private.docx',
      contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      sizeBytes: 100
    }]
  }), makeCapabilities());
  assert.equal(path.valid, false);
  assert.ok(path.errors.some(error => error.code === 'EMAIL_INVALID_ATTACHMENT_NAME'));

  const secret = validateEmailDraft({ ...makeDraft(), accessToken: 'secret' }, makeCapabilities());
  assert.equal(secret.valid, false);
  assert.ok(secret.errors.some(error => error.code === 'EMAIL_FORBIDDEN_FIELD'));
});

test('draft serialization is allow-listed and contains no credential or file-system fields', () => {
  const serialised = serializeEmailDraft(makeDraft({
    attachments: [{
      attachmentId: 'att-1',
      fileName: 'notes.txt',
      contentType: 'text/plain',
      sizeBytes: 12
    }]
  }), makeCapabilities());
  const parsed = JSON.parse(serialised);
  assert.equal(parsed.contractVersion, EMAIL_CONTRACT_VERSION);
  assert.equal(parsed.senderId, 'sender-1');
  assert.equal(parsed.attachments[0].attachmentId, 'att-1');
  assert.equal('filePath' in parsed.attachments[0], false);
  assert.equal('accessToken' in parsed, false);
  assert.throws(() => serializeEmailDraft({ ...makeDraft(), smtpPassword: 'secret' }, makeCapabilities()), /forbidden/i);
});

test('send confirmation must explicitly match the draft, sender and preview counts', () => {
  const draft = makeDraft();
  const confirmation = {
    confirmed: true,
    draftId: 'draft-1',
    senderId: 'sender-1',
    recipientCount: 1,
    attachmentCount: 0
  };
  assert.equal(validateSendConfirmation(draft, confirmation, makeCapabilities()).valid, true);
  assert.equal(validateSendConfirmation(draft, { ...confirmation, confirmed: false }, makeCapabilities()).valid, false);
  assert.equal(validateSendConfirmation(draft, { ...confirmation, recipientCount: 2 }, makeCapabilities()).valid, false);
  assert.equal(validateSendConfirmation(draft, { ...confirmation, senderId: 'another-sender' }, makeCapabilities()).valid, false);
});

test('batch requests enforce provider limits and require one explicitly confirmed sender', () => {
  const capabilities = makeCapabilities({ maxBatchMessages: 2 });
  const request = {
    batchId: 'batch-1',
    messages: [makeDraft({ draftId: 'draft-a' }), makeDraft({ draftId: 'draft-b' })],
    confirmation: {
      confirmed: true,
      batchId: 'batch-1',
      senderId: 'sender-1',
      messageCount: 2,
      recipientCount: 2
    }
  };
  assert.equal(validateBatchRequest(request, capabilities).valid, true);
  assert.equal(validateBatchRequest({
    ...request,
    messages: [...request.messages, makeDraft({ draftId: 'draft-c' })],
    confirmation: { ...request.confirmation, messageCount: 3, recipientCount: 3 }
  }, capabilities).valid, false);
  assert.equal(validateBatchRequest({
    ...request,
    messages: [request.messages[0], makeDraft({ draftId: 'draft-c', senderId: 'sender-2' })]
  }, capabilities).valid, false);
});

test('provider acceptance is never normalised into a claim of inbox delivery', () => {
  assert.equal(normalizeDeliveryResult({ status: 'accepted', providerMessageId: 'msg-1' }).status, 'accepted');
  assert.equal(normalizeDeliveryResult({ status: 'delivered', providerMessageId: 'msg-2' }).status, 'unknown');
  assert.equal(normalizeDeliveryResult({ status: 'anything-else' }).status, 'unknown');
});

test('API key and private key fields are classified as forbidden credential material', () => {
  const sender = normalizeSenderIdentity({
    id: 'sender-1',
    providerId: 'gmail',
    emailAddress: 'writer@gmail.com',
    connectionState: 'connected',
    apiKey: 'never-store-this'
  });
  assert.equal(sender.valid, false);
  assert.ok(sender.errors.some(error => error.code === 'EMAIL_FORBIDDEN_FIELD'));

  const draft = validateEmailDraft({
    ...makeDraft(),
    providerOptions: { privateKey: 'never-store-this-either' }
  }, makeCapabilities());
  assert.equal(draft.valid, false);
  assert.ok(draft.errors.some(error => error.code === 'EMAIL_FORBIDDEN_FIELD'));
});

test('recipient display names reject header control characters', () => {
  const result = validateEmailDraft(makeDraft({
    to: [{ address: 'reader@example.com', displayName: 'Reader\r\nBcc: bad@example.com' }]
  }), makeCapabilities());
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.code === 'EMAIL_INVALID_DISPLAY_NAME'));
});

test('batch metadata rejects API keys and private-key material', () => {
  const request = {
    batchId: 'batch-1',
    messages: [makeDraft()],
    confirmation: {
      confirmed: true,
      batchId: 'batch-1',
      senderId: 'sender-1',
      messageCount: 1,
      recipientCount: 1
    }
  };
  for (const unsafe of [
    { ...request, apiKey: 'never-store-this' },
    { ...request, confirmation: { ...request.confirmation, privateKey: 'never-store-this-either' } }
  ]) {
    const result = validateBatchRequest(unsafe, makeCapabilities());
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(error => error.code === 'EMAIL_FORBIDDEN_FIELD'));
  }
});

test('provider message identifiers with control characters are not returned', () => {
  const result = normalizeDeliveryResult({
    status: 'accepted',
    providerMessageId: 'provider-123\r\nBcc: attacker@example.com'
  });
  assert.equal(result.status, 'accepted');
  assert.equal(Object.hasOwn(result, 'providerMessageId'), false);
});

test('delivery lifecycle prevents sending before preview and explicit confirmation', () => {
  const canTransition = (from, to) => canTransitionEmailDeliveryState(from, to);
  assert.equal(canTransition('draft', 'previewed'), true);
  assert.equal(canTransition('previewed', 'awaiting-confirmation'), true);
  assert.equal(canTransition('awaiting-confirmation', 'submitted'), true);
  assert.equal(canTransition('draft', 'submitted'), false);
  assert.equal(canTransition('accepted', 'submitted'), false);
  assert.equal(canTransition('awaiting-confirmation', 'cancelled'), true);
  assert.equal(canTransition('unknown', 'accepted'), true);
  assert.equal(canTransition('unknown', 'submitted'), false);
});

test('C1 control characters are rejected in recipient metadata, subjects, attachment names and provider references', () => {
  const c1 = String.fromCharCode(0x85);

  const recipient = validateEmailDraft(makeDraft({
    to: [{ address: 'reader@example.com', displayName: 'Reader' + c1 + 'Name' }]
  }), makeCapabilities());
  assert.equal(recipient.valid, false);
  assert.ok(recipient.errors.some(error => error.code === 'EMAIL_INVALID_DISPLAY_NAME'));

  const subject = validateEmailDraft(makeDraft({
    subject: 'Quarterly report' + c1 + 'Bcc: attacker@example.com'
  }), makeCapabilities());
  assert.equal(subject.valid, false);
  assert.ok(subject.errors.some(error => error.code === 'EMAIL_INVALID_HEADER_VALUE'));

  const attachment = validateEmailDraft(makeDraft({
    attachments: [{
      attachmentId: 'att-1',
      fileName: 'report' + c1 + '.pdf',
      contentType: 'application/pdf',
      sizeBytes: 100
    }]
  }), makeCapabilities());
  assert.equal(attachment.valid, false);
  assert.ok(attachment.errors.some(error => error.code === 'EMAIL_INVALID_ATTACHMENT_NAME'));

  const delivery = normalizeDeliveryResult({
    status: 'accepted',
    providerMessageId: 'message-1' + c1 + 'injected'
  });
  assert.equal(delivery.status, 'accepted');
  assert.equal(Object.hasOwn(delivery, 'providerMessageId'), false);
});

test('provider capability auth methods reject non-string and blank entries', () => {
  for (const authMethods of [[null], ['oauth2-pkce', null], ['   ']]) {
    const result = normalizeProviderCapabilities(makeCapabilities({ authMethods }));
    assert.equal(result.valid, false);
    assert.ok(result.errors.some(error => error.code === 'EMAIL_INVALID_AUTH_METHODS'));
  }
});
