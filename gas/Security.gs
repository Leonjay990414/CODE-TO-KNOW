/**
 * CTK-EMAIL-01｜CODE TO KNOW Google Apps Script Mail Relay — Security Module
 *
 * Implements:
 * - Script Properties secret & config loading (never hardcoded)
 * - Deterministic Canonical JSON + SHA-256 + HMAC-SHA256 (byte-for-byte match with backend gas-signing.ts)
 * - Constant-time signature comparison
 * - ±300s clock skew check
 * - Fail-closed CTK_ENV validation (staging | production only; missing/invalid rejected)
 * - Fail-closed designated sender account enforcement (codetoknow.notification@gmail.com)
 * - Staging Production-origin blocking & pre-replay template/recipient/origin/actionPath validation
 * - LockService-guarded 15-minute CacheService replay defense for jobId & nonce (fail-closed on null/error/partial write)
 * - Strict single-recipient validation & fail-closed Staging CTK_TEST_RECIPIENT_ALLOWLIST enforcement
 */

var CTK_SIGNING_VERSION = 'v1';
var CTK_ALLOWED_ENVIRONMENTS = ['staging', 'production'];
var CTK_PRODUCTION_ORIGIN_HOSTNAMES = [
  'code-to-know-web.onrender.com',
  'code-to-know-api.onrender.com',
  'codetoknow.tw',
  'www.codetoknow.tw',
];
var CTK_MAX_SKEW_MS = 300000; // ±5 minutes
var CTK_REPLAY_TTL_SECONDS = 900; // 15 minutes
var CTK_REPLAY_LOCK_TIMEOUT_MS = 5000; // 5 seconds LockService wait ceiling
var CTK_MAX_BODY_BYTES = 32768; // 32 KB ceiling
var CTK_DESIGNATED_SENDER_EMAIL = 'codetoknow.notification@gmail.com';
var CTK_DEFAULT_SENDER_NAME = 'CODE TO KNOW';
var CTK_GAS_PROJECT_NAME = 'CODE TO KNOW - Email Notification';
var CTK_GAS_PROJECT_DESCRIPTION = 'CODE TO KNOW 官方網站郵件通知服務';

function isValidGasEnvironment(environment) {
  return typeof environment === 'string' && CTK_ALLOWED_ENVIRONMENTS.indexOf(environment) !== -1;
}

function loadGasRuntimeConfig() {
  var props = PropertiesService.getScriptProperties();
  var secret = (props.getProperty('CTK_GAS_HMAC_SECRET') || '').trim();
  var previousSecret = (props.getProperty('CTK_GAS_HMAC_SECRET_PREVIOUS') || '').trim();
  // Fail-Closed: NEVER default CTK_ENV when missing or empty.
  var environment = (props.getProperty('CTK_ENV') || '').trim().toLowerCase();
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

function validateAllowedOrigin(allowedOrigin, environment) {
  var origin = String(allowedOrigin || '').trim().replace(/\/+$/, '');
  if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(origin)) {
    return {
      ok: false,
      status: 'FAILED',
      errorCode: 'INVALID_ALLOWED_ORIGIN',
      retryable: false,
      message: 'CTK_ALLOWED_ORIGIN must be configured as a bare HTTPS origin in Script Properties.',
    };
  }

  var hostPort = origin.slice('https://'.length);
  var hostname = hostPort.split(':')[0].toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1'
  ) {
    return {
      ok: false,
      status: 'FAILED',
      errorCode: 'INVALID_ALLOWED_ORIGIN',
      retryable: false,
      message: 'CTK_ALLOWED_ORIGIN cannot target a loopback host.',
    };
  }

  if (environment === 'staging') {
    var isProdHostname =
      CTK_PRODUCTION_ORIGIN_HOSTNAMES.indexOf(hostname) !== -1 ||
      (hostname.indexOf('codetoknow.tw') !== -1 && hostname.indexOf('staging') === -1);
    if (isProdHostname) {
      return {
        ok: false,
        status: 'FAILED',
        errorCode: 'PRODUCTION_ORIGIN_BLOCKED_IN_STAGING',
        retryable: false,
        message: 'Production origin is strictly blocked when CTK_ENV=staging.',
      };
    }
  }

  return { ok: true, origin: origin };
}

function validateRecipient(email, recipientAllowlist, environment) {
  if (typeof email !== 'string') {
    return {
      ok: false,
      status: 'FAILED',
      errorCode: 'INVALID_RECIPIENT',
      retryable: false,
      message: 'Recipient email must be a string.',
    };
  }
  var trimmed = email.trim().toLowerCase();
  if (trimmed.length === 0 || trimmed.length > 254) {
    return {
      ok: false,
      status: 'FAILED',
      errorCode: 'INVALID_RECIPIENT',
      retryable: false,
      message: 'Recipient email length is invalid.',
    };
  }
  // Reject multiple recipients, whitespace, CRLF header injection
  if (/[\r\n,;\s<>]/.test(trimmed)) {
    return {
      ok: false,
      status: 'FAILED',
      errorCode: 'INVALID_RECIPIENT',
      retryable: false,
      message: 'Single valid recipient email is required.',
    };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return {
      ok: false,
      status: 'FAILED',
      errorCode: 'INVALID_RECIPIENT',
      retryable: false,
      message: 'Recipient email format is invalid.',
    };
  }

  // Fail-Closed in Staging: empty allowlist MUST block all outbound mail.
  if (environment === 'staging') {
    if (!recipientAllowlist || recipientAllowlist.length === 0) {
      return {
        ok: false,
        status: 'FAILED',
        errorCode: 'STAGING_ALLOWLIST_REQUIRED',
        retryable: false,
        message: 'CTK_TEST_RECIPIENT_ALLOWLIST must be non-empty when CTK_ENV=staging (fail-closed).',
      };
    }
    if (recipientAllowlist.indexOf(trimmed) === -1) {
      return {
        ok: false,
        status: 'FAILED',
        errorCode: 'RECIPIENT_NOT_IN_TEST_ALLOWLIST',
        retryable: false,
        message: 'Recipient is not permitted by Staging test allowlist.',
      };
    }
  } else if (recipientAllowlist && recipientAllowlist.length > 0) {
    if (recipientAllowlist.indexOf(trimmed) === -1) {
      return {
        ok: false,
        status: 'FAILED',
        errorCode: 'RECIPIENT_NOT_IN_TEST_ALLOWLIST',
        retryable: false,
        message: 'Recipient is not permitted by configured allowlist.',
      };
    }
  }

  return { ok: true, email: trimmed };
}

function readReplayCacheKeys(cache, jobKey, nonceKey) {
  if (typeof cache.getAll === 'function') {
    var result = cache.getAll([jobKey, nonceKey]);
    if (!result || typeof result !== 'object') {
      throw new Error('CacheService.getAll returned invalid result');
    }
    return {
      jobVal: Object.prototype.hasOwnProperty.call(result, jobKey) ? result[jobKey] : null,
      nonceVal: Object.prototype.hasOwnProperty.call(result, nonceKey) ? result[nonceKey] : null,
    };
  }
  return {
    jobVal: cache.get(jobKey),
    nonceVal: cache.get(nonceKey),
  };
}

/**
 * Checks and records jobId & nonce in ScriptCache under LockService.getScriptLock()
 * to eliminate concurrent duplicate-request TOCTOU races.
 *
 * Note: CacheService.putAll reduces partial-write exposure compared to separate puts,
 * but is NOT a database ACID transaction. We perform read-after-write verification and
 * strictly Fail-Closed (rejecting mail dispatch) whenever CacheService is null, throws,
 * or cannot reliably confirm both replay entries were persisted.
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
    if (!lock || typeof lock.tryLock !== 'function') {
      return {
        ok: false,
        status: 'RETRY_SCHEDULED',
        errorCode: 'REPLAY_LOCK_UNAVAILABLE',
        retryable: true,
        message: 'Script lock instance is unavailable for replay protection.',
      };
    }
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
    if (
      typeof CacheService === 'undefined' ||
      !CacheService ||
      typeof CacheService.getScriptCache !== 'function'
    ) {
      return {
        ok: false,
        status: 'RETRY_SCHEDULED',
        errorCode: 'REPLAY_CACHE_UNAVAILABLE',
        retryable: true,
        message: 'CacheService is unavailable for replay protection (fail-closed).',
      };
    }

    var cache = CacheService.getScriptCache();
    if (
      !cache ||
      (typeof cache.get !== 'function' && typeof cache.getAll !== 'function') ||
      (typeof cache.put !== 'function' && typeof cache.putAll !== 'function')
    ) {
      return {
        ok: false,
        status: 'RETRY_SCHEDULED',
        errorCode: 'REPLAY_CACHE_UNAVAILABLE',
        retryable: true,
        message: 'ScriptCache instance is unavailable for replay protection (fail-closed).',
      };
    }

    var jobKey = 'ctk_replay_job:' + sha256Hex(jobId).slice(0, 32);
    var nonceKey = 'ctk_replay_nonce:' + sha256Hex(nonce).slice(0, 32);

    var existing = readReplayCacheKeys(cache, jobKey, nonceKey);
    if (
      (existing.jobVal !== null && existing.jobVal !== undefined) ||
      (existing.nonceVal !== null && existing.nonceVal !== undefined)
    ) {
      return {
        ok: false,
        status: 'FAILED',
        errorCode: 'REPLAY_DETECTED',
        retryable: false,
        message: 'Duplicate jobId or nonce detected.',
      };
    }

    if (typeof cache.putAll === 'function') {
      var entries = {};
      entries[jobKey] = '1';
      entries[nonceKey] = '1';
      cache.putAll(entries, CTK_REPLAY_TTL_SECONDS);
    } else {
      cache.put(jobKey, '1', CTK_REPLAY_TTL_SECONDS);
      cache.put(nonceKey, '1', CTK_REPLAY_TTL_SECONDS);
    }

    // Read-after-write verification: fail closed on partial write or silent cache drop.
    var verified = readReplayCacheKeys(cache, jobKey, nonceKey);
    if (verified.jobVal !== '1' || verified.nonceVal !== '1') {
      return {
        ok: false,
        status: 'RETRY_SCHEDULED',
        errorCode: 'REPLAY_CACHE_WRITE_FAILED',
        retryable: true,
        message: 'Replay protection record could not be verified in ScriptCache (fail-closed).',
      };
    }

    return { ok: true };
  } catch (_cacheErr) {
    return {
      ok: false,
      status: 'RETRY_SCHEDULED',
      errorCode: 'REPLAY_CACHE_ERROR',
      retryable: true,
      message: 'Replay cache operation failed (fail-closed).',
    };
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
      retryable: false,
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
    retryable: false,
    message: 'Invalid HMAC signature.',
  };
}

/**
 * Master request validator called by doPost(e).
 */
function validateRequest(rawBody, nowMsOverride) {
  if (!rawBody || typeof rawBody !== 'string') {
    return {
      ok: false,
      status: 'REJECTED_SIGNATURE',
      errorCode: 'EMPTY_BODY',
      retryable: false,
      message: 'Request body is empty.',
    };
  }
  if (rawBody.length > CTK_MAX_BODY_BYTES) {
    return {
      ok: false,
      status: 'FAILED',
      errorCode: 'PAYLOAD_TOO_LARGE',
      retryable: false,
      message: 'Request body exceeds limit.',
    };
  }

  var envelope;
  try {
    envelope = JSON.parse(rawBody);
  } catch (_e) {
    return {
      ok: false,
      status: 'REJECTED_SIGNATURE',
      errorCode: 'INVALID_JSON',
      retryable: false,
      message: 'Malformed JSON body.',
    };
  }

  if (!envelope || typeof envelope !== 'object') {
    return {
      ok: false,
      status: 'REJECTED_SIGNATURE',
      errorCode: 'INVALID_ENVELOPE',
      retryable: false,
      message: 'Invalid envelope.',
    };
  }

  if (envelope.version !== CTK_SIGNING_VERSION) {
    return {
      ok: false,
      status: 'REJECTED_SIGNATURE',
      errorCode: 'INVALID_VERSION',
      retryable: false,
      message: 'Unsupported signing version.',
    };
  }

  var config = loadGasRuntimeConfig();

  // Fail-Closed if CTK_ENV is missing or not in allowlist (staging | production).
  if (!isValidGasEnvironment(config.environment)) {
    return {
      ok: false,
      status: 'FAILED',
      errorCode: 'INVALID_CTK_ENV',
      retryable: false,
      message: 'CTK_ENV Script Property is missing or invalid (must be staging or production).',
    };
  }

  if (envelope.environment !== config.environment) {
    return {
      ok: false,
      status: 'REJECTED_SIGNATURE',
      errorCode: 'ENVIRONMENT_MISMATCH',
      retryable: false,
      message: 'Environment tag mismatch.',
    };
  }

  if (typeof envelope.timestamp !== 'number' || !isFinite(envelope.timestamp)) {
    return {
      ok: false,
      status: 'REJECTED_SIGNATURE',
      errorCode: 'INVALID_TIMESTAMP',
      retryable: false,
      message: 'Invalid timestamp.',
    };
  }

  var nowMs = typeof nowMsOverride === 'number' ? nowMsOverride : Date.now();
  if (Math.abs(nowMs - envelope.timestamp) > CTK_MAX_SKEW_MS) {
    return {
      ok: false,
      status: 'REJECTED_SIGNATURE',
      errorCode: 'TIMESTAMP_OUT_OF_WINDOW',
      retryable: false,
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
      retryable: false,
      message: 'Invalid jobId or nonce.',
    };
  }

  if (typeof envelope.signature !== 'string' || !/^[a-f0-9]{64}$/i.test(envelope.signature)) {
    return {
      ok: false,
      status: 'REJECTED_SIGNATURE',
      errorCode: 'INVALID_SIGNATURE',
      retryable: false,
      message: 'Invalid signature format.',
    };
  }

  if (!envelope.payload || typeof envelope.payload !== 'object') {
    return {
      ok: false,
      status: 'FAILED',
      errorCode: 'INVALID_PAYLOAD',
      retryable: false,
      message: 'Missing payload object.',
    };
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

  // 3. Validate action allowlist & all send-specific security guards BEFORE Replay Cache
  //    so invalid templates, recipients, origins, or actionPaths never consume nonces.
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

    var recipientCheck = validateRecipient(
      envelope.payload.to,
      config.recipientAllowlist,
      config.environment
    );
    if (!recipientCheck.ok) {
      return {
        ok: false,
        status: recipientCheck.status || 'FAILED',
        errorCode: recipientCheck.errorCode,
        retryable: false,
        message: recipientCheck.message,
      };
    }
    envelope.payload.to = recipientCheck.email;

    var originCheck = validateAllowedOrigin(config.allowedOrigin, config.environment);
    if (!originCheck.ok) {
      return originCheck;
    }

    var actionPathCheck = validateTemplateActionPath(
      envelope.payload.templateCode,
      envelope.payload.variables,
      originCheck.origin
    );
    if (!actionPathCheck.ok) {
      return actionPathCheck;
    }
  }

  // 4. LockService-guarded Replay Protection (ONLY after HMAC, sender account, and ALL payload/origin/actionPath checks pass)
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
