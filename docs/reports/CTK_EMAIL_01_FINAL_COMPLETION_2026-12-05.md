# WAVE CTK-EMAIL-01-FINAL｜郵件通知系統最終完成與驗收交付報告

- **報告日期：** `2026-12-05`
- **工作目錄：** `C:\Users\user\Documents\CODE-TO-KNOW`
- **工作分支：** `develop`（Production `main` 完全凍結未動）
- **進度基準（嚴格獨立，不可混算）：**
  - `CTK-CORE-01` 整體進度：`UNCALCULATED`
  - 原 20 階段基準：`49.166860%`（LOCKED）
  - 原 P10 基準：`8.00%`（LOCKED）

---

## 一、最終完成度三段式嚴格判定（不可混同程式碼完成與正式啟用）

| 驗收維度 | 狀態 | 判定依據 |
|---|:---:|---|
| **A. CODE COMPLETE（程式實作完成）** | **`PASS`** | GAS Relay 5 支原始碼（含 `codetoknow.notification@gmail.com` 執行身分驗證守衛）、後端 `GasEmailProvider` + 新增 `GmailOAuthEmailProvider`、8 種官方白名單樣板、持久佇列與過期鎖定回收、單次派送防重寄修正、`/api/notifications/*` + `/api/admin/email/*`、前端通知中心與新增管理員郵件維運控制台全數實作完成，前後端建置、Prisma 校驗、Secret Scan（0 命中）、Staging Smoke Test（7/7）與全量離線測試（後端 46 套件 561 項 + 前端 11 項）全數通過。 |
| **B. CONFIGURATION COMPLETE（Google 與 Render 設定完成）** | **`NEEDS USER ACTION`（未完成）** | 專用 Gmail 帳號、Apps Script 專案建立、Script Properties、Gmail OAuth 授權、GAS Web App 部署與 Render Staging API 環境變數設定須由帳號擁有者親自於瀏覽器完成，AI 未代為授權或部署外部服務。 |
| **C. DELIVERY VERIFIED（實際郵件寄送與收件驗證完成）** | **`NOT STARTED` / `NEEDS USER ACTION`** | 依最高安全原則未對真實收件人寄送測試信；須於完成階段 B 後，依手動清單針對白名單測試信箱執行受控寄收驗收。 |

> [!IMPORTANT]
> **總結判定：** `CTK-EMAIL-01` 目前為 **A. CODE COMPLETE = `PASS`**、**B. CONFIGURATION COMPLETE = `NEEDS USER ACTION`**、**C. DELIVERY VERIFIED = `NOT STARTED`**，**尚未達成三項全 PASS**，故**不可**標記為「郵件系統正式全面啟用」。

---

## 二、已完成項目清單（BATCH 01～05）

### 1. GAS 郵件中繼程式（`gas/`）
- [`gas/appsscript.json`](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/appsscript.json)：V8 Runtime、`Asia/Taipei`、最小權限 `https://www.googleapis.com/auth/script.send_mail`。
- [`gas/Main.gs`](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Main.gs)：`doGet(e)` 安全拒絕（`METHOD_NOT_ALLOWED` 不洩漏組態）、`doPost(e)` 支援簽章 `health` 與 `send`。
- [`gas/Security.gs`](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Security.gs)：`v1` Canonical JSON + SHA-256 + HMAC-SHA256 驗簽（含金鑰無縫輪替 `CTK_GAS_HMAC_SECRET_PREVIOUS`）、常數時間比對、±300 秒時間窗、`CacheService` 15 分鐘 `jobId`/`nonce` 防重放、單一收件人防 CRLF 注入與 `CTK_TEST_RECIPIENT_ALLOWLIST` 檢查。
- [`gas/Templates.gs`](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Templates.gs)：8 種白名單樣板渲染、HTML XSS 跳脫、標頭 CRLF 清理、`CTK_ALLOWED_ORIGIN` 連結鎖定（本次補強公告／測驗提醒／學習任務支援安全相對 `actionPath` 並同樣拒絕外部釣魚網址）。
- [`gas/Mailer.gs`](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Mailer.gs)：`MailApp.getRemainingDailyQuota()` 必寄配額保留防線、`MailApp.sendEmail()`（無 cc/bcc）、結構化遮罩日誌與可重試錯誤分類。

### 2. Gmail API / OAuth 2.0 整合與後端郵件核心
- **新增 [`backend/src/services/gmail-oauth.provider.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/gmail-oauth.provider.ts)**：原生 `fetch` 實作 Google OAuth 2.0 Refresh Token 換發與記憶體快取、HTTP 401 自動刷新重試一次、RFC 2822 UTF-8 `multipart/alternative` MIME 封裝（單一收件人與防 CRLF 注入）、`GET /users/me/profile` 非寄信健康探測、錯誤訊息 Token／Secret 自動遮蔽。
- **擴充 [`backend/src/services/email.templates.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/email.templates.ts)**：保留既有 6 組 P10 函式不破壞相容性，新增 `buildSafeActionUrl()` 與統一 8 種官方白名單樣板渲染器 `renderOfficialTemplate()` 供 Gmail OAuth 路徑共用。
- **強化 [`backend/src/config/env.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts) 與 [`backend/.env.example`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/.env.example)**：支援 `EMAIL_PROVIDER=gmail_oauth` 與對應環境變數、Production fail-fast 必填校驗、`EMAIL_QUEUE_SWEEP_INTERVAL_MS` 設定。
- **更新 [`backend/src/services/email.provider.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/email.provider.ts) 與 [`backend/src/services/gas-email.provider.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/gas-email.provider.ts)**：支援自動解析 `GmailOAuthEmailProvider`，並將 GAS fallback 驗證／重設路徑統一對齊 SPA Hash 路由（`/#verify-email`、`/#reset-password`）。
- **修正並強化 [`backend/src/services/persistent-email.service.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/persistent-email.service.ts)**：
  - **修正 Bug**：原本先讀靜態預設主旨才查詢 `EmailTemplate` 導致管理員自訂主旨未生效，現改為優先套用資料庫 `dbTemplate.subjectTemplate`。
  - **新增過期鎖定回收（`recoverStaleLocks()`）**：於 `processDueQueue()` 自動回收逾 5 分鐘之僵死 `LOCKED` 佇列項目（非一次性 Token 可重排、逾次數或一次性 Token 移至 `DEAD_LETTER`）。
  - 統一支援 `GasEmailProvider` 與 `GmailOAuthEmailProvider`（`provider = 'GAS_GMAIL' | 'GMAIL_OAUTH'`）、`getAdminEmailStatus()` 新增回報 `gmailOAuthConfigured` 與 `queue.locked`。
- **修正雙重寄信與白名單繞過漏洞（[`backend/src/modules/auth/auth.service.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/auth/auth.service.ts)）**：註冊、重寄驗證信、忘記密碼改為優先經由 `persistentEmailService.notifySafely()` 單次派送（具去重、Allowlist 防護與 DB 紀錄）；僅當郵件資料表尚未建立（回傳 `null`）時才降級呼叫舊版 `emailService`，徹底杜絕啟用真實 Provider 時連發兩封信與繞過白名單的風險。
- **補齊 API 與背景佇列生命週期**：[`backend/src/modules/notifications/notification.routes.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/notifications/notification.routes.ts) 補齊 `GET /api/notifications/history` 別名；[`backend/src/server.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/server.ts) 實作可設定之 `startEmailQueueWorker()` / `stopEmailQueueWorker()` 並整合優雅關閉。

### 3. 前後端通知與管理員維運整合
- **更新 [`frontend/src/services/api.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts)**：為 `adminEmailApi` 補齊完整 TypeScript 型別、`updateTemplate()`、`processQueue()` 與 Demo 模式安全防護。
- **新增 [`frontend/src/components/admin/AdminEmailManagementPanel.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/admin/AdminEmailManagementPanel.tsx)** 並掛載至 [`frontend/src/pages/public/AdminDashboardPage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/AdminDashboardPage.tsx) 的「郵件通知系統 (CTK-EMAIL-01)」分頁：提供 Provider 狀態、配額觀測、即時閘道健康探測、佇列補掃、8 種官方樣板管理（必寄鎖定不可停用、選配可開關與編輯主旨）、Append-Only 寄送與錯誤日誌篩選／手動重試、受控白名單測試寄信介面，且嚴格零機密暴露。
- **修復與擴充前端測試（[`frontend/tests/notification-center.test.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/tests/notification-center.test.tsx)）**：同步既有 `NotificationCenterModal` 升級後的無障礙屬性與分頁斷言，並新增 `AdminEmailManagementPanel` 零機密暴露測試。

### 4. 資料庫與 RLS 一致性確認
- Prisma Schema（[`backend/prisma/schema.prisma`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/schema.prisma)）與增量 Migration（[`20261203120000_add_ctk_email_01_notification_module/migration.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/migrations/20261203120000_add_ctk_email_01_notification_module/migration.sql)）包含 5 張表與 4 個 Enum、零破壞性 DDL、`prisma validate` 通過。
- [`scripts/database/supabase_staging_least_privilege_rls.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_least_privilege_rls.sql) 對 `EmailDeliveryLog` 實施 Table ACL + RLS 雙重 Append-Only 不可竄改防護，並阻斷 `anon`/`authenticated` 存取。

---

## 三、本次新增與修改檔案清單

| 類型 | 檔案路徑 | 異動摘要 |
|---|---|---|
| 新增 | [`backend/src/services/gmail-oauth.provider.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/gmail-oauth.provider.ts) | Gmail REST API + OAuth 2.0 Refresh Token Provider 與 RFC 2822 MIME 建構器 |
| 新增 | [`backend/tests/ctk-email-01-gmail-oauth-and-queue.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-email-01-gmail-oauth-and-queue.test.ts) | Gmail OAuth、8 樣板渲染、自訂主旨、過期鎖定回收、防雙重寄信與 `/history` 專項測試（7 項） |
| 新增 | [`frontend/src/components/admin/AdminEmailManagementPanel.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/admin/AdminEmailManagementPanel.tsx) | 管理員郵件系統監控、樣板管理、佇列處理、錯誤日誌重試與受控測試寄信面板 |
| 新增 | [`docs/quality/CTK_EMAIL_01_MANUAL_SETUP_CHECKLIST.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_EMAIL_01_MANUAL_SETUP_CHECKLIST.md) | 8 步驟帳號擁有者手動設定與驗證清單（含 GAS 與選用 Gmail OAuth 路徑） |
| 新增 | [`docs/reports/CTK_EMAIL_01_FINAL_COMPLETION_2026-12-05.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_FINAL_COMPLETION_2026-12-05.md) | 本最終交付報告 |
| 修改 | [`backend/src/config/env.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts) | 新增 `gmail_oauth` Provider、Gmail OAuth 變數與 `EMAIL_QUEUE_SWEEP_INTERVAL_MS` 校驗 |
| 修改 | [`backend/.env.example`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/.env.example) | 補充 Gmail OAuth 與佇列掃描環境變數範本（零真實機密） |
| 修改 | [`backend/src/services/email.templates.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/email.templates.ts) | 新增 `buildSafeActionUrl()` 與統一 8 種官方白名單樣板渲染器 |
| 修改 | [`backend/src/services/email.provider.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/email.provider.ts) | 解析 `EMAIL_PROVIDER=gmail_oauth` 並實例化 `GmailOAuthEmailProvider` |
| 修改 | [`backend/src/services/gas-email.provider.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/gas-email.provider.ts) | 對齊 fallback 驗證／重設連結為 `/#verify-email` 與 `/#reset-password` |
| 修改 | [`backend/src/services/persistent-email.service.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/persistent-email.service.ts) | 修正 DB 自訂主旨優先序、新增過期 `LOCKED` 回收、支援 `GmailOAuthEmailProvider` 與 `queue.locked` 統計 |
| 修改 | [`backend/src/modules/auth/auth.service.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/auth/auth.service.ts) | 修正註冊／重寄驗證信／重設密碼雙重寄信漏洞 |
| 修改 | [`backend/src/modules/notifications/notification.routes.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/notifications/notification.routes.ts) | 新增 `GET /api/notifications/history` 路由別名 |
| 修改 | [`backend/src/server.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/server.ts) | 整合可選背景佇列掃描器與優雅關閉清理 |
| 修改 | [`gas/Templates.gs`](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Templates.gs) | 選配樣板支援安全相對 `actionPath` 並維持 `CTK_ALLOWED_ORIGIN` 鎖定 |
| 修改 | [`frontend/src/services/api.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts) | 補齊 `adminEmailApi` 強型別、`updateTemplate` 與 `processQueue` |
| 修改 | [`frontend/src/pages/public/AdminDashboardPage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/AdminDashboardPage.tsx) | 新增「郵件通知系統 (CTK-EMAIL-01)」管理員分頁 |
| 修改 | [`frontend/tests/notification-center.test.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/tests/notification-center.test.tsx) | 修復過期斷言並新增 `AdminEmailManagementPanel` 零機密測試 |

---

## 四、測試數量與實測結果（BATCH 03）

| 檢核項目 | 指令 | 結果 | 數量／細節 |
|---|---|:---:|---|
| Backend TypeScript Build | `npm --prefix backend run build` | **`PASS`** | Exit 0，零型別錯誤 |
| Backend 全量離線測試 | `npm --prefix backend run test:offline` | **`PASS`** | **46/46 套件、561/561 項測試通過** |
| Backend Email 專項測試 | 9 個 Email 測試套件（含新增 Gmail OAuth / Queue 與指定帳號守衛測試） | **`PASS`** | **9/9 套件、76/76 項測試通過**（`ctk-email-01-gas-security` 9、`ctk-email-01-persistent-email` 7、`ctk-email-01-api-routes` 6、`ctk-email-01-migration-rls` 5、`ctk-email-01-gmail-oauth-and-queue` 7、`email-service` 21、`email-queue` 6、`email-templates` 11、`email-mock-transport` 4） |
| Live Staging Smoke Test | `npm --prefix backend run verify:staging:smoke` | **`PASS`** | **7/7 項通過**（API `/api/health` 200 healthy/connected、CORS、CSRF、Web SPA Rewrite 200、Production 200 零影響） |
| Frontend 通知與管理員面板測試 | `vitest run frontend/tests/notification-center.test.tsx` | **`PASS`** | **1/1 套件、11/11 項測試通過** |
| Frontend TypeScript Check | `tsc -p frontend/tsconfig.json --noEmit` | **`PASS`** | Exit 0，零型別錯誤 |
| Frontend Production Build | `npm --prefix frontend run build` | **`PASS`** | `1683 modules transformed`，產出 `dist/` 成功 |
| Secret Hygiene Scan | 掃描 `frontend/src`、`frontend/dist`、`gas/`、`backend/src` | **`PASS`** | `SECRET_SCAN_HITS=0`（無真實 Secret、無 `AKfycb...`、無 OAuth Token、前端零 GAS/Gmail 機密、無 Production Ref 洩漏） |
| Migration 與 Prisma 一致性 | `prisma validate --schema=backend/prisma/schema.prisma` + `ctk-email-01-migration-rls.test.ts` | **`PASS`** | Schema 合法、Migration 嚴格純增量、RLS 雙重 Append-Only 通過 |

---

## 五、尚未完成項目與各雲端服務現況

| 項目 | 目前狀態 | 說明 |
|---|:---:|---|
| **GAS 部署狀態** | **`NOT STARTED` / `NEEDS USER ACTION`** | `gas/` 5 支原始碼與 VM 測試已完成，但尚未由帳號擁有者貼入 Google Apps Script、設定 Script Properties、完成 OAuth 授權與部署 Web App。 |
| **Render Staging 狀態** | **`PARTIAL` / `NEEDS USER ACTION`** | `develop` 分支程式就緒，但 Render Staging API 之 `EMAIL_PROVIDER=gas`、`GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`、`EMAIL_TEST_RECIPIENT_ALLOWLIST`（或選用 `gmail_oauth` 變數）尚未由帳號擁有者填入並重新部署。 |
| **寄信測試狀態** | **`NOT STARTED` / `NEEDS USER ACTION`** | 離線 Mock / Node VM / Gmail OAuth 模擬測試 75/75 通過；尚未執行雲端真實收件匣寄收驗證（需待帳號擁有者完成手動設定與白名單測試授權）。 |
| **手動設定清單** | **`PASS`（文件完成）** | 唯一整合人工操作規格（含步驟 0 移除 `CHUANG` 舊稱並統一 Google 帳號／Gmail／OAuth 顯示名稱為 `CODE TO KNOW`、鎖定 `codetoknow.notification@gmail.com`、GAS 專案名稱 `CODE TO KNOW - Email Notification` 與指定 Drive 入口）已整理於 [`CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md)。 |

---

## 六、Production 隔離確認

- `main` 分支：維持凍結，**未切換、未合併、未推送**。
- Production Supabase（Ref：`ypibmyfxfhsyfdwxprpi`）：**未連線、未執行任何 SQL 或 Migration**，`backend/src/config/env.ts` 與 `scripts/database/` 均維持阻斷防線。
- Production Render（`code-to-know-web`）：**未觸碰、未部署**。
- 真實外部收件人：**0 封真實外寄郵件**。
