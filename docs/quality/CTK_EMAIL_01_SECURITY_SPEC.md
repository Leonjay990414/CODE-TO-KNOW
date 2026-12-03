# CTK-EMAIL-01｜平台郵件通知與 Google Apps Script 整合系統 — 安全規格書

- **專案代號：** `CTK-EMAIL-01`
- **適用範圍：** Render Staging API（`code-to-know-staging-api`）↔ Google Apps Script Web App ↔ 專用 Gmail，以及 Supabase Staging 郵件資料表與前後端通知 API。
- **核心原則：** 零信任呼叫驗證、零明文機密落盤或入版控、前端零直連 GAS、最小權限、防重放／防注入／防配額耗盡。

---

## 一、威脅模型與防禦對照矩陣

| 威脅編號 | 威脅情境 | 風險等級 | 強制防禦措施 |
|---|---|---|---|
| **THR-01** | 未授權外部呼叫者直接 POST 已知的 GAS Web App URL 濫寄垃圾信或釣魚信 | **Critical** | 所有請求必須檢附 **HMAC-SHA256 簽章** + `timestamp` + `jobId` + `nonce`，GAS 端使用 `Script Properties` 內儲存之高熵 Secret 執行常數時間比對（Constant-Time Comparison）；驗簽失敗立即回傳 `401/403` 等效拒絕 JSON 且**不執行寄信** |
| **THR-02** | 攔截合法請求後於稍後重放（Replay Attack）造成郵件轟炸 | **High** | 1. 時間窗驗證：`Math.abs(nowMs - timestamp) <= 300_000`（±5 分鐘）。<br>2. GAS 端使用 `CacheService.getScriptCache()` 記錄 `replay:{jobId}` 與 `nonce:{nonce}`，存活期 `900` 秒（15 分鐘），重複出現直接拒絕並回傳 `REPLAY_DETECTED`。<br>3. 後端資料庫 `EmailNotification.dedupeKey @unique` 與 `EmailQueue.jobId @unique` 雙層冪等防護 |
| **THR-03** | 前端程式碼洩漏 GAS URL 或 Secret，導致瀏覽器端可繞過後端直連 GAS | **Critical** | 前端專案嚴禁出現任何 `VITE_GAS_*` 環境變數、GAS URL 或 Secret；所有觸發一律經由 Render Staging API（Session + CSRF + RBAC）後，由後端伺服器對伺服器呼叫 GAS |
| **THR-04** | HTML / XSS / Header CRLF 注入，偽造郵件內容或釣魚連結 | **High** | 1. GAS 端**禁止接收並直接寄送任意未受控 HTML 原始碼**；僅接受白名單 `templateCode` 與結構化純文字變數（`variables`）。<br>2. 後端與 GAS 端雙重執行 `escapeHtml()`、`sanitizeHeader()`（剔除 `\r`/`\n`）與 `sanitizeUrl()`（連結域名嚴格限制為設定的 `CTK_ALLOWED_ORIGIN`，例如 Staging Web Origin，阻斷 `javascript:`、`data:` 與任意外部釣魚域名） |
| **THR-05** | 惡意輸入大批收件人、CC/BCC 注入或無效信箱格式 | **High** | 1. 單次 GAS 請求僅允許 **1 位收件人**（`to` 為單一字串，禁止逗號、分號、`cc`、`bcc`）。<br>2. 嚴格 RFC 簡化格式檢查 + 長度上限（≤ 254 字元）+ 禁止控制字元。<br>3. Staging 環境支援選配 `CTK_TEST_RECIPIENT_ALLOWLIST`（測試收件白名單模式）避免誤寄非測試信箱 |
| **THR-06** | 批次公告或異常重試耗盡免費 Gmail 每日 100 封配額，導致驗證信與密碼重設信無法寄出 | **High** | 雙端配額保留防線：後端與 GAS 皆依 `MailApp.getRemainingDailyQuota()` 判斷；當剩餘配額 `<= CTK_MANDATORY_RESERVE`（預設 `15`）時，GAS 僅放行 `isMandatory=true`（`VERIFY_EMAIL`、`PASSWORD_RESET`、`SECURITY_ALERT`、`TEACHER_*`），其餘選配類別回傳 `QUOTA_RESERVED_DEFERRED` 由後端延後重試 |
| **THR-07** | 資料庫外洩導致一次性驗證 Token 或密碼重設連結被竊取 | **Critical** | `EmailVerificationToken` / `PasswordResetToken` 僅存 SHA-256 Hash；`EmailNotification.payloadJson` **嚴禁存放明文 Token、密碼或完整驗證 URL**；`EmailDeliveryLog.errorMessage` 強制經過脫敏與 500 字截斷 |
| **THR-08** | 跨帳號查詢他人郵件通知紀錄或竄改他人偏好設定（IDOR / 越權） | **High** | 使用者端 `/api/notifications/*` 一律從 DB-backed Session 取出 `req.user.id` 作為唯一查詢／更新主鍵，並套用 `rejectForgedOwnerFields`；管理端 `/api/admin/email/*` 嚴格檢查 `requireRoles('ADMIN')` |
| **THR-09** | 寄送稽核紀錄遭竄改或刪除 | **High** | `EmailDeliveryLog` 套用與 `AuditLog` 同等級之 **雙重 Append-Only**（Table ACL `REVOKE UPDATE, DELETE, TRUNCATE` + RLS 僅允許 `SELECT`/`INSERT`），並於 `AuditLog` 同步記錄管理員測試寄信與重試操作 |

---

## 二、後端 ↔ GAS 請求簽章協定規格（v1）

### 1. 為什麼簽章放於 JSON Body 而非僅依賴自訂 HTTP Header？

Google Apps Script Web App 的 `doPost(e)` 事件物件僅暴露 `e.postData.contents` 與 `e.parameter`，**不提供完整的原始自訂 HTTP Request Headers**（且 Apps Script 會經過 Google 302 Redirect）。因此簽章與防重放中繼資料必須透過 HTTPS 加密通道內的結構化 JSON Body 傳遞。

### 2. 標準請求格式（HTTPS POST, `Content-Type: application/json; charset=utf-8`）

```json
{
  "version": "v1",
  "environment": "staging",
  "timestamp": 1796295600000,
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "nonce": "a9f8e7d6c5b4a3210987654321fedcba",
  "payload": {
    "to": "student@example.com",
    "templateCode": "VERIFY_EMAIL",
    "isMandatory": true,
    "category": "EMAIL_VERIFICATION",
    "variables": {
      "displayName": "王小明",
      "actionPath": "/verify-email?token=...",
      "expiresMinutes": 1440
    }
  },
  "signature": "<hex-hmac-sha256>"
}
```

> [!IMPORTANT]
> 注意上例中的 `actionPath`：GAS 端會將 `CTK_ALLOWED_ORIGIN`（存於 Script Properties，例如 `https://code-to-know-staging-web.onrender.com`）與經格式驗證的相對路徑拼接，**絕不接受外部傳入任意完整外部網址（防止開放重導向／釣魚連結注入）**！

### 3. Canonical Signing String 計算公式

1. 序列化 `payload` 為鍵名排序後的標準化 JSON 字串（Canonical JSON），計算其 SHA-256 小寫十六進位雜湊值：`payloadHash`。
2. 組合簽章原文：
   ```text
   v1|{environment}|{timestamp}|{jobId}|{nonce}|{payloadHash}
   ```
3. 以 `GAS_HMAC_SECRET`（至少 32 bytes / 64 位十六進位高熵亂數，後端環境變數與 GAS Script Properties 完全一致）計算：
   ```text
   signature = hex(HMAC-SHA256(key = GAS_HMAC_SECRET, message = canonicalString))
   ```
4. GAS 端使用 `Utilities.computeHmacSha256Signature(canonicalString, secret, Utilities.Charset.UTF_8)` 計算預期簽章，並以**固定長度常數時間逐字元 XOR 比對**（Constant-Time Compare），防範時序攻擊（Timing Attack）。

### 4. 標準回應格式（GAS → 後端）

GAS Web App 一律回傳 `ContentService.MimeType.JSON`（不回傳任何堆疊追蹤、內部腳本路徑或 Secret）：

- **成功受理：**
  ```json
  {
    "ok": true,
    "status": "ACCEPTED_BY_GAS",
    "jobId": "550e8400-e29b-41d4-a716-446655440000",
    "executionId": "gas_20261203_9f8a7b6c",
    "remainingDailyQuota": 94,
    "processedAt": "2026-12-03T11:30:00.000Z"
  }
  ```
- **拒絕或錯誤（標準化錯誤碼）：**
  ```json
  {
    "ok": false,
    "status": "REJECTED_SIGNATURE",
    "errorCode": "INVALID_SIGNATURE",
    "retryable": false,
    "remainingDailyQuota": null
  }
  ```

標準錯誤碼與重試策略對照：

| `errorCode` | 意義 | `retryable` | 後端行為 |
|---|---|---|---|
| `INVALID_SIGNATURE` | 簽章不符或格式錯誤 | `false` | 立即標記 `FAILED`，寫入 `EmailDeliveryLog`（`REJECTED_SIGNATURE`）與 `AuditLog` 告警，不重試 |
| `TIMESTAMP_OUT_OF_WINDOW` | 時間戳記超過 ±300 秒 | `false` | 記錄時鐘偏移警告，不盲目重試 |
| `REPLAY_DETECTED` | `jobId` 或 `nonce` 15 分鐘內重複 | `false` | 視為重複派送，寫入 Log 並維持原狀態不重發 |
| `INVALID_RECIPIENT` / `INVALID_TEMPLATE` | 收件人或樣板不在白名單 | `false` | 立即標記 `FAILED`（不可重試） |
| `QUOTA_RESERVED_DEFERRED` | 剩餘額度觸及必寄保留線，選配通知延後 | `true` | 更新 `EmailQueue.status = RETRYING`，`nextRetryAt` 延後至下一個額度週期（如 +6 小時） |
| `QUOTA_EXCEEDED` | Gmail 每日配額歸零（0） | `true` | 記錄 `QUOTA_EXCEEDED` 告警並延後重試，不回傳假成功 |
| `MAILAPP_TRANSIENT_ERROR` / HTTP 5xx / Timeout | Google 暫時性錯誤或逾時（後端逾時設 12 秒） | `true` | 依指數退避重試（第 1 次 +1 分鐘、第 2 次 +5 分鐘、第 3 次 +15 分鐘；超過 `maxAttempts=3` 轉入 `DEAD_LETTER`） |

---

## 三、金鑰與機密保管規範

1. **禁止入版控：** `.env`、`GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`、專用 Gmail 密碼、備用驗證碼、Google App Password 等**絕對不得**寫入程式碼、測試檔案、設計文件或提交至 Git。
2. **GAS 端保管位置：** 僅存放於 Apps Script 專案設定的 **Script Properties**（`PropertiesService.getScriptProperties()`），絕不硬編碼於 `.gs` 檔案內。
3. **Render Staging API 端保管位置：** 僅存放於 Render Dashboard → `code-to-know-staging-api` → **Environment Variables**（Secret 欄位），絕不寫入 `render.yaml` 明文。
4. **輪換機制（Key Rotation）：** 建議設計支援 `CTK_GAS_HMAC_SECRET` 與選配 `CTK_GAS_HMAC_SECRET_PREVIOUS`，未來輪換金鑰時可達成零停機平滑切換。
5. **嚴禁於對話傳遞機密：** 專案團隊與使用者絕對不得在任何 AI 對話視窗貼上 Gmail 密碼、2FA 驗證碼、GAS Secret 或資料庫連線字串。

---

## 四、實作與安全驗證對應紀錄（2026-12-03 更新）

| 安全控制項 | 實作檔案 | 離線自動化實測狀態 |
|---|---|:---:|
| `v1` Canonical JSON + HMAC-SHA256 簽章與常數時間比對 | [`backend/src/services/gas-signing.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/gas-signing.ts)、[`gas/Security.gs`](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Security.gs) | **PASS**（Node VM 實跑 `gas/*.gs` 跨端互通驗證通過） |
| ±300s 時間窗與 15 分鐘 `CacheService` 防重放 | [`gas/Security.gs`](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Security.gs) | **PASS**（`TIMESTAMP_OUT_OF_WINDOW`、`REPLAY_DETECTED` 驗證通過） |
| 8 種白名單樣板、HTML 跳脫、CRLF 剔除、`CTK_ALLOWED_ORIGIN` 鎖定 | [`gas/Templates.gs`](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Templates.gs) | **PASS**（XSS、Bcc 注入、釣魚外連與非白名單模板全數阻斷） |
| `payloadJson` 零明文 Token／密碼入庫與 `EmailDeliveryLog` 雙重 Append-Only | [`backend/src/services/persistent-email.service.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/persistent-email.service.ts)、[`scripts/database/supabase_staging_least_privilege_rls.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_least_privilege_rls.sql) | **PASS（離線＋靜態）**／雲端 Staging 套用 `NEEDS USER ACTION` |
| 41 模型 IDOR 清單、Session＋CSRF＋RBAC 與前端零 GAS 機密洩漏 | [`backend/src/utils/ownership.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/utils/ownership.ts)、[`backend/src/modules/notifications/`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/notifications/notification.routes.ts)、[`frontend/src/services/api.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts) | **PASS**（全量 43 套件 / 539 項測試與 `frontend/dist` 掃描通過） |
