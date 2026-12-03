# CODE TO KNOW｜Staging 雲端部署紀錄與集中操作清單
## FULL STAGING DEPLOYMENT RECORD & CONSOLIDATED DASHBOARD CHECKLIST

**任務代號：** `FULL-STAGING-IMPLEMENTATION-AND-FINAL-ACCEPTANCE`
**更新日期：** 2026-12-01
**工作分支：** `develop`（**正式分支 `main` 零異動**）

---

## 一、雲端服務部署狀態總覽（嚴格按實填寫）

| 服務角色 | 服務名稱 | 預期網址 / 識別 | 分支 / 方案 | 目前部署狀態 |
| :--- | :--- | :--- | :---: | :---: |
| **正式前端（保留不動）** | `code-to-know-web` | `https://code-to-know-web.onrender.com` | `main` / Free | **LIVE（未更動）** |
| **正式資料庫（封存禁止連線）** | `code-to-know-prod` | Ref: `ypibmyfxfhsyfdwxprpi` | Supabase Free | **ISOLATED（AUTH-03 零接觸）** |
| **Staging 資料庫** | `code-to-know-staging` | Ref: `jgtmtlrckujfkcyoheqy`（URL: `https://jgtmtlrckujfkcyoheqy.supabase.co`；Direct Host `db.jgtmtlrckujfkcyoheqy.supabase.co` 為 IPv6-only，須使用 Session Pooler Port 5432） | Supabase Free（\$0/月） | **CREATED — AWAITING INITIALIZATION (`NEEDS USER ACTION`)** |
| **Staging 後端 API** | `code-to-know-staging-api` | `https://code-to-know-staging-api.onrender.com` | `develop` / Render Free（\$0/月） | **NOT CREATED (`NEEDS USER ACTION`)** |
| **Staging 前端網站** | `code-to-know-staging-web` | `https://code-to-know-staging-web.onrender.com` | `develop` / Render Free（\$0/月） | **NOT CREATED (`NEEDS USER ACTION`)** |

---

## 二、免費方案資源限制備忘（嚴禁擅自升級付費）

- **Supabase Free（\$0/月）：** 免費組織限 2 座 Active 專案（現有 1 座 prod，尚餘 1 座配額）；500 MB DB / 500 MB RAM；連續 7 天完全無流量會自動 Pause，一鍵喚醒不遺失資料；**若配額不足請立即停止，切勿自動升級或刪除既有專案**。
- **Render Web Service Free（\$0/月）：** 512 MB RAM / 750 小時/月；**閒置 15 分鐘自動休眠（冷啟動約 30～60 秒）**；無 Render Shell 與 Pre-Deploy Command。
- **Render Static Site Free（\$0/月）：** 全球靜態託管，不影響正式站。

---

## 三、一次集中式 Dashboard 操作清單（請使用者依序執行；切勿貼出任何密碼或連線字串）

### Part 1｜Supabase Staging (`code-to-know-staging`) 狀態確認（已完成建立）
- Project Name: `code-to-know-staging`
- Project Ref: `jgtmtlrckujfkcyoheqy`（**已確認 ≠ Production Ref `ypibmyfxfhsyfdwxprpi`**）
- Project URL: `https://jgtmtlrckujfkcyoheqy.supabase.co`（實測 HTTP 401 Gateway 在線）
- **重要網路實測（2026-12-02）：** `db.jgtmtlrckujfkcyoheqy.supabase.co` 僅具備 IPv6 `AAAA` 紀錄，已確認此 Staging 專案之 IPv4 Session Pooler Host（Port 5432）為 **`aws-1-ap-northeast-1.pooler.supabase.com`**（嚴格 TLS 憑證鏈＋主機名驗證已實機通過）。

### Part 2｜本機 PowerShell 一鍵安全初始化（推薦：零密碼留存互動式腳本）
已提供零機密自動化腳本 [`scripts/database/bootstrap-supabase-staging.ps1`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/bootstrap-supabase-staging.ps1)（密碼透過 `Read-Host -AsSecureString` 隱藏輸入、預設帶入 `jgtmtlrckujfkcyoheqy`、永久阻斷 `ypibmyfxfhsyfdwxprpi`、`finally {}` 自動清除環境變數）：
```powershell
# 階段 A-ResetAndVerify（免開 SQL Editor：一鍵安全重設 Staging app_runtime 密碼並立即執行 DB-01~DB-08 驗收，不重跑 Migration、不異動資料表）：
powershell -ExecutionPolicy Bypass -File .\scripts\database\bootstrap-supabase-staging.ps1 -ResetRuntimePassword -VerifyOnly -SchemaOnly

# 階段 A-Verify（若已於 SQL Editor 重設 app_runtime 密碼，僅執行 DB-01~DB-08 安全驗收）：
powershell -ExecutionPolicy Bypass -File .\scripts\database\bootstrap-supabase-staging.ps1 -VerifyOnly -SchemaOnly

# 階段 A（全新初始化：執行 Migration、引導 RLS SQL 與安全驗收，不匯入正式資料或帳號）：
powershell -ExecutionPolicy Bypass -File .\scripts\database\bootstrap-supabase-staging.ps1 -SchemaOnly

# 階段 B（核准後再執行完整資料初始化：605 題學科 + 5 術科 + 初始管理員 + 8 項完整驗收）：
powershell -ExecutionPolicy Bypass -File .\scripts\database\bootstrap-supabase-staging.ps1
```

> 或手動分步執行下列指令（完全等效）：
```powershell
# (2.1) 執行正式 Prisma Migration（工作目錄：backend/）
cd c:\Users\user\Documents\CODE-TO-KNOW\backend
$env:NODE_ENV = "production"
$env:STAGING_SUPABASE_PROJECT_REF = "<STAGING_REF>"
$env:STAGING_SUPABASE_POOLER_HOST = "<STAGING_POOLER_HOST>"
$env:PGSSLROOTCERT = (Resolve-Path certs/prod-supabase-ca.crt).Path
$env:MIGRATION_DATABASE_URL = "postgresql://postgres.<STAGING_REF>:<POSTGRES_PASSWORD>@<STAGING_POOLER_HOST>:5432/postgres?sslmode=verify-full&sslrootcert=certs/prod-supabase-ca.crt"
npx prisma migrate deploy
```
- **(2.2) 於 `code-to-know-staging` 的 Supabase SQL Editor** 貼上 [`scripts/database/supabase_staging_least_privilege_rls.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_least_privilege_rls.sql)，僅於編輯器中替換 `<STRONG_MIGRATION_PASSWORD>` 與 `<STRONG_RUNTIME_PASSWORD>` 後按下 **Run**（確認 `COMMIT` 無錯誤）。
```powershell
# (2.3) 改用最小權限 app_runtime 播種資料並執行 8 項資料庫安全與完整性驗收
Remove-Item Env:MIGRATION_DATABASE_URL -ErrorAction SilentlyContinue
$env:DATABASE_URL = "postgresql://app_runtime.<STAGING_REF>:<RUNTIME_PASSWORD>@<STAGING_POOLER_HOST>:5432/postgres?sslmode=verify-full"
$env:CORS_ORIGIN = "https://code-to-know-staging-web.onrender.com"
$env:FRONTEND_URL = "https://code-to-know-staging-web.onrender.com"
$env:SESSION_SECRET = ([guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N"))

npx tsx prisma/seed.ts
npm run seed:theory:staging
npm run seed:practical:staging
npx tsx scripts/create-admin.ts
npm run verify:staging:db
```

### Part 3｜Render Dashboard 建立 `code-to-know-staging-api` 與 `code-to-know-staging-web`（Free \$0/月）
1. **建立 `code-to-know-staging-api`（Web Service，Free）：**
   - Repo: `Leonjay990414/CODE-TO-KNOW`｜Branch: `develop`｜Root Directory: `backend`｜Region: `Singapore`
   - **Build Command：** `npm ci --include=dev && npx prisma generate && npm run build` *(註：Render 生產環境預設 `npm ci` 會略過 devDependencies，因此必須帶 `--include=dev` 以編譯 `tsc` 與 `prisma generate`)*
   - **Start Command：** `npm run start`
   - **Health Check Path：** `/api/health`
   - **Environment Variables（不設 `COOKIE_DOMAIN`、`JWT_SECRET`、`COOKIE_SECRET`）：**
     - `NODE_ENV` = `production`
     - `STAGING_SUPABASE_PROJECT_REF` = `<STAGING_REF>`
     - `STAGING_SUPABASE_POOLER_HOST` = `<STAGING_POOLER_HOST>`
     - `DATABASE_URL` = `postgresql://app_runtime.<STAGING_REF>:<RUNTIME_PASSWORD>@<STAGING_POOLER_HOST>:5432/postgres?sslmode=verify-full`
     - `SESSION_SECRET` = `<以 node -e "console.log(require('crypto').randomBytes(48).toString('hex'))" 產生>`
     - `COOKIE_SAME_SITE` = `none`
     - `CORS_ORIGIN` = `https://code-to-know-staging-web.onrender.com`
     - `FRONTEND_URL` = `https://code-to-know-staging-web.onrender.com`
2. **建立 `code-to-know-staging-web`（Static Site，Free；絕不修改 `code-to-know-web`）：**
   - Repo: `Leonjay990414/CODE-TO-KNOW`｜Branch: `develop`｜Root Directory: `frontend`
   - **Build Command：** `npm ci && npm run build`｜**Publish Directory：** `dist`
   - **Redirects/Rewrites：** `/*` -> `/index.html` (`Rewrite`)
   - **Environment Variables：**
     - `VITE_API_URL` = `https://code-to-know-staging-api.onrender.com/api` *(若 Render 幫服務加上隨機後綴，請改填實際網址 + `/api` 並同步更新 API 的 `CORS_ORIGIN`/`FRONTEND_URL`)*
     - `VITE_DEMO_MODE` = `false`

## 四、雲端操作阻斷原因實查紀錄（2026-12-02 18:28 最新複檢）

- **即時 HTTP 探測（2026-12-02 18:28）：**
  - `https://code-to-know-web.onrender.com` -> **`HTTP 200`**（正式站維持正常且零異動）
  - `https://code-to-know-staging-api.onrender.com/api/health` -> **`HTTP 404`**（尚未建立）
  - `https://code-to-know-staging-web.onrender.com` -> **`HTTP 404`**（尚未建立）
- **授權與工具實查（2026-12-02 18:28）：**
  - 本機僅安裝 `docker.exe`，未安裝 `supabase` / `render` / `gh` CLI；無已簽入之第三方插件帳號。
  - Chrome 遠端除錯尚未開啟（`C:\Users\user\AppData\Local\Google\Chrome\User Data\DevToolsActivePort` 回報 `False` / `ENOENT`），因此無法代使用者登入 Supabase 或 Render Dashboard。
- **兩種最快繼續方式（二選一）：**
  1. **方式 A（建議，零帳號暴露）：** 由使用者依上方 **Part 1 → Part 3** 一次於 Dashboard 完成免費資源建立並執行 `powershell -ExecutionPolicy Bypass -File .\scripts\database\bootstrap-supabase-staging.ps1`，完成後回報 **Part 4** 的非機密資訊（不含任何密碼），代理隨即自動執行雲端 API 與真機 E2E 最終驗收。
  2. **方式 B（交由瀏覽器代理協助操作 Dashboard）：** 於本機 Chrome 開啟 `chrome://inspect/#remote-debugging` 啟用遠端除錯並確認已登入 Supabase 與 Render Dashboard 後通知代理繼續。

### Part 4｜完成後回報以下非機密資訊，我即接續完成最後雲端 API 與瀏覽器 12 項 E2E 最終驗收
1. Staging Supabase `<STAGING_REF>` 與 `<STAGING_POOLER_HOST>`
2. `npm run verify:staging:db` 輸出結果
3. 實際上線的 Staging API URL 與 Staging Web URL
