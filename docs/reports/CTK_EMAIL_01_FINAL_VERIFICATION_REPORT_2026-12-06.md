# WAVE CTK-EMAIL-01｜FINAL COMPLETION & STAGING VERIFICATION 最終驗收報告

- **日期**：2026-12-06
- **執行分支**：`develop`（嚴格隔離；`main`、Production Supabase `ypibmyfxfhsyfdwxprpi` 與 Production Render 全程未觸動）
- **前置基準與現況**：
  - 原記錄 Render Staging API SHA：`3ddd7ff`（目前仍在 Staging 運行，本機無 `RENDER_API_KEY` / `RENDER_DEPLOY_HOOK` 無法代為觸發重新部署）
  - 核對前 `develop` HEAD：`39a489d`（已涵蓋 `a964973` 安全強化、`1f09c92` 資源整合與 `39a489d` 管理後台隔離）
  - 本波修復提交：見最終推送至 `origin/develop` 之 Commit SHA

---

## 一、本波自動完成之程式碼與設定修復

| 對象檔案 | 修復／強化內容 | 狀態 |
| :--- | :--- | :---: |
| `backend/.env`（本機未入版控） | 將 `EMAIL_FROM="noreply@codetoknow.edu"` 修正為 `EMAIL_FROM="codetoknow.notification@gmail.com"`（未讀寫或輸出任何 Secret）。 | **PASS** |
| [env.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts) | 新增並匯出 `DESIGNATED_OFFICIAL_EMAIL_FROM`、`DESIGNATED_OFFICIAL_SENDER_NAME`、`GAS_EXPECTED_SENDER_EMAIL`；正式／Staging 啟用 `gas` 或 `gmail_oauth` 時啟動檢核 `EMAIL_FROM`、`GMAIL_SENDER_NAME` 與 `GMAIL_SENDER_EMAIL` 必須對齊指定官方信箱與品牌（Fail-Closed）。 | **PASS** |
| [email.provider.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/email.provider.ts) | `resolveConfiguredEmailProvider()` 新增 `isDesignatedSenderAligned()` Fail-Closed 防護：若 `EMAIL_FROM`、`GAS_EXPECTED_SENDER_EMAIL`、`GMAIL_SENDER_NAME` 或 `GMAIL_SENDER_EMAIL` 偏離指定值、或 Staging 傳入空 `EMAIL_TEST_RECIPIENT_ALLOWLIST`，直接降級為 `DisabledEmailProvider`。 | **PASS** |
| [persistent-email.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/persistent-email.service.ts) | `getAdminEmailStatus()` 補充非機密之 `senderAlignment` 布林狀態，供後台確認設定一致性。 | **PASS** |
| [backend/.env.example](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/.env.example) | 補齊 `GAS_EXPECTED_SENDER_EMAIL="codetoknow.notification@gmail.com"` 範本註解（零 Secret）。 | **PASS** |
| [verify-ctk-email-predeploy.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/scripts/verify-ctk-email-predeploy.ts) | `#07` 檢核同步納管 `EMAIL_FROM`、`GMAIL_SENDER_NAME`、`GAS_EXPECTED_SENDER_EMAIL`、`GMAIL_SENDER_EMAIL` 與 GAS 5 檔一致檢查，確保無 `CHUANG` 殘留。 | **PASS** |
| [ctk-email-01-final-hardening.test.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-email-01-final-hardening.test.ts) | 新增 Fail-Closed 寄件身分、品牌與白名單單元測試（含 `.env.example` 對齊檢核）。 | **PASS** |

---

## 二、最終驗收標準矩陣（實測結果）

| 驗收項目 | 目標標準 | 實測結果 | 狀態 |
| :--- | :--- | :--- | :---: |
| **Staging API Health** | HTTP 200 (`db=connected`) | `https://code-to-know-staging-api.onrender.com/api/health` 回傳 HTTP 200、`status=healthy`、`db=connected`（目前仍為舊版 `3ddd7ff`） | **PASS（舊版在線；待更新佈署）** |
| **Staging Smoke Tests** | 7/7 PASS | `npm --prefix backend run verify:staging:smoke` 實測 **7/7 PASS**（`SMK-01`～`SMK-07`） | **PASS** |
| **CTK-EMAIL-01 離線安全與郵件回歸測試** | 全數 PASS | 7 個相關測試檔（含 HMAC、Canonical JSON、Timestamp、Replay Protection、環境檢核、GAS VM、Email Provider、Email Queue、Notification、API Permissions）實測 **7 檔 / 71 項測試全數 PASS**；全後端離線套件 **49 檔 / 589 項 PASS** | **PASS** |
| **Backend & Frontend Build** | 0 錯誤 | `backend` (`tsc`) 與 `frontend` (`tsc && vite build`) 皆 0 錯誤完成建置 | **PASS** |
| **`EMAIL_FROM` 與品牌對齊** | 指定 Gmail (`codetoknow.notification@gmail.com`) + `CODE TO KNOW` | 程式碼、`env.ts`、`.env.example`、本機 `.env` 與 `#07` 檢核全數 **PASS**；Render Staging 線上變數值待人工確認 | **PASS（程式碼與本機）／ NEEDS USER ACTION（Render Dashboard）** |
| **Git `develop` 同步** | 最新版本對齊 `origin/develop` | 本地與 `origin/develop` 同步並推送本波修復提交，未觸動 `main` | **PASS** |
| **GAS 原始碼與匯入包同步** | 5 檔案 SHA-256 100% 一致 | `appsscript.json`、`Main.gs`、`Security.gs`、`Templates.gs`、`Mailer.gs` 與匯入包 **5/5 SHA-256 吻合**；無 `clasp` 授權故遠端雲端版本為 `UNKNOWN` | **PASS（本機同步）／ NEEDS USER ACTION（遠端 GAS 部署）** |
| **Render Staging 最新 `develop` 部署與 DB Migration** | 最新 SHA Live + Migration #6/#7 | 本機無 `RENDER_API_KEY`/`RENDER_DEPLOY_HOOK` 及 `STAGING_DATABASE_URL`，無法自動觸發 Render 部署或遠端 `prisma migrate deploy` | **NEEDS USER ACTION** |
| **GAS Live Probe (`--probe-gas`)** | 10/10 PASS（零真實寄信） | 目前實測 `PASS=6 \| FAIL=0 \| NEEDS USER ACTION=4`；因缺乏 `GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`、`EMAIL_PROVIDER=gas`、`GAS_ENVIRONMENT=staging`、`EMAIL_TEST_RECIPIENT_ALLOWLIST`，`--probe-gas` 實機遠端探測尚無法通過 | **BLOCKED / NEEDS USER ACTION** |
| **Production 隔離與真實群發郵件** | 零影響、零群發 | 未觸動 `main`、未連 `ypibmyfxfhsyfdwxprpi`、正式網站 HTTP 200 正常、零真實寄信 | **PASS** |

---

## 三、尚需使用者於雲端平台操作之唯一人工清單（NEEDS USER ACTION）

本機無 Google Apps Script OAuth 權限、Render Dashboard 授權與 Staging DB 直接維護連線，請依 [`CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md) 依序執行下列 4 項操作（切勿在對話紀錄貼入任何密鑰）：

1. **Google 帳號與 GAS 編輯器（使用 `codetoknow.notification@gmail.com`）**：
   - 確認 Google 帳號與 Gmail 寄件名稱為 `CODE TO KNOW`（非 `CHUANG`）。
   - 將目前 `gas/` 5 檔案貼入 `CODE TO KNOW - Email Notification` 專案並保存、完成 2 項 OAuth Scope 授權、設定 7 項 Script Properties（含 `CTK_ENV=staging`、`CTK_EXPECTED_SENDER_EMAIL=codetoknow.notification@gmail.com`、`CTK_SENDER_NAME=CODE TO KNOW` 與非空 `CTK_TEST_RECIPIENT_ALLOWLIST`），並建立**新部署 (Web app)** 取得最新 `/exec` URL。
2. **Staging Database Migration（僅 Staging `jgtmtlrckujfkcyoheqy`）**：
   - 於備份後執行 `npx prisma migrate deploy`（套用尚未於 `3ddd7ff` 上線的 Migration #6 與 Migration #7）並確認 `scripts/database/supabase_staging_least_privilege_rls.sql` 已同步。
3. **Render Staging Dashboard (`code-to-know-staging-api`)**：
   - 核對並填入：`EMAIL_FROM=codetoknow.notification@gmail.com`、`GMAIL_SENDER_NAME=CODE TO KNOW`、`GAS_EXPECTED_SENDER_EMAIL=codetoknow.notification@gmail.com`、`EMAIL_PROVIDER=gas`、`GAS_ENVIRONMENT=staging`、`GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`、`EMAIL_APP_BASE_URL=https://code-to-know-staging-web.onrender.com`、`EMAIL_TEST_RECIPIENT_ALLOWLIST`。
   - 觸發部署最新 `origin/develop` SHA 至 `code-to-know-staging-api`。
4. **最終實機 Probe 驗收（完成步驟 1–3 後）**：
   - 在安全終端環境代入 Staging 環境變數執行 `npm --prefix backend run verify:email:predeploy -- --probe-gas`，確認達到 `PASS=10 | FAIL=0 | NEEDS USER ACTION=0`（零寄信），隨後於 Staging Admin 面板完成 1 封受控白名單測試信驗證。
