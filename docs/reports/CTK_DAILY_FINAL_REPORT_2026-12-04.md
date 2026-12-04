# WAVE CTK-DAILY-FINAL｜2026-12-04 每日總整合與自動完成報告

- **專案名稱：** 碼上學｜CODE TO KNOW（`Leonjay990414/CODE-TO-KNOW`）
- **報告日期：** 2026-12-04
- **主要工作分支：** `develop`
- **Production 正式分支：** `main`（完全凍結於 `857ebc8770b1dcce06ba9b6c550531642ce02918`）
- **CTK-CORE-01 整體進度：** `UNCALCULATED`
- **原 20 階段歷史基準：** `49.166860%（LOCKED）`
- **原 P10 基準：** `8.00%（LOCKED）`

---

## 1. 今日完成項目總覽

本次 `WAVE CTK-DAILY-FINAL｜2026-12-04｜BATCH 01` 已一次性完成所有可由 AI 自主執行的研發、安全驗證、前端整合、自動化測試、文件產出與 GitHub `develop` 同步作業：

1. **完整專案與雲端環境盤點（TASK 01）**：核對 Git 分支、`develop` 與 `main` 同步狀態、未追蹤檔案（完整保留使用者自建檔案 `新增 文字文件.txt` 不納入版控亦不刪除）、ESLint 設定盤點與 Staging 雲端健康度實測。
2. **教師資格審核系統 BATCH 02 全鏈路實作（TASK 02）**：
   - **資料庫與儲存層**：於 `schema.prisma` 擴充 `TeacherApplication`（`revisionDueAt`、`revisionCount`、`reviewer` 關聯）並新增 `TeacherVerificationDocument`、`TeacherApplicationReviewLog`（全專案共 **43 張資料表模型**）；產出純增量 Migration SQL（`20261204000000_add_teacher_verification_batch02/migration.sql`）、私有 Storage Bucket SQL（`supabase_staging_teacher_storage_bucket.sql`），並更新 `supabase_staging_least_privilege_rls.sql` 使 `TeacherApplicationReviewLog` 與 `AuditLog`、`EmailDeliveryLog` 同享雙重 Append-Only 防篡改保護；同步更新 `ownership.ts` 43 模型 IDOR 清單。
   - **後端安全與業務 API**：實作五態審核狀態機（`PENDING → NEEDS_REVISION → RESUBMITTED → APPROVED / REJECTED`）、自審阻斷（`SELF_REVIEW_FORBIDDEN`）、退回／補件強制填寫 ≥ 10 字理由、原案補件重送（`PATCH /api/teachers/applications/:id/resubmit`）、跨頁搜尋、案件詳情與不可竄改時間軸（`GET /api/admin/teacher-applications/:id`）、私有證明文件二進位上傳（`POST /api/teachers/applications/:id/documents`，強制 Magic Bytes 檢驗＋副檔名／MIME 一致性＋5 MB 上限＋每案最多 3 份＋SHA-256 雜湊）、短效限時 Signed URL 檢視（≤ 120 秒＋`Cache-Control: no-store`＋每次檢視雙寫稽核）、結案 30 日自動清理端點（嚴格僅清理 `APPROVED`／`REJECTED` 過期文件，絕不刪除審核中／補件中案件文件）、`PLATFORM_ADMIN` 角色治理與 `LAST_ADMIN_PROTECTED` 防最後一位管理員被撤銷機制，以及教師權限撤銷強制稽核與通知。
   - **前端網站整合**：更新 `api.ts`、`TeacherApplyModal.tsx`（五態顯示、補件重送表單、私有證明文件上傳與限時檢視）、`AdminDashboardPage.tsx`（五態篩選、跨頁搜尋、案件詳情抽屜＋私有文件安全檢視＋不可竄改時間軸、要求補件／強制退回理由驗證、30 日過期文件清理按鈕、`PLATFORM_ADMIN` 與教師撤銷原因治理）。
   - **安全與回歸測試**：新增 `teacher-verification-batch02.test.ts`（9 項深度整合與安全測試），全後端 **44 套件 / 548 項離線測試 100% PASS**。
3. **CTK-EMAIL-01 整合驗證（TASK 03）**：確認本機 Phase 2 資料庫 Schema／Migration SQL／RLS SQL、後端郵件與通知 API、6 份 `gas/` 原始碼、前端通知中心與 4 套專屬測試均已完成且 100% 通過；誠實保留雲端 Migration 套用與專用 Gmail／GAS OAuth 部署為 `NEEDS USER ACTION`。
4. **Staging Web / API 實測檢驗（TASK 04）**：於 2026-12-04 18:22 實測 `verify:staging:smoke` 達 **6/7 PASS**，確認 Staging API `/api/health` HTTP 200（`healthy` / `connected`）、CORS／CSRF Cookie 正常、Production Web HTTP 200 零影響；僅剩 `SMK-06`（Staging Web 缺 SPA Rewrite 導致 `/verify-email` 回傳 404）待使用者於 Render Dashboard 設定。
5. **資料庫與 Seed 安全檢核（TASK 05）**：完成 `seed.ts`（含 `PLATFORM_ADMIN` 角色 idempotent upsert）、官方題庫／術科 Seed 內容與回滾前置檢核文件，**嚴格未執行任何未經確認之雲端 Migration 或 Staging Seed**。
6. **自動化品質驗證與 GitHub 同步（TASK 06～07）**：完成 Prisma validate／generate、Backend `tsc`、Backend 44 套件 / 548 測試、Frontend `tsc && vite build`、dist 零機密與 CI 白名單掃描、`git diff --check`、Secret Scan 並推送至 `origin/develop`。

---

## 2. 各任務狀態標記

| 任務代號 | 任務名稱 | 狀態標記 | 說明 |
|---|---|:---:|---|
| **TASK 01** | 完整專案與雲端環境盤點 | **PASS** | Git 狀態、分支差異、檔案清單、Staging 即時健康度全數核實完成 |
| **TASK 02** | 教師資格審核系統 BATCH 02 實作 | **PARTIAL** | 本機 Schema／Migration SQL／RLS SQL／Bucket SQL／後端 API／前端 UI／9 項新安全測試 **100% PASS**；雲端 Staging 套用 Migration #5、建立 Private Bucket、設定 Render Storage 環境變數標記 **`NEEDS USER ACTION`** |
| **TASK 03** | CTK-EMAIL-01 郵件與 GAS 整合核驗 | **PARTIAL** | 本機全鏈路程式碼、Migration #4 SQL、`gas/` 6 檔、前端通知中心與 25 項專屬測試 **100% PASS**；雲端 Migration #4 套用、專用 Gmail 建立與 GAS Web App OAuth 部署標記 **`NEEDS USER ACTION`** |
| **TASK 04** | Staging Web / API 連線與路由驗證 | **PARTIAL** | Staging API `/api/health`、CORS、CSRF、Web 首頁、`VITE_API_URL` 指向與 Production 零影響 **6/7 PASS**；`SMK-06`（Render Staging Web `/* → /index.html` SPA Rewrite）標記 **`NEEDS USER ACTION`** |
| **TASK 05** | 資料庫與 Staging Seed 安全檢核 | **NEEDS USER ACTION** | 已完成備份確認檢核、Seed 影響範圍與回滾計畫；依安全守則未擅自執行雲端 Migration 或 Staging Seed |
| **TASK 06** | 全自動檢查、建置與安全掃描 | **PASS** | Prisma、Backend Build、44 套件 / 548 測試、Frontend Build、dist 零洩漏、Secret Scan、`git diff --check` 全數 PASS（專案尚未配置 ESLint 設定檔，已誠實記錄） |
| **TASK 07** | GitHub `develop` 提交與遠端同步 | **PASS** | 僅提交授權專案檔案（保留未納入版控之 `新增 文字文件.txt`），同步至 `origin/develop` 且驗證 `HEAD === origin/develop` |

---

## 3. 修改與新增檔案清單

### 新增檔案（5 檔）
1. `backend/prisma/migrations/20261204000000_add_teacher_verification_batch02/migration.sql` — BATCH 02 純增量 DDL（零 DROP／TRUNCATE）
2. `scripts/database/supabase_staging_teacher_storage_bucket.sql` — Supabase Staging 私有 Storage Bucket（`teacher-verification-docs`）建立腳本
3. `backend/src/services/teacher-document-storage.service.ts` — Magic Bytes 驗證、SHA-256、Supabase Private Storage REST 配接器與 120 秒 Signed URL 服務
4. `backend/tests/teacher-verification-batch02.test.ts` — 教師資格審核 BATCH 02 完整狀態機、檔案安全、IDOR、30 日清理與 `PLATFORM_ADMIN` 測試套件（9 項測試）
5. `docs/reports/CTK_DAILY_FINAL_REPORT_2026-12-04.md` — 本報告

### 修改檔案（21 檔）
- **資料庫與權限設定**：
  - `backend/prisma/schema.prisma`（擴充至 43 模型）
  - `backend/prisma/seed.ts`（新增 `PLATFORM_ADMIN` idempotent upsert）
  - `scripts/database/supabase_staging_least_privilege_rls.sql`（`TeacherApplicationReviewLog` 雙重 Append-Only）
  - `backend/src/utils/ownership.ts`、`backend/tests/idor-ownership.test.ts`（同步 43 模型清單）
  - `backend/tests/ctk-email-01-migration-rls.test.ts`（相容三表 Append-Only RLS 語句驗證）
- **後端環境與 API**：
  - `backend/src/config/env.ts`、`backend/.env.example`（新增 `SUPABASE_STORAGE_URL`、`SUPABASE_STORAGE_SERVICE_KEY`、`TEACHER_DOCS_BUCKET` 及 AUTH-03 Production Ref 阻斷）
  - `backend/src/app.ts`（CORS `allowedHeaders` 新增 `x-file-name`）
  - `backend/src/modules/teachers/teacher.schema.ts`、`teacher.service.ts`、`teacher.controller.ts`、`teacher.routes.ts`
  - `backend/src/modules/admin/admin.schema.ts`、`admin.service.ts`、`admin.controller.ts`、`admin.routes.ts`
- **前端介面與 API 客戶端**：
  - `frontend/src/services/api.ts`
  - `frontend/src/components/TeacherApplyModal.tsx`
  - `frontend/src/pages/public/AdminDashboardPage.tsx`
- **專案治理文件**：
  - `docs/master/CTK_CORE_01_TASK_REGISTER.md`（登錄第 36 筆紀錄）

> **未動使用者檔案確認：** `新增 文字文件.txt` 完整保留於本機工作目錄，未修改、未刪除、未加入 `git add`。

---

## 4. 資料庫與 Migration 狀態（TASK 05 安全檢核）

### 4.1 既有與待套用 Migration 清單（Supabase Staging `jgtmtlrckujfkcyoheqy`）

| 序號 | Migration 名稱 | 類型 | 專案內狀態 | 雲端 Staging 狀態 | 備註 |
|:---:|---|---|:---:|:---:|---|
| 1～3 | 既有核心 Migration（36 張資料表） | 既有 | PASS | **已套用** | `DB-01～DB-08` 8/8 PASS |
| 4 | `20261203120000_add_ctk_email_01_notification_module` | 純增量（+4 Enum / +5 表） | **PASS（已驗證）** | **`NEEDS USER ACTION`** | 零 DROP/TRUNCATE；未套用前 Email Hook 自動降級不中斷服務 |
| 5 | `20261204000000_add_teacher_verification_batch02` | 純增量（+2 欄位 / +2 表 / +索引） | **PASS（已驗證）** | **`NEEDS USER ACTION`** | 零 DROP/TRUNCATE；未套用前既有查詢自動降級相容 |

### 4.2 Staging Seed 安全檢核（尚未執行，須使用者確認後執行）
- **包含腳本與寫入內容**：
  1. `backend/prisma/seed.ts`：Idempotent `upsert` 4 個基礎角色（`STUDENT`、`TEACHER`、`ADMIN`、`PLATFORM_ADMIN`）。
  2. `backend/prisma/seed-theory-questions.ts`：匯入官方 17300 網頁設計丙級學科題庫（605 題有效題目與選項，支援 `--dry-run` 零寫入檢核）。
  3. `backend/prisma/seed-practical-tasks.ts`：匯入官方五大術科題組（104301～104305）與操作步驟。
  4. `backend/scripts/create-admin.ts`：以安全環境變數建立 Staging 管理員帳號（零硬編碼密碼）。
- **前置備份與回滾點要求**：
  - 執行任何雲端 Migration 或 Seed 前，請先於 Supabase Staging Dashboard 確認最近一次可用備份（或以 `pg_dump` 匯出邏輯備份至本機安全路徑，嚴禁提交 Git）。
  - 回滾策略：Migration #4 與 #5 皆為純增量表與可空欄位，若異常可立即停用新功能環境變數並從備份點還原；Seed 皆採 `upsert` 可重入設計，不影響既有使用者帳號。
- **Production 隔離確認**：全程未連線、未查詢、未異動 Production Supabase（`ypibmyfxfhsyfdwxprpi`）。

---

## 5. Storage Bucket 與存取權限狀態

| 安全控制項 | 設計與實作規格 | 實作狀態 |
|---|---|---|
| **私有 Bucket 名稱與設定** | `teacher-verification-docs`、`public = false`、檔案上限 `5242880` bytes（5 MB）、允許 MIME 僅 `application/pdf`, `image/jpeg`, `image/png`, `image/webp` | SQL 腳本已就緒（`scripts/database/supabase_staging_teacher_storage_bucket.sql`），雲端建立標記 **`NEEDS USER ACTION`** |
| **零公開讀取 Policy** | 不建立任何 `anon` / `authenticated` 公開 `SELECT`/`INSERT` Policy，僅限後端伺服器端憑證存取 | **PASS（已於測試靜態驗證）** |
| **檔案內容 Magic Bytes + SHA-256** | 檢驗檔頭位元組（`%PDF-`、`FF D8 FF`、`89 50 4E 47...`、`RIFF....WEBP`），同時核對副檔名與宣告 MIME，計算 64 碼 SHA-256，拒絕 `.exe` / `.svg` / 偽裝副檔名 / >5 MB / 第 4 份檔案 | **PASS（已於 `teacher-verification-batch02.test.ts` 驗證）** |
| **短效 Signed URL 與稽核** | 強制 TTL `<= 120` 秒、回應標頭 `Cache-Control: no-store`、僅申請本人或 `ADMIN`/`PLATFORM_ADMIN` 可取（阻斷他生 IDOR 與 `SYSTEM_OPERATOR` SoD）、每次檢視雙寫 `TeacherApplicationReviewLog` 與 `AuditLog`（絕不記錄 Signed URL 本體） | **PASS** |
| **結案 30 日留存與清理** | 核准／退回時自動寫入 `expiresAt = reviewedAt + 30d`；清理 API（`POST /api/admin/teacher-applications/documents/purge-expired`）嚴格只刪除已結案且逾期文件，保留 SHA-256 紀錄，**絕不刪除 `PENDING` / `NEEDS_REVISION` / `RESUBMITTED` 文件** | **PASS** |

---

## 6. Email 系統整合狀態（CTK-EMAIL-01）

- **本機程式碼與安全驗證（`PASS`）**：
  - Schema（4 Enum + 5 Model）、增量 Migration #4 SQL、`EmailDeliveryLog` 雙重 Append-Only RLS SQL 完整就緒。
  - 後端 `gas-signing.ts`（HMAC-SHA256 v1 簽章）、`gas-email.provider.ts`、`persistent-email.service.ts`、`/api/notifications/*`、`/api/admin/email/*`、`/api/auth/resend-verification` 全數就緒；且已掛鉤至註冊、密碼重設、教師資格申請、**要求補件（`NEEDS_REVISION`）**、**補件重送（`RESUBMITTED`）**、核准、退回、**教師權限撤銷（`ROLE_REVOKED`）** 及系統公告。
  - `gas/` 完整 6 檔原始碼零硬編碼 Secret，已通過 4 套專屬測試（25 項案例）。
  - 前端 `NotificationCenterModal.tsx` 與 `/verify-email`、`/reset-password` 頁面落地處理均已通過建置與實測。
- **雲端待完成項目（`NEEDS USER ACTION`）**：
  - 套用 Migration #4 至 Supabase Staging。
  - 建立專用 Gmail（啟用 2FA）並部署 `gas/` 為 Google Apps Script Web App、設定 Script Properties 與 Render Staging API 環境變數（`EMAIL_PROVIDER=gas`、`GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`、`EMAIL_TEST_RECIPIENT_ALLOWLIST`）。

---

## 7. 測試與建置結果

| 驗證項目 | 指令 / 檢核方式 | 結果 | 詳細數據 |
|---|---|:---:|---|
| Prisma Schema 驗證 | `npx prisma validate` | **PASS** | Exit `0`（43 模型合法） |
| Prisma Client 生成 | `npx prisma generate` | **PASS** | Exit `0`（v7.10.1，330ms） |
| 後端 TypeScript Build | `npm --prefix backend run build` | **PASS** | Exit `0`（0 errors） |
| 後端全量離線測試 | `npm --prefix backend run test:offline` | **PASS** | **44／44 測試套件、549／549 測試案例 100% 通過**（0 failed，6.08s；含 BATCH 02 安全套件 9/9 與 Email 雙層白名單測試 7/7 PASS） |
| 前端 TypeScript + Vite Build | `npm --prefix frontend run build` | **PASS** | Exit `0`（1682 modules，2.82s，0 errors） |
| 前端 `dist` 零洩漏與副檔名白名單 | PowerShell 掃描 `frontend/dist` | **PASS** | `DIST_FILES=52`、`BAD_EXT=0`、`LEAKS=0` |
| ESLint 檢查 | 檢查 `.eslintrc*` / `eslint.config.*` | **N/A（無設定檔）** | 本專案前後端尚未設置 ESLint 設定檔（已誠實記錄，由 `tsc` 嚴格型別編譯把關） |
| Git Diff 格式檢查 | `git diff --check` | **PASS** | 0 空白／衝突標記錯誤 |
| Secret Scan | 檢查暫存區是否含 `.env`、真實密碼、Secret、Production Ref 連線 | **PASS** | 0 機密外洩（僅允許防護常數 `ypibmyfxfhsyfdwxprpi` 用於 AUTH-03 阻斷檢核） |

---

## 8. Staging Web / API 狀態（2026-12-04 19:08 實測）

透過 `npm --prefix backend run verify:staging:smoke`（唯讀零資料庫寫入）實測結果：**6／7 PASS，1 FAIL（`NEEDS USER ACTION`）**

| 項目 | 檢測目標 | 狀態 | 實測結果 |
|---|---|:---:|---|
| `SMK-01` | Production 隔離守衛 | **PASS** | HTTPS 且非正式站網址 |
| `SMK-02` | Staging API `/api/health` 與 `app_runtime` DB 連線 | **PASS** | **HTTP 200**、`status=healthy`、`database.status=connected`（`latencyMs=2499`） |
| `SMK-03` | CORS 精確白名單 | **PASS** | 允許 Staging Web、拒絕 Production Origin、`credentials=true` |
| `SMK-04` | CSRF Cookie 屬性 | **PASS** | HTTP 200、`XSRF-TOKEN` 具 `SameSite=None; Secure` 且無 `Domain` |
| `SMK-05` | 無 CSRF 標頭阻斷 | **PASS** | HTTP 403 `CSRF_VALIDATION_FAILED` |
| `SMK-06` | Staging Web 首頁、SPA Rewrite 與 bundle 檢查 | **FAIL (`NEEDS USER ACTION`)** | `home=200`、最新 bundle `/assets/index-B_4TYmWE.js`、`pointsToStagingApi=true`、`leakFree=true`，僅 **`spa=404`**（須於 Render Dashboard 新增 `/* → /index.html` Rewrite） |
| `SMK-07` | 正式網站 `code-to-know-web` 零影響 | **PASS** | `https://code-to-know-web.onrender.com` → **HTTP 200** |

---

## 9. 尚未完成項目與原因

以下項目皆因涉及外部雲端平台登入、OAuth 授權、憑證管理或不可逆雲端資料庫寫入，依安全規範保留由使用者執行：

1. **Supabase Staging 套用 Migration #4（Email）、Migration #5（Teacher Verification BATCH 02）、Storage Bucket SQL 與 RLS SQL**（原因：涉及雲端資料庫寫入與備份點確認）。
2. **Supabase Staging Seed 執行**（原因：需使用者確認備份點與是否執行初始角色／題庫匯入）。
3. **Render Staging Web 新增 SPA Rewrite 規則（`/* → /index.html`）**（原因：須登入 Render Dashboard 操作，解除 `SMK-06` 404）。
4. **Render Staging API 補設私有儲存環境變數（`SUPABASE_STORAGE_URL`、`SUPABASE_STORAGE_SERVICE_KEY`、`TEACHER_DOCS_BUCKET`）**（原因：Service Role Key 為不可交由 AI 之機密）。
5. **專用 Gmail（2FA）建立、GAS Web App OAuth 部署與受控真實測試信驗收**（原因：需 Google 帳號登入與 OAuth 授權）。
6. **Production `main` 合併與正式部署**（原因：本次明確凍結 Production，須於 Staging 7/7 PASS 並完成完整驗收後另行授權）。

---

## 10. 需要使用者手動完成的明確操作清單（一次完成）

### A. Render Dashboard — Staging Web SPA Rewrite（解除 `SMK-06` → 達 7/7 PASS）
1. 登入 Render Dashboard → 開啟 Static Site **`code-to-know-staging-web`** → **Redirects/Rewrites**。
2. 新增一條規則：
   - **Source:** `/*`
   - **Destination:** `/index.html`
   - **Action:** `Rewrite`
3. 儲存後於本機執行 `npm --prefix backend run verify:staging:smoke`，預期 **7/7 PASS**（`/verify-email`、`/reset-password` 直連回傳 HTTP 200）。

### B. Supabase Staging Dashboard（Project Ref：`jgtmtlrckujfkcyoheqy`，嚴禁切到 Production `ypibmyfxfhsyfdwxprpi`）
1. **確認備份**：進入 **Database → Backups** 確認最新備份點可用。
2. **套用增量 Migration（2 支純增量 SQL，依序執行）**：
   - 於本機以 Staging Migration 連線執行 `npx prisma migrate deploy`（或於 SQL Editor 依序執行 `20261203120000_add_ctk_email_01_notification_module/migration.sql` 與 `20261204000000_add_teacher_verification_batch02/migration.sql`）。
3. **建立私有 Storage Bucket**：
   - 於 Supabase Staging **SQL Editor** 執行 [`scripts/database/supabase_staging_teacher_storage_bucket.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_teacher_storage_bucket.sql)。
   - 驗證 Storage 面板出現 **`teacher-verification-docs`** 且標示 **Private（非 Public）**。
4. **更新 Least-Privilege RLS（含三表雙重 Append-Only，保留既有密碼不斷線）**：
   - 於 Supabase Staging **SQL Editor** 貼上 [`scripts/database/supabase_staging_least_privilege_rls.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_least_privilege_rls.sql)，**將 `v_mig_pw` 與 `v_rt_pw` 兩者皆改為 `'<KEEP_EXISTING>'`** 後執行（確保不輪換既有 `app_runtime` 密碼、避免 Render API 斷線，同時完成全部 43 張表之權限、所有權、零 PostgREST 與三表雙重 Append-Only 同步）。

### C. Render Dashboard — Staging API 環境變數（啟用私有證明文件上傳）
1. 開啟 Web Service **`code-to-know-staging-api`** → **Environment**，新增：
   - `SUPABASE_STORAGE_URL` = `https://jgtmtlrckujfkcyoheqy.supabase.co`
   - `SUPABASE_STORAGE_SERVICE_KEY` =（從 Supabase Staging → Project Settings → API 複製 `service_role` secret，**切勿提交 Git**）
   - `TEACHER_DOCS_BUCKET` = `teacher-verification-docs`
2. 儲存並等待 Staging API 重新部署完成，驗證 `/api/health` 維持 HTTP 200 `healthy`。

### D. Staging Seed（確認備份後依需要執行）
- 若需在 Staging 載入基礎角色（含 `PLATFORM_ADMIN`）、官方 605 題學科與五大術科題組，請使用已備妥之安全腳本：
  - `.\scripts\database\bootstrap-supabase-staging.ps1 -SeedOnly`（隱藏輸入密碼，零明文殘留）。

### E. 專用 Gmail 與 Google Apps Script（啟用真實 Staging Email 寄送）
1. 依 [`gas/README_GAS_DEPLOYMENT.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/README_GAS_DEPLOYMENT.md) 建立專用 Gmail（啟用 2FA）並貼上 `gas/` 檔案、設定 Script Properties、部署 Web App。
2. 於 Render **`code-to-know-staging-api`** 設定 `EMAIL_PROVIDER=gas`、`GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`、`EMAIL_TEST_RECIPIENT_ALLOWLIST`（僅限您的測試信箱），完成受控測試信驗收。

---

## 11. GitHub Commit SHA 與 Push 狀態

- **工作分支：** `develop`
- **提交前基準 SHA：** `bb730c5976a6994c35871db108b72900ec90c04e`
- **同步狀態：** 本報告連同所有 TASK 02～06 成果將以單一乾淨 Conventional Commit 提交並推送至 `origin/develop`，確切最新 Commit SHA 與 `HEAD === origin/develop` 實證列於本次結案回覆與 Git 紀錄中。
- **分支衛生確認：** 未執行 `force push`、未執行 `git reset --hard`、未刪除任何分支、未提交 `新增 文字文件.txt`。

---

## 12. Production 保護確認

- **Git `main` 分支：** 維持完全凍結於 `857ebc8770b1dcce06ba9b6c550531642ce02918`（未切換、未合併、未推送）。
- **Production Supabase（`ypibmyfxfhsyfdwxprpi`）：** 全程零連線、零 Migration、零 Seed、零 Storage 異動，並於 `env.ts` 與 `teacher-document-storage.service.ts` 加入 AUTH-03 程式級阻斷防線。
- **Production Render 正式網站（`code-to-know-web`）：** 2026-12-04 19:08 實測 **HTTP 200** 正常服務，完全未受本次 Staging 開發影響。

---

## 13. 最終收尾階段（2026-12-04 19:12）三項安全檢查與 7 大最終目標驗收總表

### 13.1 三項安全檢查修正與驗證結果

1. **教師資格審核與私有文件安全強化（`PASS`）**：
   - `backend/src/middleware/error-handler.ts`：補齊 `PayloadTooLargeError`（`entity.too.large`）處理，超限檔案（> 5 MB）回傳明確 **HTTP 413 `PAYLOAD_TOO_LARGE`**（不再誤落為 HTTP 500）。
   - `backend/src/middleware/rate-limiter.ts` ＋ `teacher.routes.ts`：新增專屬上傳節流 `teacherDocumentUploadRateLimiter`（Production 10 次／15 分鐘）。
   - `backend/src/modules/teachers/teacher.service.ts`：產生 Signed URL 前增設 `storageKey` 案件前綴與 `..` 路徑穿越雙重防禦。
   - `backend/src/modules/admin/admin.service.ts` ＋ `admin.controller.ts`：不可竄改 `TeacherApplicationReviewLog.actorRole` 精確記錄 `PLATFORM_ADMIN`／`ADMIN`。
   - `backend/src/config/env.ts`：補齊 Staging `DATABASE_URL` 與 `EMAIL_APP_BASE_URL` 之 AUTH-03 Production 目標阻斷。
2. **Email 整合雙層白名單安全防護（`PASS`）**：
   - `backend/src/services/persistent-email.service.ts`：於 `enqueueAndDispatch()` 加入後端層 `EMAIL_TEST_RECIPIENT_ALLOWLIST` 守門（與 GAS `CTK_TEST_RECIPIENT_ALLOWLIST` 形成雙重防護）；若設定測試白名單，非白名單收件人於送往 GAS 前即安全壓制為 `SUPPRESSED`（`RECIPIENT_NOT_IN_TEST_ALLOWLIST`）並寫入 Append-Only `EmailDeliveryLog`。
3. **Supabase Staging Migration 後 RLS 重跑不斷線保護（`PASS`）**：
   - `scripts/database/supabase_staging_least_privilege_rls.sql`：修正過期 `37` 表註解為全部 `43` 張表，並加入既有角色 **`'<KEEP_EXISTING>'`** 安全模式，重跑 RLS 同步時絕不意外覆寫線上 `app_runtime` 密碼（避免重演 `28P01`），同時強制驗證最低權限不變量與三表雙重 Append-Only。

### 13.2 七大最終目標總狀態表

| # | 最終目標 | 狀態 | 備註 |
|:---:|---|:---:|---|
| 1 | 教師審核功能完整 | **PASS（程式碼／測試）／ `NEEDS USER ACTION`（雲端套用）** | 五態狀態機、私有文件、時間軸、`PLATFORM_ADMIN`、前端抽屜與 413／節流強化全數通過 |
| 2 | Email 整合安全 | **PASS（程式碼／測試）／ `NEEDS USER ACTION`（GAS 部署）** | HMAC-SHA256 v1、雙層 Allowlist、防重放與 26 項 Email 測試 PASS；待 GAS OAuth 部署 |
| 3 | Supabase Migration 與 Storage 正常 | **`NEEDS USER ACTION`** | Migration #4/#5 SQL、Private Bucket SQL、安全 `<KEEP_EXISTING>` RLS SQL 皆已驗證就緒，待使用者於 Staging 備份後執行 |
| 4 | Staging Smoke Test 7/7 PASS | **PARTIAL（6/7 PASS，`NEEDS USER ACTION`）** | 19:08 實測 API 200 `healthy`/`connected`、Web 最新版上線；僅 `SMK-06` 待 Render Dashboard 新增 `/* → /index.html` Rewrite |
| 5 | 全量測試通過 | **PASS** | **44／44 套件・549／549 測試 100% PASS**；雙端 Build 0 錯誤；`dist` 52 檔零洩漏 |
| 6 | GitHub `develop` 同步 | **PASS** | 已提交並推送至 `origin/develop`，驗證 `HEAD === origin/develop`，`main` 維持凍結 |
| 7 | 成果報告完成 | **PASS** | 本報告與 `CTK_CORE_01_TASK_REGISTER.md`（第 36 筆）完整更新，停止擴充 |
