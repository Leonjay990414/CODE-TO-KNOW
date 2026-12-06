# CTK-EMAIL-01｜GAS Final Deployment & Security Hardening 交付驗收報告

- **日期：** 2026-12-06
- **目標環境：** CODE TO KNOW Staging（嚴禁觸及 Production）
- **Git 分支：** `develop`（`main` 全面凍結未異動）
- **指定官方寄件帳號（唯一鎖定）：** `codetoknow.notification@gmail.com`
- **統一對外品牌名稱：** `CODE TO KNOW`（`碼上學｜CODE TO KNOW`，無 `CHUANG` 殘留）
- **指定 GAS 專案名稱／部署說明：** `CODE TO KNOW - Email Notification` ／ `CTK-EMAIL-01｜Staging 郵件通知服務`

---

## 一、BATCH 01～07 執行狀態總表

| Batch | 任務範疇 | 狀態 | 摘要說明 |
| :--- | :--- | :---: | :--- |
| **BATCH 01** | 修復安全稽核缺口（9 項全數修補） | **PASS** | 完成明確 `GAS_ENVIRONMENT`（禁推導 `NODE_ENV`）、GAS `CTK_ENV` Fail-Closed、`CacheService` null/異常/部分寫入讀後驗證 Fail-Closed、合法退避重試獨立 `attemptJobId`、Staging 雙端空白白名單 Fail-Closed、Staging 阻擋 Production Origin、`actionPath` 寫入 Replay Cache 前預檢、`auth.service.ts` 與舊版 `email.service.ts` 降級路徑阻斷、錯誤分類與 `retryable` 行為全面一致化。 |
| **BATCH 02** | 完整自動化安全與跨端整合測試 | **PASS** | 擴充 Fail-Closed 寄件身分與白名單測試至 [ctk-email-01-final-hardening.test.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-email-01-final-hardening.test.ts)（13 項全過），7 個郵件測試檔 **71/71 PASS**，全套後端離線測試 **49 個測試檔、589 項全數通過（0 失敗）**，前／後端編譯皆零錯誤。 |
| **BATCH 03** | GAS 最終匯入套件同步 | **PASS** | 更新正式 `gas/` 五檔（`appsscript.json`、`Main.gs`、`Security.gs`、`Templates.gs`、`Mailer.gs`）並自動重新產生 SHA-256 100% 同步的 [CTK_EMAIL_01_GAS_IMPORT_PACKAGE.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_GAS_IMPORT_PACKAGE.md) 與 [CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md)。 |
| **BATCH 04** | Staging 環境設定盤點與範本對齊 | **PASS** | 完整對齊 Render Staging API（含必填 `GAS_ENVIRONMENT=staging` 與非空 `EMAIL_TEST_RECIPIENT_ALLOWLIST`）、GAS Script Properties（7 項必填＋1 項輪替選填）與 [backend/.env.example](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/.env.example)。 |
| **BATCH 05** | 部署前可重複自動檢查與 `EMAIL_FROM` 修復 | **PARTIAL（本機 FAIL 已歸零，剩 4 項雲端人工操作）** | 已修正本機 `backend/.env` `EMAIL_FROM` 並強化 `env.ts`、`email.provider.ts`、`verify-ctk-email-predeploy.ts` Fail-Closed 驗證；執行 `npm --prefix backend run verify:email:predeploy` 結果已提升為 **PASS=6 \| FAIL=0 \| NEEDS USER ACTION=4**（#07 指定帳號與品牌鎖定已正式轉為 **PASS**）。 |
| **BATCH 06** | GAS Web App 雲端部署與真實串接寄信 | **BLOCKED（NEEDS USER ACTION）** | 依最高執行限制，Google 帳號授權、Script Properties 填入、GAS Web App 部署、Render Staging Secret 設定與白名單實信驗證須由使用者親自操作授權，不可由 AI 越權執行。 |
| **BATCH 07** | 最終驗收、Staging Smoke Test 與 Git `develop` 同步 | **PASS（程式碼與自動化驗收完成）** | 全套離線測試 576/576 PASS、Render Staging 唯讀煙霧驗收 7/7 PASS、文件與匯入套件同步並提交至 `develop`（不推送 `main`、不部署 Production）。 |

---

## 二、BATCH 01 安全修補變更清單

1. **明確 `GAS_ENVIRONMENT`（禁止由 `NODE_ENV` 推導）**
   - [backend/src/config/env.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts)：新增 `GAS_ENVIRONMENT` schema 與啟動 Fail-Closed 檢核（`EMAIL_PROVIDER=gas` 必須明填 `GAS_ENVIRONMENT`；Staging DB 上下文禁止設為非 `staging`；Staging 必填有效白名單並阻擋 Production Origin）。
   - [backend/src/services/gas-email.provider.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/gas-email.provider.ts)：`environment` 改為必填且驗證白名單值，移除預設 `'staging'`。
   - [backend/src/services/email.provider.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/email.provider.ts)：缺漏 `GAS_ENVIRONMENT` 或與 Staging 衝突時 Fail-Closed 回傳 `DisabledEmailProvider`。
2. **GAS `CTK_ENV` 缺失或無效時 Fail-Closed**
   - [gas/Security.gs](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Security.gs)：移除 `CTK_ENV` 預設 `'staging'`，僅允許 `staging` / `production`，缺失或無效回傳 `INVALID_CTK_ENV`（`retryable: false`）。
3. **`CacheService` 異常、`null`、部分寫入處理（Fail-Closed）**
   - [gas/Security.gs](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Security.gs)：在 `LockService` 保護內檢查 `CacheService` 及 `ScriptCache` 非空，優先使用 `putAll` 降低部分寫入風險並執行**讀後驗證**；凡 `null`、例外或讀後鍵值不完整皆回傳 `REPLAY_CACHE_UNAVAILABLE`／`REPLAY_CACHE_ERROR`／`REPLAY_CACHE_WRITE_FAILED`（`status: 'RETRY_SCHEDULED'`, `retryable: true`）且絕不寄信，並於 `finally` 釋放鎖。
4. **合法退避重試使用獨立 `attemptJobId`**
   - [backend/src/services/persistent-email.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/persistent-email.service.ts)：新增 `buildAttemptJobId(baseJobId, attemptNumber)`（格式 `<uuid>:a<N>`），確保合法退避重試（attempt 2/3）具備獨立 `attemptJobId` 與新 `nonce`，同時原請求重送仍被 `REPLAY_DETECTED` 阻擋。
5. **Staging 雙端收件白名單空白時 Fail-Closed**
   - [gas/Security.gs](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Security.gs) 與 [backend/src/services/persistent-email.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/persistent-email.service.ts)：Staging 環境下若白名單為空，雙端分別以 `STAGING_ALLOWLIST_REQUIRED` 全面阻斷寄信（含管理員測試寄信端點）。
6. **Staging 明確阻擋 Production Origin**
   - [gas/Security.gs](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Security.gs)（`validateAllowedOrigin`）與 [backend/src/config/env.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts)：`staging` 下阻擋 `code-to-know-web.onrender.com`、`code-to-know-api.onrender.com`、`codetoknow.tw`、`www.codetoknow.tw`（回傳 `PRODUCTION_ORIGIN_BLOCKED_IN_STAGING`）。
7. **`actionPath` 於 Replay Cache 寫入前完成驗證**
   - [gas/Templates.gs](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Templates.gs) 新增 `validateTemplateActionPath` 並強化 `buildSafeActionUrl`（阻擋反斜線與控制字元）；[gas/Security.gs](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Security.gs) 於呼叫 `checkAndRecordReplay()` 前完成 `actionPath` 檢查。
8. **封鎖 `auth.service.ts` 與舊版 `emailService` 降級繞過路徑**
   - [backend/src/modules/auth/auth.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/auth/auth.service.ts)：移除全部 3 處舊版 `emailService` 降級呼叫。
   - [backend/src/services/email.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/email.service.ts)：於舊版服務四個發信方法硬性阻斷 `GasEmailProvider` 與 `GmailOAuthEmailProvider`（`LEGACY_EMAIL_SERVICE_BLOCKED`）。
9. **錯誤分類與 `retryable` 一致化**
   - GAS 所有驗證拒絕回傳皆明填 `status`、`errorCode`、`retryable`；[backend/src/services/gas-email.provider.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/gas-email.provider.ts) 以明確集合對齊所有永久性／簽章／配額／暫時性錯誤碼。

---

## 三、正式 GAS 檔案 SHA-256 校驗紀錄（BATCH 03）

| 檔案 | 行數 | 位元組 | SHA-256（前 16 碼） |
|---|---:|---:|---|
| `gas/appsscript.json` | 14 | 315 | `5E79919E8767493B...` |
| `gas/Main.gs` | 104 | 3,307 | `63542088E4558C02...` |
| `gas/Security.gs` | 779 | 23,141 | `446CF7D9E6E9CF54...` |
| `gas/Templates.gs` | 378 | 15,277 | `CCDAB8D62FC0C8A6...` |
| `gas/Mailer.gs` | 169 | 5,102 | `BE6EF823775A0633...` |

---

## 四、自動化測試與 Staging 驗證結果

- **TypeScript 編譯（`npm --prefix backend run build`）：** PASS（0 錯誤）
- **Frontend 建置（`npm --prefix frontend run build`）：** PASS（0 錯誤）
- **後端完整離線測試（`npm --prefix backend run test:offline`）：** **49 個測試檔、589 項通過、0 失敗**
  - 其中 CTK-EMAIL-01 相關 7 個安全／佇列／OAuth／Migration／API／服務測試檔：**71 項通過、0 失敗**
- **Staging 唯讀煙霧驗收（`npm --prefix backend run verify:staging:smoke`）：** **7/7 PASS**
  - `SMK-01` Production 隔離守衛：PASS
  - `SMK-02` `https://code-to-know-staging-api.onrender.com/api/health` + Staging Supabase：HTTP 200、`status=healthy`、`db=connected`（目前 Render 線上尚待重新部署至最新 `develop`）
  - `SMK-03` CORS 精確白名單：PASS
  - `SMK-04` CSRF Cookie 屬性：PASS
  - `SMK-05` 缺 CSRF 阻斷（HTTP 403）：PASS
  - `SMK-06` Staging Web 首頁／SPA／零密鑰洩漏：PASS
  - `SMK-07` Production Web（`code-to-know-web.onrender.com`）零影響確認：HTTP 200
- **部署前自動檢查（`npm --prefix backend run verify:email:predeploy -- --skip-tests --probe-gas`）：** **PASS=6 | FAIL=0 | NEEDS USER ACTION=4**（所有本機／程式碼／`EMAIL_FROM`／品牌／GAS 5 檔一致性／Production 隔離項目全數 **PASS**；其餘 4 項雲端 Staging 環境變數、HMAC Secret、測試白名單與 GAS Web App URL 待人工設定後即可執行 Live `--probe-gas`）。

---

## 五、尚需使用者集中手動完成的操作（BATCH 06）

> 請全程於您本機 PowerShell、Google Apps Script 編輯器與 Render Dashboard 操作，**切勿將任何密鑰或 GAS URL 貼到聊天對話中**。詳細逐步驟指引請參閱 [CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md) 與 [CTK_EMAIL_01_GAS_IMPORT_PACKAGE.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_GAS_IMPORT_PACKAGE.md)。

1. **Google 帳號與 Gmail 品牌檢查**：登入 `codetoknow.notification@gmail.com` 確認 Google 帳號與 Gmail 寄件名稱皆為 `CODE TO KNOW`（非 `CHUANG`）。
2. **匯入最新 5 檔 GAS 原始碼**：於既有指定 GAS 專案（`CODE TO KNOW - Email Notification`）覆蓋貼上 `appsscript.json`、`Main.gs`、`Security.gs`、`Templates.gs`、`Mailer.gs` 並儲存。
3. **本機產生 64 字元 HMAC 密鑰並填入 GAS Script Properties（7 項必填）**：
   - `CTK_ENV=staging`
   - `CTK_GAS_HMAC_SECRET=<64字元hex>`
   - `CTK_ALLOWED_ORIGIN=https://code-to-know-staging-web.onrender.com`
   - `CTK_SENDER_NAME=CODE TO KNOW`
   - `CTK_EXPECTED_SENDER_EMAIL=codetoknow.notification@gmail.com`
   - `CTK_MANDATORY_RESERVE=15`
   - `CTK_TEST_RECIPIENT_ALLOWLIST=<您的白名單測試信箱>`（不可留空）
4. **OAuth 授權與 GAS Web App 部署**：執行 `getSafeRemainingQuota` 完成最小權限授權（`script.send_mail`、`userinfo.email`）→ 部署為 Web App（`Execute as: Me`、`Access: Anyone`、`Description: CTK-EMAIL-01｜Staging 郵件通知服務`）→ 複製 Web App URL。
5. **設定 Render Staging API（`code-to-know-staging-api`）環境變數並重新部署**：
   - `EMAIL_PROVIDER=gas`、`GAS_ENVIRONMENT=staging`、`GAS_WEBHOOK_URL=<步驟4網址>`、`GAS_HMAC_SECRET=<同步驟3密鑰>`、`EMAIL_FROM=codetoknow.notification@gmail.com`、`EMAIL_APP_BASE_URL=https://code-to-know-staging-web.onrender.com`、`EMAIL_TEST_RECIPIENT_ALLOWLIST=<同步驟3白名單>`、`EMAIL_DAILY_SOFT_LIMIT=85`、`EMAIL_MANDATORY_RESERVE=15`、`GAS_REQUEST_TIMEOUT_MS=12000`。
   - （同步建議將本機未入版控的 `backend/.env` 中 `EMAIL_FROM` 更新為 `codetoknow.notification@gmail.com`。）
6. **部署後最終驗收（需您授權後執行）**：
   - 執行 `cd backend; npm run verify:email:predeploy -- --probe-gas`（透過暫時本機環境變數，確認 10/10 PASS＋簽章健康探測成功、零寄信）。
   - 於 Staging Admin 面板點擊「探測郵件閘道健康狀態」確認 `gasHealth.ok=true`、`senderAccountVerified=true`、`remainingDailyQuota`。
   - 先測非白名單信箱確認攔截（`403`），再對白名單測試信箱寄出 1 封受控測試信確認收件與 `EmailDeliveryLog` 紀錄。

---

## 六、Production 隔離確認與正式啟用判定

- **Production 隔離確認：** PASS（僅作業於 `develop`；`main` 未修改未推送；未連接 Production Supabase `ypibmyfxfhsyfdwxprpi`；未部署 Production Render；Staging 雙端明確阻擋 Production Origin；前端零密鑰外洩）。
- **最終是否允許正式啟用 Staging 郵件服務：** **有條件允許（CONDITIONAL GO）**——全部本機已知安全缺口（BATCH 01 + `EMAIL_FROM`/`GMAIL_SENDER_NAME`/`GAS_EXPECTED_SENDER_EMAIL` Fail-Closed 修復）、589 項自動化測試、GAS 匯入套件（5/5 SHA-256 一致）與部署前本機自動檢查（FAIL=0）皆已通過；**待使用者完成上方雲端授權／設定、Staging DB Migration 與 Render Staging 重新部署，並取得 `--probe-gas` 10/10 PASS 與白名單實信驗收通過後，即可正式啟用 Staging 郵件服務（完整狀態請見 [`CTK_EMAIL_01_FINAL_VERIFICATION_REPORT_2026-12-06.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_FINAL_VERIFICATION_REPORT_2026-12-06.md)）。**
