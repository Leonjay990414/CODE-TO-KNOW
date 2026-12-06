/**
 * CTK-EMAIL-01｜CODE TO KNOW Google Apps Script Mail Relay — Security Module
 *
 * Implements:
 * - Script Properties secret & config loading (never hardcoded)
 * - Deterministic Canonical JSON + SHA-256 + HMAC-SHA256 (byte-for-byte match with backend gas-signing.ts)
 * - Constant-time signature comparison
 * - ±300s clock skew check
 * - Fail-closed designated sender account enforcement (codetoknow.notification@gmail.com)
 * - LockService-guarded 15-minute CacheService replay defense for jobId & nonce
 * - Strict single-recipient validation & optional CTK_TEST_RECIPIENT_ALLOWLIST enforcement
 */

var CTK_SIGNING_VERSION = 'v1';
var CTK_MAX_SKEW_MS = 300000; // ±5 minutes
var CTK_REPLAY_TTL_SECONDS = 900; // 15 minutes
var CTK_REPLAY_LOCK_TIMEOUT_MS = 5000; // 5 seconds LockService wait ceiling
var CTK_MAX_BODY_BYTES = 32768; // 32 KB ceiling
var CTK_DESIGNATED_SENDER_EMAIL = 'codetoknow.notification@gmail.com';
var CTK_DEFAULT_SENDER_NAME = 'CODE TO KNOW';
var CTK_GAS_PROJECT_NAME = 'CODE TO KNOW - Email Notification';
var CTK_GAS_PROJECT_DESCRIPTION = 'CODE TO KNOW 官方網站郵件通知服務';

function loadGasRuntimeConfig() {
  var props = PropertiesService.getScriptProperties();
  var secret = (props.getProperty('CTK_GAS_HMAC_SECRET') || '').trim();
  var previousSecret = (props.getProperty('CTK_GAS_HMAC_SECRET_PREVIOUS') || '').trim();
  var environment = (props.getProperty('CTK_ENV') || 'staging').trim();
  var allowedOrigin = (props.getProperty('CTK_ALLOWED_ORIGIN') || '').trim().replace(/\/+$/, '');
  var senderName = (props.getProperty('CTK_SENDER_NAME') || CTK_DEFAULT_SENDER_NAME).trim();
  var expectedSenderEmail = (
    props.getProperty('CTK_EXPECTED_SENDER_EMAIL') || CTK_DESIGNATED_SENDER_EMAIL
  )
    .trim()
    .toLowerCase();
  var mandatoryReserveRaw = Number(props.getProperty('CTK_MANDATORY_RESERVE') || '15');
  var mandatoryReserve = isFinite(mandatoryReserveRaw) && mandatoryReserveRaw >= 0
    ? Math.floor(mandatoryReserveRaw)
    : 15;
  var allowlistRaw = (props.getProperty('CTK_TEST_RECIPIENT_ALLOWLIST') || '').trim();
  var allowlist = allowlistRaw
    ? allowlistRaw.split(',').map(function (item) {
        return item.trim().toLowerCase();
      }).filter(function (item) {
        return item.length > 0;
      })
    : [];

  return {
    secret: secret,
    previousSecret: previousSecret,
    environment: environment,
    allowedOrigin: allowedOrigin,
    senderName: senderName,
    expectedSenderEmail: expectedSenderEmail,
    mandatoryReserve: mandatoryReserve,
    recipientAllowlist: allowlist,
  };
}

function getEffectiveSenderEmail() {
  try {
    if (typeof Session !== 'undefined' && Session && typeof Session.getEffectiveUser === 'function') {
      var user = Session.getEffectiveUser();
      if (user && typeof user.getEmail === 'function') {
        return String(user.getEmail() || '').trim().toLowerCase();
      }
    }
  } catch (_e) {
    return '';
  }
  return '';
}

/**
 * Fail-closed verification that the GAS Web App is executing strictly as
 * codetoknow.notification@gmail.com.
 * - Empty/unreadable effective email -> SENDER_ACCOUNT_UNVERIFIABLE (rejected)
 * - Non-matching effective or configured expected email -> SENDER_ACCOUNT_MISMATCH (rejected)
 */
function validateEffectiveSenderAccount(config) {
  var expected = String((config && config.expectedSenderEmail) || CTK_DESIGNATED_SENDER_EMAIL)
    .trim()
    .toLowerCase();

  if (expected !== CTK_DESIGNATED_SENDER_EMAIL) {
    return {
      ok: false,
      status: 'FAILED',
      errorCode: 'SENDER_ACCOUNT_MISMATCH',
      retryable: false,
      message: 'Configured expected sender email does not match designated official account.',
    };
  }

  var effective = getEffectiveSenderEmail();
  if (!effective) {
    return {
      ok: false,
      status: 'FAILED',
      errorCode: 'SENDER_ACCOUNT_UNVERIFIABLE',
      retryable: false,
      message: 'Unable to verify GAS effective sender account email (fail-closed).',
    };
  }

  if (effective !== CTK_DESIGNATED_SENDER_EMAIL) {
    return {
      ok: false,
      status: 'FAILED',
      errorCode: 'SENDER_ACCOUNT_MISMATCH',
      retryable: false,
      message: 'GAS Web App must execute as the designated CODE TO KNOW notification account.',
    };
  }

  return {
    ok: true,
    expectedSenderEmail: CTK_DESIGNATED_SENDER_EMAIL,
    effectiveSenderVerified: true,
  };
}

function bytesToHex(bytes) {
  var hex = [];
  for (var i = 0; i < bytes.length; i++) {
    var b = bytes[i] < 0 ? bytes[i] + 256 : bytes[i];
    var h = b.toString(16);
    hex.push(h.length === 1 ? '0' + h : h);
  }
  return hex.join('');
}

function canonicalizeJson(value) {
  if (value === null || value === undefined) {
    return 'null';
  }
  var t = typeof value;
  if (t === 'boolean' || t === 'number' || t === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    var arrItems = [];
    for (var i = 0; i < value.length; i++) {
      arrItems.push(canonicalizeJson(value[i]));
    }
    return '[' + arrItems.join(',') + ']';
  }
  if (t === 'object') {
    var keys = Object.keys(value)
      .filter(function (k) {
        return value[k] !== undefined;
      })
      .sort();
    var pairs = [];
    for (var j = 0; j < keys.length; j++) {
      var k = keys[j];
      pairs.push(JSON.stringify(k) + ':' + canonicalizeJson(value[k]));
    }
    return '{' + pairs.join(',') + '}';
  }
  return 'null';
}

function sha256Hex(input) {
  var digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    input,
    Utilities.Charset.UTF_8
  );
  return bytesToHex(digest);
}

function hmacSha256Hex(secret, message) {
  var sigBytes = Utilities.computeHmacSha256Signature(
    message,
    secret,
    Utilities.Charset.UTF_8
  );
  return bytesToHex(sigBytes);
}

/**
 * Constant-time string comparison (prevents timing side-channels).
 */
function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length === 0 || a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function maskEmailForLog(email) {
  var s = String(email || '').trim().toLowerCase();
  var idx = s.indexOf('@');
  if (idx <= 0) return '***';
  var local = s.slice(0, idx);
  var domain = s.slice(idx + 1);
  if (local.length <= 2) {
    return local.charAt(0) + '***@' + domain;
  }
  return local.slice(0, 2) + '***' + local.charAt(local.length - 1) + '@' + domain;
}

function validateRecipient(email, recipientAllowlist) {
  if (typeof email !== 'string') {
    return { ok: false, errorCode: 'INVALID_RECIPIENT', message: 'Recipient email must be a string.' };
  }
  var trimmed = email.trim().toLowerCase();
  if (trimmed.length === 0 || trimmed.length > 254) {
    return { ok: false, errorCode: 'INVALID_RECIPIENT', message: 'Recipient email length is invalid.' };
  }
  // Reject multiple recipients, whitespace, CRLF header injection
  if (/[\r\n,;\s<>]/.test(trimmed)) {
    return { ok: false, errorCode: 'INVALID_RECIPIENT', message: 'Single valid recipient email is required.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return { ok: false, errorCode: 'INVALID_RECIPIENT', message: 'Recipient email format is invalid.' };
  }
  if (recipientAllowlist && recipientAllowlist.length > 0) {
    if (recipientAllowlist.indexOf(trimmed) === -1) {
      return {
        ok: false,
        errorCode: 'RECIPIENT_NOT_IN_TEST_ALLOWLIST',
        message: 'Recipient is not permitted by Staging test allowlist.',
      };
    }
  }
  return { ok: true, email: trimmed };
}

/**
 * Atomically checks and records jobId & nonce in ScriptCache under LockService.getScriptLock()
 * to eliminate concurrent duplicate-request TOCTOU races.
 */
function checkAndRecordReplay(jobId, nonce) {
  if (
    typeof LockService === 'undefined' ||
    !LockService ||
    typeof LockService.getScriptLock !== 'function'
  ) {
    return {
      ok: false,
      status: 'RETRY_SCHEDULED',
      errorCode: 'REPLAY_LOCK_UNAVAILABLE',
      retryable: true,
      message: 'LockService is unavailable for replay protection.',
    };
  }

  var lock = null;
  var lockAcquired = false;
  try {
    lock = LockService.getScriptLock();
    lockAcquired = Boolean(lock.tryLock(CTK_REPLAY_LOCK_TIMEOUT_MS));
  } catch (_lockErr) {
    return {
      ok: false,
      status: 'RETRY_SCHEDULED',
      errorCode: 'REPLAY_LOCK_ERROR',
      retryable: true,
      message: 'Failed to acquire script lock for replay protection.',
    };
  }

  if (!lockAcquired) {
    return {
      ok: false,
      status: 'RETRY_SCHEDULED',
      errorCode: 'REPLAY_LOCK_TIMEOUT',
      retryable: true,
      message: 'Timed out acquiring script lock for replay protection.',
    };
  }

  try {
    var cache = CacheService.getScriptCache();
    var jobKey = 'ctk_replay_job:' + sha256Hex(jobId).slice(0, 32);
    var nonceKey = 'ctk_replay_nonce:' + sha256Hex(nonce).slice(0, 32);

    if (cache.get(jobKey) !== null || cache.get(nonceKey) !== null) {
      return {
        ok: false,
        status: 'FAILED',
        errorCode: 'REPLAY_DETECTED',
        retryable: false,
        message: 'Duplicate jobId or nonce detected.',
      };
    }

    cache.put(jobKey, '1', CTK_REPLAY_TTL_SECONDS);
    cache.put(nonceKey, '1', CTK_REPLAY_TTL_SECONDS);
    return { ok: true };
  } finally {
    try {
      if (lock && typeof lock.releaseLock === 'function') {
        lock.releaseLock();
      }
    } catch (_releaseErr) {
      // Best-effort lock release
    }
  }
}

function verifyHmacSignature(envelope, config) {
  if (!config.secret || config.secret.length < 32) {
    return {
      ok: false,
      status: 'FAILED',
      errorCode: 'GAS_SECRET_NOT_CONFIGURED',
      message: 'CTK_GAS_HMAC_SECRET is not properly configured in Script Properties.',
    };
  }

  var payloadHash = sha256Hex(canonicalizeJson(envelope.payload));
  var canonical =
    envelope.version +
    '|' +
    envelope.environment +
    '|' +
    envelope.timestamp +
    '|' +
    envelope.jobId +
    '|' +
    envelope.nonce +
    '|' +
    payloadHash;

  var expectedPrimary = hmacSha256Hex(config.secret, canonical);
  if (constantTimeEqual(expectedPrimary, envelope.signature)) {
    return { ok: true };
  }

  // Optional zero-downtime key rotation window
  if (config.previousSecret && config.previousSecret.length >= 32) {
    var expectedPrev = hmacSha256Hex(config.previousSecret, canonical);
    if (constantTimeEqual(expectedPrev, envelope.signature)) {
      return { ok: true };
    }
  }

  return {
    ok: false,
    status: 'REJECTED_SIGNATURE',
    errorCode: 'INVALID_SIGNATURE',
    message: 'Invalid HMAC signature.',
  };
}

/**
 * Master request validator called by doPost(e).
 */
function validateRequest(rawBody, nowMsOverride) {
  if (!rawBody || typeof rawBody !== 'string') {
    return { ok: false, status: 'REJECTED_SIGNATURE', errorCode: 'EMPTY_BODY', message: 'Request body is empty.' };
  }
  if (rawBody.length > CTK_MAX_BODY_BYTES) {
    return { ok: false, status: 'FAILED', errorCode: 'PAYLOAD_TOO_LARGE', message: 'Request body exceeds limit.' };
  }

  var envelope;
  try {
    envelope = JSON.parse(rawBody);
  } catch (_e) {
    return { ok: false, status: 'REJECTED_SIGNATURE', errorCode: 'INVALID_JSON', message: 'Malformed JSON body.' };
  }

  if (!envelope || typeof envelope !== 'object') {
    return { ok: false, status: 'REJECTED_SIGNATURE', errorCode: 'INVALID_ENVELOPE', message: 'Invalid envelope.' };
  }

  if (envelope.version !== CTK_SIGNING_VERSION) {
    return { ok: false, status: 'REJECTED_SIGNATURE', errorCode: 'INVALID_VERSION', message: 'Unsupported signing version.' };
  }

  var config = loadGasRuntimeConfig();

  if (envelope.environment !== config.environment) {
    return {
      ok: false,
      status: 'REJECTED_SIGNATURE',
      errorCode: 'ENVIRONMENT_MISMATCH',
      message: 'Environment tag mismatch.',
    };
  }

  if (typeof envelope.timestamp !== 'number' || !isFinite(envelope.timestamp)) {
    return { ok: false, status: 'REJECTED_SIGNATURE', errorCode: 'INVALID_TIMESTAMP', message: 'Invalid timestamp.' };
  }

  var nowMs = typeof nowMsOverride === 'number' ? nowMsOverride : Date.now();
  if (Math.abs(nowMs - envelope.timestamp) > CTK_MAX_SKEW_MS) {
    return {
      ok: false,
      status: 'REJECTED_SIGNATURE',
      errorCode: 'TIMESTAMP_OUT_OF_WINDOW',
      message: 'Request timestamp outside allowed ±300s window.',
    };
  }

  if (
    typeof envelope.jobId !== 'string' ||
    envelope.jobId.length < 8 ||
    envelope.jobId.length > 128 ||
    typeof envelope.nonce !== 'string' ||
    envelope.nonce.length < 16 ||
    envelope.nonce.length > 128
  ) {
    return {
      ok: false,
      status: 'REJECTED_SIGNATURE',
      errorCode: 'MISSING_REPLAY_FIELDS',
      message: 'Invalid jobId or nonce.',
    };
  }

  if (typeof envelope.signature !== 'string' || !/^[a-f0-9]{64}$/i.test(envelope.signature)) {
    return { ok: false, status: 'REJECTED_SIGNATURE', errorCode: 'INVALID_SIGNATURE', message: 'Invalid signature format.' };
  }

  if (!envelope.payload || typeof envelope.payload !== 'object') {
    return { ok: false, status: 'FAILED', errorCode: 'INVALID_PAYLOAD', message: 'Missing payload object.' };
  }

  // 1. Verify HMAC signature FIRST (prevents unauthenticated cache/lock exhaustion)
  var sigCheck = verifyHmacSignature(envelope, config);
  if (!sigCheck.ok) {
    return sigCheck;
  }

  // 2. Fail-closed verification that GAS Web App executes strictly as designated official Gmail
  //    Must execute BEFORE Replay Cache so misconfigured/unverified accounts never consume nonces.
  var senderAccountCheck = validateEffectiveSenderAccount(config);
  if (!senderAccountCheck.ok) {
    return senderAccountCheck;
  }

  // 3. Validate action allowlist & send-specific fields BEFORE Replay Cache so invalid requests never consume nonces
  var action = envelope.payload.action;
  if (action !== 'health' && action !== 'send') {
    return {
      ok: false,
      status: 'FAILED',
      errorCode: 'UNSUPPORTED_ACTION',
      retryable: false,
      message: 'Unsupported action.',
    };
  }

  if (action === 'send') {
    if (!isAllowedGasTemplateCode(envelope.payload.templateCode)) {
      return {
        ok: false,
        status: 'FAILED',
        errorCode: 'INVALID_TEMPLATE',
        retryable: false,
        message: 'Template code is not in allowlist.',
      };
    }

    var recipientCheck = validateRecipient(envelope.payload.to, config.recipientAllowlist);
    if (!recipientCheck.ok) {
      return {
        ok: false,
        status: 'FAILED',
        errorCode: recipientCheck.errorCode,
        retryable: false,
        message: recipientCheck.message,
      };
    }
    envelope.payload.to = recipientCheck.email;

    if (!config.allowedOrigin || config.allowedOrigin.indexOf('https://') !== 0) {
      return {
        ok: false,
        status: 'FAILED',
        errorCode: 'INVALID_ALLOWED_ORIGIN',
        retryable: false,
        message: 'CTK_ALLOWED_ORIGIN must be configured as an HTTPS origin in Script Properties.',
      };
    }
  }

  // 4. LockService-guarded Replay Protection (ONLY after HMAC, sender account, and payload validation succeed)
  var replayCheck = checkAndRecordReplay(envelope.jobId, envelope.nonce);
  if (!replayCheck.ok) {
    return {
      ok: false,
      status: replayCheck.status || 'FAILED',
      errorCode: replayCheck.errorCode,
      retryable: Boolean(replayCheck.retryable),
      message: replayCheck.message,
    };
  }

  return {
    ok: true,
    envelope: envelope,
    config: config,
    senderAccountVerified: senderAccountCheck.effectiveSenderVerified,
  };
}
