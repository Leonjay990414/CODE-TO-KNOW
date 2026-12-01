# CODE TO KNOW｜獨立 Supabase Staging 與 Render 測試環境部署藍圖
## SUPABASE STAGING + RENDER STAGING ARCHITECTURE & ISOLATION RUNBOOK

**任務代號：** `CTK-CORE-01-STAGING-CLOUD-READINESS-AND-SECURITY-AUDIT`
**WAVE：** `FULL WEBSITE COMPLETION`
**BATCH：** `SUPABASE STAGING ARCHITECTURE`
**審查更新日期：** 2026-12-01
**工作分支：** `develop`
**核心架構拍板：**
1. **不新增 Render PostgreSQL**，改採單一資料庫技術棧：**獨立 Supabase Staging 專案（`code-to-know-staging`，Free Tier \$0 / 月）**，與未來 Supabase Production（`code-to-know-prod`）100% 同構且免除 Render Free DB 30 天強制刪除風險。
2. **正式網站 `code-to-know-web` 維持 `main` 分支完全不動**；**正式資料庫 `code-to-know-prod`（Ref `ypibmyfxfhsyfdwxprpi`）永久封存隔離（AUTH-03）**，程式碼強制阻斷任何 Staging Runtime、Migration 或 Seed 寫入。
3. **不降低任何安全標準（零 `BYPASSRLS`）**：Staging 與 Production 同樣強制 `rejectUnauthorized: true` + `backend/certs/prod-supabase-ca.crt` Root CA 釘選、`app_runtime` 最小權限（**`NOBYPASSRLS`** + 顯式逐表 Role-Scoped RLS Policies，禁用 `postgres` 超級使用者）、`AuditLog` 雙層 Append-Only 防篡改（Table ACL + RLS）、`anon`/`authenticated` `REVOKE ALL` 與 CSRF Double-Submit Cookie 防護。

---

## 一、進度基準鎖定宣告（VERBATIM BASELINE LOCKS）

- **原 20 Phase 基準：** `49.166860% LOCKED`
- **P10 基準：** `8.00% LOCKED`
- **CTK-CORE-01 整體進度：** `UNCALCULATED`（不得自行推算）
- **Master Wave：** `UNKNOWN`（不得自行編造）
- **Preview Deployment Batch：** `UNKNOWN`（不得自行編造）
- **最終交付期限：** `2026-12-13 23:59:59`

---

## 二、正式環境（Production）與獨立測試環境（Staging）嚴格隔離拓撲

| 構面 | 正式環境（Production — 零異動） | 獨立測試環境（Staging — 本次支援架構） |
| :--- | :--- | :--- |
| **前端 Static Site** | `code-to-know-web`（`https://code-to-know-web.onrender.com`） | **`code-to-know-staging-web`**（`https://code-to-know-staging-web.onrender.com`） |
| **Git 分支** | **`main`（嚴禁變更）** | **`develop`** |
| **後端 Web Service** | *(未啟用，不屬本次異動)* | **`code-to-know-staging-api`**（`https://code-to-know-staging-api.onrender.com`，Free \$0/月） |
| **資料庫服務** | Supabase **`code-to-know-prod`**<br/>Ref: `ypibmyfxfhsyfdwxprpi`（**AUTH-03 永久阻斷**） | Supabase **`code-to-know-staging`**（Free \$0/月，第 2 座免費專案）<br/>Ref: 透過 `STAGING_SUPABASE_PROJECT_REF` 指定（嚴禁等於 `ypibmyfxfhsyfdwxprpi`） |
| **TLS 憑證驗證** | `rejectUnauthorized: true` + `prod-supabase-ca.crt` | `rejectUnauthorized: true` + `prod-supabase-ca.crt`（**100% 同級安全**） |
| **Runtime 資料庫角色** | `app_runtime.<prod_ref>` | `app_runtime.<staging_ref>`（同樣禁用 `postgres` 與 `migration_admin`） |
| **Migration 資料庫角色** | `migration_admin.<prod_ref>`（Port `5432`） | `migration_admin.<staging_ref>`（Port `5432`，禁用 Port `6543` 與 `app_runtime`） |
| **資料性質限制** | 正式資料（本任務零接觸） | **僅限測試假資料與檢定題庫；嚴禁存放真實重要個人資料** |

```mermaid
flowchart TD
    subgraph ProdZone ["正式環境（嚴禁修改與連線）"]
        ProdWeb["code-to-know-web<br>Branch: main"]
        ProdDB[("Supabase code-to-know-prod<br>Ref: ypibmyfxfhsyfdwxprpi<br>AUTH-03 程式碼永久阻斷")]
    end

    subgraph StagingZone ["獨立 Staging 環境（全程 Free \$0/月，Branch: develop）"]
        StageWeb["code-to-know-staging-web<br>Render Static Site / develop<br>VITE_API_URL -> staging-api"]
        StageAPI["code-to-know-staging-api<br>Render Web Service / develop<br>STAGING_SUPABASE_PROJECT_REF<br>SameSite=None; Secure; trust proxy=1"]
        StageDB[("Supabase code-to-know-staging<br>PG17 Free (500MB, 無 30 天刪庫)<br>app_runtime NOBYPASSRLS + RLS Policies + AuditLog ACL")]
    end

    Tester["測試者瀏覽器 (Chrome / Edge)"] -->|HTTPS| StageWeb
    Tester -->|HTTPS + Cookie/CSRF| StageAPI
    StageAPI -->|TLS verify-full + prod-supabase-ca.crt| StageDB
    StageWeb -.->|建置期綁定 VITE_API_URL| StageAPI

    classDef prod fill:#F8E8E8,stroke:#B85C5C,stroke-width:2px;
    classDef stage fill:#EBF2EE,stroke:#5A7D6C,stroke-width:2px;
    class ProdWeb,ProdDB prod;
    class StageWeb,StageAPI,StageDB stage;
```

---

## 三、免費方案費用與資源限制確認（全程 \$0 / 月）

| 服務項目 | 方案 | 月費 | 規格與限制說明 |
| :--- | :---: | :---: | :--- |
| **Supabase `code-to-know-staging`** | **Free** | **\$0** | 組織免費配額 2 座 Active 專案（現有 1 座 prod，尚餘 1 座配額）；500 MB DB / 500 MB RAM；**無 30 天強制刪除**，僅連續 7 天完全無流量時 Pause，一鍵喚醒且資料不遺失。 |
| **Render `code-to-know-staging-api`** | **Free** | **\$0** | 512 MB RAM / 750 小時/月；閒置 15 分鐘自動休眠（冷啟動 30～60 秒）；無 Render Shell（Migration / Seed 由本機安全終端機透過 Pooler 5432 執行）。 |
| **Render `code-to-know-staging-web`** | **Free** | **\$0** | 獨立靜態站台託管，完全不更動既有 `code-to-know-web`（`main` 分支）。 |

---

## 四、程式碼層級隔離與安全防護機制（均已於 `develop` 實作並通過單元測試）

1. **`STAGING_SUPABASE_PROJECT_REF` 專用隔離閘門（[`db-validation.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/db-validation.ts)、[`env.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts)）：**
   - `getApprovedStagingProjectRef()` 驗證格式，若值等於 `ypibmyfxfhsyfdwxprpi` 立即拋出 `[STAGING CONFIG ERROR]` 阻斷啟動。
   - 設定 `STAGING_SUPABASE_PROJECT_REF` 後，`validateCloudRuntimeDatabaseUrl()` 與 `validateMigrationDatabaseUrl()` 進入 Staging 隔離模式：**只放行該獨立 Staging Project Ref，並主動阻斷任何指向 Production Ref `ypibmyfxfhsyfdwxprpi` 的連線**。
   - **角色權限零降級**：Staging Runtime 依然僅允許 `app_runtime`（禁止 `postgres` 與 `migration_admin`）；Staging Migration 依然禁用 Port `6543` 與 `app_runtime`。
2. **Seed 腳本永久阻斷 Production Ref（[`db-validation.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/db-validation.ts)、[`seed-theory-questions.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/seed-theory-questions.ts)、[`seed-practical-tasks.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/seed-practical-tasks.ts)）：**
   - `validateSeedDatabaseUrl()` **在任何環境變數組合下永久阻斷 `ypibmyfxfhsyfdwxprpi`（AUTH-03）**。
   - 對 Supabase 執行 Seed 時，必須明確設定 `STAGING_SUPABASE_PROJECT_REF`、精準比對 Ref、資料庫名須為 `postgres`、必須啟用 SSL，並自動透過 [`supabase-ca.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/supabase-ca.ts) 載入 `prod-supabase-ca.crt` 以 `rejectUnauthorized: true` 建立加密連線。
3. **共用 Supabase Root CA 憑證模組（[`supabase-ca.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/supabase-ca.ts)、[`database.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/database.ts)）：**
   - 無論 Runtime（Prisma Pool）或獨立 Seed 腳本，連線 Supabase Staging 皆強制載入 [`backend/certs/prod-supabase-ca.crt`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/certs/prod-supabase-ca.crt) 並鎖定 `rejectUnauthorized: true`。

---

## 五、下一步 Dashboard 操作手冊（待您授權操作；本次尚未建立雲端資源）

### 步驟 A｜於 Supabase Dashboard 建立獨立 Staging 專案（Free \$0 / 月）

1. 登入 Supabase Dashboard -> 點擊 **New project**（確認位於同一 Free 組織第 2 個免費專案額度內，月費 \$0）。
2. 填寫專案設定：
   - **Name：** `code-to-know-staging`
   - **Database Password：** 產生高強度隨機密碼並存於本機密碼管理器（**嚴禁寫入 Git 或專案文件**）。
   - **Region：** 建議 **Southeast Asia (Singapore)**（與 Render Singapore 同區最低延遲）。
3. 專案建置完成後，記下：
   - **Project Reference (`<STAGING_REF>`)**：確認**絕對不是** `ypibmyfxfhsyfdwxprpi`。
   - **Session Pooler Host (`<STAGING_POOLER_HOST>`)**：於 **Connect -> Session pooler (Port 5432)** 複製（例如 `aws-0-ap-southeast-1.pooler.supabase.com`）。

---

### 步驟 B｜本機執行正式 Prisma Migration 至 Supabase Staging（工作目錄：`backend/`）

> [!NOTE]
> `backend/prisma/migrations/` 已透過 [`20261201000000_sync_exam_practical_wrongquestion_fields`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/migrations/20261201000000_sync_exam_practical_wrongquestion_fields/migration.sql) 補齊全部 7 個欄位與 1 個索引，與 `schema.prisma` 100% 一致，可直接使用正式 **`npx prisma migrate deploy`** 建立 37 張完整業務表與 `_prisma_migrations` 紀錄。

```powershell
cd c:\Users\user\Documents\CODE-TO-KNOW\backend

$env:NODE_ENV = "production"
$env:STAGING_SUPABASE_PROJECT_REF = "<STAGING_REF>"
$env:STAGING_SUPABASE_POOLER_HOST = "<STAGING_POOLER_HOST>"
$env:PGSSLROOTCERT = (Resolve-Path certs/prod-supabase-ca.crt).Path
$env:MIGRATION_DATABASE_URL = "postgresql://postgres.<STAGING_REF>:<POSTGRES_PASSWORD>@<STAGING_POOLER_HOST>:5432/postgres?sslmode=verify-full&sslrootcert=certs/prod-supabase-ca.crt"

# 使用正式 Migration 管線建立全部 37 張資料表（強制使用官方 Root CA 進行 verify-full 校驗）
npx prisma migrate deploy
```

---

### 步驟 C｜於 Supabase Staging SQL Editor 套用零 `BYPASSRLS` 最小權限與 RLS 強化腳本

> [!IMPORTANT]
> 1. 請再次核對左上角專案名稱為 **`code-to-know-staging`**（絕對不是 `code-to-know-prod`！）。
> 2. 請直接複製已通過本機 PG17.11 實測驗證的獨立腳本 [`scripts/database/supabase_staging_least_privilege_rls.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_least_privilege_rls.sql) 至 SQL Editor，於本機替換 `<STRONG_MIGRATION_PASSWORD>` 與 `<STRONG_RUNTIME_PASSWORD>` 後執行。
> 3. 本腳本全程包覆於 `BEGIN; ... COMMIT;` 交易內，包含：
>    - 以 **`NOBYPASSRLS`** 建立 `migration_admin` 與 `app_runtime`（杜絕全域 RLS 繞過與 Hosted Supabase 缺 SUPERUSER 報錯）。
>    - 將 37 張業務表、Sequence 與 `AnnouncementStatus` Enum 所有權轉移至 `migration_admin`，並設定 `ALTER DEFAULT PRIVILEGES FOR ROLE migration_admin`（Sequence 僅 `USAGE, SELECT`，嚴格剔除 `UPDATE`）。
>    - 對 `PUBLIC`、`anon`、`authenticated` 執行 `REVOKE ALL`（PostgREST 零權限外洩）。
>    - 全數啟用 RLS，對 35 張一般業務表建立 `FOR ALL TO app_runtime`，對 `AuditLog` 實施**雙層 Append-Only 防護**（Table ACL `REVOKE UPDATE, DELETE, TRUNCATE` ＋ RLS 僅允許 `SELECT` / `INSERT`），並徹底隔離 `_prisma_migrations`。

---

### 步驟 D｜以 `app_runtime`（嚴禁 `postgres`）執行 Staging 角色、題庫、術科 Seed 與測試管理員建立

> [!NOTE]
> `validateSeedDatabaseUrl()` 已強制拒絕 `postgres` 超級使用者執行 Staging Seed，全部 4 支腳本均以最小權限 `app_runtime.<STAGING_REF>` 並強制載入 `prod-supabase-ca.crt`（`rejectUnauthorized: true`）執行。

```powershell
cd c:\Users\user\Documents\CODE-TO-KNOW\backend

$env:NODE_ENV = "production"
$env:STAGING_SUPABASE_PROJECT_REF = "<STAGING_REF>"
$env:STAGING_SUPABASE_POOLER_HOST = "<STAGING_POOLER_HOST>"
$env:DATABASE_URL = "postgresql://app_runtime.<STAGING_REF>:<RUNTIME_PASSWORD>@<STAGING_POOLER_HOST>:5432/postgres?sslmode=verify-full"
# 以下三項僅供本機 CLI 通過 env.ts 生產模式檢核（僅存於記憶體，不寫入檔案或 Git）
$env:CORS_ORIGIN = "https://code-to-know-staging-web.onrender.com"
$env:FRONTEND_URL = "https://code-to-know-staging-web.onrender.com"
$env:SESSION_SECRET = ([guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N"))

# 1. 播種三大系統角色 (STUDENT, TEACHER, ADMIN)
npx tsx prisma/seed.ts

# 2. 播種 17300 官方學科 605 題與 2,420 選項（自動使用 prod-supabase-ca.crt + rejectUnauthorized: true）
npm run seed:theory:staging

# 3. 播種 17300 官方五大術科題組與 71 檢核步驟
npm run seed:practical:staging

# 4. 建立 Staging 測試管理員帳號（僅供測試用假帳密）
npx tsx scripts/create-admin.ts

# 5. 執行零機密自動化資料庫安全與資料完整性驗收（驗證表、索引、RLS、NOBYPASSRLS、AuditLog Append-Only 與 Seed 筆數）
npm run verify:staging:db
```

---

### 步驟 E｜於 Render Dashboard 建立獨立 Staging API 與 Staging Web（全程 Free \$0/月）

> [!CAUTION]
> **切勿修改既有正式 Static Site `code-to-know-web`（保留 `main` 分支完全不動）！**

1. **建立 `code-to-know-staging-api`（Render Web Service，Free \$0/月）：**
   - **Repo / Branch / Root Directory：** `Leonjay990414/CODE-TO-KNOW` / `develop` / `backend`
   - **Build Command：** `npm ci --include=dev && npx prisma generate && npm run build`
   - **Start Command：** `npm run start`
   - **Health Check Path：** `/api/health`
   - **Environment Variables（每項均對應程式碼，不設 `COOKIE_DOMAIN`、`JWT_SECRET`、`COOKIE_SECRET`）：**
     - `NODE_ENV` = `production`
     - `STAGING_SUPABASE_PROJECT_REF` = `<STAGING_REF>`
     - `STAGING_SUPABASE_POOLER_HOST` = `<STAGING_POOLER_HOST>`
     - `DATABASE_URL` = `postgresql://app_runtime.<STAGING_REF>:<RUNTIME_PASSWORD>@<STAGING_POOLER_HOST>:5432/postgres?sslmode=verify-full`
     - `SESSION_SECRET` = `<以 node -e "console.log(require('crypto').randomBytes(48).toString('hex'))" 產生>`
     - `COOKIE_SAME_SITE` = `none`
     - `CORS_ORIGIN` = `https://code-to-know-staging-web.onrender.com`
     - `FRONTEND_URL` = `https://code-to-know-staging-web.onrender.com`
2. **建立 `code-to-know-staging-web`（Render Static Site，Free \$0/月）：**
   - **Repo / Branch / Root Directory：** `Leonjay990414/CODE-TO-KNOW` / `develop` / `frontend`
   - **Build Command：** `npm ci && npm run build`
   - **Publish Directory：** `dist`
   - **Redirects/Rewrites：** `/*` -> `/index.html` (`Rewrite`)
   - **Environment Variables：**
     - `VITE_API_URL` = `https://code-to-know-staging-api.onrender.com/api`
     - `VITE_DEMO_MODE` = `false`
3. **部署後執行自動化端對端驗收：**
   ```powershell
   cd c:\Users\user\Documents\CODE-TO-KNOW\backend
   npm run verify:staging -- --api-url https://code-to-know-staging-api.onrender.com --origin https://code-to-know-staging-web.onrender.com
   ```
