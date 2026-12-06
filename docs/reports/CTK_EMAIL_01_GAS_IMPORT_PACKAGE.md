# CTK-EMAIL-01｜Google Apps Script（GAS）正式原始碼人工匯入包

- **產生日期：** `2026-12-06`（已同步 `BATCH 03` 安全強化：Fail-Closed 寄件帳號驗證、先驗簽／帳號／內容再寫入 Replay Cache、`LockService` 併發防護）
- **來源分支：** `develop`
- **指定官方郵件帳號（唯一允許，不可更改）：** `codetoknow.notification@gmail.com`
- **統一對外寄件品牌名稱：** `CODE TO KNOW`（全稱 `碼上學｜CODE TO KNOW`，絕不顯示 `CHUANG`）
- **指定 GAS 專案名稱：** `CODE TO KNOW - Email Notification`
- **指定 GAS 專案／部署說明：** `CODE TO KNOW 官方網站郵件通知服務`
- **指定 GAS 專案建立入口（沿用既定 Drive 資料夾，勿重複建專案）：**
  `https://script.google.com/u/0/home/projects/create?parent=1Y2wIwsAfYlk-5dQgAm-q5zkMmiHkWNesA6yJZa9z9do`
- **安全宣告：** 本匯入包**僅包含零機密之正式 GAS 原始碼**，絕不含任何真實 `CTK_GAS_HMAC_SECRET`、`GAS_WEBHOOK_URL`、OAuth Token、密碼或任何環境變數機密值。後續 Script Properties、OAuth 授權、Web App 部署與 Render Staging 環境變數設定，請依 [`CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md) 執行。

---

## 一、五個正式檔案總覽與校驗摘要

| 順序 | GAS 檔案名稱 | 本機檔案路徑 | 行數 | 位元組 | SHA-256（前 16 碼） |
|:---:|---|---|---:|---:|---|
| 1 | `appsscript.json` | `C:\Users\user\Documents\CODE-TO-KNOW\gas\appsscript.json` | 14 | 315 | `5E79919E8767493B...` |
| 2 | `Main.gs` | `C:\Users\user\Documents\CODE-TO-KNOW\gas\Main.gs` | 101 | 3091 | `20BAA21504A42DD7...` |
| 3 | `Security.gs` | `C:\Users\user\Documents\CODE-TO-KNOW\gas\Security.gs` | 506 | 15876 | `3050BBCD20058CB5...` |
| 4 | `Templates.gs` | `C:\Users\user\Documents\CODE-TO-KNOW\gas\Templates.gs` | 313 | 13298 | `42129CEFDF03250A...` |
| 5 | `Mailer.gs` | `C:\Users\user\Documents\CODE-TO-KNOW\gas\Mailer.gs` | 169 | 5102 | `BE6EF823775A0633...` |

### 跨檔依賴關係確認

- `appsscript.json`：定義 V8 Runtime、`Asia/Taipei` 時區、最小 OAuth 權限 `script.send_mail` 與 `userinfo.email`（供 Fail-Closed 寄件帳號驗證）及 Web App 部署規格。
- `Main.gs` → 呼叫 `Security.gs`（`validateRequest`、`CTK_GAS_PROJECT_NAME`、`CTK_GAS_PROJECT_DESCRIPTION`）與 `Mailer.gs`（`getSafeRemainingQuota`、`sendNotification`、`handleRetry`）。
- `Security.gs` → 呼叫 `Templates.gs`（`isAllowedGasTemplateCode`）與 GAS 內建 `PropertiesService`、`CacheService`、`LockService`、`Utilities`、`Session`。
- `Mailer.gs` → 呼叫 `Security.gs`（`maskEmailForLog`）、`Templates.gs`（`CTK_ALLOWED_TEMPLATES`、`buildEmailTemplate`）與 GAS 內建 `MailApp`、`Utilities`。
- `Templates.gs` → 獨立無外部檔案依賴；鎖定 8 種官方白名單樣板與 `CTK_ALLOWED_ORIGIN` 安全相對連結。
- **零空白樣板確認：** 5 個檔案皆無任何殘留之預設空白 `myFunction()`。

---

## 二、人工匯入前置步驟（須由帳號擁有者親自操作）

1. **確認登入帳號：** 建議以無痕視窗或獨立 Chrome 設定檔，**僅登入 `codetoknow.notification@gmail.com`**，切勿使用其他個人 Gmail。
2. **開啟指定 GAS 入口：** 開啟 `https://script.google.com/u/0/home/projects/create?parent=1Y2wIwsAfYlk-5dQgAm-q5zkMmiHkWNesA6yJZa9z9do`（若指定資料夾內已有先前建立的郵件專案，直接開啟原專案更新即可，勿重複建立第二份）。
3. **命名專案：** 將左上角專案標題設為 `CODE TO KNOW - Email Notification`。
4. **開啟資訊清單顯示：** 點選左側「**專案設定（齒輪圖示）**」→ 勾選「**在編輯器中顯示 `appsscript.json` 資訊清單檔案**」。
5. **依序手動複製貼上下列 5 個檔案**（每貼完一檔請確認已清除編輯器預設產生的 `function myFunction() {}`，最後按 `Ctrl + S` 全部儲存）。

---

## 檔案 1｜`appsscript.json`（需要人工複製貼上）

- **本機對應路徑：** `C:\Users\user\Documents\CODE-TO-KNOW\gas\appsscript.json`
- **檔案規格：** `14` 行 ／ `315` bytes ／ 完整 SHA-256：`5E79919E8767493BC93404983BC880CA349C161FA31162998B77BFA7AF9D7AA0`
- **GAS 編輯器建立方式：** 先開啟左側「專案設定（齒輪圖示）」→ 勾選「在編輯器中顯示 `appsscript.json` 資訊清單檔案」→ 回到編輯器點開 `appsscript.json` → 全選（`Ctrl+A`）刪除原本內容後貼上。
- **提供符號：** Manifest 設定（`timeZone: Asia/Taipei`、`runtimeVersion: V8`、`oauthScopes: script.send_mail + userinfo.email`、`webapp: USER_DEPLOYING / ANYONE_ANONYMOUS`）
- **跨檔依賴：** 無（Apps Script 專案根設定檔）
- **首尾行核對錨點：** 首行 `{` ／ 末行 ``

> **[人工複製貼上區起點] 請完整複製以下程式碼區塊，並覆蓋 GAS 編輯器中 `appsscript.json` 的全部內容：**

```json
{
  "timeZone": "Asia/Taipei",
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8",
  "oauthScopes": [
    "https://www.googleapis.com/auth/script.send_mail",
    "https://www.googleapis.com/auth/userinfo.email"
  ],
  "webapp": {
    "executeAs": "USER_DEPLOYING",
    "access": "ANYONE_ANONYMOUS"
  }
}

```

> **[人工複製貼上區終點 — `appsscript.json`]**

---

## 檔案 2｜`Main.gs`（需要人工複製貼上）

- **本機對應路徑：** `C:\Users\user\Documents\CODE-TO-KNOW\gas\Main.gs`
- **檔案規格：** `101` 行 ／ `3091` bytes ／ 完整 SHA-256：`20BAA21504A42DD7873B262C709E7BA768AF49738F6C401942A7F51328F8BF53`
- **GAS 編輯器建立方式：** 點擊左側預設檔案 `Code.gs` 右側「⋮ → 重新命名」改名為 `Main`（系統自動保留 `.gs` 副檔名；**務必刪除預設空白 `function myFunction() {}`**）→ 全選刪除原內容後貼上。
- **提供符號：** `createJsonResponse`、`doGet`、`doPost`
- **跨檔依賴：** `Security.gs`（`validateRequest`、`validateEffectiveSenderAccount`、`CTK_GAS_PROJECT_NAME`、`CTK_GAS_PROJECT_DESCRIPTION`）、`Mailer.gs`（`getSafeRemainingQuota`、`sendNotification`、`handleRetry`）；GAS 內建 `ContentService`
- **首尾行核對錨點：** 首行 `/**` ／ 末行 ``

> **[人工複製貼上區起點] 請完整複製以下程式碼區塊，並覆蓋 GAS 編輯器中 `Main.gs` 的全部內容：**

```javascript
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
      return createJsonResponse({
        ok: true,
        status: 'HEALTHY',
        service: CTK_GAS_PROJECT_NAME,
        description: CTK_GAS_PROJECT_DESCRIPTION,
        environment: config.environment,
        senderName: config.senderName,
        designatedSenderEmail: config.expectedSenderEmail,
        senderAccountVerified: Boolean(validation.senderAccountVerified),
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

```

> **[人工複製貼上區終點 — `Main.gs`]**

---

## 檔案 3｜`Security.gs`（需要人工複製貼上）

- **本機對應路徑：** `C:\Users\user\Documents\CODE-TO-KNOW\gas\Security.gs`
- **檔案規格：** `506` 行 ／ `15876` bytes ／ 完整 SHA-256：`3050BBCD20058CB5617F75CE92846657645E24DD032EB0CA4BE8DA6BC3AA59CA`
- **GAS 編輯器建立方式：** 點擊左側「檔案」右側「`＋` → 指令碼」→ 命名為 `Security`（系統自動建立 `Security.gs`）→ 全選刪除預設 `function myFunction() {}` 後貼上。
- **提供符號：** `CTK_SIGNING_VERSION`、`CTK_MAX_SKEW_MS`、`CTK_REPLAY_TTL_SECONDS`、`CTK_REPLAY_LOCK_TIMEOUT_MS`、`CTK_MAX_BODY_BYTES`、`CTK_DESIGNATED_SENDER_EMAIL`、`CTK_DEFAULT_SENDER_NAME`、`CTK_GAS_PROJECT_NAME`、`CTK_GAS_PROJECT_DESCRIPTION`、`loadGasRuntimeConfig`、`getEffectiveSenderEmail`、`validateEffectiveSenderAccount`（Fail-Closed）、`bytesToHex`、`canonicalizeJson`、`sha256Hex`、`hmacSha256Hex`、`constantTimeEqual`、`maskEmailForLog`、`validateRecipient`、`checkAndRecordReplay`（`LockService` 防併發）、`verifyHmacSignature`、`validateRequest`
- **跨檔依賴：** `Templates.gs`（`isAllowedGasTemplateCode`）；GAS 內建 `PropertiesService`、`CacheService`、`LockService`、`Utilities`、`Session`
- **首尾行核對錨點：** 首行 `/**` ／ 末行 ``

> **[人工複製貼上區起點] 請完整複製以下程式碼區塊，並覆蓋 GAS 編輯器中 `Security.gs` 的全部內容：**

```javascript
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

```

> **[人工複製貼上區終點 — `Security.gs`]**

---

## 檔案 4｜`Templates.gs`（需要人工複製貼上）

- **本機對應路徑：** `C:\Users\user\Documents\CODE-TO-KNOW\gas\Templates.gs`
- **檔案規格：** `313` 行 ／ `13298` bytes ／ 完整 SHA-256：`42129CEFDF03250AC63FA0770C2A8792148934EE26F4896AE7211E0DB809A320`
- **GAS 編輯器建立方式：** 點擊左側「檔案」右側「`＋` → 指令碼」→ 命名為 `Templates`（系統自動建立 `Templates.gs`）→ 全選刪除預設 `function myFunction() {}` 後貼上。
- **提供符號：** `CTK_ALLOWED_TEMPLATES`（8 種官方白名單樣板）、`isAllowedGasTemplateCode`、`escapeHtml`、`sanitizeHeader`、`buildSafeActionUrl`、`wrapBrandHtmlLayout`、`buildEmailTemplate`
- **跨檔依賴：** 無外部檔案依賴（純函式與官方白名單樣板定義）
- **首尾行核對錨點：** 首行 `/**` ／ 末行 ``

> **[人工複製貼上區起點] 請完整複製以下程式碼區塊，並覆蓋 GAS 編輯器中 `Templates.gs` 的全部內容：**

```javascript
/**
 * CTK-EMAIL-01｜CODE TO KNOW Google Apps Script Mail Relay — Template Engine
 *
 * Security invariants:
 * - Strictly allowlists 8 official template codes; NEVER accepts arbitrary raw HTML from callers.
 * - Escapes all dynamic text variables against HTML/XSS injection.
 * - Strips CRLF characters from headers/subjects to prevent header injection.
 * - Locks every CTA link strictly to CTK_ALLOWED_ORIGIN + validated relative actionPath.
 */

var CTK_ALLOWED_TEMPLATES = {
  VERIFY_EMAIL: {
    mandatory: true,
    defaultSubject: '[碼上學 CODE TO KNOW] 請驗證您的電子郵件地址',
  },
  PASSWORD_RESET: {
    mandatory: true,
    defaultSubject: '[碼上學 CODE TO KNOW] 密碼重設要求通知',
  },
  SECURITY_ALERT: {
    mandatory: true,
    defaultSubject: '[碼上學 CODE TO KNOW] 帳號安全異動通知',
  },
  TEACHER_APPLICATION_SUBMITTED: {
    mandatory: true,
    defaultSubject: '[碼上學 CODE TO KNOW] 已收到您的教師資格申請',
  },
  TEACHER_REVIEW_RESULT: {
    mandatory: true,
    defaultSubject: '[碼上學 CODE TO KNOW] 教師資格審核結果通知',
  },
  SYSTEM_ANNOUNCEMENT: {
    mandatory: false,
    defaultSubject: '[碼上學 CODE TO KNOW] 平台最新公告通知',
  },
  EXAM_PRACTICAL_REMINDER: {
    mandatory: false,
    defaultSubject: '[碼上學 CODE TO KNOW] 模擬測驗／術科練習提醒',
  },
  LEARNING_TASK: {
    mandatory: false,
    defaultSubject: '[碼上學 CODE TO KNOW] 本週學習任務與進度摘要',
  },
};

function isAllowedGasTemplateCode(code) {
  return typeof code === 'string' && Object.prototype.hasOwnProperty.call(CTK_ALLOWED_TEMPLATES, code);
}

function escapeHtml(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHeader(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, 180);
}

/**
 * Joins CTK_ALLOWED_ORIGIN with a strictly relative path (starts with '/' and not '//').
 * Rejects javascript:, data:, http://, https://external.evil, etc.
 */
function buildSafeActionUrl(allowedOrigin, rawPath) {
  var origin = String(allowedOrigin || '').trim().replace(/\/+$/, '');
  if (origin.indexOf('https://') !== 0) {
    return null;
  }
  if (!rawPath || typeof rawPath !== 'string') {
    return origin + '/';
  }
  var trimmed = rawPath.trim();
  if (trimmed.charAt(0) !== '/' || trimmed.indexOf('//') === 0 || /[\r\n\s]/.test(trimmed)) {
    return null;
  }
  return origin + trimmed;
}

function wrapBrandHtmlLayout(title, bodyHtml, ctaLabel, ctaUrl, footerNote) {
  var safeTitle = escapeHtml(title);
  var safeFooter = escapeHtml(
    footerNote || '此信件由 碼上學｜CODE TO KNOW 系統自動寄出，請勿直接回覆。'
  );
  var ctaBlock = ctaUrl
    ? '<div style="margin:24px 0;">' +
      '<a href="' +
      escapeHtml(ctaUrl) +
      '" style="display:inline-block;background-color:#526B7B;color:#FFFFFF;text-decoration:none;' +
      'padding:12px 24px;border-radius:8px;font-weight:600;font-size:15px;">' +
      escapeHtml(ctaLabel || '前往碼上學平台') +
      '</a></div>'
    : '';

  return (
    '<!DOCTYPE html><html lang="zh-Hant"><body style="margin:0;padding:24px;background-color:#F5F2EA;' +
    'font-family:\'Noto Sans TC\',\'Inter\',Arial,sans-serif;color:#1E293B;">' +
    '<div style="max-width:600px;margin:0 auto;background-color:#FFFFFF;border-radius:12px;' +
    'border:1px solid #D9D2C4;overflow:hidden;">' +
    '<div style="background-color:#526B7B;padding:20px 28px;border-bottom:3px solid #BDA77E;">' +
    '<div style="font-size:18px;font-weight:700;color:#F5F2EA;letter-spacing:0.5px;">碼上學｜CODE TO KNOW</div>' +
    '<div style="font-size:12px;color:#D9E2EA;margin-top:4px;">碼上學，學無止境。Learn Beyond Limits.</div>' +
    '</div>' +
    '<div style="padding:28px;">' +
    '<h1 style="margin:0 0 16px 0;font-size:20px;color:#1E293B;">' +
    safeTitle +
    '</h1>' +
    '<div style="font-size:15px;line-height:1.7;color:#334155;">' +
    bodyHtml +
    '</div>' +
    ctaBlock +
    '</div>' +
    '<div style="background-color:#F5F2EA;padding:16px 28px;font-size:12px;color:#64748B;border-top:1px solid #D9D2C4;">' +
    safeFooter +
    '</div></div></body></html>'
  );
}

/**
 * Builds sanitized subject, plain-text body, and branded HTML body from an allowlisted templateCode.
 */
function buildEmailTemplate(templateCode, variables, allowedOrigin, customSubject) {
  if (!isAllowedGasTemplateCode(templateCode)) {
    throw new Error('INVALID_TEMPLATE');
  }

  var vars = variables && typeof variables === 'object' ? variables : {};
  var meta = CTK_ALLOWED_TEMPLATES[templateCode];
  var displayName = escapeHtml(vars.displayName || '學習者');
  var subject = sanitizeHeader(customSubject || meta.defaultSubject);
  var ctaUrl = null;
  var ctaLabel = '前往碼上學平台';
  var title = '';
  var bodyHtml = '';
  var textBody = '';

  switch (templateCode) {
    case 'VERIFY_EMAIL': {
      var verifyUrl = buildSafeActionUrl(allowedOrigin, vars.actionPath);
      if (!verifyUrl || !vars.actionPath) {
        throw new Error('INVALID_ACTION_PATH');
      }
      var expiresHours = Math.max(1, Math.round(Number(vars.expiresMinutes || 1440) / 60));
      title = '請驗證您的電子郵件地址';
      ctaLabel = '立即驗證電子郵件';
      ctaUrl = verifyUrl;
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>感謝您註冊 <strong>碼上學 CODE TO KNOW</strong>。請點擊下方按鈕完成電子郵件驗證，連結將於 <strong>' +
        expiresHours + ' 小時</strong> 後失效。</p>' +
        '<p style="font-size:13px;color:#64748B;">若非本人註冊，請直接忽略此信件。</p>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        '請點擊以下連結完成 碼上學 CODE TO KNOW 電子郵件驗證（' + expiresHours + ' 小時內有效）：\n' +
        verifyUrl + '\n\n若非本人註冊，請忽略此信件。';
      break;
    }

    case 'PASSWORD_RESET': {
      var resetUrl = buildSafeActionUrl(allowedOrigin, vars.actionPath);
      if (!resetUrl || !vars.actionPath) {
        throw new Error('INVALID_ACTION_PATH');
      }
      var resetMins = Number(vars.expiresMinutes || 60);
      title = '密碼重設要求通知';
      ctaLabel = '重設帳號密碼';
      ctaUrl = resetUrl;
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>我們收到您的密碼重設申請。請於 <strong>' + resetMins +
        ' 分鐘</strong> 內點擊下方按鈕設定新密碼。完成重設後，所有既有裝置的登入階段將自動登出。</p>' +
        '<p style="font-size:13px;color:#64748B;">若非您本人申請，請忽略此信件並確認帳號安全。</p>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        '請於 ' + resetMins + ' 分鐘內透過以下連結重設您的密碼：\n' +
        resetUrl + '\n\n若非您本人操作，請忽略此信件。';
      break;
    }

    case 'SECURITY_ALERT': {
      var eventType = escapeHtml(vars.eventType || '帳號安全設定異動');
      var occurredAt = escapeHtml(vars.occurredAt || new Date().toISOString());
      title = '帳號安全異動通知';
      ctaLabel = '前往檢視帳號安全';
      ctaUrl = buildSafeActionUrl(allowedOrigin, '/');
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>系統偵測到您的帳號已完成以下安全異動：</p>' +
        '<div style="background:#F5F2EA;border-left:4px solid #BDA77E;padding:12px 16px;margin:16px 0;">' +
        '<div><strong>異動項目：</strong>' + eventType + '</div>' +
        '<div><strong>發生時間：</strong>' + occurredAt + '</div>' +
        '</div>' +
        '<p>若此操作非您本人執行，請立即重設密碼並聯繫系統管理員。</p>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        '您的帳號已完成安全異動：' + String(vars.eventType || '帳號安全設定異動') +
        '\n時間：' + String(vars.occurredAt || new Date().toISOString()) +
        '\n\n若非本人操作，請立即重設密碼。';
      break;
    }

    case 'TEACHER_APPLICATION_SUBMITTED': {
      var schoolName = escapeHtml(vars.schoolName || '未填寫');
      var subjectName = escapeHtml(vars.subject || '未填寫');
      title = '已收到您的教師資格申請';
      ctaLabel = '檢視申請進度';
      ctaUrl = buildSafeActionUrl(allowedOrigin, '/');
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>我們已收到您提交的教師資格申請，平台管理員將儘速完成審核：</p>' +
        '<ul><li>任教學校／機構：' + schoolName + '</li><li>教學科目：' + subjectName + '</li></ul>' +
        '<p>審核結果出爐後系統將自動寄信通知您。</p>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        '我們已收到您的教師資格申請（機構：' + String(vars.schoolName || '') + '，科目：' + String(vars.subject || '') +
        '），審核完成後將立即通知您。';
      break;
    }

    case 'TEACHER_REVIEW_RESULT': {
      var decisionLabel = escapeHtml(vars.decisionLabel || '審核完成');
      var reviewNote = escapeHtml(vars.reviewNote || '請登入平台檢視詳細說明。');
      title = '教師資格審核結果：' + decisionLabel;
      ctaLabel = '前往碼上學平台';
      ctaUrl = buildSafeActionUrl(allowedOrigin, '/');
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>您的教師資格申請審核結果為：<strong>' + decisionLabel + '</strong>。</p>' +
        '<div style="background:#F5F2EA;border-left:4px solid #526B7B;padding:12px 16px;margin:16px 0;">' +
        '<strong>審核備註：</strong><br/>' + reviewNote +
        '</div>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        '您的教師資格申請審核結果：' + String(vars.decisionLabel || '審核完成') +
        '\n審核備註：' + String(vars.reviewNote || '') + '\n';
      break;
    }

    case 'SYSTEM_ANNOUNCEMENT': {
      var annTitle = escapeHtml(vars.title || '平台公告');
      var summary = escapeHtml(vars.summary || '請登入平台查看最新公告內容。');
      var annPath = vars.actionPath ? vars.actionPath : '/';
      var annUrl = buildSafeActionUrl(allowedOrigin, annPath);
      if (!annUrl) {
        throw new Error('INVALID_ACTION_PATH');
      }
      title = annTitle;
      ctaLabel = '查看完整公告';
      ctaUrl = annUrl;
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>' + summary + '</p>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        String(vars.title || '平台公告') + '\n' + String(vars.summary || '') + '\n';
      break;
    }

    case 'EXAM_PRACTICAL_REMINDER': {
      var remTitle = escapeHtml(vars.title || '測驗／術科練習提醒');
      var remSummary = escapeHtml(vars.summary || '您有新的模擬測驗或術科練習待完成。');
      var remPath = vars.actionPath ? vars.actionPath : '/#mock-exam';
      var remUrl = buildSafeActionUrl(allowedOrigin, remPath);
      if (!remUrl) {
        throw new Error('INVALID_ACTION_PATH');
      }
      title = remTitle;
      ctaLabel = '立即前往練習';
      ctaUrl = remUrl;
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>' + remSummary + '</p>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        String(vars.title || '測驗／術科練習提醒') + '\n' + String(vars.summary || '') + '\n';
      break;
    }

    case 'LEARNING_TASK': {
      var taskTitle = escapeHtml(vars.title || '本週學習任務摘要');
      var taskSummary = escapeHtml(vars.summary || '歡迎登入碼上學檢視您的學習進度與建議。');
      var taskPath = vars.actionPath ? vars.actionPath : '/#progress';
      var taskUrl = buildSafeActionUrl(allowedOrigin, taskPath);
      if (!taskUrl) {
        throw new Error('INVALID_ACTION_PATH');
      }
      title = taskTitle;
      ctaLabel = '檢視學習歷程';
      ctaUrl = taskUrl;
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>' + taskSummary + '</p>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        String(vars.title || '本週學習任務摘要') + '\n' + String(vars.summary || '') + '\n';
      break;
    }
  }

  var htmlBody = wrapBrandHtmlLayout(title, bodyHtml, ctaLabel, ctaUrl);
  return {
    subject: subject,
    textBody: textBody,
    htmlBody: htmlBody,
    mandatory: meta.mandatory,
  };
}

```

> **[人工複製貼上區終點 — `Templates.gs`]**

---

## 檔案 5｜`Mailer.gs`（需要人工複製貼上）

- **本機對應路徑：** `C:\Users\user\Documents\CODE-TO-KNOW\gas\Mailer.gs`
- **檔案規格：** `169` 行 ／ `5102` bytes ／ 完整 SHA-256：`BE6EF823775A0633ECEA66FAF12D1EAB8C37970E66C8F2CE7B75DC2BF2A955B6`
- **GAS 編輯器建立方式：** 點擊左側「檔案」右側「`＋` → 指令碼」→ 命名為 `Mailer`（系統自動建立 `Mailer.gs`）→ 全選刪除預設 `function myFunction() {}` 後貼上。
- **提供符號：** `getSafeRemainingQuota`、`checkQuotaAllowance`、`recordDeliveryResult`、`handleRetry`、`sendNotification`
- **跨檔依賴：** `Security.gs`（`maskEmailForLog`）、`Templates.gs`（`CTK_ALLOWED_TEMPLATES`、`buildEmailTemplate`）；GAS 內建 `MailApp`、`Utilities`
- **首尾行核對錨點：** 首行 `/**` ／ 末行 ``

> **[人工複製貼上區起點] 請完整複製以下程式碼區塊，並覆蓋 GAS 編輯器中 `Mailer.gs` 的全部內容：**

```javascript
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

```

> **[人工複製貼上區終點 — `Mailer.gs`]**

---

## 三、匯入後的檔案完整性檢查方式（逐項核對）

完成上述 5 個檔案複製貼上並按 `Ctrl + S` 儲存後，請逐一完成以下 6 項完整性檢查：

1. **檔案清單與數量核對：**
   - Apps Script 左側「檔案」清單必須**正好為 5 個檔案**：`appsscript.json`、`Main.gs`、`Security.gs`、`Templates.gs`、`Mailer.gs`。
   - 確認沒有殘留預設 `Code.gs`，且沒有任何檔案殘留空白 `function myFunction() {}`。
2. **行數與首尾行核對：**
   - 逐檔捲動至最底部，核對編輯器顯示總行數分別為：`appsscript.json`（14 行）、`Main.gs`（101 行）、`Security.gs`（506 行）、`Templates.gs`（313 行）、`Mailer.gs`（169 行），並確認最後一行均為正確的 `}` 結尾（無截斷或重複貼上）。
3. **品牌與指定帳號常數核對（位於 `Security.gs` 第 18–21 行）：**
   - `CTK_DESIGNATED_SENDER_EMAIL = 'codetoknow.notification@gmail.com'`
   - `CTK_DEFAULT_SENDER_NAME = 'CODE TO KNOW'`
   - `CTK_GAS_PROJECT_NAME = 'CODE TO KNOW - Email Notification'`
   - `CTK_GAS_PROJECT_DESCRIPTION = 'CODE TO KNOW 官方網站郵件通知服務'`
4. **語法與函式清單核對：**
   - 按下 `Ctrl + S` 儲存時不得出現紅色語法錯誤提示。
   - 展開編輯器上方「選擇要執行的函式」下拉選單，應能清楚看見 `doGet`、`doPost`、`validateRequest`、`verifyHmacSignature`、`buildEmailTemplate`、`sendNotification`、`getSafeRemainingQuota`，且**不應出現 `myFunction`**。
5. **非寄信最小功能驗證（同步完成 OAuth 授權）：**
   - 在工具列選擇 `getSafeRemainingQuota` 點擊「執行」，以 `codetoknow.notification@gmail.com` 完成最小權限 `script.send_mail` 與 `userinfo.email` OAuth 授權；執行紀錄應顯示「執行已完成」且無錯誤（此函式**不會寄出任何郵件**）。
6. **接續設定與部署驗證：**
   - 依 [`docs/reports/CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md) 完成步驟 4（Script Properties）、步驟 6–7（Web App 部署與未授權 GET 回傳 `METHOD_NOT_ALLOWED` 驗證）、步驟 8–9（Render Staging API 環境變數與白名單測試收件者），最後執行步驟 10 的簽章 `health` 探測與白名單受控測試信驗證。
