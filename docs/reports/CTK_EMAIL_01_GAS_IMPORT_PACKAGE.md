# CTK-EMAIL-01｜Google Apps Script（GAS）正式原始碼人工匯入包（最終安全強化版）

- **產生日期：** `2026-12-06`（已同步 **GAS FINAL DEPLOYMENT BATCH 01～05** 全部安全強化：Fail-Closed `CTK_ENV`、Staging 空白白名單 Fail-Closed、Staging 阻擋 Production Origin、`actionPath` 寫入 Replay Cache 前預檢、`CacheService` null／例外／部分寫入讀後驗證 Fail-Closed、`LockService` 併發防護、Fail-Closed 指定寄件帳號驗證）
- **來源分支：** `develop`
- **指定官方郵件帳號（唯一允許，不可更改）：** `codetoknow.notification@gmail.com`
- **統一對外寄件品牌名稱：** `CODE TO KNOW`（全稱 `碼上學｜CODE TO KNOW`，絕不顯示 `CHUANG`）
- **指定 GAS 專案名稱：** `CODE TO KNOW - Email Notification`
- **指定 GAS Web App 部署說明：** `CTK-EMAIL-01｜Staging 郵件通知服務`
- **指定 GAS 專案建立入口（沿用既定 Drive 資料夾，勿重複建專案）：**
  https://script.google.com/u/0/home/projects/create?parent=1Y2wIwsAfYlk-5dQgAm-q5zkMmiHkWNesA6yJZa9z9do
- **安全宣告：** 本匯入包**僅包含零機密之正式 GAS 原始碼**，絕不含任何真實 `CTK_GAS_HMAC_SECRET`、`GAS_WEBHOOK_URL`、OAuth Token、密碼或任何環境變數機密值。後續 Script Properties、OAuth 授權、Web App 部署與 Render Staging 環境變數設定，請依 [`CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md) 執行。

---

## 一、五個正式檔案總覽與校驗摘要

| 順序 | GAS 檔案名稱 | 本機檔案路徑 | 行數 | 位元組 | SHA-256（前 16 碼） |
|:---:|---|---|---:|---:|---|
| 1 | `appsscript.json` | `C:\Users\user\Documents\CODE-TO-KNOW\gas\appsscript.json` | 14 | 315 | `5E79919E8767493B...` |
| 2 | `Main.gs` | `C:\Users\user\Documents\CODE-TO-KNOW\gas\Main.gs` | 104 | 3307 | `63542088E4558C02...` |
| 3 | `Security.gs` | `C:\Users\user\Documents\CODE-TO-KNOW\gas\Security.gs` | 779 | 23141 | `446CF7D9E6E9CF54...` |
| 4 | `Templates.gs` | `C:\Users\user\Documents\CODE-TO-KNOW\gas\Templates.gs` | 450 | 18747 | `445D9FE50F862708...` |
| 5 | `Mailer.gs` | `C:\Users\user\Documents\CODE-TO-KNOW\gas\Mailer.gs` | 169 | 5102 | `BE6EF823775A0633...` |

### 安全驗證鏈與跨檔依賴關係確認

1. **驗證順序（嚴格先於 Replay Cache 寫入，避免無效請求消耗 nonce）：**
   `Body/JSON/Version` → `CTK_ENV Fail-Closed` → `Environment Match` → `Timestamp ±300s` → `Replay Fields & Signature Format` → **`HMAC-SHA256`** → **`Fail-Closed 指定寄件帳號驗證`** → **`Action 白名單`** → **`Template 白名單 + Recipient + Staging 非空白名單 Fail-Closed + Origin (阻擋 Production Origin) + actionPath 預檢`** → **`LockService + CacheService (putAll + 讀後驗證 Fail-Closed) Replay Protection`** → `MailApp.sendEmail()`。
2. **最小化 OAuth Scopes（`appsscript.json`）：** 僅請求 `https://www.googleapis.com/auth/script.send_mail` 與 `https://www.googleapis.com/auth/userinfo.email`。
3. **零硬編碼密鑰／零空白樣板：** 5 個檔案均不含任何硬編碼 Secret 或殘留 `myFunction()`。

---

## 二、人工匯入前置步驟（須由帳號擁有者親自操作）

1. **確認登入帳號：** 建議以無痕視窗或獨立 Chrome 設定檔，**僅登入 `codetoknow.notification@gmail.com`**，切勿使用其他個人 Gmail。
2. **開啟指定 GAS 入口：** https://script.google.com/u/0/home/projects/create?parent=1Y2wIwsAfYlk-5dQgAm-q5zkMmiHkWNesA6yJZa9z9do （若指定資料夾內已有先前建立的郵件專案，請直接更新原專案勿重複新建）。
3. **命名專案：** `CODE TO KNOW - Email Notification`。
4. **開啟資訊清單顯示：** 點選左側「**專案設定（齒輪圖示）**」→ 勾選「**在編輯器中顯示 `appsscript.json` 資訊清單檔案**」。
5. **依序手動複製貼上下列 5 個檔案**（每貼完一檔請確認已清除編輯器預設產生的 `function myFunction() {}`，最後按 `Ctrl + S` 全部儲存）。

---

## 檔案 1｜`appsscript.json`（需要人工複製貼上）

- **本機對應路徑：** `C:\Users\user\Documents\CODE-TO-KNOW\gas\appsscript.json`
- **檔案規格：** `14` 行 ／ `315` bytes ／ 完整 SHA-256：`5E79919E8767493BC93404983BC880CA349C161FA31162998B77BFA7AF9D7AA0`
- **GAS 編輯器建立方式：** 先開啟左側「專案設定（齒輪圖示）」→ 勾選「在編輯器中顯示 `appsscript.json` 資訊清單檔案」→ 回到編輯器點開 `appsscript.json` → 全選（`Ctrl+A`）刪除原本內容後貼上。
- **提供符號：** Manifest 設定（`timeZone: Asia/Taipei`、`runtimeVersion: V8`、`oauthScopes: script.send_mail + userinfo.email`、`webapp: USER_DEPLOYING / ANYONE_ANONYMOUS`）
- **跨檔依賴：** 無（Apps Script 專案根設定檔）
- **首尾行核對錨點：** 首行 `{` ／ 末行 `}`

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
- **檔案規格：** `104` 行 ／ `3307` bytes ／ 完整 SHA-256：`63542088E4558C0213675A4320075F6E8E1219180FBCD181D32E95713D847CAB`
- **GAS 編輯器建立方式：** 將 GAS 編輯器預設的 `Code.gs` 重新命名為 `Main.gs`（或新增 `Main` 指令碼並刪除空白 `Code.gs`），全選清除原本的 `myFunction()` 後貼上。
- **提供符號：** `createJsonResponse`, `doGet`, `doPost`（含 `health` 與 `send` 兩條已驗簽路由）
- **跨檔依賴：** 呼叫 `Security.gs`（`validateRequest`, `validateAllowedOrigin`, `CTK_GAS_PROJECT_NAME`, `CTK_GAS_PROJECT_DESCRIPTION`）與 `Mailer.gs`（`getSafeRemainingQuota`, `sendNotification`, `handleRetry`）
- **首尾行核對錨點：** 首行 `/**` ／ 末行 `}`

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
```

> **[人工複製貼上區終點 — `Main.gs`]**

---

## 檔案 3｜`Security.gs`（需要人工複製貼上）

- **本機對應路徑：** `C:\Users\user\Documents\CODE-TO-KNOW\gas\Security.gs`
- **檔案規格：** `779` 行 ／ `23141` bytes ／ 完整 SHA-256：`446CF7D9E6E9CF54FD755D1E0C6AA409DE712E1F56075F16B1D262A3DA5B3AE2`
- **GAS 編輯器建立方式：** 點擊編輯器左側「檔案」旁的 `＋ → 指令碼`，命名為 `Security`（系統自動加上 `.gs`），清除預設 `myFunction()` 後貼上。
- **提供符號：** `isValidGasEnvironment`, `loadGasRuntimeConfig`, `getEffectiveSenderEmail`, `validateEffectiveSenderAccount`, `validateAllowedOrigin`, `validateRecipient`, `readReplayCacheKeys`, `checkAndRecordReplay`, `verifyHmacSignature`, `validateRequest`, `canonicalizeJson`, `sha256Hex`, `hmacSha256Hex`, `constantTimeEqual`, `maskEmailForLog`
- **跨檔依賴：** 呼叫 `Templates.gs`（`isAllowedGasTemplateCode`, `validateTemplateActionPath`）與 GAS 內建 `PropertiesService`, `LockService`, `CacheService`, `Utilities`, `Session`
- **首尾行核對錨點：** 首行 `/**` ／ 末行 `}`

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
```

> **[人工複製貼上區終點 — `Security.gs`]**

---

## 檔案 4｜`Templates.gs`（需要人工複製貼上）

- **本機對應路徑：** `C:\Users\user\Documents\CODE-TO-KNOW\gas\Templates.gs`
- **檔案規格：** `450` 行 ／ `18747` bytes ／ 完整 SHA-256：`445D9FE50F862708BAF9A1F812717FCE9694E405ACC547F2FCFEE2046DE2EB8E`
- **GAS 編輯器建立方式：** 點擊編輯器左側「檔案」旁的 `＋ → 指令碼`，命名為 `Templates`，清除預設 `myFunction()` 後貼上。
- **提供符號：** `CTK_ALLOWED_TEMPLATES`, `isAllowedGasTemplateCode`, `escapeHtml`, `sanitizeHeader`, `buildSafeActionUrl`, `validateTemplateActionPath`, `wrapBrandHtmlLayout`, `buildEmailTemplate`
- **跨檔依賴：** 獨立無外部檔案依賴；鎖定 8 種官方白名單樣板與 `CTK_ALLOWED_ORIGIN` 相對路徑
- **首尾行核對錨點：** 首行 `/**` ／ 末行 `}`

> **[人工複製貼上區起點] 請完整複製以下程式碼區塊，並覆蓋 GAS 編輯器中 `Templates.gs` 的全部內容：**

```javascript
/**
 * CTK-EMAIL-01｜CODE TO KNOW Google Apps Script Mail Relay — Template Engine
 *
 * Security invariants:
 * - Strictly allowlists 11 official template codes; NEVER accepts arbitrary raw HTML from callers.
 * - Escapes all dynamic text variables against HTML/XSS injection.
 * - Strips CRLF characters from headers/subjects to prevent header injection.
 * - Locks every CTA link strictly to CTK_ALLOWED_ORIGIN + validated relative actionPath.
 */

var CTK_ALLOWED_TEMPLATES = {
  VERIFICATION_CODE: {
    mandatory: true,
    defaultSubject: '[碼上學 CODE TO KNOW] 您的安全驗證碼通知',
  },
  VERIFY_EMAIL: {
    mandatory: true,
    defaultSubject: '[碼上學 CODE TO KNOW] 請驗證您的電子郵件地址',
  },
  PASSWORD_RESET: {
    mandatory: true,
    defaultSubject: '[碼上學 CODE TO KNOW] 密碼重設要求通知',
  },
  PASSWORD_RESET_SUCCESS: {
    mandatory: true,
    defaultSubject: '[碼上學 CODE TO KNOW] 密碼已成功更新通知',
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
  ADMIN_NOTIFICATION: {
    mandatory: true,
    defaultSubject: '[碼上學 CODE TO KNOW] 管理員系統通知',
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
 * Rejects javascript:, data:, http://, https://external.evil, backslashes, and control chars.
 */
function buildSafeActionUrl(allowedOrigin, rawPath) {
  var origin = String(allowedOrigin || '').trim().replace(/\/+$/, '');
  if (!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(origin)) {
    return null;
  }
  if (rawPath === undefined || rawPath === null || rawPath === '') {
    return origin + '/';
  }
  if (typeof rawPath !== 'string') {
    return null;
  }
  var trimmed = rawPath.trim();
  if (
    trimmed.length === 0 ||
    trimmed.charAt(0) !== '/' ||
    trimmed.indexOf('//') === 0 ||
    trimmed.indexOf('\\') !== -1 ||
    /[\r\n\s\x00-\x1f\x7f]/.test(trimmed)
  ) {
    return null;
  }
  return origin + trimmed;
}

/**
 * Pre-validates template actionPath BEFORE Replay Cache writes so malicious or missing
 * actionPath requests fail closed without consuming jobId/nonce replay slots.
 */
function validateTemplateActionPath(templateCode, variables, allowedOrigin) {
  if (!isAllowedGasTemplateCode(templateCode)) {
    return {
      ok: false,
      status: 'FAILED',
      errorCode: 'INVALID_TEMPLATE',
      retryable: false,
      message: 'Template code is not in allowlist.',
    };
  }

  var vars = variables && typeof variables === 'object' ? variables : {};
  var requiresActionPath = templateCode === 'VERIFY_EMAIL' || templateCode === 'PASSWORD_RESET';
  var hasActionPath = vars.actionPath !== undefined && vars.actionPath !== null && vars.actionPath !== '';

  if (requiresActionPath) {
    if (!hasActionPath || typeof vars.actionPath !== 'string') {
      return {
        ok: false,
        status: 'FAILED',
        errorCode: 'INVALID_ACTION_PATH',
        retryable: false,
        message: 'Template requires a valid relative actionPath.',
      };
    }
    if (!buildSafeActionUrl(allowedOrigin, vars.actionPath)) {
      return {
        ok: false,
        status: 'FAILED',
        errorCode: 'INVALID_ACTION_PATH',
        retryable: false,
        message: 'Template actionPath failed origin-lock safety validation.',
      };
    }
    return { ok: true };
  }

  if (hasActionPath) {
    if (typeof vars.actionPath !== 'string' || !buildSafeActionUrl(allowedOrigin, vars.actionPath)) {
      return {
        ok: false,
        status: 'FAILED',
        errorCode: 'INVALID_ACTION_PATH',
        retryable: false,
        message: 'Optional template actionPath failed origin-lock safety validation.',
      };
    }
  }

  return { ok: true };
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
    case 'VERIFICATION_CODE': {
      var codeStr = escapeHtml(String(vars.verificationCode || '').trim());
      var mins = Math.max(1, Math.round(Number(vars.expiresMinutes || 15)));
      var purposeLabel = escapeHtml(vars.purposeLabel || '帳號安全驗證');
      title = '安全驗證碼通知';
      ctaLabel = '前往碼上學平台';
      ctaUrl = buildSafeActionUrl(allowedOrigin, '/') || allowedOrigin;
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>您正在進行 <strong>' + purposeLabel + '</strong>，請於 <strong>' + mins +
        ' 分鐘</strong> 內輸入以下一次性驗證碼：</p>' +
        '<div style="margin:20px 0;padding:16px;text-align:center;background-color:#F5F2EA;border:1px dashed #BDA77E;border-radius:10px;font-size:28px;font-weight:800;letter-spacing:6px;color:#26343D;">' +
        codeStr + '</div>' +
        '<p style="font-size:13px;color:#64748B;">此驗證碼僅供單次使用；若非本人操作，請直接忽略此信件。</p>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        '您正在進行 ' + String(vars.purposeLabel || '帳號安全驗證') +
        '，驗證碼為：' + String(vars.verificationCode || '').trim() +
        '（' + mins + ' 分鐘內有效）。';
      break;
    }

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

    case 'PASSWORD_RESET_SUCCESS': {
      var resetSuccessPath = vars.actionPath ? vars.actionPath : '/#hero';
      var resetSuccessUrl = buildSafeActionUrl(allowedOrigin, resetSuccessPath);
      if (!resetSuccessUrl) {
        throw new Error('INVALID_ACTION_PATH');
      }
      title = '密碼已成功更新';
      ctaLabel = '前往碼上學平台';
      ctaUrl = resetSuccessUrl;
      bodyHtml =
        '<p>親愛的 ' + displayName + ' 您好：</p>' +
        '<p>您的密碼已完成更新，請使用新密碼登入系統。若此操作非您本人執行，請立即聯繫系統管理員。</p>';
      textBody =
        '親愛的 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        '您的 碼上學 CODE TO KNOW 密碼已成功更新。';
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

    case 'ADMIN_NOTIFICATION': {
      var adminPath = vars.actionPath ? vars.actionPath : '/#admin';
      var adminUrl = buildSafeActionUrl(allowedOrigin, adminPath);
      if (!adminUrl) {
        throw new Error('INVALID_ACTION_PATH');
      }
      var adminTitle = escapeHtml(vars.title || '管理員系統通知');
      var adminMessage = escapeHtml(vars.message || vars.summary || '系統有一項待處理的管理員通知。');
      title = adminTitle;
      ctaLabel = '開啟管理後台';
      ctaUrl = adminUrl;
      bodyHtml =
        '<p>管理員 ' + displayName + ' 您好：</p>' +
        '<p>' + adminMessage + '</p>';
      textBody =
        '管理員 ' + String(vars.displayName || '學習者') + ' 您好：\n\n' +
        String(vars.title || '管理員系統通知') + '\n' +
        String(vars.message || vars.summary || '系統有一項待處理的管理員通知。') + '\n';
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
- **GAS 編輯器建立方式：** 點擊編輯器左側「檔案」旁的 `＋ → 指令碼`，命名為 `Mailer`，清除預設 `myFunction()` 後貼上。
- **提供符號：** `getSafeRemainingQuota`, `checkQuotaAllowance`, `recordDeliveryResult`, `handleRetry`, `sendNotification`
- **跨檔依賴：** 呼叫 `Security.gs`（`maskEmailForLog`）、`Templates.gs`（`CTK_ALLOWED_TEMPLATES`, `buildEmailTemplate`）與 GAS 內建 `MailApp`, `Utilities`
- **首尾行核對錨點：** 首行 `/**` ／ 末行 `}`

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

## 三、匯入後檔案完整性檢查清單

1. 左側檔案列表**正好 5 檔**：`appsscript.json`、`Main.gs`、`Security.gs`、`Templates.gs`、`Mailer.gs`（不得殘留空白 `Code.gs`）。
2. 按 `Ctrl + S` 後編輯器無任何語法錯誤。
3. 前往「專案設定 → 指令碼屬性（Script Properties）」設定全部 7 項必填屬性（含 `CTK_ENV=staging`、`CTK_EXPECTED_SENDER_EMAIL=codetoknow.notification@gmail.com`、`CTK_SENDER_NAME=CODE TO KNOW` 與非空 `CTK_TEST_RECIPIENT_ALLOWLIST`），詳見 [`CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md)。
4. 完成 Render Staging API 變數設定（含 `EMAIL_FROM=codetoknow.notification@gmail.com`、`GMAIL_SENDER_NAME=CODE TO KNOW`）後，請執行 `npm --prefix backend run verify:email:predeploy -- --probe-gas`（零真實寄信）驗證 10/10 PASS。
5. 本匯入包 5 支程式碼與本機 `gas/` 目錄之 SHA-256 已於 `2026-12-06` 驗證 **5/5 100% 一致**；遠端 GAS Web App 實際雲端版本仍待人工覆蓋貼入並建立新部署（目前狀態：`UNKNOWN / NEEDS USER ACTION`）。
