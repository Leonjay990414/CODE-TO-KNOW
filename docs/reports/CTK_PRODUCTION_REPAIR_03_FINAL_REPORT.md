# CTK_PRODUCTION_REPAIR_03_FINAL_REPORT — 教師權限、郵件系統與正式環境檢查修復報告

> - **任務代號**：`CTK-PRODUCTION-REPAIR-03`（涵蓋 `CTK-PRODUCTION-DEPLOYMENT-MASTER-01` 前置檢查）
> - **開發分支**：`develop`（嚴格保留 6 個既有未提交檔；未合併 `main`、未執行 Production Migration、未部署 Production）
> - **指定統一聯絡與官方通知信箱**：`codetoknow.notification@gmail.com`（顯示名稱：`CODE TO KNOW`）
> - **產出日期**：2026-12-08

---

## 一、第一階段：教師申請核准後前台權限問題診斷與完整修復（PASS｜本機＋CDP 實測）

### 1. 問題真正原因
經實測重現與前後端對照排查，追出以下三重根因：
1. **前端使用者權限快照未於核准後同步（主因）**：[AuthContext.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/context/AuthContext.tsx) 原本僅於初次載入頁面執行一次 `refreshUser()`。學生於已登入狀態下停留在原分頁、切換標籤回來、透過 `TeacherApplyModal` 看到「已核准」，或直接點擊 `#teacher` 路由時，前端 React 狀態仍保留舊的 `roles: ['STUDENT']`；且 [ProtectedRoute.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/ProtectedRoute.tsx) 在判斷 `!hasRequiredRole` 後立即呈現 403，未先向 `/api/auth/me` 同步最新角色。
2. **`TeacherProfile` 未於核准 Transaction 內同步寫入**：[admin.service.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/admin/admin.service.ts) 的 `approveTeacherApplication` 在 Transaction 內僅更新 `TeacherApplication.status` 與 `UserRole`，未同步建立 `TeacherProfile`，必須等教師進入個人檔案呼叫 `getMyProfile()` 才回填。
3. **跨分頁與快取／角色名稱相容細節**：`GET /api/auth/me` 未帶明確 `Cache-Control: no-store` 防快取標頭；且 `Navbar.tsx` 與 `TeacherDashboardPage.tsx` 部分條件僅檢查 `TEACHER`/`ADMIN` 未對齊 `PLATFORM_ADMIN`；另線上 `origin/main` 仍落後 `develop` `66` 個開發提交（且尚缺 Production API Web Service）。

### 2. 前後端實際修復內容
- **後端資料庫交易與防快取（[admin.service.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/admin/admin.service.ts)、[auth.controller.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/auth/auth.controller.ts)、[auth.service.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/auth/auth.service.ts)）**：
  - `approveTeacherApplication` 於同一 `prisma.$transaction` 內原子完成：`TeacherApplication.status = 'APPROVED'`、`UserRole` 寫入 `TEACHER`、**以及 `TeacherProfile.upsert`（`isVerified: true`）**。
  - 既有 [authenticate.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/middleware/authenticate.ts) 每次請求皆由 Session 關聯即時讀取 PostgreSQL `UserRole`（非靜態角色 JWT）；本次再於 `GET /api/auth/me`、`login`、`register` 補上 `Cache-Control: no-store, no-cache, must-revalidate, private` 與 `Pragma: no-cache`。
  - `register` 同步改依 `EmailNotificationStatus`（`SENT_TO_GAS | QUEUED | SENDING`）真實回傳驗證信是否已觸發寄送。
- **前端即時權限重同步機制（[AuthContext.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/context/AuthContext.tsx)、[ProtectedRoute.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/ProtectedRoute.tsx)、[TeacherApplyModal.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/TeacherApplyModal.tsx)、[Navbar.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Navbar.tsx)、[StudentDashboardPage.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/StudentDashboardPage.tsx)、[TeacherDashboardPage.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TeacherDashboardPage.tsx)、[api.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts)）**：
  - `AuthContext` 新增無閃爍 `{ silent: true }` 背景同步，並於視窗 `focus`、`visibilitychange`（1.5 秒節流）、受保護 `hashchange`，以及「已送出申請待審中」期間（每 12 秒）自動同步 `/api/auth/me` (`cache: 'no-store'`)。
  - `ProtectedRoute` 在切換進入受保護路由而目前角色不符時，自動執行一次伺服器最新權限校驗（避免誤跳 403），並於 403 畫面提供「立即同步最新權限」按鈕。
  - `TeacherApplyModal` 讀取到 `APPROVED` 時立即同步刷新 `AuthContext` 並顯示「前往教師教學管理中心」。

### 3. 自動化測試與實機瀏覽器結果
- **Vitest 新增整合測試（[ctk-production-repair-03.test.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-production-repair-03.test.ts)）**：**PASS**（未核准前 403 → 管理員核准原子建立 `TEACHER` 角色與 `TeacherProfile` → 學生同 Session Cookie 呼叫 `GET /api/auth/me` 含 `no-store` 與 `TEACHER` 權限 → 立即成功存取 `/api/teachers/profile` 200）。
- **Chrome CDP + PostgreSQL 17 跨 Session 實機端對端測試（`verify_motion_and_repair03.mjs`）**：**PASS**（註冊 `regStatus: 201` → 導覽列確認未有教師入口 → 送出申請 `applyStatus: 201` → 管理員核准 `adminApproveStatus: 200` → 學生分頁**不經整頁重載**觸發 `focus` 立即顯示「認證教師」與「教師中心」，直接切換 `#teacher` 成功開啟教師題庫 605 題中心，`blocked403: false`）。

---

## 二、第二階段：全專案統一指定聯絡與寄件信箱清單（PASS）

統一改為 **`codetoknow.notification@gmail.com`**（寄件顯示名稱 `CODE TO KNOW`），經全域搜尋 `contact@codetoknow` 驗證已全部清除（程式碼與法律文件 **0 殘留**）：

| 檔案路徑 | 修改內容 |
| :--- | :--- |
| [Footer.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Footer.tsx#L84-L86) | 頁尾 `mailto:` 與顯示信箱統一為 `codetoknow.notification@gmail.com` |
| [LegalNoticePage.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/LegalNoticePage.tsx#L339-L480) | 隱私權政策窗口、服務條款聯絡信箱與 FAQ Q5 全數統一 |
| [UserGuidePage.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/UserGuidePage.tsx#L916) | 使用指南「對外聯絡與系統寄信統一帳號」更新為 `codetoknow.notification@gmail.com` |
| [marketingUtils.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/marketingUtils.ts#L43) | `OFFICIAL_BRAND_METADATA.contactEmail` 更新為 `codetoknow.notification@gmail.com` |
| [PRIVACY_POLICY.md](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/legal/PRIVACY_POLICY.md#L119-L137) | 官方指定聯絡與權利行使信箱統一 |
| [p1-repair-verification.test.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/tests/p1-repair-verification.test.tsx#L126) | 更新 Footer 聯絡 `mailto:` 單元測試斷言 |

---

## 三、第三階段：GAS 郵件設定檢查與 Staging／Production 現況

### 1. 本機 GAS Pre-Deploy 實測結果（`npm --prefix backend run verify:email:predeploy -- --probe-gas`）
- **狀態**：**`PASS=6 | FAIL=0 | NEEDS USER ACTION=4`**
- **已通過（6 項）**：`#01` develop 分支與安全保留、`#02` CTK-EMAIL-01 單元與安全測試全過、`#03` `gas/` 5 支正式檔（`appsscript.json`, `Main.gs`, `Security.gs`, `Templates.gs`, `Mailer.gs`）完整且與匯入包 100% 同步、`#07` 指定帳號 `codetoknow.notification@gmail.com` 與 `CODE TO KNOW` 名稱零 CHUANG 殘留、`#08` GAS `V8` / `Asia/Taipei` / `Execute as: Me` / `Access: Anyone` 最小 OAuth 權限與強制 HMAC、`#09` Production 隔離與前端零密鑰外洩。
- **未就緒與缺漏（`NEEDS USER ACTION`）**：本機 `backend/.env` 目前僅設定 `EMAIL_FROM`，尚未提供 Staging 之 `GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`、`EMAIL_TEST_RECIPIENT_ALLOWLIST` 與 `EMAIL_APP_BASE_URL`；因此**真實 Google Apps Script 實寄信測試（註冊驗證信、密碼重設信）尚未執行雲端驗證（`NOT VERIFIED`）**。

### 2. 需由使用者執行之 GAS 雲端設定步驟（`NEEDS USER ACTION`）
1. **僅登入 `codetoknow.notification@gmail.com`**，開啟既有對應此專案之 Google Apps Script 專案（確認檔案來自 `gas/` 五檔，時區 `Asia/Taipei`）。
2. 於 **專案設定 → 指令碼屬性（Script Properties）** 確認／填入：`CTK_GAS_HMAC_SECRET`（64 字元 hex）、`CTK_EXPECTED_SENDER_EMAIL=codetoknow.notification@gmail.com`、`CTK_SENDER_NAME=CODE TO KNOW`、`CTK_ENVIRONMENT=staging`、`CTK_TEST_RECIPIENT_ALLOWLIST`（填入測試收件信箱）。
3. 點選 **部署 → 新增部署作業 → 網頁應用程式**：「執行身分：`我 (codetoknow.notification@gmail.com)`」、「誰可以存取：`所有人 (Anyone)`」，完成 OAuth 授權並取得 Web App `/exec` URL。
4. 於 Render Staging Backend（`code-to-know-staging-api`）設定環境變數：`EMAIL_PROVIDER=gas`、`GAS_ENVIRONMENT=staging`、`GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`、`EMAIL_FROM=codetoknow.notification@gmail.com`、`GMAIL_SENDER_NAME=CODE TO KNOW`、`EMAIL_APP_BASE_URL=https://code-to-know-staging-web.onrender.com`、`EMAIL_TEST_RECIPIENT_ALLOWLIST`。

---

## 四、第四、五階段：Git、Staging、Production 現況與資料庫變更清單（嚴守確認前不動 Production）

### 1. 各環境實測狀態
| 環境／目標 | URL / Ref | 實測狀態 | 說明 |
| :--- | :--- | :--- | :--- |
| **本機 Frontend / Backend / PG17** | `http://localhost:3000` / `4001` | **PASS** | `tsc`、`vite build`（1,736 模組）、Prisma `12` migrations、`58` Vitest 測試檔 / `633` 測試案例全過、CDP 全流程與 RWD 過關 |
| **Git `develop` ↔ `origin/main` 預檢** | `develop` vs `origin/main` (`857ebc8`) | **PASS（0 衝突）** | `git merge-tree --write-tree origin/main HEAD` 回傳 Exit `0`（無衝突）；`develop` 超前 `origin/main` `66` commits，`origin/main` 獨有 `2` commits |
| **Render Staging Web** | `https://code-to-know-staging-web.onrender.com/` | **NEEDS USER ACTION（HTTP 200 舊版）** | 目前回傳 HTTP `200`，但本次新修正尚未推送至 `origin/develop` |
| **Render Staging API** | `https://code-to-know-staging-api.onrender.com/api/health` | **BLOCKED / NEEDS USER ACTION** | 15 秒與 60 秒實測探測皆 **Timeout**（服務處於休眠啟動異常、未啟動或尚未配置完成） |
| **Production Web & API** | `https://code-to-know-web.onrender.com/` / `code-to-know-api` | **BLOCKED / NEEDS USER ACTION** | Production Web 回傳 HTTP `200`（仍為舊 `main`）；依規則未確認前嚴禁操作 Production；正式 API 與正式 Migration 待 Staging 全數通過並獲您明確批准後執行 |
| **GAS 雲端實際寄信與連結驗證** | `codetoknow.notification@gmail.com` | **NOT VERIFIED（NEEDS USER ACTION）** | 因本機及未部署 Staging 缺少 `GAS_WEBHOOK_URL` 與 `GAS_HMAC_SECRET` |

### 2. 待批准之 Production Supabase（`ypibmyfxfhsyfdwxprpi`）Migration 變更影響清單（執行前須先確認）
在 Staging（`jgtmtlrckujfkcyoheqy`）與 GAS 雲端驗收全數通過、且取得您的明確確認前，**不會對 Production 執行任何指令**。若未來進入 Production 上線，與舊版 `main` 相比需先備份 Production 資料庫並依序以 `prisma migrate deploy` 套用本階段累積之加法 Migration，重點如下：
- **最新第 12 支 Migration**：[migration.sql](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/migrations/20261207210000_ctk_exam_analysis_02_upgrade/migration.sql)
- **性質**：全數為**加法欄位（`ADD COLUMN ... DEFAULT / NULL`）與新增資料表（`ExamPaperItem`, `ExamPaperVersion`, `TeacherQuestionCuration`）及索引**，**無 `DROP TABLE`、無 `DROP COLUMN`、無截斷資料指令**，可向前相容既有資料，需於執行前先做 Production pg_dump / Supabase Snapshot 備份。
- **其餘待您逐一確認後才能推進之高風險操作**：
  1. 推送最新 `develop` 至 `origin/develop` 並修復／重啟 Render Staging（`code-to-know-staging-api`、`code-to-know-staging-web`）與 GAS Staging 實寄驗證。
  2. Production Supabase（`ypibmyfxfhsyfdwxprpi`）備份與核准後執行 `prisma migrate deploy`。
  3. 審核將驗收完成之 `develop` 合併進入 `main`，確認 Render `code-to-know-api` 與 `code-to-know-web` 環境變數後執行正式部署與線上驗收。
