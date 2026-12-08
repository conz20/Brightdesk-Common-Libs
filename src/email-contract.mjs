const MAX_RECIPIENTS = 100;
const MAX_ATTACHMENTS = 10;
const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
const MAX_BATCH_MESSAGES = 500;

export const EMAIL_CONTRACT_VERSION = 1;

export const EMAIL_DELIVERY_STATES = Object.freeze([
  'draft',
  'previewed',
  'awaiting_confirmation',
  'submitted',
  'accepted',
  'rejected',
  'unknown',
  'cancelled',
  'partially_completed'
]);

const DELIVERY_TRANSITIONS = Object.freeze({
  draft: ['previewed', 'cancelled'],
  previewed: ['awaiting_confirmation', 'draft', 'cancelled'],
  awaiting_confirmation: ['submitted', 'cancelled'],
  submitted: ['accepted', 'rejected', 'unknown', 'partially_completed'],
  unknown: ['accepted', 'rejected'],
  accepted: [],
  rejected: [],
  cancelled: [],
  partially_completed: []
});

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasControlCharacters(value) {
  return /[\u0000-\u001f\u007f]/.test(value);
}

function containsCredentialField(value, seen = new Set()) {
  if (!isRecord(value) && !Array.isArray(value)) return false;
  if (seen.has(value)) return true;
  seen.add(value);
  for (const [key, item] of Object.entries(value)) {
    if (/(access.?token|refresh.?token|password|client.?secret|authorization|smtp.?credential|api.?key|private.?key|provider.?credential|bearer|secret)/i.test(key)) return true;
    if (containsCredentialField(item, seen)) return true;
  }
  seen.delete(value);
  return false;
}

export function normalizeEmailAddress(value) {
  if (typeof value !== 'string') return null;
  const address = value.trim();
  if (!address || hasControlCharacters(address) || /\s/.test(address)) return null;
  const at = address.lastIndexOf('@');
  if (at < 1 || at !== address.indexOf('@') || at > 64 || address.length - at - 1 > 253) return null;
  const local = address.slice(0, at);
  const domain = address.slice(at + 1);
  if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return null;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return null;
  const labels = domain.split('.');
  if (labels.length < 2 || labels.some(label =>
    !label || label.length > 63 || !/^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(label)
  )) return null;
  return `${local}@${domain.toLowerCase()}`;
}

export function validateEmailRecipients(input, options = {}) {
  const groups = ['to', 'cc', 'bcc'];
  const maxRecipients = Number.isInteger(options.maxRecipients) && options.maxRecipients > 0
    ? options.maxRecipients : MAX_RECIPIENTS;
  const errors = [];
  const warnings = [];
  const recipients = { to: [], cc: [], bcc: [] };
  if (!isRecord(input)) {
    return { valid: false, recipients, errors: ['Recipients must be an object.'], warnings };
  }

  let total = 0;
  const seen = new Set();
  for (const group of groups) {
    const entries = input[group] === undefined ? [] : input[group];
    if (!Array.isArray(entries)) {
      errors.push(`${group} recipients must be a list.`);
      continue;
    }
    for (const entry of entries) {
      total += 1;
      if (!isRecord(entry)) {
        errors.push(`Each ${group} recipient must be an object.`);
        continue;
      }
      const email = normalizeEmailAddress(entry.email);
      if (!email) {
        errors.push(`Invalid email address in ${group} recipients.`);
        continue;
      }
      const name = entry.name === undefined ? '' : entry.name;
      if (typeof name !== 'string' || hasControlCharacters(name)) {
        errors.push(`Invalid display name in ${group} recipients.`);
        continue;
      }
      const key = email.toLowerCase();
      if (seen.has(key)) warnings.push(`Duplicate recipient address: ${email}`);
      seen.add(key);
      recipients[group].push(name ? { email, name } : { email });
    }
  }

  if (recipients.to.length === 0) errors.push('At least one To recipient is required.');
  if (total > maxRecipients) errors.push(`Recipient count exceeds the limit of ${maxRecipients}.`);
  return { valid: errors.length === 0, recipients, errors, warnings };
}

export function validateEmailAttachment(attachment, options = {}) {
  const maxBytes = Number.isSafeInteger(options.maxBytes) && options.maxBytes >= 0
    ? options.maxBytes : MAX_ATTACHMENT_BYTES;
  const errors = [];
  if (!isRecord(attachment)) {
    return { valid: false, errors: ['Attachment must be an object.'], value: null };
  }
  if (Object.keys(attachment).some(key => /^(path|filepath|absolutePath|bytes|content|data|base64)$/i.test(key))) {
    errors.push('Attachment metadata must not contain file paths or file contents.');
  }
  if (typeof attachment.id !== 'string' || !attachment.id.trim() || attachment.id.length > 128) {
    errors.push('Attachment id is invalid.');
  }
  if (typeof attachment.fileName !== 'string' || !attachment.fileName.trim() ||
      attachment.fileName.length > 255 || /[\\/]/.test(attachment.fileName) ||
      attachment.fileName === '.' || attachment.fileName === '..' || hasControlCharacters(attachment.fileName)) {
    errors.push('Attachment file name is invalid.');
  }
  if (typeof attachment.mimeType !== 'string' ||
      !/^[A-Za-z0-9][A-Za-z0-9!#$&^_.+-]*\/[A-Za-z0-9][A-Za-z0-9!#$&^_.+-]*$/.test(attachment.mimeType)) {
    errors.push('Attachment MIME type is invalid.');
  }
  if (!Number.isSafeInteger(attachment.sizeBytes) || attachment.sizeBytes < 0 || attachment.sizeBytes > maxBytes) {
    errors.push(`Attachment size must be between 0 and ${maxBytes} bytes.`);
  }
  if (attachment.source !== 'user-selected-local-file') {
    errors.push('Attachment source must be a user-selected local file.');
  }
  const value = errors.length ? null : {
    id: attachment.id,
    fileName: attachment.fileName,
    mimeType: attachment.mimeType.toLowerCase(),
    sizeBytes: attachment.sizeBytes,
    source: attachment.source
  };
  return { valid: errors.length === 0, errors, value };
}

export function validateEmailDraft(draft, options = {}) {
  const errors = [];
  const warnings = [];
  if (!isRecord(draft)) return { valid: false, errors: ['Draft must be an object.'], warnings, draft: null };
  if (containsCredentialField(draft)) errors.push('Draft must not contain credentials or authentication tokens.');
  const allowedDraftKeys = new Set(['contractVersion', 'senderId', 'recipients', 'subject', 'body', 'attachments']);
  if (Object.keys(draft).some(key => !allowedDraftKeys.has(key))) errors.push('Draft contains unsupported fields.');
  if (draft.contractVersion !== undefined && draft.contractVersion !== EMAIL_CONTRACT_VERSION) errors.push('Draft contract version is unsupported.');
  if (typeof draft.senderId !== 'string' || !draft.senderId.trim() || draft.senderId.length > 128) {
    errors.push('A connected sender identity is required.');
  }
  const recipientResult = validateEmailRecipients(draft.recipients, options);
  errors.push(...recipientResult.errors);
  warnings.push(...recipientResult.warnings);
  if (typeof draft.subject !== 'string' || draft.subject.length > 998 || hasControlCharacters(draft.subject)) {
    errors.push('Subject is invalid or contains header control characters.');
  }
  if (!isRecord(draft.body) || !['text', 'html'].includes(draft.body.format) ||
      typeof draft.body.content !== 'string') {
    errors.push('Body must contain text or html content.');
  }
  const attachments = draft.attachments === undefined ? [] : draft.attachments;
  const maxAttachments = Number.isInteger(options.maxAttachments) && options.maxAttachments >= 0
    ? options.maxAttachments : MAX_ATTACHMENTS;
  const maxTotalBytes = Number.isSafeInteger(options.maxTotalAttachmentBytes) && options.maxTotalAttachmentBytes >= 0
    ? options.maxTotalAttachmentBytes : MAX_ATTACHMENT_BYTES;
  if (!Array.isArray(attachments) || attachments.length > maxAttachments) {
    errors.push(`Attachments must be a list with no more than ${maxAttachments} items.`);
  }
  const validatedAttachments = [];
  if (Array.isArray(attachments)) {
    let totalBytes = 0;
    for (const attachment of attachments) {
      const result = validateEmailAttachment(attachment, { maxBytes: maxTotalBytes });
      if (!result.valid) errors.push(...result.errors);
      else {
        validatedAttachments.push(result.value);
        totalBytes += result.value.sizeBytes;
      }
    }
    if (totalBytes > maxTotalBytes) errors.push(`Total attachment size exceeds ${maxTotalBytes} bytes.`);
  }
  const normalizedDraft = errors.length ? null : {
    contractVersion: EMAIL_CONTRACT_VERSION,
    senderId: draft.senderId,
    recipients: recipientResult.recipients,
    subject: draft.subject,
    body: { format: draft.body.format, content: draft.body.content },
    attachments: validatedAttachments
  };
  return { valid: errors.length === 0, errors, warnings, draft: normalizedDraft };
}

export function validateEmailBatch(input, options = {}) {
  const errors = [];
  const maxMessages = Number.isInteger(options.maxMessages) && options.maxMessages > 0
    ? options.maxMessages : MAX_BATCH_MESSAGES;
  if (!isRecord(input) || !Array.isArray(input.drafts)) {
    return { valid: false, errors: ['Batch must contain a drafts list.'], messages: [] };
  }
  if (containsCredentialField(input) || Object.keys(input).some(key => !['drafts', 'explicitConfirmation'].includes(key))) {
    errors.push('Batch contains credentials or unsupported fields.');
  }
  if (input.explicitConfirmation !== true) errors.push('Explicit user confirmation is required before sending a batch.');
  if (input.drafts.length === 0 || input.drafts.length > maxMessages) {
    errors.push(`Batch size must be between 1 and ${maxMessages} messages.`);
  }
  const messages = input.drafts.map((draft, index) => {
    const result = validateEmailDraft(draft, options);
    if (!result.valid) errors.push(...result.errors.map(error => `Message ${index + 1}: ${error}`));
    return result.draft;
  });
  return { valid: errors.length === 0, errors, messages: errors.length ? [] : messages };
}

export function canTransitionEmailDeliveryState(from, to) {
  return Object.hasOwn(DELIVERY_TRANSITIONS, from) && DELIVERY_TRANSITIONS[from].includes(to);
}

export function normalizeEmailDeliveryOutcome(input) {
  if (!isRecord(input) || !['accepted', 'rejected', 'unknown'].includes(input.status)) return null;
  const providerMessageId = typeof input.providerMessageId === 'string' && input.providerMessageId.length <= 256 && !hasControlCharacters(input.providerMessageId)
    ? input.providerMessageId : null;
  const errorCode = typeof input.errorCode === 'string' && /^[A-Za-z0-9_.-]{1,128}$/.test(input.errorCode)
    ? input.errorCode : null;
  const deliveryClaim = input.status === 'accepted'
    ? 'provider-accepted-not-inbox-confirmed'
    : input.status === 'rejected' ? 'provider-rejected' : 'submission-outcome-unknown';
  return { status: input.status, providerMessageId, errorCode, deliveryClaim };
}
