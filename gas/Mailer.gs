/**
 * CTK-EMAIL-01｜CODE TO KNOW Google Apps Script Mail Relay — Mailer Module
 *
 * Implements:
 * - Gmail daily quota guard (MailApp.getRemainingDailyQuota() + mandatory reserve)
 * - Controlled single-recipient MailApp.sendEmail()
 * - Structured delivery result & transient/permanent retry classification
 * - Sanitized execution logging (masked recipient only, zero secrets/tokens)
 */

function getSafeRemainingQuota() {
  try {
    return MailApp.getRemainingDailyQuota();
  } catch (_e) {
    return null;
  }
}

function checkQuotaAllowance(isMandatory, mandatoryReserve) {
  var remaining = getSafeRemainingQuota();
  if (remaining === null) {
    return { allowed: true, remainingDailyQuota: null };
  }
  if (remaining <= 0) {
    return {
      allowed: false,
      errorCode: 'QUOTA_EXCEEDED',
      retryable: true,
      remainingDailyQuota: remaining,
      message: 'Daily Gmail quota exhausted.',
    };
  }
  if (!isMandatory && remaining <= mandatoryReserve) {
    return {
      allowed: false,
      errorCode: 'QUOTA_RESERVED_DEFERRED',
      retryable: true,
      remainingDailyQuota: remaining,
      message: 'Remaining daily quota reserved for mandatory auth/security emails.',
    };
  }
  return { allowed: true, remainingDailyQuota: remaining };
}

function recordDeliveryResult(entry) {
  var masked = maskEmailForLog(entry.to || '');
  console.info(
    JSON.stringify({
      event: 'CTK_GAS_MAIL_RESULT',
      jobId: entry.jobId,
      executionId: entry.executionId || null,
      templateCode: entry.templateCode || null,
      recipientMasked: masked,
      status: entry.status,
      errorCode: entry.errorCode || null,
      remainingDailyQuota: entry.remainingDailyQuota,
      processedAt: entry.processedAt,
    })
  );
  return {
    ok: entry.ok,
    status: entry.status,
    jobId: entry.jobId,
    executionId: entry.executionId || null,
    remainingDailyQuota: entry.remainingDailyQuota,
    errorCode: entry.errorCode || null,
    retryable: Boolean(entry.retryable),
    message: entry.message || null,
    processedAt: entry.processedAt,
  };
}

function handleRetry(err) {
  var rawMessage = err && err.message ? String(err.message) : 'Unexpected GAS error';
  var upper = rawMessage.toUpperCase();

  if (upper.indexOf('INVALID_TEMPLATE') !== -1 || upper.indexOf('INVALID_ACTION_PATH') !== -1) {
    return {
      status: 'FAILED',
      errorCode: upper.indexOf('INVALID_ACTION_PATH') !== -1 ? 'INVALID_ACTION_PATH' : 'INVALID_TEMPLATE',
      retryable: false,
      message: 'Template or action path validation failed.',
    };
  }

  if (upper.indexOf('LIMIT') !== -1 || upper.indexOf('QUOTA') !== -1 || upper.indexOf('TOO MANY') !== -1) {
    return {
      status: 'QUOTA_EXCEEDED',
      errorCode: 'QUOTA_EXCEEDED',
      retryable: true,
      message: 'Gmail daily quota or rate limit reached.',
    };
  }

  if (upper.indexOf('INVALID EMAIL') !== -1 || upper.indexOf('FAILED TO SEND EMAIL') !== -1) {
    return {
      status: 'FAILED',
      errorCode: 'INVALID_RECIPIENT',
      retryable: false,
      message: 'MailApp rejected recipient email address.',
    };
  }

  return {
    status: 'RETRY_SCHEDULED',
    errorCode: 'MAILAPP_TRANSIENT_ERROR',
    retryable: true,
    message: 'Transient MailApp error; safe for backend backoff retry.',
  };
}

function sendNotification(envelope, config) {
  var payload = envelope.payload;
  var templateMeta = CTK_ALLOWED_TEMPLATES[payload.templateCode];
  var isMandatory = Boolean(payload.isMandatory || (templateMeta && templateMeta.mandatory));
  var processedAt = new Date().toISOString();

  // 1. Quota reserve protection
  var quotaCheck = checkQuotaAllowance(isMandatory, config.mandatoryReserve);
  if (!quotaCheck.allowed) {
    return recordDeliveryResult({
      ok: false,
      status: 'QUOTA_EXCEEDED',
      jobId: envelope.jobId,
      templateCode: payload.templateCode,
      to: payload.to,
      remainingDailyQuota: quotaCheck.remainingDailyQuota,
      errorCode: quotaCheck.errorCode,
      retryable: true,
      message: quotaCheck.message,
      processedAt: processedAt,
    });
  }

  // 2. Build sanitized allowlisted template (throws on invalid template/actionPath)
  var rendered = buildEmailTemplate(
    payload.templateCode,
    payload.variables,
    config.allowedOrigin,
    payload.subject
  );

  // 3. Dispatch single email via MailApp (strictly no cc/bcc)
  MailApp.sendEmail({
    to: payload.to,
    subject: rendered.subject,
    body: rendered.textBody,
    htmlBody: rendered.htmlBody,
    name: config.senderName,
    noReply: true,
  });

  var remainingAfter = getSafeRemainingQuota();
  var executionId = 'gas_' + Utilities.getUuid().replace(/-/g, '').slice(0, 16);

  return recordDeliveryResult({
    ok: true,
    status: 'ACCEPTED_BY_GAS',
    jobId: envelope.jobId,
    executionId: executionId,
    templateCode: payload.templateCode,
    to: payload.to,
    remainingDailyQuota: remainingAfter,
    retryable: false,
    message: 'Email accepted by Google MailApp.',
    processedAt: new Date().toISOString(),
  });
}
