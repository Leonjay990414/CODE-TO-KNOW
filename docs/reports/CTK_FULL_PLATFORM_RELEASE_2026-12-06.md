# WAVE CTK-FULL-PLATFORM-RELEASE-01 & CTK-BACKEND-PRODUCTION-RELEASE｜全平台五大系統全面檢查、修補、整合與發布檢核總報告

- **執行日期**：2026-12-06
- **開發整合分支**：`develop`（已同步推送至 `origin/develop`）
- **程式修補與預檢提交 SHA（`origin/develop`）**：`3acc20d15c3ed9adf599fd50b52ea3014e115cb1`（`3acc20d`）
- **正式分支（`origin/main` — 嚴格凍結零合併）**：`857ebc8770b1dcce06ba9b6c550531642ce02918`（`857ebc8`）
- **正式後端 API 建立前手冊**：[`docs/reports/CTK_PRODUCTION_API_PREFLIGHT_AND_RUNBOOK_2026-12-06.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_PRODUCTION_API_PREFLIGHT_AND_RUNBOOK_2026-12-06.md)

---

## 一、版本與雲端服務即時狀態（項次 10～14）

| 交付編號 | 檢核項目 | 實測數值／狀態 | 狀態判定 |
| :---: | :--- | :--- | :---: |
| **10** | **GitHub `develop` Commit SHA** | `3acc20d15c3ed9adf599fd50b52ea3014e115cb1`（另附本報告遞交 SHA `HEAD`） | **PASS** |
| **11** | **GitHub `main` Release SHA** | `857ebc8770b1dcce06ba9b6c550531642ce02918`（依規定在 Staging 全部驗收前嚴禁合併或覆寫） | **PASS（保護凍結中）** |
| **12a** | **Render Staging Web** | `https://code-to-know-staging-web.onrender.com` `HTTP 200`、SPA `200`、Bundle `/assets/index-DdNExqml.js` 指向 `https://code-to-know-staging-api.onrender.com/api`（Dashboard Exact SHA `UNKNOWN`） | **PARTIAL** |
| **12b** | **Render Staging API** | `/api/health` 回傳 `HTTP 200`（`healthy`, `db=connected`, `latencyMs=2764`），但 `/api/resources/catalog` 回傳 `404`，確認仍為舊版 **`3ddd7ff`** | **NEEDS USER ACTION** |
| **13a** | **Render Production Web** | `https://code-to-know-web.onrender.com` `HTTP 200`、Bundle `/assets/index-BUeAjfzE.js`（`216,703 B`），`isDemoMode=false`, `VITE_API_URL=""`（`isProductionApiMissing=true`） | **PASS（靜態安全隔離）** |
| **13b** | **Render Production API** | `code-to-know-prod` 目前僅有 `code-to-know-web`，**尚無正式 Backend Web Service**；`https://code-to-know-api.onrender.com/api/health` 實測 **`HTTP 404`** | **BLOCKED / NEEDS USER ACTION** |
| **14** | **Production 網站實測結果** | 靜態頁面與安全攔截正常；未誤連 Staging API 或 `localhost:4001`；真實後端功能須先過 Staging 驗收再建 `code-to-know-api` | **PARTIAL** |

---

## 二、五大系統全面檢查結果（項次 1～2）

### 1. Layer 1：公開宣傳網站（`#hero`, `#story`, `#certifications`, `#certifications/web-design-c`, `#web-design-demo`, `#privacy`, `#terms`, `#legal`, `#faq`）
- **首頁、品牌敘事、證照詳情、丙級展示、公告、認證申請與法律聲明**：全數路由實機渲染正常；`index.html` 完整配置 `title`、`meta description`、OpenGraph、Twitter Card 與 JSON-LD。
- **常見問題 FAQ（本次補強）**：於 [`LegalNoticePage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/LegalNoticePage.tsx)、[`NavigationContext.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/context/NavigationContext.tsx) 與 [`Footer.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Footer.tsx) 新增 `#faq` 分頁與頁尾直達連結。**Layer 1：PASS**。

### 2. Layer 2：學生學習平台（`#student`, `#theory`, `#mock-exam`, `#practical`, `#student-practical`, `#code-editor`, `#ai-coach`, `#games`, `#progress`）
- **學科 605 題與共同 519 題＋80 題全真模擬考＋錯題本（`MASTERED` 狀態機）＋弱點分析**：資料與後端 API 齊備；本次修復 `q17300-01-001` 與 DB UUID 互操作契約（[`question-id.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/utils/question-id.ts)）。
- **個人書籤與筆記（`QuestionBookmark`）**：已實作 `/api/student/bookmarks*` 並串接 [`TheoryPracticePage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TheoryPracticePage.tsx)（登入雲端同步＋離線備援）。
- **術科 T1～T5、教材資源與沙盒**：已校正 [`practicalTaskCodeMap.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/practicalTaskCodeMap.ts) T2～T5 官方名稱，接線 `PracticalLearningPage` `onOpenResources` 資源切換與 `PracticalSandboxPage` 登入後自動讀寫 PostgreSQL。13 步教學模組與雙版本 71 步（45+26）課綱保留雙軌不刪檔，各依官方編號 1～5 對應一致。
- **AI Coach**：已接通 `/api/ai/sessions*` 寫入 PostgreSQL 並整合前端 `sanitizeAndCheckPrompt` 與 `lintExamCode`，明確標示 `OFFLINE_RULES`。
- **遊戲中心與成就**：本機 5 款互動遊戲運行完整，系統規則設定可透過 `GET /api/announcements/game-configs` 持久化於 PostgreSQL `SystemSetting`。**Layer 2：PASS（遊戲個人戰績仍以本機 localStorage 為主，系統配置已入 DB）**。

### 3. Layer 3：教師教學後台（`#teacher-dashboard`）
- **教師申請與私有證件儲存**：Magic Bytes + SHA-256 + Signed URL (`<=120s`) + 30 天到期清理皆已在線。
- **班級管理、作業與跨教師 IDOR 防護**：`Class`、`ClassEnrollment`、`ClassAssignment` 嚴格檢查 `creatorId` 與已授權學生。
- **班級錯題熱點（本次新增）**：實作 IDOR 防護的 `GET /api/classrooms/:id/hotspots` 並於 [`TeacherDashboardPage.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TeacherDashboardPage.tsx) 顯示班級前 5 大錯題熱區。**Layer 3：PASS（AI 班級自動派案授權尚未額外擴表，教師公告與作業已完整可用）**。

### 4. Layer 4：平台管理後台（`#admin*`, `#import-system`）
- **獨立 Console Shell (`AdminLayout`)、人員／審核／班級／題庫／公告／郵件／稽核／設定**：全數對應 PostgreSQL API；本次修正 `ADMIN` 題庫描述為「單選 605 題 + 共同科目 519 題」，並以 `SystemSetting (game_configs)` 串接遊戲設定。
- **最高優先級安全修復**：修正 [`authorize.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/middleware/authorize.ts)、[`ownership.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/utils/ownership.ts)、[`admin-governance.service.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/admin/admin-governance.service.ts) 與 [`ProtectedRoute.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/ProtectedRoute.tsx)，落實嚴格單向繼承（`PLATFORM_ADMIN -> ADMIN`；一般 `ADMIN` 遭後端回傳 `403` 禁止呼叫角色授權與系統寫入端點）。**Layer 4：PASS**。

### 5. Layer 5：系統營運與監控後台（`#admin/system`, `#ops` 統一收斂）
- **重複頁面統合（本次修復）**：確認舊版 `#ops`（`SystemOpsDashboardPage`）會誤打 `/api/admin/audit-logs` 造成 `SYSTEM_OPERATOR` 收到 `403`，現已將 `#ops` / `#system-ops` 統一導向 `<AdminDashboardPage initialSection="system" />`（於 `App.tsx` / `NavigationContext.tsx` 完成）。
- **資安遙測與 AI / GAS 狀態**：5 組 `rate-limiter.ts` 觸發時自動寫入 `SecurityEvent (RATE_LIMITED)`；GAS Staging Probe 待人工設定 Webhook URL 後可即時測通。**Layer 5：PARTIAL（GAS 實機探測 `NEEDS USER ACTION`）**。

---

## 三、發現問題、完成修復與尚存待辦清單（項次 3～5）

- **已修復（於 `develop` `3acc20d`）**：
  1. `authorize.ts` & `ProtectedRoute.tsx` 雙向角色擴張漏洞 → 改為嚴格單向最小權限繼承。
  2. `rate-limiter.ts` 缺少 `RATE_LIMITED` 資安事件寫入 → 新增共用 `createRateLimitHandler()`。
  3. `wrongQuestion.schema.ts` 只收 UUID 導致靜態題號 `q17300-01-001` 400 錯誤 → 新增 `findQuestionByIdOrKey()` 互操作。
  4. `QuestionBookmark` 與 `AIChatSession`/`AIChatMessage` 資料表零 API 串接 → 完成後端模組與前後端整合。
  5. `#ops` 與 `#admin/system` 重複且 `SYSTEM_OPERATOR` 觸發 403 → 統一收斂至 `AdminDashboardPage`。
  6. `practicalTaskCodeMap.ts` T2～T5 錯名、`PracticalLearningPage` 缺 `onOpenResources`、`#faq` 缺失、`StudentClassJoinModal` 舊 `"Local Mock"` 文案與 `AdminDashboardPage`「單選525+複選80」錯字 → 全部修正。
- **尚存（標記狀態）**：
  - Render Staging API 尚未更新脫離 `3ddd7ff`（`NEEDS USER ACTION`）。
  - GAS Staging 環境變數未填入 Render Staging API（`NEEDS USER ACTION`）。
  - Render Production Backend Web Service (`code-to-know-api`) 尚未建立（`BLOCKED / NEEDS USER ACTION`）。
  - `test:db` Port 5434 隔離容器未在本機啟動（`SKIPPED / NOT CONFIGURED`）。

---

## 四、前後端與資料庫實際測試數據（項次 6～9，均於最後程式修改後重跑）

1. **前端測試結果（項次 6）**：
   - TypeScript (`tsc --noEmit`) + `vite build`：**PASS**（1,699 modules，0 錯誤）。
   - 無頭 Chrome CDP 全站路由與跨裝置 RWD 實機檢查（`http://localhost:3000`）：**27 / 27 PASS**（`#hero`, `#faq`, `#certifications`, `#theory`, `#practical`, `#ai-coach`, `#games`, `#ops`, `#admin` 於 `mobile 390px`、`tablet 768px`、`desktop 1440px` 全數 `overflowX: false`、`missingAltImgs: 0`、`CONSOLE_ERRORS=0`、`EXCEPTIONS=0`）。
2. **後端測試結果（項次 7）**：
   - TypeScript (`npm --prefix backend run build`)：**PASS**。
   - Offline Vitest (`npm --prefix backend run test:offline`)：**50 個測試檔全數通過、`599 / 599` 案例 PASS（100%）**。
   - Live 本機全棧 HTTP 整合（`http://localhost:4001/api` + PG16）：公開端點 `200`、無 CSRF 阻斷 `403`、註冊→登入（CSRF Cookie 輪替）→`/student/bookmarks`→`/ai/sessions`→`/ai/sessions/:id/messages`→`/auth/logout` 全數 `200/201`、`STUDENT` 呼叫 `/admin/roles` 與 `/classrooms/:id/hotspots` 回傳 `403`。
3. **DB Integration Tests / Prisma / RLS（項次 8）**：
   - `npx prisma validate`：**PASS**（50 Models / 9 Enums / 7 Migrations）。
   - 本機 PostgreSQL 16（`127.0.0.1:5432/code_to_know`）：成功執行並驗證 7/7 Migrations 套用最新狀態（`Database schema is up to date!`）。
   - RLS 稽核：`scripts/database/supabase_staging_least_privilege_rls.sql` 由 `apply_ctk_staging_rls_policies()` 動態覆蓋 `public` 全 50 張表，5 張 Append-Only 表鎖定 `INSERT + SELECT` 雙層保護。
   - `npm --prefix backend run test:db`：**SKIPPED / NOT CONFIGURED**（Docker 僅啟用 `5432` 與 `5433`，無 Port `5434` `code_to_know_test` 實例）。
4. **Staging 驗收結果（項次 9）**：
   - `npm --prefix backend run verify:staging:smoke`：**7 / 7 PASS**（`SMK-01`~`SMK-07`）。
   - `npm --prefix backend run verify:email:predeploy -- --skip-tests`：**`PASS=6 | FAIL=0 | NEEDS USER ACTION=4`**（待填入 GAS/Staging Secret 後重部署 Staging API）。

---

## 五、未完成人工操作、回復方案與風險紀錄（項次 15～16）

### A. 嚴禁跳步之人工執行順序
1. **Staging DB & RLS**：本機執行 `.\scripts\database\backup-supabase-staging.ps1` 後，以 `MIGRATION_DATABASE_URL` 部署 Staging Migration #6/#7、執行 `seed:resources:staging`，並於 Staging SQL Editor 同步 RLS。
2. **Staging Render 部署**：確認 `code-to-know-staging-api` 已填妥 `EMAIL_FROM=codetoknow.notification@gmail.com`、`GAS_ENVIRONMENT=staging`、`EMAIL_TEST_RECIPIENT_ALLOWLIST`（或暫設 `EMAIL_PROVIDER=disabled`），部署 `develop` 最新版並驗證 `/api/resources/catalog` 與 `--probe-gas` 通過。
3. **Production 部署前檢查與建立**：Staging 100% 通過後，依 [`docs/reports/CTK_PRODUCTION_API_PREFLIGHT_AND_RUNBOOK_2026-12-06.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_PRODUCTION_API_PREFLIGHT_AND_RUNBOOK_2026-12-06.md) 完成 Supabase Production (`ypibmyfxfhsyfdwxprpi`) 備份、人工確認遷移、於 Render 建立 `code-to-know-api`、將 `develop` 正常 Merge 至 `main` 並更新 `code-to-know-web` 的 `VITE_API_URL`。

### B. 回復方案與風險紀錄（Rollback & Risk Register）
- **程式與前端回復（Zero Destructive Loss）**：`main` 仍保有安全基線 `857ebc8`；`develop` 上任何問題可用 `git revert <commit>`（嚴禁 force-push）；Render Web/API 支援一鍵切換上一版健康映像部署。
- **資料庫回復策略**：所有近期 Migration（#6、#7）皆屬**純增補（Additive `CREATE TABLE IF NOT EXISTS`）**，無 `DROP TABLE` 或破壞性欄位刪除；上線前透過 `backup-supabase-staging.ps1` 與 Supabase Snapshot 保留完整還原點，若異常可於數分鐘內回復資料庫並回退舊版 API。
- **已識別主要風險**：
  1. 若 Render `code-to-know-staging-api` 的 `EMAIL_PROVIDER=gas` 但缺乏合法 `GAS_ENVIRONMENT=staging` 或空白 `EMAIL_TEST_RECIPIENT_ALLOWLIST`，`env.ts` Fail-Closed 機制會阻止新容器啟動（保留舊版 `3ddd7ff`）。
  2. Production `code-to-know-web` 在尚未建立並對接 `code-to-know-api` 前，所有登入／後端寫入功能刻意受 `isProductionApiMissing` 保護，絕不可直接把 `VITE_API_URL` 指向 Staging API。
