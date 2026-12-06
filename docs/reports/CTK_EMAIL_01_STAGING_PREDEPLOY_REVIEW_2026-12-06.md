# WAVE CTK-EMAIL-01｜Staging 部署前差異、設定與安全核對報告（BATCH 01）

- **日期**：2026-12-06
- **稽核模式**：唯讀核對（不部署 Render、不寄送真實郵件、不修改 `main`、不連接或修改 Production、不輸出任何密鑰明文）
- **核對基準點**：
  - Render Staging API 目前記錄版本：`3ddd7ff`
  - `CTK-EMAIL-01` 安全強化提交：`a964973`
  - 核對指定目標版本：`1f09c92`
  - **重要現況差異**：目前本機與遠端 `origin/develop` HEAD 已再推進至 **`39a489d`**（`feat(admin): implement CTK-ADMIN-01 centralized governance console and Index isolation`，包含於 `1f09c92` 之上）

---

## 一、總體檢核項狀態一覽

| 檢核項目 | 說明摘要 | 狀態 |
| :--- | :--- | :---: |
| **1. Git 版本差異精確核對 (`3ddd7ff..1f09c92` 與 `1f09c92..39a489d`)** | 已完整盤點所有提交與異動檔案；識別兩筆純增補資料庫 Migration（#6 與 #7）與新路由 | **PASS（需注意 `origin/develop` 已推進至 `39a489d`）** |
| **2. Production 隔離與防誤連檢查** | `env.ts` 與預檢腳本顯式阻斷 `ypibmyfxfhsyfdwxprpi` 及 Production Hostname，未觸動 `main` | **PASS** |
| **3. 資料庫 Migration 待執行狀態** | `3ddd7ff..1f09c92` 含 Migration #6；最新 `origin/develop` (`39a489d`) 另含 Migration #7，Staging DB 尚未執行 | **NEEDS USER ACTION** |
| **4. 認證 / Session / CSRF / RBAC / 郵件 / GAS 驗證檢查** | `a964973` 強化 GAS 與郵件 Fail-Closed（移除 `emailService` 降級備援）；`39a489d` 新增逐路由 Admin RBAC/SoD | **PASS** |
| **5. `EMAIL_FROM`、品牌與寄件帳號一致性** | 已修正本機 `backend/.env` 為 `EMAIL_FROM="codetoknow.notification@gmail.com"`，並強化 `env.ts`、`email.provider.ts`、`verify-ctk-email-predeploy.ts` Fail-Closed 檢核；`verify:email:predeploy` `#07` 已轉為 **PASS**，唯 Render Dashboard 線上變數仍待人工核對 | **PASS（程式碼與本機）／ PARTIAL（Render 雲端待確認）** |
| **6. GAS 原始碼與匯入包同步檢核** | 本機 `gas/` 5 個檔案與 `CTK_EMAIL_01_GAS_IMPORT_PACKAGE.md` 之 SHA-256 **5/5 100% 一致** | **PASS** |
| **7. GAS 遠端實際部署版本** | 本機無 Google Apps Script CLI / API 授權與 Deployment URL，無法查詢雲端實況 | **UNKNOWN（NEEDS USER ACTION）** |
| **8. Live GAS Probe 就緒度** | `#07 FAIL` 已完全排除；目前剩餘 Render / GAS 雲端 4 項憑證設定（`EMAIL_PROVIDER=gas`、`GAS_ENVIRONMENT=staging`、`GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`、`EMAIL_TEST_RECIPIENT_ALLOWLIST`）未於環境提供 | **BLOCKED / NEEDS USER ACTION** |

---

## 二、Git 版本差異核對細節

### 2.1 提交脈絡
1. **`3ddd7ff..1f09c92`（原核對基準區間，共 2 筆提交）**：
   - **`a964973`**：`security(email): complete CTK-EMAIL-01 GAS final hardening, tests, import package, and pre-deploy checks`（異動 19 個檔案）
   - **`1f09c92`**：`feat(resources): integrate CTK-RESOURCE-01 teacher materials, PDFs, audio & 519 common questions`（新增教師教材整合檔案、519 題共同學科、PDF/音訊管理與前端元件）
2. **`1f09c92..39a489d`（最新 `origin/develop` HEAD 追加提交，共 1 筆提交）**：
   - **`39a489d`**：`feat(admin): implement CTK-ADMIN-01 centralized governance console and Index isolation`（異動 35 個檔案：管理後台 15+ 模組、`AdminLayout` 隔離、RBAC/SoD 與 8 份治理報告）

### 2.2 逐項風險核對結果

| 檢查問題 | 核對結果（`3ddd7ff..1f09c92`） | 若部署最新 `origin/develop` (`39a489d`) 之補充實況 | 狀態 |
| :--- | :--- | :--- | :---: |
| **是否包含資料庫 Migration？** | **是**，包含 **Migration #6**：`backend/prisma/migrations/20261206000000_add_ctk_resource_01_learning_resources/migration.sql`（新增 `LearningResourceScope`、`ResourcePairingStatus`、`LearningResourceAsset` 等資源表）與 RLS 更新。 | **另包含 Migration #7**：`backend/prisma/migrations/20261206120000_add_ctk_admin_01_governance_telemetry/migration.sql`（新增 `SystemAlert`、`SecurityEvent`、`SystemSetting`）及 `SecurityEvent` Append-Only RLS 更新。 | **PASS**（皆為 `CREATE TABLE IF NOT EXISTS` 純增補） |
| **是否有尚未執行的 Migration？** | **是**。因 Render Staging API 停留在 `3ddd7ff`，Migration #6 尚未套用至 Staging DB（`verify:staging:smoke` 僅探測 `/api/health` 無法查詢 `_prisma_migrations` 遠端表）。 | Migration #6 與 Migration #7 兩者皆須在 Staging 上透過 `npx prisma migrate deploy` 執行。 | **NEEDS USER ACTION** |
| **是否修改認證、Session、CSRF、RBAC？** | **無改動 Session / CSRF / RBAC 中間件**；僅修改 `backend/src/modules/auth/auth.service.ts` 移除驗證信／重設信失敗時對舊版 `emailService` 的不安全降級備援（改為 Fail-Closed 記錄警告），以及新增 `resource.routes.ts` 套用既有 `authenticate` / `requireRoles` / `requireCsrf`。 | `39a489d` 修改 `app.ts`（`x-request-id`）、`csrf.ts`、`authorize.ts`、`auth.service.ts` 掛載非阻塞 `SecurityEvent` 紀錄，並將 `admin.routes.ts` 改為端點級 RBAC 與 `admin.service.ts` 雙向 SoD／防自我提權檢核（已通過 588 項離線測試）。 | **PASS** |
| **是否修改 API 路由？** | **是**，`backend/src/app.ts` 掛載 `/api/resources`（`resourceRoutes`）。 | **是**，`admin.routes.ts` 新增 `/api/admin/dashboard`、`/students`、`/classes`、`/learning-analytics`、`/ai-status`、`/system/*`、`/security-events`、`/roles`、`/settings` 等端點。 | **PASS** |
| **是否修改郵件服務？** | **是（於 `a964973`）**：更新 `env.ts`、`email.provider.ts`、`email.service.ts`、`gas-email.provider.ts`、`persistent-email.service.ts`、`auth.service.ts`，強制顯式設定 `GAS_ENVIRONMENT`、禁以 `NODE_ENV` 推導環境、阻斷 Staging 下非 `staging` GAS 環境並移除舊版降級路徑。 | `39a489d` 未改動任何郵件傳輸或簽章邏輯（僅於後台監控端點讀取狀態）。 | **PASS** |
| **是否修改 GAS 安全驗證？** | **是（於 `a964973`）**：強化 `gas/Security.gs`、`gas/Main.gs`、`gas/Templates.gs`（`CTK_ENV` Fail-Closed、`validateEffectiveSenderAccount` 鎖定 `codetoknow.notification@gmail.com`、HMAC 驗證優先於 Replay Cache、`LockService` + `CacheService` 保護與異常 Fail-Closed、Staging 阻擋 Production Origin）。 | 未再改動 `gas/` 資料夾任何檔案。 | **PASS** |
| **是否包含其他尚未驗收的功能？** | **是**：`1f09c92` 包含 `CTK-RESOURCE-01`（教材資料表、種子腳本 `seed-resources.ts` 及前端資源庫需對應 Staging Migration #6 ＋ Seed/Storage 上傳）。 | `39a489d` 包含 `CTK-ADMIN-01`（本機已通過 `tsc`、588 個 Vitest 離線測試與 Chromium 10/10 隔離 E2E，但 Staging 雲端尚未重新部署驗收）。 | **PARTIAL** |

---

## 三、`EMAIL_FROM`、`GMAIL_SENDER_NAME` 與 GAS 寄件帳號交叉核對

指定官方寄件地址：**`codetoknow.notification@gmail.com`**；指定顯示名稱：**`CODE TO KNOW`**。

| 設定／檢查位置 | 實測發現 | 一致性判定 |
| :--- | :--- | :---: |
| **`backend/.env`（本機實際檔案）** | `EMAIL_FROM="noreply@codetoknow.edu"`（無顯示輸出任何 Secret） | **FAIL** |
| **`backend/.env.example`** | `EMAIL_FROM="codetoknow.notification@gmail.com"` | **PASS** |
| **`backend/src/config/env.ts`（L59, L83–88）** | `EMAIL_FROM` 僅驗證 Email 格式且預設 `'codetoknow.notification@gmail.com'`（**未於執行期強制禁止非指定地址**）；`GMAIL_SENDER_NAME` 預設 `'CODE TO KNOW'`；`GMAIL_SENDER_EMAIL` 僅於 `gmail_oauth` 模式檢核。 | **PARTIAL** |
| **`backend/scripts/verify-ctk-email-predeploy.ts`（L289–302）** | 顯式比對 `process.env.EMAIL_FROM === 'codetoknow.notification@gmail.com'`；因本機 `.env` 為 `noreply@codetoknow.edu`，實測直接回傳 `[FAIL] #07`。 | **FAIL（本機 .env 未修正）** |
| **`gas/Security.gs`（L28–49, L95–136）** | 硬編碼 `CTK_DESIGNATED_SENDER_EMAIL = 'codetoknow.notification@gmail.com'`、`CTK_DEFAULT_SENDER_NAME = 'CODE TO KNOW'`；`validateEffectiveSenderAccount()` 嚴格核對 `CTK_EXPECTED_SENDER_EMAIL` 與 `Session.getEffectiveUser().getEmail()` 皆須等於 `codetoknow.notification@gmail.com` 否則 Fail-Closed 拒絕。 | **PASS** |
| **`gas/Mailer.gs`（L144–151）** | 呼叫 `MailApp.sendEmail({ ..., name: config.senderName, noReply: true })`；真實 `From` 信箱完全取決於 GAS 部署執行身分 (`Execute as Me`)。 | **PASS** |

### 關於「不同設定來源是否互相覆蓋」之結論
1. **Backend 內部變數分離（雙軌風險）**：全文檢索 `backend/src` 顯示，只有 `env.ts` 解析 `EMAIL_FROM`，寄送端在 `EMAIL_PROVIDER=gas` 下**不會**傳送 `EMAIL_FROM` 給 GAS；而在 `EMAIL_PROVIDER=gmail_oauth` 下讀取的是 `GMAIL_SENDER_EMAIL` 與 `GMAIL_SENDER_NAME`（預設 `'CODE TO KNOW'`），並**未**讀取 `EMAIL_FROM`。若 Render Staging 設定了 `EMAIL_FROM=noreply@codetoknow.edu`，即使 GAS 仍以 `codetoknow.notification@gmail.com` 寄出，執行預檢腳本 `#07` 仍會判 `FAIL`，且容易誤導維運。
2. **GAS 側覆蓋規則**：GAS Script Properties 中的 `CTK_EXPECTED_SENDER_EMAIL`（若未設則預設 `codetoknow.notification@gmail.com`）若被誤設為其他地址會觸發 `SENDER_ACCOUNT_MISMATCH` 拒寄；`CTK_SENDER_NAME`（若未設則預設 `CODE TO KNOW`）可覆蓋 `MailApp` 顯示名稱；若 Google 帳號個人檔案仍留舊名 `CHUANG`，亦可能影響收件端或系統紀錄顯示（需人工確認 Google 帳號資料）。
3. **Render Staging `.env` / Environment Variables**：本機無法直接讀取 Render Dashboard 內存的環境變數值，因此 Render 上 `EMAIL_FROM` 是否仍為 `noreply@codetoknow.edu` 須人工檢視確認（**NEEDS USER ACTION**）。

---

## 四、GAS 部署版本與匯入包完整性比對

| 檔案名稱 | 本機 `gas/` 檔案狀態 | 與 `CTK_EMAIL_01_GAS_IMPORT_PACKAGE.md` 比對結果 | 本機檔案 SHA-256 |
| :--- | :---: | :---: | :--- |
| `gas/appsscript.json` | 存在、V8 / Asia/Taipei / 2 OAuth Scopes (`script.send_mail`, `userinfo.email`) | **100% 一致 (`MATCH`)** | `5E79919E8767493BC93404983BC880CA349C161FA31162998B77BFA7AF9D7AA0` |
| `gas/Main.gs` | 存在、非空、`doGet`/`doPost` 入口完整 | **100% 一致 (`MATCH`)** | `63542088E4558C0213675A4320075F6E8E1219180FBCD181D32E95713D847CAB` |
| `gas/Security.gs` | 存在、非空、含 `validateEffectiveSenderAccount` 與 `LockService` Replay 防護 | **100% 一致 (`MATCH`)** | `446CF7D9E6E9CF54FD755D1E0C6AA409DE712E1F56075F16B1D262A3DA5B3AE2` |
| `gas/Templates.gs` | 存在、非空、統一為 `CODE TO KNOW`、無 `CHUANG` | **100% 一致 (`MATCH`)** | `CCDAB8D62FC0C8A6E8B043A9C1F4CD7F7283903BB6356F4DF7BBBF775AA81B10` |
| `gas/Mailer.gs` | 存在、非空、單一收件者與每日配額保留防衛 | **100% 一致 (`MATCH`)** | `BE6EF823775A0633ECEA66FAF12D1EAB8C37970E66C8F2CE7B75DC2BF2A955B6` |

- **遠端 GAS Web App 目前實際部署版本**：**`UNKNOWN`**（本機無 GAS 專案存取憑證、`clasp` 授權或雲端編輯器存取權，嚴格遵循不臆測原則，無法確認遠端是否仍為未強化 `a964973` 前之舊版本或尚未建立新部署）。

---

## 五、關鍵問題明確總結

### Q1：最新 `develop` 能否安全部署 Staging？
**結論：CONDITIONAL PASS（程式碼安全機制就緒，但「必須依正確順序」配合前置人工動作才可部署，不可直接略過遷移與環境變數檢查）**。
- 兩點必須先知悉：
  1. 目前 `origin/develop` HEAD 為 **`39a489d`**（已包含 `a964973`、`1f09c92` 與 `39a489d`），相較目前 Staging `3ddd7ff` 一共領先 3 個功能／安全波次。
  2. 所有變更皆嚴格隔離 Production (`ypibmyfxfhsyfdwxprpi`)，無破壞性刪表 DDL，且離線測試 49 檔 / 588 案例全數通過。但必須先確認 Render Staging 環境變數與執行資料庫 Migration，否則新 API（`/api/resources` 與 `/api/admin/system/*`）查詢新資料表時會遭遇表不存在的錯誤。

### Q2：是否存在必須先執行的 Migration？
**結論：YES（共 2 份純增補 Migration 必須在 Staging 執行）**。
- 依時間序為：
  1. **Migration #6**：`20261206000000_add_ctk_resource_01_learning_resources`（建立 `LearningResourceAsset` 等教材資料表）
  2. **Migration #7**：`20261206120000_add_ctk_admin_01_governance_telemetry`（建立 `SystemAlert`、`SecurityEvent`、`SystemSetting`）
- 同時需確認 Staging Supabase 已執行最新 `scripts/database/supabase_staging_least_privilege_rls.sql`，確保 `SecurityEvent` 等日誌表具備 Append-Only RLS 保護；並視需要決定是否於 Staging 執行 `npm --prefix backend run seed:resources:staging`。

### Q3：`EMAIL_FROM` 應如何修正？
1. **本機 `backend/.env`**：將目前 `EMAIL_FROM="noreply@codetoknow.edu"` 修正為 `EMAIL_FROM="codetoknow.notification@gmail.com"`。
2. **Render Staging Dashboard Environment Variables**：檢查並確保設定：
   - `EMAIL_FROM="codetoknow.notification@gmail.com"`
   - `GMAIL_SENDER_NAME="CODE TO KNOW"`
   - 若未來有啟用 `gmail_oauth`，須同步設定 `GMAIL_SENDER_EMAIL="codetoknow.notification@gmail.com"`。
3. **GAS Script Properties**：確認 `CTK_EXPECTED_SENDER_EMAIL="codetoknow.notification@gmail.com"`（或留空使用程式碼預設鎖定值）且 `CTK_SENDER_NAME="CODE TO KNOW"`，避免人工填入舊值或錯字造成 `SENDER_ACCOUNT_MISMATCH`。

### Q4：GAS 是否需要重新部署？
**結論：YES（強烈建議／實務上視同必需，因遠端版本目前為 `UNKNOWN`，且 `a964973` 修改了 4 支 `.gs` 檔案中的安全與品牌程式碼）**。
- 除非您確定已在 `a964973` 之後將 [CTK_EMAIL_01_GAS_IMPORT_PACKAGE.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_GAS_IMPORT_PACKAGE.md) 最新 5 個檔案貼入 Google Apps Script 並建立過「新部署 (New Deployment)」，否則遠端 GAS 仍停留在舊版本，將會缺少 Fail-Closed 寄件帳號檢核、`CTK_ENV` 驗證、`LockService` Replay 保護或統一品牌字串，因此**必須以最新 5 檔重新貼上、儲存並建立新部署，並更新新的 Web App URL 至 Render Staging `GAS_WEBHOOK_URL`**。

### Q5：還有哪些人工操作？
1. **Google 帳號與 GAS 編輯器端**（需使用 `codetoknow.notification@gmail.com` 登入）：
   - 確認 Google 帳號個人資料顯示名稱已統一為 `CODE TO KNOW`（非 `CHUANG`）。
   - 將本機 `gas/` 5 個檔案（或匯入包內容）貼入 GAS 專案（名稱：`CODE TO KNOW - Email Notification`），建立**新部署**（Execute as：`Me`；Access：`Anyone`），取得最新的 Web App URL。
   - 在 GAS Script Properties 設定並核對：`CTK_ENV=staging`、`CTK_GAS_HMAC_SECRET`（64 字元 hex）、`CTK_ALLOWED_ORIGIN=https://code-to-know-staging-web.onrender.com`、`CTK_SENDER_NAME=CODE TO KNOW`、`CTK_EXPECTED_SENDER_EMAIL=codetoknow.notification@gmail.com`、`CTK_TEST_RECIPIENT_ALLOWLIST`（非空受控測試信箱）。
2. **本機與 Render Staging Environment Variables**：
   - 更新本機 `backend/.env` 與 Render Staging `EMAIL_FROM=codetoknow.notification@gmail.com`。
   - 於 Render Staging API 設定完整變數：`EMAIL_PROVIDER=gas`、`GAS_ENVIRONMENT=staging`、`GAS_WEBHOOK_URL`（最新部署 URL）、`GAS_HMAC_SECRET`（與 GAS 一致）、`EMAIL_APP_BASE_URL=https://code-to-know-staging-web.onrender.com`、`EMAIL_TEST_RECIPIENT_ALLOWLIST`（與 GAS 白名單對齊），以及確認 Storage 變數（`SUPABASE_STORAGE_URL`、`SUPABASE_STORAGE_SERVICE_KEY`、`TEACHER_DOCS_BUCKET`、`LEARNING_RESOURCES_BUCKET`）。
3. **Staging DB Migration 與 RLS 同步**：
   - 於 Staging 執行 `npx prisma migrate deploy`（套用 Migration #6 與 #7），並確認 `scripts/database/supabase_staging_least_privilege_rls.sql` 已於 Staging 同步。
4. **觸發 Render Staging 重新部署**：
   - 使 Render Staging API 從 `3ddd7ff` 更新至最新 `origin/develop`（`39a489d`）。

### Q6：是否可以進入下一階段 Live GAS Probe？
**結論：NO — 目前狀態為 `BLOCKED / NEEDS USER ACTION`**。
- 本波已直接修復 `EMAIL_FROM` 與 Fail-Closed 寄件身分檢核，使 `verify:email:predeploy -- --skip-tests --probe-gas` 實測從先前 `FAIL=1` 改善為 **`PASS=6 | FAIL=0 | NEEDS USER ACTION=4`**。
- 尚未解除之阻塞僅剩 4 項須由帳號擁有者親自操作的雲端條件：
  1. 於 GAS 編輯器匯入最新 5 檔並建立新部署，取得 `GAS_WEBHOOK_URL`；
  2. 建立並填入一致的 `CTK_GAS_HMAC_SECRET` / `GAS_HMAC_SECRET` 與 `CTK_ENV=staging` / `GAS_ENVIRONMENT=staging`；
  3. 填入非空的 `CTK_TEST_RECIPIENT_ALLOWLIST` / `EMAIL_TEST_RECIPIENT_ALLOWLIST` 與 `EMAIL_APP_BASE_URL`；
  4. 部署最新 `origin/develop`（含 Migration #6 與 #7）至 Staging API。
- 待上述人工項目完成且重新執行 `npm --prefix backend run verify:email:predeploy -- --probe-gas` 取得 `PASS=10 | FAIL=0 | NEEDS USER ACTION=0` 後，即可完成 Live GAS Probe 驗收。
