# CODE TO KNOW｜完整網站建置與 Staging 上線實作報告
## FULL STAGING IMPLEMENTATION REPORT

**WAVE：** `FULL WEBSITE COMPLETION`
**BATCH：** `STAGING DATABASE + BACKEND + FRONTEND + DEPLOYMENT`
**TASK：** `FULL-STAGING-IMPLEMENTATION-AND-FINAL-ACCEPTANCE`
**報告日期：** 2026-12-01
**工作分支：** `develop`（**未修改 `main`**）
**整體階段判定：** **本機程式碼、安全加固、功能收尾與自動化驗收工具 100% 完成；雲端資源建置（Supabase Staging + Render Staging API/Web）待使用者於 Dashboard 完成授權建立後執行線上 E2E 最終驗收。**

---

## 一、進度基準與分項進度（嚴格區分，絕不自行估算）

| 進度維度 | 狀態 / 數據 | 計算依據與說明 |
| :--- | :---: | :--- |
| **1. 原 20 Phase 進度** | **`49.166860%（LOCKED）`** | 依專案鎖定基準原樣引用，未做任何改寫。 |
| **2. P10 進度** | **`8.00%（LOCKED）`** | 依專案鎖定基準原樣引用，未做任何改寫。 |
| **3. CTK-CORE-01 正式進度** | **`UNCALCULATED`** | 任務登記簿未定義正式加權分母與權重公式，依規範嚴格標示 `UNCALCULATED`，不自行推算。 |
| **4. 本次 Staging 建置進度** | **本機工程 100%（Phase 1, 5, 6 完成）／雲端建置 0%（Phase 2, 3, 4 `NEEDS USER ACTION`）** | 程式碼、Migration、RLS SQL、驗收工具皆已就緒並推送 `develop`；雲端 3 項 Free Tier 服務尚未建立。 |
| **5. FULL WEBSITE COMPLETION 整體完成度** | **核心功能本機實作完成，雲端上線驗收 PENDING** | 帳號、學科、術科、班級/作業、教師審核、管理員治理與平台公告已串接真實 PostgreSQL API；AI 助教標明為規則式 4 階鷹架原型（未接外部付費 LLM）。 |

---

## 二、第一階段：資料庫安全架構、IDOR 防護與 Migration 完整修正

### 1. 修補 P0 重大越權漏洞（`resolveExamActor` 標頭偽冒風險）
- **原問題：** [`backend/src/modules/exams/exam.controller.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/exams/exam.controller.ts) 之 `resolveExamActor()` 在生產模式仍信任 `req.headers['x-user-id']` 並回退為 `'demo-student'`，使未登入攻擊者可能透過偽冒標頭存取其他使用者的模擬考、錯題本與術科程式碼。
- **修正成果：**
  - 嚴格將 `x-user-id` 僅限縮於單元測試環境（`env.NODE_ENV === 'test'`）。
  - 私人學習紀錄端點（`/api/exams/*`、`/api/wrong-questions/*`、`/api/practicals/:taskId/progress`、`/api/practicals/:taskId/code`）在未認證時立即回傳 `401 UNAUTHENTICATED`（Fail-Closed）。
  - 公開題組清單檢視（`GET /api/practical-tasks`、`GET /api/practical-tasks/:taskId`）改用哨兵身分 `'__anonymous_guest__'`（不對應任何真實使用者資料）。

### 2. 雙層存取控制與零 `BYPASSRLS` 資料庫安全架構
- **資料庫層（[`scripts/database/supabase_staging_least_privilege_rls.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_least_privilege_rls.sql)）：**
  - `app_runtime` 與 `migration_admin` 皆設定為 `NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`。
  - 全數 36 張業務表＋`_prisma_migrations` 啟用 RLS；撤銷 `PUBLIC`、`anon`、`authenticated` 所有現有與未來預設權限（杜絕 Supabase PostgREST 越權存取）。
  - `AuditLog` 採雙層 Append-Only 防篡改（Table ACL `REVOKE UPDATE, DELETE, TRUNCATE` ＋ RLS 僅 `SELECT` / `INSERT` 政策）。
  - 新增冪等同步函式 `public.apply_ctk_staging_rls_policies()`（由 `migration_admin` 擁有），供未來新增資料表後一鍵補齊 RLS 與撤權。
- **應用層（[`backend/src/utils/ownership.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/utils/ownership.ts) + 各模組 Service）：**
  - 所有使用者、班級與學習紀錄查詢皆由伺服端 DB-backed `HttpOnly` Session（`code_to_know_session`）解析 `req.user.id`，並經 `requireRoles`、`rejectForgedOwnerFields` 與 `assertResourceOwnership` 嚴格限制於本人或所屬班級範圍。

### 3. Prisma 37 個 Model 與 Migration 零漂移對齊
- 3 支向前相容 Migration 已完整對齊 `schema.prisma`：
  1. `20261103000000_init`
  2. `20261108000000_add_business_models`
  3. [`20261201000000_sync_exam_practical_wrongquestion_fields`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/migrations/20261201000000_sync_exam_practical_wrongquestion_fields/migration.sql)（補齊 7 個欄位與 `WrongQuestionRecord_userId_masteryStatus_idx` 索引，未篡改任何歷史 Migration）。

### 4. Seed 與管理員建立最小權限隔離
- `STAGING_SUPABASE_PROJECT_REF` 永久禁止設為 Production Ref `ypibmyfxfhsyfdwxprpi`（AUTH-03）。
- `validateSeedDatabaseUrl()` 禁止 `postgres` 超級使用者執行 Staging Seed，強制以 `app_runtime` 搭配 `prod-supabase-ca.crt`（`rejectUnauthorized: true`）冪等寫入。

---

## 三、第五階段：全站功能盤點與實作補齊狀態

| 功能領域 | 實際實作與串接狀態 | 備註 / 限制 |
| :--- | :---: | :--- |
| **7.1 帳號系統**（註冊、登入、登出、Session 滑動延長、CSRF、RBAC、個人資料修改與變更密碼、教師資格申請與審核） | **已實作（真實 PostgreSQL API）** | `POST /api/auth/register` 原子化建立帳號＋角色＋個人檔＋初始 Session Cookie；`authenticate.ts` 加入 7 天滑動延長策略；`AuthModal`/`AuthContext` 在 `VITE_DEMO_MODE=false` 時完全禁用示範登入；前端新增 `ProfileSettingsModal` 串接 `PATCH /api/auth/profile` 與 `POST /api/auth/change-password`。本機 507 項測試 PASS；雲端 Staging 待建立後實測。 |
| **7.2 學習功能**（605 題學科、80 題模擬考、答案解析、五大術科沙盒、錯題掌握度、學習進度與弱點診斷） | **已實作（真實 PostgreSQL API）** | 已修補未登入標頭偽冒漏洞，全面強制 Session 隔離。 |
| **7.3 教育者功能**（教師權限、班級管理、加入代碼、學生名冊、班級作業派發與成績分析） | **已實作（真實 PostgreSQL API）** | 嚴格受限於班級建立者 `creatorId` 與已加入學生範圍；教師主控台已掛載 `<AnnouncementBanner audience="TEACHER" />`。 |
| **7.4 管理者功能**（登入、全平台帳號治理、角色調整、教師審核、審計日誌、系統健康度、**平台公告管理 CRUD**、**學科題庫即時管理 CRUD**、**官方五大術科題組管理**） | **已實作（真實 PostgreSQL API）** | 已補齊 [`/api/announcements`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/announcements/announcement.routes.ts)、[`/api/admin/questions`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/admin/admin.routes.ts) 與 `/api/admin/practicals` 全棧 API 與管理員介面，所有變更均寫入不可竄改 AuditLog。 |
| **7.5 AI 輔助功能**（`AICoachPage.tsx`） | **4 階規則式認知鷹架原型（Prototype）** | 使用前端本地規則引擎（[`aiFallbackEngine.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/aiFallbackEngine.ts)），頂部誠實標示「AI 鷹架教學展示版／引導引擎：本機離線教學規則」；**未串接外部付費 LLM API**。未來若啟用外部 AI 須另行批准 API 供應商、費用預算、伺服端代理與配額控管。 |
| **7.6 網站介面與 RWD** | **已建置驗證** | 維持 Warm Ivory / Misty Blue Gray / Champagne Gold 品牌風格；前端 `tsc && vite build` 通過（2.49s，1,681 modules）。 |

---

## 四、本次新增與修改的核心檔案清單

- **後端安全、公告與題庫管理模組：**
  - [`backend/src/modules/exams/exam.controller.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/exams/exam.controller.ts)（修補 P0 `x-user-id` 越權）
  - [`backend/src/modules/practicals/practical.controller.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/practicals/practical.controller.ts)
  - [`backend/src/modules/announcements/announcement.schema.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/announcements/announcement.schema.ts) *(新增)*
  - [`backend/src/modules/announcements/announcement.service.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/announcements/announcement.service.ts) *(新增)*
  - [`backend/src/modules/announcements/announcement.controller.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/announcements/announcement.controller.ts) *(新增)*
  - [`backend/src/modules/announcements/announcement.routes.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/announcements/announcement.routes.ts) *(新增)*
  - [`backend/src/modules/admin/admin.schema.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/admin/admin.schema.ts)（新增題庫 CRUD Zod 驗證）
  - [`backend/src/modules/admin/admin.service.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/admin/admin.service.ts)（新增 `listQuestions`/`createQuestion`/`updateQuestion`/`archiveQuestion` + AuditLog）
  - [`backend/src/modules/admin/admin.controller.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/admin/admin.controller.ts)
  - [`backend/src/modules/admin/admin.routes.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/admin/admin.routes.ts)（掛載 `GET/POST/PATCH/DELETE /api/admin/questions`）
  - [`backend/src/app.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/app.ts)（掛載 `/api/announcements`）
  - [`backend/src/utils/ownership.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/utils/ownership.ts)（標記 `Announcement` 為 `IMPLEMENTED`）
  - [`backend/tests/announcements-api.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/announcements-api.test.ts) *(新增)*
  - [`backend/tests/admin-questions-api.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/admin-questions-api.test.ts) *(新增，6 項測試)*
- **資料庫安全腳本：**
  - [`scripts/database/supabase_staging_least_privilege_rls.sql`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_least_privilege_rls.sql)（新增 `apply_ctk_staging_rls_policies()` 與 `anon`/`authenticated` 預設權限撤銷）
- **前端整合：**
  - [`frontend/src/services/api.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts)（新增 `announcementsApi` 與 `adminApi.{listQuestions,createQuestion,updateQuestion,archiveQuestion}`）
  - [`frontend/src/components/AnnouncementBanner.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/AnnouncementBanner.tsx) *(新增，首頁／學員／教師端即時公告橫幅)*
  - [`frontend/src/pages/public/HomePage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/HomePage.tsx)、[`StudentDashboardPage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/StudentDashboardPage.tsx)、[`TeacherDashboardPage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TeacherDashboardPage.tsx)（掛載公告橫幅；學生端資料庫連線徽章修正為不寫死單一 PG 版本號）
  - [`frontend/src/pages/public/AdminDashboardPage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/AdminDashboardPage.tsx)（新增「平台公告管理」與「題庫管理與上架規範 (真實 API)」全棧介面）
