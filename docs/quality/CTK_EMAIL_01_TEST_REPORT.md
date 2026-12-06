# CTK-EMAIL-01｜平台郵件通知與 Google Apps Script 整合系統 — 測試計畫與實測驗收報告

- **專案代號：** `CTK-EMAIL-01`（WAVE FULL IMPLEMENTATION）
- **更新日期：** `2026-12-03`
- **工作分支：** `develop`（正式分支 `main` `857ebc87`、正式站 `code-to-know-web` HTTP 200 與 Production Supabase `ypibmyfxfhsyfdwxprpi` 全程零異動）
- **實測結論（嚴格誠實揭露，絕不將離線測試誤報為雲端完成）：**
  - **程式碼建置與離線自動化測試：** **`PASS`**（後端 `tsc` Exit `0`、前端 `tsc && vite build` Exit `0`、Prisma `validate` & `generate` Exit `0`、後端全量 **43 套件 / 539 項測試 100% PASS**，含 4 個全新 `CTK-EMAIL-01` 測試套件共 25 項實測）。
  - **雲端 Staging Migration 套用、GAS 雲端部署、Render Staging 服務與受控真實測試信：** **`NEEDS USER ACTION` / `NOT STARTED`**（須由使用者完成外部帳號登入、Migration 確認與環境變數設定後方可執行）。

---

## 一、11 大驗收領域實測狀態矩陣（TASK 05 / 第六階段）

| 編號 | 測試類別 | 離線／靜態自動化實測 | 雲端 Staging 實機狀態 | 實測證據檔案 |
|---|---|---|:---:|---|
| **EM-01** | **資料庫 Schema / Migration / RLS 測試** | **PASS（離線）**：`prisma validate` & `generate` 通過；41 模型 `ownership.ts` 全覆蓋；增量 SQL 零破壞 DDL；RLS 腳本含 `EmailDeliveryLog` 雙重 Append-Only | **NEEDS USER ACTION**（待使用者核准並套用 Staging Migration + RLS SQL） | [`ctk-email-01-migration-rls.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-email-01-migration-rls.test.ts)、[`idor-ownership.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/idor-ownership.test.ts) |
| **EM-02** | **GAS HMAC-SHA256 簽章驗證測試** | **PASS（VM 實碼）**：Node VM 直接載入實際 `gas/*.gs`，驗證 `v1` Canonical JSON + HMAC 驗簽、竄改拒絕（`INVALID_SIGNATURE`）、±300s 過期拒絕（`TIMESTAMP_OUT_OF_WINDOW`） | **NOT STARTED**（待 GAS Web App 部署） | [`ctk-email-01-gas-security.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-email-01-gas-security.test.ts) |
| **EM-03** | **未授權請求攔截與前端隔離測試** | **PASS**：GAS `doGet()` 拒絕 `METHOD_NOT_ALLOWED`；Express 未登入 `401`、缺 CSRF `403`、學生/教師存取管理端 `403`；`frontend/dist` 靜態掃描零 `GAS_*`/`script.google.com` | **NOT STARTED**（待 Render Staging 部署） | [`ctk-email-01-api-routes.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-email-01-api-routes.test.ts)、[`ctk-email-01-migration-rls.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-email-01-migration-rls.test.ts) |
| **EM-04** | **重複請求（防重放與冪等）測試** | **PASS**：GAS `CacheService` 攔截重複 `jobId`/`nonce`（`REPLAY_DETECTED`，僅寄 1 封）；後端 `dedupeKey` 命中不重複呼叫 Provider | **NOT STARTED** | [`ctk-email-01-gas-security.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-email-01-gas-security.test.ts)、[`ctk-email-01-persistent-email.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-email-01-persistent-email.test.ts) |
| **EM-05** | **註冊驗證信與重送冷卻流程測試** | **PASS（離線）**：`POST /api/auth/resend-verification` 實測已驗證 `400 EMAIL_ALREADY_VERIFIED`、60s 冷卻 `429 EMAIL_RESEND_COOLDOWN`、`payloadJson` 零明文 Token | **NOT STARTED**（待真實測試信白名單核准） | [`ctk-email-01-api-routes.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-email-01-api-routes.test.ts)、[`ctk-email-01-persistent-email.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-email-01-persistent-email.test.ts) |
| **EM-06** | **忘記密碼與密碼變更安全通知測試** | **PASS（離線）**：防帳號列舉、單次重設撤銷 Session、`SECURITY_ALERT` 非阻塞掛鉤、既有 `auth-lifecycle` & `user-profile-and-password` 套件全數 PASS | **NOT STARTED** | [`auth-lifecycle.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/auth-lifecycle.test.ts)、[`user-profile-and-password.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/user-profile-and-password.test.ts) |
| **EM-07** | **通知偏好設定、IDOR 防禦與必寄豁免測試** | **PASS**：全域靜音抑制選配公告（`SUPPRESSED`）、必寄 `SECURITY_ALERT` 豁免靜音；Zod `.strict()` 拒絕偽造 `userId`（`400`） | **NOT STARTED** | [`ctk-email-01-persistent-email.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-email-01-persistent-email.test.ts)、[`ctk-email-01-api-routes.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-email-01-api-routes.test.ts) |
| **EM-08** | **郵件佇列重試、退避與永久失敗測試** | **PASS**：模擬 GAS 503 排入 `RETRYING`（+1m/+5m/+15m 指數退避）；`INVALID_SIGNATURE` 記為 `FAILED` 不重試；`EMAIL_VERIFICATION`/`PASSWORD_RESET` 拒絕重複派送舊 Token | **NOT STARTED** | [`ctk-email-01-persistent-email.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-email-01-persistent-email.test.ts) |
| **EM-09** | **HTML / CRLF / 釣魚連結與非白名單模板防禦測試** | **PASS（VM 實碼）**：`<script>` 完整跳脫、Subject `\r\nBcc:` 剔除、`https://evil-phishing.example` 遭 `INVALID_ACTION_PATH` 阻斷、非白名單模板遭 `INVALID_TEMPLATE` 阻斷、多收件人逗號注入遭 `INVALID_RECIPIENT` 阻斷 | **NOT STARTED** | [`ctk-email-01-gas-security.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-email-01-gas-security.test.ts) |
| **EM-10** | **寄送稽核、反幻覺狀態與 Gmail 額度保護測試** | **PASS**：成功僅記 `SENT_TO_GAS` + `ACCEPTED_BY_GAS`；剩餘配額 `<= 15` 時選配通知延後（`QUOTA_RESERVED_DEFERRED` / `QUOTA_EXCEEDED`），必寄安全信仍放行；管理端非白名單測試收件人回 `403` | **NOT STARTED** | [`ctk-email-01-gas-security.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-email-01-gas-security.test.ts)、[`ctk-email-01-persistent-email.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-email-01-persistent-email.test.ts)、[`ctk-email-01-api-routes.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-email-01-api-routes.test.ts) |
| **EM-11** | **Staging 雲端整合、前端建置與 Production 隔離** | **PARTIAL**：前端 `tsc && vite build` 通過（2.43s）；正式站 `https://code-to-know-web.onrender.com` 實測 HTTP 200 未動 | **NEEDS USER ACTION**（2026-12-03 實測 Render Staging API/Web 均為 HTTP 404，待建立部署與真實測試信驗收） | 實時探測紀錄（2026-12-03 20:15） |

---

## 二、2026-12-03 全量實測摘要

| 驗證命令 / 項目 | 結果 | 細節 |
|---|:---:|---|
| `npx prisma validate` & `npx prisma generate`（`NODE_ENV=production`，無 `DIRECT_URL`） | **PASS** | Prisma v7.10.1，307ms，41 模型合法 |
| `npm --prefix backend run build`（`tsc`） | **PASS** | Exit `0`，零型別錯誤 |
| `npm --prefix backend run test:offline` | **PASS** | **43 套件 / 539 項測試 100% PASS**（4.72s，含 4 個全新 `CTK-EMAIL-01` 套件共 25 項） |
| `npm --prefix frontend run build`（`tsc && vite build`） | **PASS** | Exit `0`（2.43s），`frontend/dist` 掃描零 `GAS_WEBHOOK_URL`/`GAS_HMAC_SECRET`/`script.google.com` |
| 雲端實時唯讀探測（2026-12-03 20:15） | **PARTIAL** | Staging API HTTP `404`（未建立）、Staging Web HTTP `404`（未建立）、Production Web HTTP `200`（未動） |
| Phase 5 受控真實測試信（限白名單、≤ 10 封） | **NOT STARTED** | 嚴格等待使用者建立專用 Gmail／GAS、設定白名單並核准後執行 |

---

## 三、2026-12-06 GAS 安全強化實測紀錄（WAVE CTK-EMAIL-01｜BATCH 03）

### 1. 本次安全修正項目
1. **寄件帳號驗證 Fail-Closed（`gas/Security.gs` + `gas/appsscript.json`）：**
   - `validateEffectiveSenderAccount()` 在 `Session.getEffectiveUser().getEmail()` 為空或拋錯時強制拒絕並回傳 `SENDER_ACCOUNT_UNVERIFIABLE`（不再 Fail-Open）。
   - 帳號與指定官方信箱 `codetoknow.notification@gmail.com` 不符（含 Script Property `CTK_EXPECTED_SENDER_EMAIL` 遭竄改）時強制拒絕並回傳 `SENDER_ACCOUNT_MISMATCH`。
   - `gas/appsscript.json` 補齊最小權限 `https://www.googleapis.com/auth/userinfo.email`（搭配既有 `script.send_mail`），確保線上 Web App 執行身分可被正確驗證。
2. **請求驗證順序重排（`gas/Security.gs`）：**
   - `validateRequest()` 嚴格依序執行：`Envelope 結構與時間窗 → HMAC 驗簽 → Fail-Closed 寄件帳號驗證 → Action 與 Send 欄位驗證（樣板／收件人／白名單／Origin） → LockService Replay Protection`。
   - 任何不合法請求（驗簽失敗、帳號不符／不可驗證、非法樣板、非法收件人）皆**不會觸碰鎖定或消耗 nonce**。
3. **併發安全 Replay Protection（`gas/Security.gs` + `gas/Main.gs`）：**
   - `checkAndRecordReplay()` 使用 `LockService.getScriptLock()` 與 `lock.tryLock(5000)` 保護 `CacheService` 檢查與寫入，並於 `finally` 保證 `releaseLock()`。
   - 鎖定逾時／異常回傳可重試狀態 `REPLAY_LOCK_TIMEOUT` / `REPLAY_LOCK_ERROR`（`retryable: true`）；`Main.gs` 透傳 `validation.retryable`。

### 2. BATCH 03 驗證實測結果（2026-12-06）

| 驗證項目 | 結果 | 數量與細節 |
|---|:---:|---|
| Backend TypeScript Build (`tsc`) | **PASS** | Exit `0`，零型別錯誤 |
| `ctk-email-01-gas-security.test.ts` | **PASS** | **12/12 PASS**（含 Fail-Closed 空值／拋錯、帳號不符、不合法請求零消耗 nonce、Lock 逾時／錯誤、5 併發重複請求僅放行 1 筆與獨立 `jobId`/`nonce` 重放阻斷） |
| CTK-EMAIL-01 全套郵件測試（9 套件） | **PASS** | **9/9 套件、79/79 測試 PASS** |
| GAS 靜態語法與 Manifest 檢查 | **PASS** | `manifest=VALID(2 scopes)`、4 支 `.gs` 零語法錯誤、10 個核心函式完整、零 `myFunction()` |
| Secret Scan（`gas/*` + 匯入包 + 報告） | **PASS** | `SECRET_SCAN_HITS=0`（無真實 Secret、HMAC Key、OAuth Token、密碼或 Production Ref） |
| GAS 匯入包逐位元組一致性 | **PASS** | [`docs/reports/CTK_EMAIL_01_GAS_IMPORT_PACKAGE.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_GAS_IMPORT_PACKAGE.md) 5 個檔案區塊與 `gas/*` 100% Byte-Exact |
| 雲端 GAS 部署／OAuth／Render Staging 環境變數／真實寄信 | **NEEDS USER ACTION / UNKNOWN** | 未部署 GAS、未部署 Render、未連線 Production、未寄送真實郵件 |
