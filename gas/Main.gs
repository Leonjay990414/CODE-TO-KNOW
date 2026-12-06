/**
 * CTK-EMAIL-01｜CODE TO KNOW Google Apps Script Mail Relay — Main Entrypoint
 *
 * Security invariants:
 * - Never embeds secrets or URLs in source code; reads all secrets from Script Properties.
 * - Rejects GET requests without disclosing configuration or secrets.
 * - All POST requests must pass v1 HMAC-SHA256 signature, timestamp window, and replay checks.
 */

function createJsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

/**
 * Rejects direct browser GET probes safely without disclosing internal state.
 */
function doGet(_e) {
  return createJsonResponse({
    ok: false,
    status: 'METHOD_NOT_ALLOWED',
    errorCode: 'METHOD_NOT_ALLOWED',
    retryable: false,
    message: 'POST with valid signed JSON envelope is required.',
  });
}

/**
 * Signed backend-only POST entrypoint.
 * Supports:
 * - payload.action === 'health' (signed health & quota check)
 * - payload.action === 'send'   (signed allowlisted template email dispatch)
 */
function doPost(e) {
  try {
    var rawBody = e && e.postData && typeof e.postData.contents === 'string'
      ? e.postData.contents
      : '';

    var validation = validateRequest(rawBody);
    if (!validation.ok) {
      return createJsonResponse({
        ok: false,
        status: validation.status || 'REJECTED_SIGNATURE',
        errorCode: validation.errorCode || 'INVALID_REQUEST',
        retryable: Boolean(validation.retryable),
        remainingDailyQuota: null,
        message: validation.message || 'Request validation failed.',
      });
    }

    var envelope = validation.envelope;
    var config = validation.config;
    var payload = envelope.payload;

    // 1. Signed Health Check
    if (payload.action === 'health') {
      var remaining = getSafeRemainingQuota();
      var originCheck = validateAllowedOrigin(config.allowedOrigin, config.environment);
      return createJsonResponse({
        ok: true,
        status: 'HEALTHY',
        service: CTK_GAS_PROJECT_NAME,
        description: CTK_GAS_PROJECT_DESCRIPTION,
        environment: config.environment,
        senderName: config.senderName,
        designatedSenderEmail: config.expectedSenderEmail,
        senderAccountVerified: Boolean(validation.senderAccountVerified),
        allowedOriginValid: Boolean(originCheck.ok),
        stagingAllowlistConfigured: config.recipientAllowlist.length > 0,
        remainingDailyQuota: remaining,
        mandatoryReserve: config.mandatoryReserve,
        checkedAt: new Date().toISOString(),
      });
    }

    // 2. Signed Email Dispatch
    if (payload.action === 'send') {
      var result = sendNotification(envelope, config);
      return createJsonResponse(result);
    }

    return createJsonResponse({
      ok: false,
      status: 'FAILED',
      errorCode: 'UNSUPPORTED_ACTION',
      retryable: false,
      remainingDailyQuota: null,
      message: 'Unsupported action.',
    });
  } catch (err) {
    var classified = handleRetry(err);
    return createJsonResponse({
      ok: false,
      status: classified.status,
      errorCode: classified.errorCode,
      retryable: classified.retryable,
      remainingDailyQuota: getSafeRemainingQuota(),
      message: classified.message,
    });
  }
}
