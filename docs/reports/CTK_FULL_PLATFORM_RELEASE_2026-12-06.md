# WAVE CTK-FULL-PLATFORM-RELEASE-01 & CTK-BACKEND-PRODUCTION-RELEASE｜全平台五大系統修補、後端與正式環境檢查報告

- **執行日期**：2026-12-06
- **開發整合分支**：`develop`（已推送至 `origin/develop`）
- **Code/Tests Commit SHA（`origin/develop`）**：`3acc20d15c3ed9adf599fd50b52ea3014e115cb1`（`3acc20d`）
- **正式分支（`origin/main` — 零修改／零合併／零部署）**：`857ebc8770b1dcce06ba9b6c550531642ce02918`（`857ebc8`）
- **詳細正式後端建立前手冊**：[`docs/reports/CTK_PRODUCTION_API_PREFLIGHT_AND_RUNBOOK_2026-12-06.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_PRODUCTION_API_PREFLIGHT_AND_RUNBOOK_2026-12-06.md)

---

## 一、版本與雲端服務即時狀態總表（依誠實實測規範）

| 項目 | 實測數值／狀態 | 判定狀態 |
| :--- | :--- | :---: |
| **GitHub `develop` SHA** | `3acc20d15c3ed9adf599fd50b52ea3014e115cb1`（另附本報告提交） | **PASS** |
| **GitHub `main` SHA** | `857ebc8770b1dcce06ba9b6c550531642ce02918`（嚴格凍結，尚未進入正式合併） | **PASS（保護隔離中）** |
| **Staging Web（`code-to-know-staging-web`）** | `HTTP 200`、SPA Rewrite `200`、線上 Bundle `/assets/index-DdNExqml.js` 含 `https://code-to-know-staging-api.onrender.com/api`（Dashboard Exact SHA 因無 API Key 為 `UNKNOWN`） | **PARTIAL** |
| **Staging API（`code-to-know-staging-api`）** | `/api/health` 回傳 `HTTP 200`（`healthy`, `db=connected`, `latencyMs=2764`）；但 `/api/resources/catalog` 回傳 `HTTP 404`，確認仍在舊提交 **`3ddd7ff`** | **NEEDS USER ACTION（尚未更新至最新 `develop`）** |
| **Production Web（`code-to-know-web`）** | `HTTP 200`、線上 Bundle `/assets/index-BUeAjfzE.js`（`216,703 B`）編譯為 `isDemoMode=false`, `VITE_API_URL=""` (`isProductionApiMissing=true`)；**未誤連 Staging API 或 `localhost`** | **PASS（純靜態隔離中）** |
| **Production API（Render Backend Web Service）** | Render `code-to-know-prod` 目前唯一服務為 `code-to-know-web`（Static Site），**尚未建立正式 Backend Web Service**；`https://code-to-know-api.onrender.com/api/health` 實測回傳 **`HTTP 404`** | **BLOCKED / NEEDS USER ACTION（待人工建立與核准）** |
| **GAS Staging Probe (`--probe-gas`)** | `verify:email:predeploy -- --skip-tests`：`PASS=6 \| FAIL=0 \| NEEDS USER ACTION=4`（缺 Render/GAS Secret 與 Webhook URL） | **NEEDS USER ACTION** |

---

## 二、本次完成之程式碼修補、安全強化與前後端整合（48 檔案已推上 `develop`）

### 1. RBAC 最小權限單向繼承、設定權限與 Rate Limit 遙測（Layer 4 / Layer 5 安全修補）
- **單向角色繼承修正**：
  - [`backend/src/middleware/authorize.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/middleware/authorize.ts)：修正原本雙向互通缺陷，改為僅 `PLATFORM_ADMIN` 向下繼承 `ADMIN`，**一般 `ADMIN` 絕不自動擴展為 `PLATFORM_ADMIN`**。
  - [`backend/src/utils/ownership.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/utils/ownership.ts)：同步改寫 `hasAdminOverrideRole()` 並更新 Prisma 50 Models 清冊中 `QuestionBookmark`、`AIChatSession`、`AIChatMessage` 為 `IMPLEMENTED`。
  - [`backend/src/modules/admin/admin-governance.service.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/admin/admin-governance.service.ts)：`updateSystemSetting` 嚴格限制僅 `PLATFORM_ADMIN` 可寫入，且允許 `game_configs` 鍵值寫入 PostgreSQL `SystemSetting`。
  - [`frontend/src/components/ProtectedRoute.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/ProtectedRoute.tsx)：`expandCompatibleFrontendRoles()` 同步對齊嚴格單向最小權限。
- **Rate Limit 資安遙測補齊**：
  - [`backend/src/middleware/rate-limiter.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/middleware/rate-limiter.ts)：新增共用 `createRateLimitHandler()`，於 `authRateLimiter`、`generalRateLimiter`、`emailResendRateLimiter`、`adminEmailTestRateLimiter`、`teacherDocumentUploadRateLimiter` 觸發 429 時自動寫入 `SecurityEvent (eventType: 'RATE_LIMITED', severity: 'WARNING')`。

### 2. 前後端契約修復與資料庫真實功能整合（Layer 1～Layer 5）
- **官方學科 ID / UUID 互操作修補**：
  - 新增 [`backend/src/utils/question-id.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/utils/question-id.ts)（`findQuestionByIdOrKey`），並更新 [`wrongQuestion.schema.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/wrong-questions/wrongQuestion.schema.ts) 與 [`wrongQuestion.service.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/wrong-questions/wrongQuestion.service.ts)，修補前端靜態題號 `q17300-01-001` 傳入 `POST /api/wrong-questions/record` 會被舊版 `z.string().uuid()` 誤判 400 的契約衝突。
- **學員題庫書籤與筆記持久化（PostgreSQL `QuestionBookmark`）**：
  - [`backend/src/modules/students/student.routes.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/students/student.routes.ts)、[`student.controller.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/students/student.controller.ts)、[`student.service.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/students/student.service.ts)：實作 `GET /api/student/bookmarks`、`PUT /api/student/bookmarks/:questionId`、`DELETE /api/student/bookmarks/:questionId`。
  - [`frontend/src/pages/public/TheoryPracticePage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TheoryPracticePage.tsx) & [`frontend/src/services/api.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts)：已登入學員自動同步書籤與筆記至後端資料庫（未登入／離線安全保留 localStorage 備援）。
- **教師班級高頻錯題熱點（IDOR 防護）**：
  - [`backend/src/modules/classrooms/classroom.routes.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/classrooms/classroom.routes.ts)、[`classroom.controller.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/classrooms/classroom.controller.ts)、[`classroom.service.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/classrooms/classroom.service.ts)：實作 `GET /api/classrooms/:id/hotspots`（嚴格驗證 `classroom.creatorId === actorId` 或 Admin）。
  - [`frontend/src/pages/public/TeacherDashboardPage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TeacherDashboardPage.tsx)：串接並顯示「本班高頻錯題熱點排行榜 Top 5」。
- **AI 學習教練持久化與誠實引擎（PostgreSQL `AIChatSession` / `AIChatMessage`）**：
  - 新增 [`backend/src/modules/ai/`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/ai/ai.routes.ts)（`GET /api/ai/status`、`GET/POST /api/ai/sessions`、`GET /api/ai/sessions/:id`、`POST /api/ai/sessions/:id/messages`），於 [`backend/src/app.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/app.ts) 正式掛載。
  - [`frontend/src/pages/public/AICoachPage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/AICoachPage.tsx)：串接 `sanitizeAndCheckPrompt`、`lintExamCode` 與 `aiApi` PostgreSQL 對話同步，全程誠實揭露 `OFFLINE_RULES`（無偽造 LLM）。
- **術科教材校正、沙盒同步與遊戲設定資料庫持久化**：
  - [`frontend/src/utils/practicalTaskCodeMap.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/practicalTaskCodeMap.ts)：修正題組 2～5 名稱為 `運動廣場連結網`、`國家公園介紹網`、`網路行銷購物網`、`書曼的旅遊相簿`。
  - [`frontend/src/pages/public/PracticalLearningPage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/PracticalLearningPage.tsx)：接線 `onOpenResources` 與 `PracticalResourcesWorkspace`。
  - [`frontend/src/pages/student/practical/PracticalSandboxPage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/student/practical/PracticalSandboxPage.tsx)：登入學員雙向載入／儲存 `practicalApi.getSavedCode` / `saveProgress`。
  - [`backend/src/modules/announcements/`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/announcements/announcement.routes.ts) & [`AdminDashboardPage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/AdminDashboardPage.tsx)：新增 `GET /api/announcements/game-configs`（含 `P2021` 容錯）並串接 `adminApi.updateSystemSetting('game_configs', ...)`，且修正管理員頁題庫文案為「單選 605 題官方學科題庫 + 共同科目 519 題」。
- **維運單一入口整合與公開 FAQ（Layer 1 & Layer 5）**：
  - [`NavigationContext.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/context/NavigationContext.tsx) & [`App.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/app/App.tsx)：將 `#ops` / `#system-ops` 統一導向 `<AdminDashboardPage initialSection="system" />`，消除 `SYSTEM_OPERATOR` 存取 `/api/admin/audit-logs` 的 `403` 錯誤。
  - [`LegalNoticePage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/LegalNoticePage.tsx) & [`Footer.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Footer.tsx)：新增 `#faq`（常見問題 FAQ）頁籤與頁尾連結。
  - [`StudentClassJoinModal.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/StudentClassJoinModal.tsx)：移除過時的 `"Local Mock"` 誤導文案。

---

## 三、完整測試與實機驗證結果（均於最後一次程式修改後實測）

1. **後端 TypeScript 編譯（`npm --prefix backend run build`）**：**PASS**（0 錯誤）
2. **後端離線自動化測試（`npm --prefix backend run test:offline`）**：**50 個測試檔全數通過、`599 / 599` 案例 PASS（100%）**
   - 包含既有 RBAC/CSRF/Safe Error/Audit/Email/Resource 測試及新增 [`backend/tests/ctk-release-01.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-release-01.test.ts)（10 項測試，涵蓋嚴格單向 RBAC、`RATE_LIMITED` 遙測、書籤 CRUD、班級錯題熱點 IDOR、`OFFLINE_RULES` AI 持久化與防作弊）與更新後之 [`rbac-workflow.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/rbac-workflow.test.ts)、[`int004-student-teacher-admin.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/int004-student-teacher-admin.test.ts)。
3. **隔離端口 DB 整合測試（`test:db`）**：**SKIPPED / NOT CONFIGURED**（本機 Docker 僅啟動 `5432` 與 `5433`，無 Port `5434` `code_to_know_test` 容器與 `TEST_APP_RUNTIME_URL`，依規定不偽造 `PASS`）。
4. **前端 TypeScript + Production Build（`tsc --noEmit` + `npm --prefix frontend run build`）**：**PASS**（1,699 modules 轉換成功，0 錯誤）。
5. **Prisma Schema、Local PostgreSQL 16 Migration 與 RLS 檢查**：
   - `prisma validate`：**PASS**（50 Models、9 Enums、7 Migrations）。
   - 本機 `127.0.0.1:5432/code_to_know` 成功套用全部 7 個 Migrations（`Database schema is up to date!`）。
   - `scripts/database/supabase_staging_least_privilege_rls.sql` 透過 `apply_ctk_staging_rls_policies()` 動態對 `public` 全部 50 張表啟用 RLS、移除 `PUBLIC/anon/authenticated` 權限、對 5 張 Append-Only 表（`AuditLog`, `EmailDeliveryLog`, `TeacherApplicationReviewLog`, `ResourceAccessLog`, `SecurityEvent`）鎖定 Table ACL + RLS 不可篡改；**Staging 與 Production 雲端庫未在本機直接操作**。
6. **Live 本機全棧 API 實機整合驗證（`http://localhost:4001/api` + PG16）**：**PASS**
   - `GET /api/health` (`200`)、`/api/auth/csrf-token` (`200`)、`/api/ai/status` (`200`, `OFFLINE_RULES`)、`/api/announcements/game-configs` (`200`)、`/api/resources/catalog` (`200`)、`/api/certifications` (`200`)、`/api/announcements` (`200`)
   - 無 `x-csrf-token` 變更請求被阻斷：`403 CSRF_VALIDATION_FAILED`
   - 完整 `register -> login（含 CSRF Token 輪替）-> GET /auth/me -> GET /student/bookmarks -> POST /ai/sessions -> POST /ai/sessions/:id/messages -> GET /ai/sessions/:id (msgCount=2) -> POST /auth/logout` 全流程 `200/201`
   - 身分越權阻斷：`STUDENT` 呼叫 `/api/admin/roles` (`403`) 與 `/api/classrooms/:id/hotspots` (`403`)。
7. **無頭 Chrome CDP E2E 前端實機驗證（`http://localhost:3000`）**：**PASS**
   - `#hero`, `#faq`, `#theory`, `#practical`, `#ai-coach`, `#games`, `#ops`, `#admin` 共 8 條路由全數正常渲染，**`EXCEPTIONS=0`、`CONSOLE_ERRORS=0`**。
8. **Staging Smoke Test（`verify:staging:smoke`）**：**7 / 7 PASS**（唯因 `code-to-know-staging-api` 尚未部署新版本至 `3acc20d`，`/api/resources/catalog` 線上仍為 `404`）。

---

## 四、尚未完成與需人工操作項目（NEEDS USER ACTION — 嚴禁跳步）

請嚴格依以下順序於本機安全終端機、Supabase Dashboard 與 Render Dashboard 操作：

1. **【步驟一｜Staging 資料庫與 Storage（Supabase `jgtmtlrckujfkcyoheqy`）】**
   - 先執行 `.\scripts\database\backup-supabase-staging.ps1` 建立備份。
   - 以 Staging `MIGRATION_DATABASE_URL` 執行 `npm --prefix backend run prisma:deploy`（補齊 Migration #6 與 #7）及 `npm --prefix backend run seed:resources:staging`。
   - 於 Supabase Staging SQL Editor 執行 `supabase_staging_least_privilege_rls.sql`（保留既有角色密碼）同步 50 張表 RLS。
2. **【步驟二｜部署 Render Staging API 與 Web（`develop` 最新 `3acc20d`）】**
   - 於 Render `code-to-know-staging-api` 核對 Fail-Closed 必要環境變數（特別檢查 `EMAIL_FROM=codetoknow.notification@gmail.com`、`GAS_ENVIRONMENT=staging` 與非空 `EMAIL_TEST_RECIPIENT_ALLOWLIST`，或暫設 `EMAIL_PROVIDER=disabled`），觸發 Manual Deploy 使其脫離舊版 `3ddd7ff`。
   - 確認 `code-to-know-staging-api` `/api/resources/catalog` 與 `/api/ai/status` 回傳 `200`，再執行 `npm --prefix backend run verify:staging:smoke` 與 `--probe-gas`。
3. **【步驟三｜確認 Staging 100% 通過後，建立並部署 Render Production Backend API（`code-to-know-api`）】**
   - 依 [`docs/reports/CTK_PRODUCTION_API_PREFLIGHT_AND_RUNBOOK_2026-12-06.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_PRODUCTION_API_PREFLIGHT_AND_RUNBOOK_2026-12-06.md) 完成 Supabase Production（`ypibmyfxfhsyfdwxprpi`）備份、人工核准遷移、於 Render `code-to-know-prod` 建立 `code-to-know-api`、將 `develop` PR/Merge 至 `main`、同步更新 `code-to-know-web` 的 `VITE_API_URL=https://code-to-know-api.onrender.com/api`，並執行線上正式驗收。
