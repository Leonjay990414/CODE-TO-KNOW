# WAVE CTK-STAGING-DEPLOY-01｜Staging 部署檢核、前後端版本比對與線上驗收報告

- **日期**：2026-12-06
- **執行分支**：`develop`（嚴格隔離；`main`、Production Web `https://code-to-know-web.onrender.com` 與 Production Supabase `ypibmyfxfhsyfdwxprpi` 全程零改動、零部署）
- **授權與連線邊界誠實宣告**：
  - 本機無 `RENDER_API_KEY`／`RENDER_DEPLOY_HOOK`、`clasp` OAuth、`STAGING_DATABASE_URL`／`postgres` 管理員密碼。
  - 嘗試透過 `chrome_devtools` 檢視使用者桌面瀏覽器 Render / Supabase Dashboard 時回傳 `CHROME_CONNECTION_FAILED`（`C:\Users\user\AppData\Local\Google\Chrome\User Data\DevToolsActivePort` 不存在，Chrome 尚未開啟遠端除錯埠）。
  - 依最高誠實規範：**未取得實機權限之遠端部署／Migration／GAS 狀態皆不偽造 `PASS`**，全面以公開探測結果與可重現證據如實記載。

---

## 一、十二項必要檢核總表

| 編號 | 交付要求項目 | 實測證據與結果 | 狀態 |
| :---: | :--- | :--- | :---: |
| **1** | **Staging Web Live SHA** | 因無 `RENDER_API_KEY` 且 `CHROME_CONNECTION_FAILED`，實際 Git SHA 字串標記為 **`UNKNOWN`**；但實測讀取線上手機／桌機 Bundle `./assets/index-DdNExqml.js` 與 `./assets/AdminDashboardPage-BrvmFx4C.js`（148,742 bytes）**確認已包含 `ctkResourceCatalog`、`admin/system` 與 `isolated-admin-shell`（屬於 `39a489d` 之後版本）**。 | **PARTIAL（功能已入新版 Bundle；Dashboard Exact SHA `UNKNOWN`）** |
| **2** | **Staging API Live SHA** | 實測 `https://code-to-know-staging-api.onrender.com/api/resources/catalog` 回傳 `404`、`GET /api/practical-tasks/1?version=VERSION_A` 回傳 `404`，確認 API **仍停留在舊提交 `3ddd7ff`**（未更新至 `1f09c92`、`39a489d`、`61b48f6`、`43434a9`），造成**Staging 前後端版本嚴重不一致**。 | **NEEDS USER ACTION（`3ddd7ff` 未更新）** |
| **3** | **GitHub `develop` SHA** | `git rev-parse HEAD` 與 `git rev-parse origin/develop` 皆為 **`43434a97f3a2a08088d975b144600853bd377e17`**（`43434a9`），包含 `CTK-RESOURCE-01`、`CTK-ADMIN-01`、`CTK-EMAIL-01` 與 Vite Port 3000 鎖定。 | **PASS** |
| **4** | **Migration 結果** | 本地確認 Migration #6 (`20261206000000_add_ctk_resource_01_learning_resources`) 與 #7 (`20261206120000_add_ctk_admin_01_governance_telemetry`) 皆為純增補 `CREATE TABLE IF NOT EXISTS`、含 Staging RLS 同步且無刪表風險，本地備齊 `backend/certs/prod-supabase-ca.crt` 與 Docker PG17；但本機無 Staging `postgres` 密碼無法遠端執行。 | **NEEDS USER ACTION（Staging 未執行 #6/#7）** |
| **5** | **Seed 結果** | `seed-resources.ts` 於本機測試與乾跑已通過（519 題共同題庫＋資源資產定義），本機 localhost:4001 目錄已服務完整；Staging 因未登入與未套用 Migration #6，尚未於 Staging 執行 `seed:resources:staging`。 | **NEEDS USER ACTION** |
| **6** | **Staging API Health** | `https://code-to-know-staging-api.onrender.com/api/health` 回傳 **HTTP 200**、`status: "healthy"`、`database.status: "connected"`、`latencyMs: 716`。 | **PASS（舊版 API 在線運作）** |
| **7** | **Staging Resource Catalog** | `https://code-to-know-staging-api.onrender.com/api/resources/catalog` 實測回傳 **HTTP 404**（因 API 尚未從 `3ddd7ff` 部署至最新 `develop`）。 | **BLOCKED / NEEDS USER ACTION** |
| **8** | **Staging PDF 與 MP3 實測** | `/api/resources/assets/:assetKey/content` 與新教材路由尚未上線於 Staging API（404），無法於線上實測（註：本機 `localhost:4001` 與 Vitest `ctk-resource-01.test.ts` 已全部通過）。 | **BLOCKED（待 Staging API 更新與 Migration #6）** |
| **9** | **Staging Admin 實測** | Staging Web 已載入 `isolated-admin-shell` 前端程式；但 Staging API `/api/admin/system/health` 等新治理端點尚未部署（`/api/admin/nonexistent-xyz-check` 同樣因舊版 router `authenticate` 回傳 `401`），待 API 更新與 Migration #7 後實測。 | **BLOCKED / NEEDS USER ACTION** |
| **10** | **Staging Smoke Test** | `npm --prefix backend run verify:staging:smoke` 實測 **`7/7 PASS`**（`SMK-01`～`SMK-07`，CORS、CSRF Cookie、SPA Rewrite 與正式站 `code-to-know-web` HTTP 200 零影響全數通過）。 | **PASS** |
| **11** | **GAS 狀態** | 本機 `gas/` 5 檔案與匯入包 **5/5 SHA-256 一致**、`EMAIL_FROM` 與品牌預檢 `#07` 已為 **PASS**；但遠端 GAS 版本 **`UNKNOWN`**，且 `verify:email:predeploy -- --skip-tests --probe-gas` 實測為 **`PASS=6 \| FAIL=0 \| NEEDS USER ACTION=4`**，Live GAS Probe 尚未執行。 | **NEEDS USER ACTION** |
| **12** | **Production 隔離** | `main` 零修改、未連接 Production Supabase `ypibmyfxfhsyfdwxprpi`、`https://code-to-know-web.onrender.com` HTTP `200` 正常。 | **PASS** |

---

## 二、Staging Web 與 API 版本不一致之關鍵診斷

透過對 `https://code-to-know-staging-web.onrender.com/` 進行線上 JS Bundle 檢視與 Chrome 無頭實機檢查，確認重要根因如下：
1. **Render Staging Web** 已成功構建較新前端（Bundle 內含 `isolated-admin-shell` 與 `ctkResourceCatalog`）。
2. **Render Staging API (`code-to-know-staging-api`)** 仍回應舊版 `3ddd7ff` 路由（`/api/resources/catalog` 與 `/api/practical-tasks/1?version=VERSION_A` 雙雙 **HTTP 404**）。
3. **極高機率之阻斷原因（請於 Render Events / Logs 第一時間確認）**：
   - 我們在 `61b48f6` 強化了 `env.ts` 的 Fail-Closed 啟動保護：**若 Render Staging API 的 `EMAIL_PROVIDER=gas` 但同時缺少 `GAS_ENVIRONMENT=staging`、`EMAIL_TEST_RECIPIENT_ALLOWLIST`、或仍填有舊的 `EMAIL_FROM=noreply@codetoknow.edu`**，Express 會在啟動階段立即依安全策略中止（`process.exit(1)`），導致 Render 自動回退保留舊的健康實例 **`3ddd7ff`**！
   - 另一可能是 `code-to-know-staging-api` 的 Auto-Deploy 關閉或 Pre-Deploy Migration 指令未設定。

---

## 三、完整人工上線操作步驟（依嚴格執行順序，切勿跳步）

請依序在 **本機終端**、**Supabase Staging Dashboard (`jgtmtlrckujfkcyoheqy`)**、**Google Apps Script** 與 **Render Dashboard** 執行下列操作（嚴禁觸碰 Production，亦切勿將密鑰貼入任何聊天紀錄）：

### 步驟 A｜先備份並執行 Supabase Staging Migration #6 & #7＋Bucket／RLS
1. 前往本機專案目錄執行安全備份腳本（內建阻斷 `ypibmyfxfhsyfdwxprpi` 與 `aws-0-ap-southeast-2`，會以隱藏輸入詢問 Staging `postgres.jgtmtlrckujfkcyoheqy` 密碼）：
   ```powershell
   .\scripts\database\backup-supabase-staging.ps1
   ```
2. 備份驗證通過後，於安全環境暫時設定 Staging `DATABASE_URL`（使用 `postgres.jgtmtlrckujfkcyoheqy` 與 Session Pooler）執行遷移（含 Migration #6 與 #7）：
   ```powershell
   npm --prefix backend run prisma:deploy
   ```
3. 於 Supabase Staging (`jgtmtlrckujfkcyoheqy`) SQL Editor（**絕不開 Production**）執行並確認無誤：
   - [scripts/database/supabase_staging_teacher_storage_bucket.sql](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_teacher_storage_bucket.sql)
   - [scripts/database/supabase_staging_resource_storage_bucket.sql](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_resource_storage_bucket.sql)
   - [scripts/database/supabase_staging_least_privilege_rls.sql](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_least_privilege_rls.sql)（注意保留既有 `app_runtime` 密碼，切勿貼預設佔位符）
4. （選用／建議）完成教材資源資料寫入 Staging DB：
   ```powershell
   npm --prefix backend run seed:resources:staging
   ```

### 步驟 B｜完成 Google Apps Script（GAS）部署（若尚未以最新 5 檔新建部署）
依 [CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md) 以 `codetoknow.notification@gmail.com` 登入：
- 確認 Google 帳號與 Gmail 寄件名稱皆為 `CODE TO KNOW`。
- 貼入最新 5 檔（[appsscript.json](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/appsscript.json)、[Main.gs](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Main.gs)、[Security.gs](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Security.gs)、[Templates.gs](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Templates.gs)、[Mailer.gs](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Mailer.gs)）。
- 檢查 Script Properties（`CTK_ENV=staging`、`CTK_GAS_HMAC_SECRET`、`CTK_ALLOWED_ORIGIN=https://code-to-know-staging-web.onrender.com`、`CTK_SENDER_NAME=CODE TO KNOW`、`CTK_EXPECTED_SENDER_EMAIL=codetoknow.notification@gmail.com`、`CTK_MANDATORY_RESERVE=15`、非空 `CTK_TEST_RECIPIENT_ALLOWLIST`）並建立 Web App 新部署。

### 步驟 C｜於 Render Dashboard 核對環境變數並重新部署 API & Web
開啟 `https://dashboard.render.com`，**僅操作以下兩個 Staging 服務**：
1. **`code-to-know-staging-api` → Settings & Environment**：
   - 確認 Branch = `develop`、Root Directory = `backend`、Build Command = `npm install && npx prisma generate && npm run build`（可含 `npx prisma migrate deploy`）、Start Command = `npm start`。
   - **務必核對並補齊下列環境變數**（避免新 Fail-Closed 保護導致啟動失敗保留 `3ddd7ff`）：
     - `NODE_ENV=production`
     - `DATABASE_URL`（Staging `app_runtime.jgtmtlrckujfkcyoheqy` 連線字串）
     - `STAGING_SUPABASE_PROJECT_REF=jgtmtlrckujfkcyoheqy`
     - `CORS_ORIGIN=https://code-to-know-staging-web.onrender.com`
     - `FRONTEND_URL=https://code-to-know-staging-web.onrender.com`
     - `EMAIL_FROM=codetoknow.notification@gmail.com`
     - `GMAIL_SENDER_NAME=CODE TO KNOW`
     - `GAS_EXPECTED_SENDER_EMAIL=codetoknow.notification@gmail.com`
     - `EMAIL_APP_BASE_URL=https://code-to-know-staging-web.onrender.com`
     - `EMAIL_PROVIDER=gas`（若尚未設妥 GAS URL/Secret 前可先暫設 `disabled`，讓新版 API 先順利上線）
     - `GAS_ENVIRONMENT=staging`
     - `GAS_WEBHOOK_URL` / `GAS_HMAC_SECRET` / `EMAIL_TEST_RECIPIENT_ALLOWLIST`（非空受控測試信箱）
     - `SUPABASE_STORAGE_URL` / `SUPABASE_STORAGE_SERVICE_KEY` / `TEACHER_DOCS_BUCKET=teacher-verification-docs` / `LEARNING_RESOURCES_BUCKET=learning-resources`
   - 點擊 **Manual Deploy → Deploy latest commit**，檢查 Deploy Logs 無報錯並確認 Live Commit SHA 已與最新 `origin/develop` 一致。
2. **`code-to-know-staging-web` → Settings & Environment**：
   - 確認 Branch = `develop`、Root Directory = `frontend`、`VITE_API_URL=https://code-to-know-staging-api.onrender.com/api`。
   - 觸發 **Manual Deploy → Deploy latest commit** 以確保與 API 同一 Commit 上線。

### 步驟 D｜上線後最後驗收指令
1. 確認公開 API catalog 已非 404（應回傳 HTTP `200`）：
   - `https://code-to-know-staging-api.onrender.com/api/health`
   - `https://code-to-know-staging-api.onrender.com/api/resources/catalog`
2. 執行 Smoke Test 與 GAS Live Probe（零寄信）：
   ```powershell
   npm --prefix backend run verify:staging:smoke
   npm --prefix backend run verify:email:predeploy -- --probe-gas
   ```
3. 直接開啟 **`https://code-to-know-staging-web.onrender.com`** 檢查首頁、教材 PDF/MP3、獨立管理後台 `#admin` 及 1 封白名單受控測試寄信。
