# WAVE CTK-STAGING-FINAL｜剩餘手動設定自動化整合與執行手冊（2026-12-04）

- **專案名稱：** 碼上學｜CODE TO KNOW（`Leonjay990414/CODE-TO-KNOW`）
- **日期：** 2026-12-04
- **工作分支：** `develop`
- **Production 正式分支：** `main`（完全凍結於 `857ebc8770b1dcce06ba9b6c550531642ce02918`）
- **Staging 目標專案：** Supabase `code-to-know-staging`（Ref：`jgtmtlrckujfkcyoheqy`）／ Render `code-to-know-staging-api` & `code-to-know-staging-web`
- **進度基準：** `CTK-CORE-01`：`UNCALCULATED`｜原 20 階段基準：`49.166860%（LOCKED）`｜原 P10 基準：`8.00%（LOCKED）`

---

## 一、TASK 01～07 自動化整合成果

### TASK 01｜完整盤點（`PASS`）
- 實測 2026-12-04 20:17：`verify:staging:smoke` 已達 **7／7 PASS**（含 `SMK-03` `x-file-name` CORS 白名單、`SMK-06` `spa=200` 與零機密洩漏、`SMK-07` Production Web HTTP 200）。
- Docker 29.9.2 與固定 Digest 官方 PostgreSQL 17.11 映像（`postgres@sha256:3540c0362c809df084ffac0ae69fe794515f9de92692f02178bcdce0ef0302ac`）運作正常；宿主機未裝原生 `pg_dump`，全面改由固定 Digest Docker 容器提供 PG 17.11 `pg_dump`／`pg_restore`／`psql`。
- 本機未納入版控之 `新增 文字文件.txt` 全程保留未動。

### TASK 02｜Staging 資料庫安全備份腳本（`PASS` 腳本與驗證／實際雲端備份 `NEEDS USER ACTION`）
- 新增 [`scripts/database/backup-supabase-staging.ps1`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/backup-supabase-staging.ps1)（UTF-8 BOM + LF）：
  - 永久阻斷 Production Ref（`ypibmyfxfhsyfdwxprpi`）與 Production Pooler（`aws-0-ap-southeast-2`）。
  - 強制 `PGSSLMODE=verify-full` + 唯讀掛載 `backend/certs/prod-supabase-ca.crt`。
  - 互動式遮罩輸入密碼（`Read-Host -AsSecureString`），僅透過容器 Stdin 管線傳遞，於 `finally {}` 立即清除記憶體，零落地、零 Log、零 Git。
  - 備份輸出至 Git 倉庫外部路徑（預設 `C:\Users\user\Documents\CODE-TO-KNOW_STAGING_BACKUPS\STAGING_<ref>_<timestamp>\`），自動產出 `.sha256` 與無機密 `backup_info.json`，並強制以 PG 17.11 執行 **`pg_restore --list`** 驗證 TOC 條目 > 0；任一步驟失敗即回傳非零結束碼阻斷後續 Migration。
  - 實測結果：`-DryRun` **PASS**、AUTH-03 Production Ref 阻斷測試 **PASS**、本機 PG dump `-VerifyDumpPath` 實測 **PASS（256 TOC entries）**、空 dump 攔截 **PASS**。

### TASK 03｜Migration #4/#5、Storage Bucket 與 RLS 一鍵安全 Rollout（`PASS` 腳本與審查／雲端執行 `NEEDS USER ACTION`）
- **重複執行安全性檢查：**
  - Migration #4（`20261203120000_add_ctk_email_01_notification_module`）與 Migration #5（`20261204000000_add_teacher_verification_batch02`）：100% 純增量 DDL（零 `DROP`／`TRUNCATE`），由 `prisma migrate deploy` 透過 `_prisma_migrations` 確保每支僅套用一次。
  - [`scripts/database/supabase_staging_teacher_storage_bucket.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_teacher_storage_bucket.sql)：採 `ON CONFLICT (id) DO UPDATE` + `DROP POLICY IF EXISTS`，100% 可重入冪等（`public=false`、5 MB、4 種 MIME、零公開 Policy）。
  - [`scripts/database/supabase_staging_least_privilege_rls.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_least_privilege_rls.sql)：採 `CREATE OR REPLACE FUNCTION`、`DROP POLICY IF EXISTS` 與 **`<KEEP_EXISTING>`** 安全模式，重跑時絕不更動既有 `app_runtime`/`migration_admin` 密碼。
- 新增一鍵串聯腳本 [`scripts/database/rollout-supabase-staging.ps1`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/rollout-supabase-staging.ps1)（UTF-8 BOM + LF）：
  1. **Step 1/4（強制備份閘門）**：呼叫 `backup-supabase-staging.ps1` 完成 Staging 備份與 `pg_restore --list`（失敗即硬中止，零雲端異動）。
  2. **Step 2/4（Migration #4 & #5）**：`npx prisma migrate deploy` + `npx prisma migrate status`。
  3. **Step 3/4（Storage Bucket + 安全 RLS 同步）**：透過 PG 17 Docker `psql -v ON_ERROR_STOP=1`（`verify-full`）自動執行 Private Bucket SQL 與 `<KEEP_EXISTING>` 模式之 RLS SQL（**免手動貼上 SQL Editor、絕不輪換線上密碼**）。
  4. **Step 4/4（自動化驗收）**：以最小權限 `app_runtime` 執行升級版 `verify:staging:db`（新增 **`DB-09`** 驗證 43 張表、7 張新表、BATCH 02 欄位與三表雙重 Append-Only）。
  - 實測結果：`-DryRun` **PASS（0 資料庫連線、0 寫入）**。

### TASK 04｜Render Staging 環境變數核對（`PASS` 程式碼與文件／Dashboard 填入 `NEEDS USER ACTION`）
- 已核對 `backend/src/config/env.ts`、`backend/.env.example`、`backend/src/services/teacher-document-storage.service.ts` 與 `verify-staging-smoke.ts` 完全一致且零機密提交。
- Staging API（`code-to-know-staging-api`）待填入之私有儲存環境變數：

| 變數名稱 | 建議值 / 來源 | 機密等級 |
|---|---|---|
| `SUPABASE_STORAGE_URL` | `https://jgtmtlrckujfkcyoheqy.supabase.co` | 非機密（AUTH-03 自動阻斷 Production Ref） |
| `SUPABASE_STORAGE_SERVICE_KEY` | Supabase Staging → Project Settings → API → `service_role` secret | **高度機密（僅設於 Render Dashboard，嚴禁入 Git）** |
| `TEACHER_DOCS_BUCKET` | `teacher-verification-docs` | 非機密（預設即為此值） |

### TASK 05｜GAS Email 整合與 OAuth 手動清單（`PASS` 程式碼與 26 項測試／Gmail OAuth `NEEDS USER ACTION`）
- `gas/` 6 檔（`appsscript.json`、`Main.gs`、`Security.gs`、`Templates.gs`、`Mailer.gs`、`README_GAS_DEPLOYMENT.md`）完整無硬編碼 Secret，已通過 Node VM 實跑 26 項自動化驗證（HMAC-SHA256 v1、±300s 時間窗、`CacheService` 15 分鐘防重放、單一收件人、8 樣板 XSS／CRLF 跳脫、後端＋GAS 雙層 `EMAIL_TEST_RECIPIENT_ALLOWLIST` 防誤寄）。
- Render Staging API 啟用 GAS Email 所需環境變數（待 GAS Web App OAuth 部署完成後填入）：
  - `EMAIL_PROVIDER=gas`（未完成前維持 `disabled` 即可安全運作）
  - `GAS_WEBHOOK_URL=https://script.google.com/macros/s/<DEPLOYMENT_ID>/exec`
  - `GAS_HMAC_SECRET=<64 字元高熵 hex，與 GAS Script Properties 的 CTK_GAS_HMAC_SECRET 一致>`
  - `GAS_REQUEST_TIMEOUT_MS=12000`
  - `EMAIL_APP_BASE_URL=https://code-to-know-staging-web.onrender.com`
  - `EMAIL_DAILY_SOFT_LIMIT=85`
  - `EMAIL_MANDATORY_RESERVE=15`
  - `EMAIL_TEST_RECIPIENT_ALLOWLIST=<僅填您自己的測試信箱，逗號分隔>`

### TASK 06｜Staging Seed 安全檢查與前後驗證（`PASS` 乾跑驗證／雲端執行 `NEEDS USER ACTION`）
- **不覆蓋既有使用者資料確認：**
  - `prisma/seed.ts`：僅對 `Role` 4 筆（`STUDENT`、`TEACHER`、`ADMIN`、`PLATFORM_ADMIN`）執行 `upsert`。
  - `prisma/seed-theory-questions.ts`：2026-12-04 實測 `--dry-run` **PASS（605 有效題、2,420 選項、0 DB 寫入）**；採決定性 UUID 與 `ON CONFLICT DO UPDATE`，不觸及 `User`、`ExamAttempt`、`TeacherApplication`。
  - `prisma/seed-practical-tasks.ts`：2026-12-04 實測 `--dry-run` **PASS（5 大官方題組、71 步驟、0 DB 寫入）**；採決定性 ID，不觸及學員練習紀錄。
  - `scripts/create-admin.ts`：**高風險提示** — 若輸入的 `ADMIN_EMAIL` 已存在，會覆寫該帳號密碼並賦予 `ADMIN`；請使用**專屬 Staging Admin Email**（勿填既有一般測試帳號）。
- **執行前／執行後指令：**
  - 執行前檢查（唯讀快照）：`.\scripts\database\bootstrap-supabase-staging.ps1 -VerifyOnly -SchemaOnly`
  - 確認後執行 Seed：`.\scripts\database\bootstrap-supabase-staging.ps1 -SeedOnly`
  - 執行後驗證（DB-01～DB-09 全數檢核）：`.\scripts\database\bootstrap-supabase-staging.ps1 -VerifyOnly`

---

## 二、使用者一鍵操作精簡清單（只需 3 步驟）

1. **一鍵完成 Staging 備份 ＋ Migration #4/#5 ＋ Private Bucket ＋ 安全 RLS 同步 ＋ DB-01～DB-09 驗證：**
   ```powershell
   .\scripts\database\rollout-supabase-staging.ps1
   ```
   > 過程將以隱藏遮罩提示輸入 Staging `postgres` 密碼與既有 `app_runtime` 密碼；若 Step 1 備份或 `pg_restore --list` 失敗將自動硬中止，零資料風險。
2. **（可選，確認備份完成後）執行 Staging Seed 載入角色與題庫：**
   ```powershell
   .\scripts\database\bootstrap-supabase-staging.ps1 -SeedOnly
   ```
3. **Render Dashboard 與 Gmail/GAS OAuth：**
   - Render **`code-to-know-staging-api`** → **Environment** 新增 3 項 Storage 變數（`SUPABASE_STORAGE_URL`、`SUPABASE_STORAGE_SERVICE_KEY`、`TEACHER_DOCS_BUCKET`）。
   - 依 [`gas/README_GAS_DEPLOYMENT.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/README_GAS_DEPLOYMENT.md) 建立專用 Gmail（2FA）、貼上 `gas/`、設定 Script Properties、部署 Web App 並完成 Google OAuth，最後填入 Render Email 環境變數。
   - 最後執行 `npm --prefix backend run verify:staging:smoke` 複檢 **7/7 PASS**。

---

## 三、2026-12-04 20:40 Render Staging 部署收尾實測紀錄（BATCH 01）

### 3.1 線上端點實測結果（唯讀零寫入）
- **Staging API（`https://code-to-know-staging-api.onrender.com`）：Live（行為驗證 `PASS`／確切 Render 部署 SHA 與 Dashboard 欄位 `UNKNOWN`）**
  - `GET /api/health` → **HTTP 200**（`status=healthy`、`database.status=connected`、`latencyMs=1100`）
  - 唯讀路由探測：`/api/notifications/preferences` → `HTTP 401`、`/api/admin/teacher-applications/<uuid>` → `HTTP 401`、`/api/teachers/applications` → `HTTP 401`、`OPTIONS` `x-file-name` → `allowFileName=true`（實證已包含 CTK-EMAIL-01 與 BATCH 02 路由與 CORS；因本環境無 Render CLI／Dashboard 權限，確切 Render Deployed Commit SHA、Root Directory、Build/Start Command、Auto-Deploy 設定誠實標記為 **`UNKNOWN`**）。
- **Staging Web（`https://code-to-know-staging-web.onrender.com`）：Live（行為驗證 `PASS`／確切 Render 部署 SHA 與 Dashboard 欄位 `UNKNOWN`）**
  - `/` → **HTTP 200**（`hasRoot=True`）、`/certifications` → **HTTP 200**、`/verify-email` → **HTTP 200**、`/reset-password` → **HTTP 200**。
  - 線上 Bundle：`./assets/index-B_4TYmWE.js`（實測內含 `resubmit`、`request-revision`、`purge-expired`、`https://code-to-know-staging-api.onrender.com/api`，且 `leakFree=True` 零機密外洩）。
- **Staging Smoke Test（`verify:staging:smoke`，20:40:27）：7／7 PASS（0 FAIL）**。
- **雲端資料庫 Migration #4/#5 與 DB-01～DB-09 狀態：`UNKNOWN`**（本機無 Staging 資料庫憑證，未直連雲端庫；待使用者確認或執行 `rollout-supabase-staging.ps1` 後回填）。
- **Production 隔離確認（`PASS`）：** `main === origin/main === 857ebc8770b1dcce06ba9b6c550531642ce02918` 凍結未動；Production Web（`https://code-to-know-web.onrender.com`）HTTP 200 正常；Production Supabase（`ypibmyfxfhsyfdwxprpi`）全程零存取。

