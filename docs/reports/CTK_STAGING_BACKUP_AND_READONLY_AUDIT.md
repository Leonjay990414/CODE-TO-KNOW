# CODE TO KNOW 2.0｜Stage 3：Staging 備份與唯讀檢查報告

- **檢查時間**：2026-12-17T18:02+08:00
- **授權範圍**：僅限 Staging 環境（Supabase Ref `jgtmtlrckujfkcyoheqy`、分支 `develop`、Render `code-to-know-staging-web` / `code-to-know-staging-api`）；本輪零程式修改、零 Git Push/Commit、零雲端寫入與 Migration、零 Production 碰觸。

---

## 一、明確結論總覽

| 核心問題 | 狀態 | 明確結論 |
| --- | :---: | --- |
| 1. 是否已成功完成 **2026-12-17 最新** Staging 備份？ | **BLOCKED / NEEDS USER ACTION** | 備份腳本前置隔離與工具檢查已通過（**PASS**），但執行線上 `pg_dump` 須由使用者於互動式終端輸入 Staging `postgres.jgtmtlrckujfkcyoheqy` 隱藏密碼（且環境中無預存 Staging 密碼／Token），故無法自動完成最新傾印。 |
| 2. 既有最新 Staging 備份是否可用？ | **PASS（完整性）／ FAIL（時效性）** | 現存最新完整備份為 **2026-12-04 20:32**（`503,618` bytes、SHA-256 吻合、`pg_restore --list` 驗證 **761** 個 TOC 項目完好）；但已距今 **13 天**（且 2026-12-15 資料夾均為空），**不足以直接作為今日 Migration 前的唯一還原點**。 |
| 3. 哪些 Migration 尚未在 Staging 執行？ | **BLOCKED** | 因無 Staging DB 查詢憑證與 `supabase` CLI，無法直接讀取 Staging `_prisma_migrations`；三支待檢核 Migration（`#15`、`#16`、`#17`）於 Staging 的實際已套用狀態標記為 **BLOCKED（禁止猜測）**。 |
| 4. 目前是否可以安全進入下一階段（直接執行 Migration）？ | **FAIL（暫不可直接執行）** | 必須先解決兩項前置閘門：(1) 取得 Staging DB 密碼並產出通過 `pg_restore --list` 驗證的 **2026-12-17 最新備份**；(2) 先以唯讀連線確認 `#15`/`#16`/`#17` 實際 `_prisma_migrations` 缺口與 Render Dashboard 環境變數。 |
| 5. 下一階段需要使用者另行核准／提供的操作？ | **NEEDS USER ACTION** | 需使用者：(1) 於本機互動輸入 Staging `postgres.jgtmtlrckujfkcyoheqy` 密碼執行最新備份；(2) 確認 Render Dashboard Staging 環境變數（含 Storage / Email / DB）；(3) 核准後依序執行 Staging `prisma migrate deploy`、`supabase_staging_avatar_storage.sql`、`apply_ctk_staging_rls_policies()` 及真實 E2E 驗收。 |

---

## 二、各項細部檢查結果

### 1. Staging Project 身分與備份工具安全檢查

| 檢查項目 | 狀態 | 實測證據 |
| --- | :---: | --- |
| Staging Project Ref 與 Production 隔離檢核 | **PASS** | `scripts/database/backup-supabase-staging.ps1 -DryRun`（Exit `0`）：鎖定 `jgtmtlrckujfkcyoheqy` 與 `aws-1-ap-northeast-1.pooler.supabase.com:5432`，永久阻斷 Production Ref `ypibmyfxfhsyfdwxprpi` 與 Pooler `aws-0-ap-southeast-2`。 |
| TLS Root CA 與工具環境檢查 | **PASS** | Docker Desktop 運行中（`DockerServer=29.9.2`）；`backend/certs/prod-supabase-ca.crt`（`1,367` bytes，CA SHA-256 `700723581420DD1A...`）已驗證；Pinned 映像 `postgres@sha256:3540c036...` 提供 `pg_dump (PostgreSQL) 17.11` 與 `pg_restore (PostgreSQL) 17.11`。 |
| 備份路徑與 Git 隔離檢查 | **PASS** | 備份目錄 `C:\Users\user\Documents\CODE-TO-KNOW_STAGING_BACKUPS` 位於 Git 倉庫外，`git status --short` 確認零備份檔案受 Git 追蹤。 |
| 互動式執行 2026-12-17 即時備份 | **BLOCKED** | 腳本強制使用 `Read-Host -AsSecureString` 互動輸入 `postgres.jgtmtlrckujfkcyoheqy` 密碼；系統環境與 `.env` 無任何 Staging DB 密碼、`STAGING_DATABASE_URL` 或 `SUPABASE_ACCESS_TOKEN`。 |

### 2. 既有備份完整性、SHA-256 與可還原性評估

針對目前唯一完整實體備份 `STAGING_jgtmtlrckujfkcyoheqy_20261204_203207` 執行唯讀驗證（不執行實際還原）：

| 項目 | 實測數值 / 狀態 |
| --- | --- |
| 備份檔案路徑 | `C:\Users\user\Documents\CODE-TO-KNOW_STAGING_BACKUPS\STAGING_jgtmtlrckujfkcyoheqy_20261204_203207\code_to_know_staging_jgtmtlrckujfkcyoheqy_20261204_203207.dump` |
| 檔案大小 | `503,618` bytes（非空） |
| 備份格式 | PostgreSQL Custom Format（`pg_dump -Fc --no-owner --no-acl`） |
| SHA-256 雜湊值 | `8D296DE92309288D0B61E6FBFAE10488D50DD5213E36EBE4554801E1C0C91334`（與 `.sha256` 紀錄完全一致 — **PASS**） |
| `pg_restore --list` 驗證 | 執行 `backup-supabase-staging.ps1 -VerifyDumpPath ...` Exit `0`，檢出 **761** 個 TOC 項目 — **PASS（格式可辨識、具可還原結構）** |
| 備份涵蓋範圍與時效評估 | **FAIL（過期）**：僅涵蓋 `jgtmtlrckujfkcyoheqy` 的 PostgreSQL `postgres` 邏輯結構與 2026-12-04 當時資料（不含 Supabase Storage 檔案，也不含 2026-12-05 至 2026-12-17 的 Staging 異動）；2026-12-15 的 8 個備份資料夾均為空。**不可略過今日最新備份即執行 Migration。** |

---

## 三、Prisma Migration 唯讀檢查（SQL 結構、相依與鎖表風險）

- **本機 Prisma 基準（`PASS`）**：`backend/prisma/schema.prisma` 共 **82** Models、**9** Enums；`backend/prisma/migrations` 共 **17** 支遷移檔，本機 PostgreSQL 17 已全數同步（`Database schema is up to date!`）。
- **Staging `_prisma_migrations` 實際狀態（`BLOCKED`）**：無 Staging DB 連線憑證與 `supabase` CLI，無法直接查詢雲端 `_prisma_migrations` 與實際表結構；間接 HTTP 探測（`/api/health` 200、`/api/auth/sessions` 401、`/api/auth/identity/legal` 401、`/api/analytics/catalog` 200）僅證實後端程式已部署，無法證實 DB Migration 已套用。

| Migration | 雲端狀態 | SQL 內容與結構異動 | 鎖表與既有資料相容性評估 | 順序依賴與 RLS 影響 |
| --- | :---: | --- | --- | --- |
| `#15` `20261214000000_membership_upgrade_and_bidirectional_sync` | **BLOCKED** | `ALTER TABLE` 為 `"TeacherApplication"` (`+syncVersion`)、`"User"` (`+avatarPresetId`, `+avatarType`, `+birthday`, `+gender`, `+lastOriginEnv`, `+syncVersion`)、`"UserProfile"` (`+syncVersion`)；新建 **7** 張表（`VerificationChallenge`、`ProfileChangeLog`、`SyncOutboxEvent`、`SyncInboxReceipt`、`SyncConflictQueue`、`SyncWatermark`、`SyncAuditLog`）、**20** 個索引、**2** 條 `ON DELETE CASCADE` 外鍵。 | 零 `DROP`/`TRUNCATE`/`DELETE`；新增欄位均含常數預設或可為 NULL（PG 17 屬中繼資料 O(1) 擴增）；`ALTER TABLE` 與 `ADD CONSTRAINT` 會對 `"User"`、`"UserProfile"`、`"TeacherApplication"` 取得短暫 `ACCESS EXCLUSIVE` / `SHARE ROW EXCLUSIVE` 鎖。**注意**：SQL 未使用 `IF NOT EXISTS`，僅能由 `_prisma_migrations` 控制單次執行。 | 依賴早期核心表；執行後須同步 `supabase_staging_least_privilege_rls.sql`（其中 `ProfileChangeLog` 與 `SyncAuditLog` 須鎖定嚴格 Append-Only ACL + RLS）。 |
| `#16` `20261215000000_add_first_party_cookie_analytics` | **BLOCKED** | 以 `CREATE TABLE IF NOT EXISTS` 與 `CREATE [UNIQUE] INDEX IF NOT EXISTS` 新建 **4** 張表（`cookie_consents`、`analytics_events`、`analytics_daily_summaries`、`analytics_retention_logs`）及 **10** 個索引。 | **完全冪等、零 `ALTER TABLE`、零既有表外鍵鎖定、零資料刪除或覆蓋**，相容性風險極低。 | 不依賴 `#15`；執行後須執行 `apply_ctk_staging_rls_policies()` 授權 `app_runtime`（`analytics_retention_logs` 為 Append-Only）。 |
| `#17` `20261216000000_add_user_private_identity_and_legal_name` | **BLOCKED** | 以 `CREATE TABLE IF NOT EXISTS` 新建 `"user_private_identities"`、1 個 Unique Index（`userId`）、1 個普通 Index（`legalNameVerifiedAt`），以及條件式外鍵 `"user_private_identities_userId_fkey"` 參照 `"User"("id")` `ON DELETE CASCADE ON UPDATE CASCADE`。 | 零既有欄位異動、不接觸 `"User"."displayName"` 或 `"UserProfile"."nickname"`；僅於建立外鍵時對 `"User"` 取得短暫 `SHARE ROW EXCLUSIVE` 鎖。已具備專屬回滾腳本 `scripts/database/rollback_20261216000000_user_private_identity.sql`。 | 依 Prisma 時間戳順序接續 `#15 -> #16` 執行；**必須補跑** `supabase_staging_least_privilege_rls.sql` 權限轉移與 `apply_ctk_staging_rls_policies()`，否則 `app_runtime` 將無權存取 `"user_private_identities"`。 |

---

## 四、Storage 唯讀檢查（`scripts/database/supabase_staging_avatar_storage.sql`）

| 檢查項目 | 狀態 | 說明 |
| --- | :---: | --- |
| 腳本設計安全性審查 | **PASS** | `supabase_staging_avatar_storage.sql` 建立／更新 `user-avatars` Bucket 並強制鎖定：`public = false`、`file_size_limit = 2097152`（2 MB）、`allowed_mime_types = ['image/png', 'image/jpeg', 'image/webp']`；並透過 `DROP POLICY IF EXISTS` 移除 4 條寬鬆 `storage.objects` Policy，強制採「後端 `SUPABASE_STORAGE_SERVICE_KEY` + RBAC + `/api/student/avatar/file/:avatarKey` 代理」Fail-Closed 模式。 |
| 雲端 `user-avatars` Bucket 實況（存在／私有／上限／MIME／RLS） | **BLOCKED** | 本機無法直接連線 Staging Supabase 查詢 `storage.buckets` 與 `pg_policies`，無法確認雲端現況是否已套用該 SQL 或是否存在過度開放 Policy（嚴禁猜測）。 |

---

## 五、Render Staging 唯讀檢查（Web / API / 環境變數）

| 檢查項目 | 狀態 | 實際觀察與邊界說明 |
| --- | :---: | --- |
| Render Dashboard 設定直接讀取（Auto-Deploy、Root、Build/Start、Secrets 名單） | **BLOCKED / NEEDS USER ACTION** | 本機未安裝 `render` CLI 且無 `RENDER_API_KEY`，無法從 Render API／Dashboard 唯讀讀取實際服務設定與環境變數清單。 |
| Staging Web 線上狀態 (`https://code-to-know-staging-web.onrender.com`) | **PASS** | `GET /version.json` 回傳 HTTP `200`（`sha: "a111a34"`、`mode: "production"`）；JS Bundle 指向 `https://code-to-know-staging-api.onrender.com/api`，未混用 `localhost` 或 Production API。 |
| Staging API 線上健康狀態 (`https://code-to-know-staging-api.onrender.com`) | **PASS**（端點上線）／**NOT VERIFIED**（新表功能） | `/api/health` HTTP `200`（`database.status: "connected"`）、`/api/system/status` HTTP `200`、`/api/ai/status` HTTP `200`（`LOCAL_RAG_SOCRATIC`, `1178` 筆）、`/api/auth/sessions` HTTP `401`、`/api/auth/identity/legal` HTTP `401`。依賴 `#15`/`#16`/`#17` 與 Storage Bucket 之實機功能尚未驗證。 |
| Production 混用風險隔離檢核（原始碼端） | **PASS** | [verify-supabase-staging-db.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/scripts/verify-supabase-staging-db.ts)、[avatar.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/students/avatar.service.ts) 與 [env.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts) 皆內建 Fail-Closed 防護拒絕 `ypibmyfxfhsyfdwxprpi`；Render Dashboard 實填值仍待管理員核對。 |

### Render 環境變數齊全度核對清單（待管理員於 Dashboard 核對，不得輸出實值）

- **Web (`code-to-know-staging-web`)**：`VITE_API_URL=https://code-to-know-staging-api.onrender.com/api`、`VITE_DEMO_MODE=false`
- **API (`code-to-know-staging-api`)**：
  - **DB**：`NODE_ENV=production`、`STAGING_SUPABASE_PROJECT_REF=jgtmtlrckujfkcyoheqy`、`STAGING_SUPABASE_POOLER_HOST`、`DATABASE_URL`（須為 `app_runtime.jgtmtlrckujfkcyoheqy` + `sslmode=verify-full`）
  - **CORS / Cookie / Session / CSRF**：`SESSION_SECRET`、`CORS_ORIGIN=https://code-to-know-staging-web.onrender.com`、`FRONTEND_URL=https://code-to-know-staging-web.onrender.com`、`COOKIE_SAME_SITE=none`（不設 `COOKIE_DOMAIN`）、`VERIFICATION_CODE_PEPPER`
  - **Storage**：`SUPABASE_STORAGE_URL`、`SUPABASE_STORAGE_SERVICE_KEY`、`AVATAR_STORAGE_BUCKET=user-avatars`、`LEARNING_RESOURCES_BUCKET=learning-resources`、`TEACHER_DOCS_BUCKET=teacher-verification-docs`
  - **Email**：`EMAIL_PROVIDER`、`EMAIL_FROM=codetoknow.notification@gmail.com`、`GAS_ENVIRONMENT=staging`、`GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`、`EMAIL_TEST_RECIPIENT_ALLOWLIST`（或 `EMAIL_SERVICE_URL` / `EMAIL_SERVICE_API_KEY`）、`EMAIL_QUEUE_SWEEP_INTERVAL_MS`
  - **AI（可選）**：未設 `OLLAMA_BASE_URL`／`LANGFLOW_API_URL` 時已確認安全採用 `LOCAL_RAG_SOCRATIC`

---

## 六、工作區與 55 項 Skill 保護驗證

- **狀態**：**PASS** — 未執行 `git clean`、`git reset --hard` 或 `git restore`；52 個 `web-design-guidelines/SKILL.md`、`skills-lock.json`、`.codex/` 與 `geo-seo-claude/` 全數保留完整，無任何刪除或誤納入。

---

## 七、目前阻擋項目與下一階段建議執行順序

### 阻擋項目清單
1. **缺少 Staging `postgres.jgtmtlrckujfkcyoheqy` 即時備份與唯讀資料庫憑證（`BLOCKED`／`NEEDS USER ACTION`）**
2. **Staging `_prisma_migrations`（`#15`、`#16`、`#17`）與 `user-avatars` / RLS 雲端現況未確認（`BLOCKED`）**
3. **Render Dashboard 環境變數（尤其 `SUPABASE_STORAGE_*`、`EMAIL_*`、`DATABASE_URL`）未經 Dashboard 直接核對（`BLOCKED`／`NEEDS USER ACTION`）**

### 下一階段建議執行順序（待您核准後逐項啟動）

1. **建立 2026-12-17 最新 Staging 備份**：由使用者於安全終端執行 `.\scripts\database\backup-supabase-staging.ps1` 並互動輸入 `postgres.jgtmtlrckujfkcyoheqy` 密碼，確認產出新 Dump、SHA-256 與 `pg_restore --list`（`PASS` 後始得進入下一步）。
2. **唯讀查詢 Staging `_prisma_migrations`、`storage.buckets` 與 `pg_policies`**：確認 `#15`/`#16`/`#17` 與 `user-avatars` 實際缺口。
3. **套用經核准之 Staging Migrations 與 Storage / RLS SQL**：以 `migration_admin`／受控管線執行 `npx prisma migrate deploy` -> 套用 `supabase_staging_avatar_storage.sql` -> 以 `<KEEP_EXISTING>` 模式同步 `supabase_staging_least_privilege_rls.sql` 及 `SELECT public.apply_ctk_staging_rls_policies();`。
4. **執行資料庫安全驗收腳本**：`npm --prefix backend run verify:staging:db`（驗證所有資料表、RLS、`NOBYPASSRLS` 與 Append-Only）。
5. **Render Dashboard 環境變數確認與 Staging 真機 E2E 驗收**：核對後端環境變數後，測試會員註冊/登入、真實姓名隔離、Avatar 跨裝置上傳與讀取、AI RAG、Email D6–D8 與 PDF/MP3 資源，再產出最終 Staging 驗收報告。
