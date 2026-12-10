'use strict';

export const EMAIL_CONTRACT_VERSION = 1;

export const EMAIL_DELIVERY_STATES = Object.freeze([
  'draft',
  'previewed',
  'awaiting-confirmation',
  'submitted',
  'accepted',
  'rejected',
  'unknown',
  'cancelled',
  'partial'
]);

const DELIVERY_TRANSITIONS = Object.freeze({
  draft: ['previewed', 'cancelled'],
  previewed: ['awaiting-confirmation', 'draft', 'cancelled'],
  'awaiting-confirmation': ['submitted', 'cancelled'],
  submitted: ['accepted', 'rejected', 'unknown', 'partial'],
  unknown: ['accepted', 'rejected'],
  accepted: [],
  rejected: [],
  cancelled: [],
  partial: []
});

/**
 * Validate lifecycle changes before a trusted runtime submits or reports a message.
 * Unknown outcomes may be reconciled, but must not be silently re-submitted.
 */
export function canTransitionEmailDeliveryState(from, to) {
  return Object.hasOwn(DELIVERY_TRANSITIONS, from)
    && DELIVERY_TRANSITIONS[from].includes(to);
}

export const EMAIL_AUTH_METHODS = Object.freeze([
  'oauth2-pkce',
  'smtp-oauth2',
  'provider-api',
  'secure-app-password'
]);

export const EMAIL_CONTRACT_LIMITS = Object.freeze({
  maxRecipientCount: 500,
  maxAttachmentCount: 100,
  maxAttachmentBytes: 100 * 1024 * 1024,
  maxTotalAttachmentBytes: 100 * 1024 * 1024,
  maxBatchMessages: 500,
  maxSubjectLength: 255,
  maxTextBodyLength: 500_000,
  maxHtmlBodyLength: 1_000_000
});

const AUTH_METHODS = new Set(EMAIL_AUTH_METHODS);
const DELIVERY_RESULTS = new Set(['accepted', 'rejected', 'unknown', 'cancelled', 'partial']);
const CONNECTION_STATES = new Set(['connected', 'disconnected', 'needs-reconnect']);
const FORBIDDEN_FIELD = /token|password|secret|credential|authorization|api.?key|private.?key|file.?path|absolute.?path|attachment.?bytes|content.?bytes|raw.?bytes|data.?url/i;

const DEFAULT_CAPABILITIES = Object.freeze({
  providerId: 'generic',
  authMethods: ['provider-api'],
  supportsCc: false,
  supportsBcc: false,
  supportsHtml: false,
  supportsAttachments: false,
  supportsBatchSend: false,
  supportsInternationalizedEmail: false,
  maxRecipientsPerMessage: 1,
  maxAttachmentCount: 0,
  maxAttachmentBytes: 0,
  maxTotalAttachmentBytes: 0,
  maxBatchMessages: 1
});

function isPlainObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function addError(errors, code, path, message) {
  errors.push({ code, path, message });
}

function hasControlCharacters(value) {
  for (const character of value) {
    const code = character.codePointAt(0);
    if (code < 32 || (code >= 127 && code <= 159)) return true;
  }
  return false;
}

function isSafeIdentifier(value, maximum = 128) {
  return typeof value === 'string'
    && value.length > 0
    && value.length <= maximum
    && /^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(value);
}

function isSafeProviderId(value) {
  return typeof value === 'string'
    && value.length > 0
    && value.length <= 64
    && /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?$/.test(value);
}

function scanForbiddenFields(value, path, errors, seen = new Set()) {
  if (value === null || typeof value !== 'object') return;
  if (seen.has(value)) {
    addError(errors, 'EMAIL_INVALID_OBJECT', path, 'Circular data is not allowed.');
    return;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach((item, index) => scanForbiddenFields(item, path + '[' + index + ']', errors, seen));
  } else {
    for (const [key, child] of Object.entries(value)) {
      const childPath = path ? path + '.' + key : key;
      // These two names are bounded numeric capability limits, not file contents.
      // Keep all other attachment/content byte fields forbidden.
      const isAttachmentSizeLimit = key === 'maxAttachmentBytes' || key === 'maxTotalAttachmentBytes';
      if (FORBIDDEN_FIELD.test(key) && !isAttachmentSizeLimit) {
        addError(errors, 'EMAIL_FORBIDDEN_FIELD', childPath, 'Credential and file-system fields are not permitted in the email contract.');
      } else {
        scanForbiddenFields(child, childPath, errors, seen);
      }
    }
  }
  seen.delete(value);
}

function rejectUnknownKeys(value, allowed, path, errors) {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      addError(errors, 'EMAIL_UNKNOWN_FIELD', path ? path + '.' + key : key, 'This field is not part of the current email contract.');
    }
  }
}

function boundedInteger(value, fallback, minimum, maximum, path, errors) {
  if (value === undefined) return fallback;
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    addError(errors, 'EMAIL_CAPABILITY_LIMIT', path, 'The provider capability is outside the supported safe range.');
    return fallback;
  }
  return value;
}

function normaliseRecipient(input, path, allowInternationalizedLocalPart, errors) {
  if (!isPlainObject(input)) {
    addError(errors, 'EMAIL_INVALID_RECIPIENT', path, 'A recipient must be an object with an email address.');
    return null;
  }
  scanForbiddenFields(input, path, errors);
  rejectUnknownKeys(input, ['address', 'displayName'], path, errors);

  const address = normalizeEmailAddress(input.address, { allowInternationalizedLocalPart });
  if (!address.valid) {
    addError(errors, 'EMAIL_INVALID_ADDRESS', path + '.address', 'The recipient email address is not valid for this provider.');
    return null;
  }

  const recipient = { address: address.address };
  if (input.displayName !== undefined) {
    if (typeof input.displayName !== 'string'
      || input.displayName.length > 120
      || hasControlCharacters(input.displayName)) {
      addError(errors, 'EMAIL_INVALID_DISPLAY_NAME', path + '.displayName', 'The display name is invalid.');
    } else if (input.displayName.trim()) {
      recipient.displayName = input.displayName.trim();
    }
  }
  return recipient;
}

function normaliseAttachment(input, path, capabilities, errors) {
  if (!isPlainObject(input)) {
    addError(errors, 'EMAIL_INVALID_ATTACHMENT', path, 'An attachment must contain safe metadata and an opaque local attachment ID.');
    return null;
  }
  scanForbiddenFields(input, path, errors);
  rejectUnknownKeys(input, ['attachmentId', 'fileName', 'contentType', 'sizeBytes'], path, errors);

  const attachment = {};
  if (!isSafeIdentifier(input.attachmentId)) {
    addError(errors, 'EMAIL_INVALID_ATTACHMENT_ID', path + '.attachmentId', 'The attachment ID must be a bounded opaque identifier.');
  } else {
    attachment.attachmentId = input.attachmentId;
  }

  if (typeof input.fileName !== 'string'
    || input.fileName.length === 0
    || input.fileName.length > 255
    || input.fileName === '.'
    || input.fileName === '..'
    || /[\\/]/.test(input.fileName)
    || hasControlCharacters(input.fileName)) {
    addError(errors, 'EMAIL_INVALID_ATTACHMENT_NAME', path + '.fileName', 'Use a file name only; paths and control characters are not permitted.');
  } else {
    attachment.fileName = input.fileName;
  }

  if (typeof input.contentType !== 'string'
    || input.contentType.length > 127
    || !/^[A-Za-z0-9][A-Za-z0-9!#$&^_.+-]*\/[A-Za-z0-9][A-Za-z0-9!#$&^_.+-]*$/.test(input.contentType)) {
    addError(errors, 'EMAIL_INVALID_CONTENT_TYPE', path + '.contentType', 'The attachment content type must be a MIME type.');
  } else {
    attachment.contentType = input.contentType.toLowerCase();
  }

  if (!Number.isSafeInteger(input.sizeBytes) || input.sizeBytes < 0) {
    addError(errors, 'EMAIL_INVALID_ATTACHMENT_SIZE', path + '.sizeBytes', 'The attachment size must be a non-negative safe integer.');
  } else {
    attachment.sizeBytes = input.sizeBytes;
    if (input.sizeBytes > capabilities.maxAttachmentBytes) {
      addError(errors, 'EMAIL_ATTACHMENT_TOO_LARGE', path + '.sizeBytes', 'The attachment exceeds the provider size limit.');
    }
  }
  return attachment;
}

/**
 * Validate an email address without claiming that the mailbox exists or can receive mail.
 * Internationalised local parts are accepted only when the sender provider advertises support.
 */
export function normalizeEmailAddress(value, options = {}) {
  if (typeof value !== 'string') {
    return { valid: false, error: 'Email address must be text.' };
  }

  const address = value.trim();
  if (!address || address.length > 254 || hasControlCharacters(address) || address.includes(' ')) {
    return { valid: false, error: 'Email address length or whitespace is invalid.' };
  }

  const at = address.lastIndexOf('@');
  if (at <= 0 || at !== address.indexOf('@') || at === address.length - 1) {
    return { valid: false, error: 'Email address must contain one local part and one domain.' };
  }

  const localPart = address.slice(0, at);
  const domain = address.slice(at + 1);
  if (Array.from(localPart).length > 64
    || localPart.startsWith('.')
    || localPart.endsWith('.')
    || localPart.includes('..')) {
    return { valid: false, error: 'Email address local part is invalid.' };
  }

  const allowInternationalizedLocalPart = options?.allowInternationalizedLocalPart === true;
  const localPattern = allowInternationalizedLocalPart
    ? /^[\p{L}\p{N}\p{M}!#$%&'*+/=?^_`{|}~.-]+$/u
    : /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~.-]+$/;
  if (!localPattern.test(localPart)) {
    return { valid: false, error: 'Email address local part uses unsupported characters.' };
  }

  if (domain.length > 253 || domain.startsWith('.') || domain.endsWith('.')) {
    return { valid: false, error: 'Email address domain is invalid.' };
  }
  const domainLabelPattern = /^[\p{L}\p{N}](?:[\p{L}\p{N}\p{M}-]{0,61}[\p{L}\p{N}\p{M}])?$/u;
  const labels = domain.split('.');
  if (labels.some(label => label.length === 0 || label.length > 63 || !domainLabelPattern.test(label))) {
    return { valid: false, error: 'Email address domain labels are invalid.' };
  }

  return {
    valid: true,
    address,
    normalized: localPart.toLowerCase() + '@' + domain.toLowerCase()
  };
}

/**
 * Return safe sender identity metadata only. Authentication secrets and transport details
 * are intentionally not part of this public data contract.
 */
export function normalizeSenderIdentity(input) {
  const errors = [];
  if (!isPlainObject(input)) {
    addError(errors, 'EMAIL_INVALID_SENDER', 'sender', 'Sender identity must be a plain object.');
    return { valid: false, errors };
  }

  scanForbiddenFields(input, 'sender', errors);
  rejectUnknownKeys(input, ['id', 'providerId', 'emailAddress', 'displayName', 'connectionState', 'grantedScopes'], 'sender', errors);

  const identity = {};
  if (!isSafeIdentifier(input.id)) addError(errors, 'EMAIL_INVALID_SENDER_ID', 'sender.id', 'Sender ID is invalid.');
  else identity.id = input.id;

  if (!isSafeProviderId(input.providerId)) addError(errors, 'EMAIL_INVALID_PROVIDER_ID', 'sender.providerId', 'Provider ID is invalid.');
  else identity.providerId = input.providerId;

  const email = normalizeEmailAddress(input.emailAddress);
  if (!email.valid) addError(errors, 'EMAIL_INVALID_SENDER_ADDRESS', 'sender.emailAddress', 'Sender email address is invalid.');
  else identity.emailAddress = email.address;

  if (input.displayName !== undefined) {
    if (typeof input.displayName !== 'string' || input.displayName.length > 120 || hasControlCharacters(input.displayName)) {
      addError(errors, 'EMAIL_INVALID_DISPLAY_NAME', 'sender.displayName', 'Sender display name is invalid.');
    } else if (input.displayName.trim()) {
      identity.displayName = input.displayName.trim();
    }
  }

  if (!CONNECTION_STATES.has(input.connectionState)) {
    addError(errors, 'EMAIL_INVALID_CONNECTION_STATE', 'sender.connectionState', 'Sender connection state is not recognised.');
  } else {
    identity.connectionState = input.connectionState;
  }

  if (input.grantedScopes !== undefined) {
    if (!Array.isArray(input.grantedScopes) || input.grantedScopes.length > 20
      || input.grantedScopes.some(scope => typeof scope !== 'string' || !scope.trim() || scope.length > 128 || hasControlCharacters(scope))) {
      addError(errors, 'EMAIL_INVALID_SCOPES', 'sender.grantedScopes', 'Granted permission labels are invalid.');
    } else {
      identity.grantedScopes = [...new Set(input.grantedScopes.map(scope => scope.trim()))];
    }
  } else {
    identity.grantedScopes = [];
  }

  return { valid: errors.length === 0, identity: errors.length === 0 ? identity : undefined, errors };
}

/**
 * Validate and bound the non-secret capability description advertised by one provider.
 */
export function normalizeProviderCapabilities(input) {
  const errors = [];
  if (!isPlainObject(input)) {
    addError(errors, 'EMAIL_INVALID_CAPABILITIES', 'capabilities', 'Provider capabilities must be a plain object.');
    return { valid: false, errors };
  }

  scanForbiddenFields(input, 'capabilities', errors);
  const allowed = [
    'providerId', 'authMethods', 'supportsCc', 'supportsBcc', 'supportsHtml',
    'supportsAttachments', 'supportsBatchSend', 'supportsInternationalizedEmail',
    'maxRecipientsPerMessage', 'maxAttachmentCount', 'maxAttachmentBytes',
    'maxTotalAttachmentBytes', 'maxBatchMessages'
  ];
  rejectUnknownKeys(input, allowed, 'capabilities', errors);

  const providerId = isSafeProviderId(input.providerId) ? input.providerId : '';
  if (!providerId) addError(errors, 'EMAIL_INVALID_PROVIDER_ID', 'capabilities.providerId', 'Provider ID is invalid.');

  let authMethods = [];
  if (!Array.isArray(input.authMethods) || input.authMethods.length === 0 || input.authMethods.length > EMAIL_AUTH_METHODS.length) {
    addError(errors, 'EMAIL_INVALID_AUTH_METHODS', 'capabilities.authMethods', 'At least one supported authentication method must be declared.');
  } else if (input.authMethods.some(method =>
    typeof method !== 'string' || !method.trim() || hasControlCharacters(method)
  )) {
    addError(errors, 'EMAIL_INVALID_AUTH_METHODS', 'capabilities.authMethods', 'Authentication methods must be non-empty text labels.');
  } else {
    authMethods = [...new Set(input.authMethods)];
    for (const method of authMethods) {
      if (!AUTH_METHODS.has(method)) addError(errors, 'EMAIL_UNSUPPORTED_AUTH_METHOD', 'capabilities.authMethods', 'Provider authentication method is not approved by the shared contract.');
    }
  }

  const boolValue = (key, fallback = false) => {
    if (input[key] === undefined) return fallback;
    if (typeof input[key] !== 'boolean') {
      addError(errors, 'EMAIL_INVALID_CAPABILITY', 'capabilities.' + key, 'Provider capability flags must be boolean.');
      return fallback;
    }
    return input[key];
  };

  const supportsCc = boolValue('supportsCc');
  const supportsBcc = boolValue('supportsBcc');
  const supportsHtml = boolValue('supportsHtml');
  const supportsAttachments = boolValue('supportsAttachments');
  const supportsBatchSend = boolValue('supportsBatchSend');
  const supportsInternationalizedEmail = boolValue('supportsInternationalizedEmail');

  const maxRecipientsPerMessage = boundedInteger(input.maxRecipientsPerMessage, 50, 1, EMAIL_CONTRACT_LIMITS.maxRecipientCount, 'capabilities.maxRecipientsPerMessage', errors);
  const maxAttachmentCount = boundedInteger(input.maxAttachmentCount, 0, 0, EMAIL_CONTRACT_LIMITS.maxAttachmentCount, 'capabilities.maxAttachmentCount', errors);
  const maxAttachmentBytes = boundedInteger(input.maxAttachmentBytes, 0, 0, EMAIL_CONTRACT_LIMITS.maxAttachmentBytes, 'capabilities.maxAttachmentBytes', errors);
  const maxTotalAttachmentBytes = boundedInteger(input.maxTotalAttachmentBytes, 0, 0, EMAIL_CONTRACT_LIMITS.maxTotalAttachmentBytes, 'capabilities.maxTotalAttachmentBytes', errors);
  const maxBatchMessages = boundedInteger(input.maxBatchMessages, 1, 1, EMAIL_CONTRACT_LIMITS.maxBatchMessages, 'capabilities.maxBatchMessages', errors);

  if (!supportsAttachments && (maxAttachmentCount > 0 || maxAttachmentBytes > 0 || maxTotalAttachmentBytes > 0)) {
    addError(errors, 'EMAIL_CAPABILITY_LIMIT', 'capabilities.supportsAttachments', 'Attachment limits must be zero when attachments are not supported.');
  }
  if (!supportsBatchSend && maxBatchMessages > 1) {
    addError(errors, 'EMAIL_CAPABILITY_LIMIT', 'capabilities.maxBatchMessages', 'Batch message limit must be one when batch sending is not supported.');
  }
  if (maxAttachmentBytes > maxTotalAttachmentBytes && maxAttachmentCount > 0) {
    addError(errors, 'EMAIL_CAPABILITY_LIMIT', 'capabilities.maxTotalAttachmentBytes', 'Total attachment allowance cannot be smaller than the per-attachment limit.');
  }

  const capabilities = {
    providerId,
    authMethods,
    supportsCc,
    supportsBcc,
    supportsHtml,
    supportsAttachments,
    supportsBatchSend,
    supportsInternationalizedEmail,
    maxRecipientsPerMessage,
    maxAttachmentCount,
    maxAttachmentBytes,
    maxTotalAttachmentBytes,
    maxBatchMessages
  };
  return { valid: errors.length === 0, capabilities: errors.length === 0 ? capabilities : undefined, errors };
}

/**
 * Validate a local compose draft. This is pure validation, not HTML sanitisation,
 * sender authentication, attachment file access or message delivery.
 */
export function validateEmailDraft(draft, providerCapabilities) {
  const errors = [];
  const warnings = [];
  if (!isPlainObject(draft)) {
    addError(errors, 'EMAIL_INVALID_DRAFT', 'draft', 'Email draft must be a plain object.');
    return { valid: false, errors, warnings };
  }

  scanForbiddenFields(draft, 'draft', errors);
  rejectUnknownKeys(draft, [
    'draftId', 'senderId', 'to', 'cc', 'bcc', 'subject', 'textBody', 'htmlBody', 'attachments'
  ], 'draft', errors);

  const capabilityResult = normalizeProviderCapabilities(providerCapabilities || DEFAULT_CAPABILITIES);
  errors.push(...capabilityResult.errors);
  const capabilities = capabilityResult.capabilities || DEFAULT_CAPABILITIES;

  const normalizedDraft = {
    contractVersion: EMAIL_CONTRACT_VERSION,
    to: [],
    cc: [],
    bcc: [],
    subject: '',
    textBody: '',
    htmlBody: '',
    attachments: []
  };

  if (draft.draftId !== undefined) {
    if (!isSafeIdentifier(draft.draftId)) addError(errors, 'EMAIL_INVALID_DRAFT_ID', 'draft.draftId', 'Draft ID is invalid.');
    else normalizedDraft.draftId = draft.draftId;
  }
  if (!isSafeIdentifier(draft.senderId)) addError(errors, 'EMAIL_INVALID_SENDER_ID', 'draft.senderId', 'A connected sender ID is required.');
  else normalizedDraft.senderId = draft.senderId;

  const recipientGroups = ['to', 'cc', 'bcc'];
  for (const group of recipientGroups) {
    const recipients = draft[group] === undefined && group !== 'to' ? [] : draft[group];
    if (!Array.isArray(recipients)) {
      addError(errors, 'EMAIL_INVALID_RECIPIENTS', 'draft.' + group, 'Recipient lists must be arrays.');
      continue;
    }
    normalizedDraft[group] = recipients.map((recipient, index) => normaliseRecipient(
      recipient,
      'draft.' + group + '[' + index + ']',
      capabilities.supportsInternationalizedEmail,
      errors
    )).filter(Boolean);
  }

  if (normalizedDraft.to.length === 0) addError(errors, 'EMAIL_RECIPIENT_REQUIRED', 'draft.to', 'At least one To recipient is required.');
  const recipientCount = normalizedDraft.to.length + normalizedDraft.cc.length + normalizedDraft.bcc.length;
  if (recipientCount > capabilities.maxRecipientsPerMessage) {
    addError(errors, 'EMAIL_RECIPIENT_LIMIT', 'draft', 'The message exceeds the provider recipient limit.');
  }
  if (normalizedDraft.cc.length > 0 && !capabilities.supportsCc) {
    addError(errors, 'EMAIL_UNSUPPORTED_CC', 'draft.cc', 'This provider does not support Cc recipients.');
  }
  if (normalizedDraft.bcc.length > 0 && !capabilities.supportsBcc) {
    addError(errors, 'EMAIL_UNSUPPORTED_BCC', 'draft.bcc', 'This provider does not support Bcc recipients.');
  }

  const seenRecipients = new Set();
  for (const group of recipientGroups) {
    for (const recipient of normalizedDraft[group]) {
      const key = normalizeEmailAddress(recipient.address, { allowInternationalizedLocalPart: true }).normalized;
      if (seenRecipients.has(key)) {
        warnings.push({
          code: 'EMAIL_DUPLICATE_RECIPIENT',
          path: 'draft.' + group,
          message: 'The same address appears more than once across recipient fields.'
        });
      }
      seenRecipients.add(key);
    }
  }

  if (draft.subject !== undefined) {
    if (typeof draft.subject !== 'string' || draft.subject.length > EMAIL_CONTRACT_LIMITS.maxSubjectLength || hasControlCharacters(draft.subject)) {
      addError(errors, 'EMAIL_INVALID_HEADER_VALUE', 'draft.subject', 'Subject must be a short single-line value without control characters.');
    } else {
      normalizedDraft.subject = draft.subject.trim();
    }
  }

  for (const [field, limit] of [
    ['textBody', EMAIL_CONTRACT_LIMITS.maxTextBodyLength],
    ['htmlBody', EMAIL_CONTRACT_LIMITS.maxHtmlBodyLength]
  ]) {
    const value = draft[field] === undefined ? '' : draft[field];
    if (typeof value !== 'string') {
      addError(errors, 'EMAIL_INVALID_BODY', 'draft.' + field, 'Message body content must be text.');
    } else if (value.length > limit) {
      addError(errors, 'EMAIL_BODY_TOO_LARGE', 'draft.' + field, 'Message body exceeds the safe contract limit.');
    } else {
      normalizedDraft[field] = value;
    }
  }
  if (!normalizedDraft.textBody.trim() && !normalizedDraft.htmlBody.trim()) {
    addError(errors, 'EMAIL_BODY_REQUIRED', 'draft', 'Provide plain-text or supported HTML message content.');
  }
  if (normalizedDraft.htmlBody && !capabilities.supportsHtml) {
    addError(errors, 'EMAIL_UNSUPPORTED_HTML', 'draft.htmlBody', 'This provider does not support HTML message bodies.');
  }

  const attachments = draft.attachments === undefined ? [] : draft.attachments;
  if (!Array.isArray(attachments)) {
    addError(errors, 'EMAIL_INVALID_ATTACHMENTS', 'draft.attachments', 'Attachments must be an array of metadata descriptors.');
  } else {
    if (attachments.length > capabilities.maxAttachmentCount) {
      addError(errors, 'EMAIL_ATTACHMENT_COUNT_LIMIT', 'draft.attachments', 'The provider attachment count limit was exceeded.');
    }
    if (attachments.length > 0 && !capabilities.supportsAttachments) {
      addError(errors, 'EMAIL_UNSUPPORTED_ATTACHMENTS', 'draft.attachments', 'This provider does not support attachments.');
    }
    const attachmentIds = new Set();
    let totalBytes = 0;
    normalizedDraft.attachments = attachments.map((attachment, index) => normaliseAttachment(
      attachment,
      'draft.attachments[' + index + ']',
      capabilities,
      errors
    )).filter(Boolean);

    for (const attachment of normalizedDraft.attachments) {
      if (attachment.attachmentId) {
        if (attachmentIds.has(attachment.attachmentId)) {
          addError(errors, 'EMAIL_DUPLICATE_ATTACHMENT_ID', 'draft.attachments', 'Attachment IDs must be unique within a draft.');
        }
        attachmentIds.add(attachment.attachmentId);
      }
      if (Number.isSafeInteger(attachment.sizeBytes)) totalBytes += attachment.sizeBytes;
    }
    if (!Number.isSafeInteger(totalBytes) || totalBytes > capabilities.maxTotalAttachmentBytes) {
      addError(errors, 'EMAIL_TOTAL_ATTACHMENT_SIZE_LIMIT', 'draft.attachments', 'Total attachment size exceeds the provider limit.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    normalizedDraft: errors.length === 0 ? normalizedDraft : undefined,
    recipientCount,
    attachmentCount: Array.isArray(attachments) ? attachments.length : 0
  };
}

/**
 * Serialize only the reviewed draft fields. File paths, credentials, transport objects
 * and arbitrary properties are rejected rather than copied into local draft storage.
 */
export function serializeEmailDraft(draft, providerCapabilities) {
  const result = validateEmailDraft(draft, providerCapabilities);
  if (!result.valid) {
    const error = new Error('Email draft is invalid or contains forbidden fields.');
    error.code = 'EMAIL_DRAFT_INVALID';
    error.validation = result;
    throw error;
  }
  return JSON.stringify({
    contractVersion: EMAIL_CONTRACT_VERSION,
    draftId: result.normalizedDraft.draftId || null,
    senderId: result.normalizedDraft.senderId,
    to: result.normalizedDraft.to,
    cc: result.normalizedDraft.cc,
    bcc: result.normalizedDraft.bcc,
    subject: result.normalizedDraft.subject,
    textBody: result.normalizedDraft.textBody,
    htmlBody: result.normalizedDraft.htmlBody,
    attachments: result.normalizedDraft.attachments
  });
}

/**
 * Validate the final confirmation produced after the user has reviewed the exact draft.
 * The trusted product process must bind this object to a genuine user confirmation event.
 */
export function validateSendConfirmation(draft, confirmation, providerCapabilities) {
  const draftResult = validateEmailDraft(draft, providerCapabilities);
  const errors = [...draftResult.errors];
  if (!draftResult.valid) return { valid: false, errors };

  if (!isPlainObject(confirmation)) {
    addError(errors, 'EMAIL_CONFIRMATION_REQUIRED', 'confirmation', 'An explicit send confirmation is required.');
    return { valid: false, errors };
  }
  scanForbiddenFields(confirmation, 'confirmation', errors);
  rejectUnknownKeys(confirmation, ['confirmed', 'draftId', 'senderId', 'recipientCount', 'attachmentCount', 'confirmedAt'], 'confirmation', errors);

  if (confirmation.confirmed !== true) {
    addError(errors, 'EMAIL_CONFIRMATION_REQUIRED', 'confirmation.confirmed', 'The user must explicitly confirm sending.');
  }
  if (!draftResult.normalizedDraft.draftId || confirmation.draftId !== draftResult.normalizedDraft.draftId) {
    addError(errors, 'EMAIL_CONFIRMATION_MISMATCH', 'confirmation.draftId', 'Confirmation does not match the reviewed draft.');
  }
  if (confirmation.senderId !== draftResult.normalizedDraft.senderId) {
    addError(errors, 'EMAIL_CONFIRMATION_MISMATCH', 'confirmation.senderId', 'Confirmation does not match the selected sender.');
  }
  if (confirmation.recipientCount !== draftResult.recipientCount
    || confirmation.attachmentCount !== draftResult.attachmentCount) {
    addError(errors, 'EMAIL_CONFIRMATION_MISMATCH', 'confirmation', 'Confirmation counts do not match the reviewed message.');
  }
  if (confirmation.confirmedAt !== undefined
    && (typeof confirmation.confirmedAt !== 'string' || Number.isNaN(Date.parse(confirmation.confirmedAt)))) {
    addError(errors, 'EMAIL_INVALID_CONFIRMATION_TIME', 'confirmation.confirmedAt', 'Confirmation time must be a valid date string.');
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validate one explicitly approved, bounded batch. Sending, throttling and cancellation
 * remain responsibilities of the trusted provider runtime.
 */
export function validateBatchRequest(request, providerCapabilities) {
  const errors = [];
  const warnings = [];
  const capabilityResult = normalizeProviderCapabilities(providerCapabilities || DEFAULT_CAPABILITIES);
  errors.push(...capabilityResult.errors);
  const capabilities = capabilityResult.capabilities || DEFAULT_CAPABILITIES;

  if (!isPlainObject(request)) {
    addError(errors, 'EMAIL_INVALID_BATCH', 'batch', 'Batch request must be a plain object.');
    return { valid: false, errors, warnings };
  }
  scanForbiddenFields(request, 'batch', errors);
  rejectUnknownKeys(request, ['batchId', 'messages', 'confirmation'], 'batch', errors);

  if (!isSafeIdentifier(request.batchId)) addError(errors, 'EMAIL_INVALID_BATCH_ID', 'batch.batchId', 'Batch ID is invalid.');
  if (!Array.isArray(request.messages) || request.messages.length === 0) {
    addError(errors, 'EMAIL_BATCH_REQUIRED', 'batch.messages', 'At least one message is required.');
  }

  const messages = Array.isArray(request.messages) ? request.messages : [];
  if (messages.length > capabilities.maxBatchMessages) {
    addError(errors, 'EMAIL_BATCH_LIMIT', 'batch.messages', 'The batch exceeds the provider message limit.');
  }
  if (messages.length > 1 && !capabilities.supportsBatchSend) {
    addError(errors, 'EMAIL_BATCH_UNSUPPORTED', 'batch.messages', 'This provider does not support batch submission.');
  }

  let recipientCount = 0;
  let senderId = '';
  const draftIds = new Set();
  messages.forEach((draft, index) => {
    const result = validateEmailDraft(draft, capabilities);
    for (const error of result.errors) {
      addError(errors, error.code, 'batch.messages[' + index + '].' + error.path.replace(/^draft\.?/, ''), error.message);
    }
    if (result.valid) {
      recipientCount += result.recipientCount;
      if (!senderId) senderId = result.normalizedDraft.senderId;
      if (senderId !== result.normalizedDraft.senderId) {
        addError(errors, 'EMAIL_BATCH_SENDER_MISMATCH', 'batch.messages[' + index + '].senderId', 'All messages in a batch must use the same sender.');
      }
      if (!result.normalizedDraft.draftId) {
        addError(errors, 'EMAIL_BATCH_DRAFT_ID_REQUIRED', 'batch.messages[' + index + '].draftId', 'Every batch message must have a draft ID.');
      } else if (draftIds.has(result.normalizedDraft.draftId)) {
        addError(errors, 'EMAIL_DUPLICATE_DRAFT_ID', 'batch.messages[' + index + '].draftId', 'Draft IDs must be unique within a batch.');
      } else {
        draftIds.add(result.normalizedDraft.draftId);
      }
      warnings.push(...result.warnings);
    }
  });

  const confirmation = request.confirmation;
  if (!isPlainObject(confirmation)) {
    addError(errors, 'EMAIL_CONFIRMATION_REQUIRED', 'batch.confirmation', 'An explicit batch confirmation is required.');
  } else {
    scanForbiddenFields(confirmation, 'batch.confirmation', errors);
    rejectUnknownKeys(confirmation, ['confirmed', 'batchId', 'senderId', 'messageCount', 'recipientCount'], 'batch.confirmation', errors);
    if (confirmation.confirmed !== true) addError(errors, 'EMAIL_CONFIRMATION_REQUIRED', 'batch.confirmation.confirmed', 'The user must explicitly confirm the batch.');
    if (confirmation.batchId !== request.batchId
      || confirmation.senderId !== senderId
      || confirmation.messageCount !== messages.length
      || confirmation.recipientCount !== recipientCount) {
      addError(errors, 'EMAIL_CONFIRMATION_MISMATCH', 'batch.confirmation', 'Batch confirmation does not match the reviewed messages.');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    messageCount: messages.length,
    recipientCount
  };
}

/**
 * Expose only a safe provider outcome. Provider acceptance is not proof of inbox delivery.
 */
export function normalizeDeliveryResult(input) {
  if (!isPlainObject(input)) return { status: 'unknown' };
  const status = DELIVERY_RESULTS.has(input.status) ? input.status : 'unknown';
  const result = { status };

  if (typeof input.providerMessageId === 'string'
    && input.providerMessageId.length <= 255
    && !hasControlCharacters(input.providerMessageId)) {
    result.providerMessageId = input.providerMessageId;
  }
  if (typeof input.errorCode === 'string'
    && /^[A-Za-z0-9_.-]{1,80}$/.test(input.errorCode)) {
    result.errorCode = input.errorCode;
  }
  if (typeof input.submittedAt === 'string' && !Number.isNaN(Date.parse(input.submittedAt))) {
    result.submittedAt = input.submittedAt;
  }
  return result;
}
