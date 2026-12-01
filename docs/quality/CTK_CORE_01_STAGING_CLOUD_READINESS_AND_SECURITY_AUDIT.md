# CODE TO KNOW｜Staging 雲端就緒與獨立安全審查報告
## STAGING CLOUD READINESS & INDEPENDENT SECURITY AUDIT REPORT

**任務代號：** `CTK-CORE-01-STAGING-CLOUD-READINESS-AND-SECURITY-AUDIT`
**WAVE：** `FULL WEBSITE COMPLETION`
**BATCH：** `SUPABASE STAGING ARCHITECTURE`
**審查日期：** 2026-12-01
**工作分支：** `develop`
**審查原則：** 獨立、對抗式安全審查——不盲從既有藍圖、不直接將 `BYPASSRLS` 視為安全、不連線或異動 Supabase Production、不建立任何雲端資源、不輸出任何密碼或連線憑證。

---

## 一、進度基準（嚴格鎖定，未自行推算）

- **原 20 Phase：** `49.166860%（LOCKED）`
- **P10：** `8.00%（LOCKED）`
- **CTK-CORE-01：** `UNCALCULATED`
- **Staging 雲端資料庫：** 尚未建立
- **Render Staging API / Web：** 尚未建立

---

## 二、九大審查構面獨立判定總表（PASS / PARTIAL / BLOCKED）

| 編號 | 審查項目 | 審查發現與處置結果 | 最終狀態 |
| :---: | :--- | :--- | :---: |
| **AUD-01** | **`app_runtime` 與 `migration_admin` 最小權限原則** | 原藍圖 SQL 漏做「37 表與 `AnnouncementStatus` Enum 所有權轉移至 `migration_admin`」、漏加 `FOR ROLE migration_admin` 於 `ALTER DEFAULT PRIVILEGES`，且未主動 `REVOKE` `PUBLIC`/`anon`/`authenticated` 權限。**已全面修正**並獨立成 [`scripts/database/supabase_staging_least_privilege_rls.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_least_privilege_rls.sql)，且於本機 PG17.11 交易回滾實測通過。 | **PASS** |
| **AUD-02** | **`BYPASSRLS` 必要性與風險獨立審查** | **推翻原藍圖採用 `BYPASSRLS` 之設計**。獨立審查指出兩大高風險：(1) `BYPASSRLS` 讓單一帳號無條件繞過全庫所有 RLS（違反最小權限）；(2) Hosted Supabase 預設 `postgres` 非真 `SUPERUSER`，執行 `CREATE ROLE ... BYPASSRLS` 存在跨版本權限失敗風險。**已改為 `NOBYPASSRLS` + 顯式逐表 Role-Scoped RLS Policies**，於 PG17.11 實測 605 題與 `AuditLog` 均正常運作。 | **PASS** |
| **AUD-03** | **全資料表 RLS 啟用與政策覆蓋** | 36 張業務表（35 張一般業務表 `FOR ALL TO app_runtime` + `AuditLog` 僅 `FOR SELECT` / `FOR INSERT TO app_runtime`）與 `_prisma_migrations`（0 Policy、完全隔離）均強制啟用 RLS；`anon`、`authenticated`、`PUBLIC` 同時受 Table ACL `REVOKE ALL` 與 RLS 0-Policy DEFAULT DENY 雙重阻擋，杜絕 Supabase PostgREST 越權外洩。*(註：每張表目前係以 Express 後端 RBAC 進行用戶列級授權，資料庫層 RLS 為角色級隔離，不依賴 Supabase Auth JWT。)* | **PASS** |
| **AUD-04** | **`AuditLog` Append-Only 防篡改驗證** | (1) 靜態程式碼檢索 `backend/src/` 確認全站僅呼叫 `auditLog.create`、`findMany`、`count`（0 處 `update`/`delete`）；(2) SQL 實裝**雙層防禦**：Table ACL（`REVOKE UPDATE, DELETE, TRUNCATE FROM app_runtime`）＋ RLS（僅 `SELECT` / `INSERT` 政策、0 `UPDATE`/`DELETE` 政策）；(3) 本機 PG17.11 實測 `INSERT` 成功、`UPDATE`/`DELETE`/`TRUNCATE` 全部拋出 `insufficient_privilege` 阻斷。 | **PASS** |
| **AUD-05** | **Prisma Schema、Migration 與實際結構一致性** | 實體結構比對揭露先前 `backend/prisma/migrations/` 缺少 **7 個欄位與 1 個索引**（`ExamAttempt.assignedQuestionIds`、`PracticalTask.defaultJsCode`、`PracticalProgress.savedJsCode`、`WrongQuestionRecord.{consecutiveCorrectCount,masteryStatus,firstWrongAt,lastAttemptAt}` 及 `WrongQuestionRecord_userId_masteryStatus_idx`）。**已補建冪等 Migration** [`20261201000000_sync_exam_practical_wrongquestion_fields/migration.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/migrations/20261201000000_sync_exam_practical_wrongquestion_fields/migration.sql)，使 `prisma migrate deploy` 與 `schema.prisma` 100% 一致。 | **PASS** |
| **AUD-06** | **Seed、建立管理者帳號及註冊登入權限檢查** | 審查發現原 `validateSeedDatabaseUrl()` 仍允許 `postgres` 超級使用者執行 Staging Seed。**已收緊白名單**：Supabase Staging Seed 嚴格禁止 `postgres`（新增 `STG-11` 單元測試驗證），強制改以 `app_runtime`（`NOBYPASSRLS` + RLS）執行 `seed.ts`、`seed:theory:staging`、`seed:practical:staging`、`create-admin.ts` 與註冊/登入流程。 | **PASS** |
| **AUD-07** | **Staging API / Web 與 Production 隔離查核** | (1) `code-to-know-web` 保留 `main` 分支不動；(2) Staging 使用獨立 `code-to-know-staging-web`（`develop`）、`code-to-know-staging-api`（`develop`）與 `code-to-know-staging`（獨立 Ref）；(3) `db-validation.ts`、`env.ts`、`verify-staging-deployment.ts` 三重程式碼鎖定阻斷 Production Ref `ypibmyfxfhsyfdwxprpi` 與正式站 Origin `https://code-to-know-web.onrender.com`。 | **PASS** |
| **AUD-08** | **環境變數、Render 部署設定與健康檢查完整性** | 全部後端與前端環境變數均具明確程式碼行號依據，排除未使用的 `JWT_SECRET`/`COOKIE_SECRET`/`COOKIE_DOMAIN`；確認 `app.set('trust proxy', 1)`、`COOKIE_SAME_SITE=none`、`GET /api/health` 與 `npm ci --include=dev`。 | **PASS** |
| **AUD-09** | **雲端實際建置、跨站真機 Cookie 與即時連線驗證** | 依本任務安全限制，**尚未建立任何雲端 Supabase/Render 服務**，因此雲端實際連線、TLS 握手、Supabase Pooler 實機建立角色與瀏覽器跨站註冊驗收須待使用者於 Dashboard 建立資源後實測完成。 | **PARTIAL（尚未部署，待雲端建立後實測）** |

> **BLOCKED 項目數：0 項**（審查發現之 4 項高風險缺陷——`BYPASSRLS` 風險、7 欄位 + 1 索引 Schema Drift、`migration_admin` 所有權與 `anon` 權限缺口、Seed 容許 `postgres` 角色——均已於本任務完成程式碼與 SQL 層級修復）。

---

## 三、`BYPASSRLS` 獨立安全分析摘要

- **原方案為何不安全且具相容性風險：**
  1. `BYPASSRLS` 屬於全域例外權限，一旦授予 `app_runtime`，任何未來在資料表層級新增的 RLS 防護都會對 `app_runtime` 失效。
  2. Hosted Supabase 託管環境的 `postgres` 角色並非 PostgreSQL 原生 `SUPERUSER`，使用 `BYPASSRLS` 具備權限失敗風險。
- **修正後架構（`NOBYPASSRLS` + 角色範圍 RLS 政策）：**
  1. `app_runtime` 與 `migration_admin` 皆設定為 `NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`。
  2. 全庫 36 張業務表＋`_prisma_migrations` 全數啟用 RLS，且對 `PUBLIC`、`anon`、`authenticated` 同時執行 `REVOKE ALL` 與 0-Policy DEFAULT DENY。
  3. 僅針對 `app_runtime` 顯式建立政策：35 張業務表 `FOR ALL TO app_runtime`，`AuditLog` 僅建立 `FOR SELECT` 與 `FOR INSERT` 兩條政策。
- **本機 PG17.11 交易回滾實測證據：**
  - `runtime_visible_questions = 605`（`NOBYPASSRLS` 下查詢正常）
  - `AuditLog INSERT` 成功（`INSERT 0 1`）
  - `AUDIT_UPD_BLOCKED=t`, `AUDIT_DEL_BLOCKED=t`, `AUDIT_TRC_BLOCKED=t`, `PRISMA_MIG_BLOCKED=t`
  - `ROLLBACK` 後 `leftover_test_roles = 0`（零殘留）

---

## 四、尚未解決之殘餘風險與緩解對策（Residual Risks）

| 風險編號 | 殘餘風險說明 | 影響等級 | 緩解與控管措施 |
| :---: | :--- | :---: | :--- |
| **RSK-01** | **未來新增資料表需同步補上 RLS 政策**：在 `NOBYPASSRLS` 模式下，若未來透過新 Migration 建立第 38 張資料表而未執行 `CREATE POLICY ... TO app_runtime`，`app_runtime` 存取該新表會因 Supabase `ensure_rls` 而被拒。 | 中 | 將「重跑冪等腳本 [`supabase_staging_least_privilege_rls.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_least_privilege_rls.sql)」納入所有新 Migration 後置標準檢查步驟。 |
| **RSK-02** | **`*.onrender.com` 第三方 Cookie 瀏覽器限制**：Staging 前端與後端分屬兩個 PSL 子網域，Safari ITP 與 Chrome 無痕模式（阻擋第三方 Cookie）會攔截跨站 Cookie。 | 中（僅限 Staging） | Staging 驗收使用 Chrome / Edge 一般視窗；正式上線前綁定同一主網域（如 `codetoknow.edu` 與 `api.codetoknow.edu`）並切回 `SameSite=Lax`。 |
| **RSK-03** | **Free Tier 休眠與暫停機制**：Render Free Web Service 15 分鐘無流量休眠（冷啟動 30～60 秒）；Supabase Free 7 天完全無流量 Pause。 | 低（Staging 可接受） | 驗收與展示前先存取 `/api/health` 預熱；若 Supabase Pause 至 Dashboard 一鍵 Restore（資料不遺失）。 |
| **RSK-04** | **Hosted Supabase `GRANT migration_admin TO postgres` 與 `ALTER TABLE OWNER` 實機權限差異**：本機 PG17 沙盒已驗證 100% 通過，但 Hosted Supabase 的 `postgres` 非原生 `SUPERUSER`，實際執行時需觀察 SQL Editor 輸出確認無錯誤。 | 低～中 | 腳本全程包覆於 `BEGIN; ... COMMIT;` 原子交易內；若任一步失敗自動整批回滾不留殘缺狀態，且僅操作全新空 Staging 專案零風險。 |

---

## 五、最終裁決：是否已具備建立 Staging 的條件？

### 裁決：**CONDITIONAL GO（具備建立獨立 Staging 環境的條件）**

- **代碼與安全閘門：** 100% 就緒（35 套件、492 項離線測試全數 PASS，含 91 項資料庫安全閘門測試與 10 項 TLS 測試；前後端生產建置 0 錯誤；`git diff --check` 0 錯誤）。
- **嚴格前提條件：**
  1. 必須建立全新的 **`code-to-know-staging`**（Free \$0/月）與 **`code-to-know-staging-web` / `code-to-know-staging-api`**（`develop` 分支），絕不更動 `code-to-know-prod` 與 `code-to-know-web`（`main`）。
  2. 建置完成後必須執行 `npm run verify:staging` 與 Chrome 真機驗收，實證所有 PASS 證據後，始得將 Staging 標記為完成。
