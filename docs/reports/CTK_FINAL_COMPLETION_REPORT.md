# CTK-FINAL-COMPLETION-01｜CODE TO KNOW 全站收尾與最終驗收交付報告

- **作業日期**：2026-12-07
- **開發分支**：`develop`（嚴格隔離 `main` 分支，零修改或部署 Production）
- **保留之既有未提交檔案**：`scripts/database/backup-supabase-staging.ps1`、`scripts/database/rollout-supabase-staging.ps1`、`新增 文字文件.txt`、`docs/reports/CTK_AI_01_AUDIT_2026-12-05.md`

---

## 一、交付結果分級統計

- **PASS**：網站使用指南（`#user-guide` ＋首頁／導覽列入口）、五大術科（`104301–104305`）官方答案隔離預覽、教師自助個人檔案 API（`GET/PATCH /api/teachers/profile`）＋補件 (`NEEDS_REVISION` / `RESUBMITTED`) 狀態卡、519 題共同／共用科目完整結構化教學解析（`commonTheoryExplanations.json`，含 8 題依賴 PDF 原圖標示 `NEEDS_REVIEW`）、四＋一款教育遊戲 PostgreSQL `GamePlaySession` 同步與後台開關連動、系統健康／APM 誠實遙測（無假數字）、PDF 連續閱讀與筆記跨帳號設計、前後端 TypeScript/Vite 建置、55 個後端測試檔共 621 項測試全數通過、36 組跨三種螢幕尺寸 RWD (`0px` 水平溢出，0 Console Error，0 Uncaught Exception)。
- **FAIL**：`0` 項（本機程式碼／自動化測試／本地資料庫均已於第一輪發現並完成修補，第二輪全面通過）。
- **NEEDS USER ACTION**：Google Apps Script 實際帳號登入貼入／Script Properties／OAuth 授權／Web App 部署／`--probe-gas`／白名單真實寄信測試；Supabase Staging 備份與 Migration #6–#10 套用、私有 Storage Bucket (`teacher-verification-docs` / `learning-resources`) 建立、術科大型壓縮檔處理；Render Staging API 環境變數設定與手動從 `3ddd7ff` 重新部署同步至 `develop` 最新 Commit。
- **BLOCKED**：因缺乏遠端平台帳號授權憑證（Google Apps Script OAuth、Render Dashboard API Token、Supabase Staging 連線密碼），Staging 線上動態功能端到端實測（含 `/api/resources/catalog` 目前實測仍回 `404` 與真實 Email 投遞日誌 `SENT` 證明）處於雲端前置等待阻塞狀態；Production（`main`、Render Production、`ypibmyfxfhsyfdwxprpi`）依規定凍結未動用，僅備妥獨立上線計畫。

---

## 二、第 1–15 項必要交付檢查明細

### 1. 原始問題盤點
詳見前置盤點文件 [`docs/reports/CTK_FINAL_COMPLETION_BASELINE.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_FINAL_COMPLETION_BASELINE.md)：
- 第一階段查明主要程式碼與功能實作缺口包含：(a) 519 題共同／共用科目缺乏結構化深度解析且有 8 題原圖／流程圖高度依賴 PDF 原件；(b) 四＋一款遊戲僅寫入 `localStorage`，未寫入後端 PostgreSQL `GamePlaySession` 表，也未即時反映管理後台 `GameConfigSetting.isEnabled` 開關；(c) 認證教師缺少查詢／修改個人 `TeacherProfile` 之 API 與前台編輯卡片，且教師主控台遺漏 `NEEDS_REVISION` / `RESUBMITTED` 申請狀態卡；(d) Staging API 現場實測仍停留舊版 `3ddd7ff`（`/api/resources/catalog` 回 `404`）與 GAS 雲端部署尚待人工認證。

### 2. 本次實際修改與新增檔案
- **使用指南整合（前序提交 `c2316f2`）**：`UserGuidePage.tsx`、`NavigationContext.tsx`、`App.tsx`、`Navbar.tsx`、`Hero.tsx`、`Footer.tsx`、`useRouteSeo.ts`、`docs/reports/CTK_USER_GUIDE_01.md`、`docs/reports/CTK_PLATFORM_REMAINING_WORK_2026-12-07.md`。
- **本次機能補完（提交 `c03de6c`）**：
  - 後端：
    - `backend/src/modules/teachers/teacher.schema.ts`、`teacher.service.ts`、`teacher.controller.ts`、`teacher.routes.ts`、`backend/src/utils/ownership.ts`
    - `backend/src/modules/announcements/announcement.schema.ts`、`announcement.service.ts`、`announcement.controller.ts`、`announcement.routes.ts`
    - `backend/scripts/generate_519_common_explanations.mjs`
    - `backend/tests/ctk-final-completion-01.test.ts`
  - 前端：
    - `frontend/src/data/commonTheoryExplanations.json`
    - `frontend/src/data/questionBankAdapter.ts`
    - `frontend/src/pages/public/TheoryResourcesCenterPage.tsx`
    - `frontend/src/pages/public/TeacherDashboardPage.tsx`
    - `frontend/src/pages/public/GameCenterPage.tsx`
    - `frontend/src/pages/public/UserGuidePage.tsx`
    - `frontend/src/utils/gameStorage.ts`
    - `frontend/src/services/api.ts`
- **交付與上線前文件**：`docs/reports/CTK_FINAL_COMPLETION_BASELINE.md`、`docs/reports/CTK_PRODUCTION_LAUNCH_PLAN_2026-12-07.md`、`docs/reports/CTK_FINAL_COMPLETION_REPORT.md`。

### 3. 新增功能
1. **519 題共同／共用科目結構化深度解析系統 (`C7`)**：新增獨立解析檔 `commonTheoryExplanations.json`（511 題 `VERIFIED` ＋ 8 題依賴 PDF 圖表標記 `NEEDS_REVIEW`），完全不修改 `commonTheoryQuestionBank.json` 官方題幹與正確答案，並同時串接 `#theory`（`questionBankAdapter.ts`）與 `#resources/theory`（`TheoryResourcesCenterPage.tsx`）。
2. **教師個人教學檔案自修 API 與管理補件整合 (`C4`)**：實作 `GET /api/teachers/profile`、`PATCH /api/teachers/profile`（含 Zod 驗證、`requireRoles(['TEACHER', 'ADMIN'])`、防偽造 `isVerified`、`AuditLog` 與從核准申請單自動初始化），並於 `TeacherDashboardPage.tsx` 補齊 `NEEDS_REVISION` / `RESUBMITTED` 狀態卡及內嵌編輯表單。
3. **遊戲訓練紀錄寫入 PostgreSQL 與開關連動 (`C3`)**：後端新增 `POST /api/announcements/game-configs/sessions`（支援訪客或綁定 `req.user.id` 登入學員寫入 `GamePlaySession`、拒收偽造 `userId`/`id`、檢查 `isEnabled`），並與 `gameStorage.ts` 及 `GameCenterPage.tsx` 整合。
4. **使用指南專頁 (`C1`)**：完成 `#user-guide` 10 大章節實機導覽與首頁／導覽列入口。

### 4. 修補功能
1. **第一輪發現並修補 `frontend` `tsc` 匯出識別碼錯誤**：將 `GameCenterPage.tsx` 與 `gameStorage.ts` 的 `announcementApi` 修正為實際匯出名稱 `announcementsApi`。
2. **第一輪測試發現並修補 `optionalAuthenticate` 路由之訪客 `401` 阻斷**：`rejectForgedOwnerFields` 內部會強制檢查 `requireActor(req)` 導致未登入訪客送出 `POST /api/announcements/game-configs/sessions` 時遭到 `401` 攔截；已於 `announcement.routes.ts` 改用獨立明確之體內欄位防衛（拒收 `userId` / `id` 並回 `403`），讓訪客與已登入學員均可安全持久化遊戲紀錄。
3. **行動版使用指南快跳列層級遮蔽修正**：於前次驗證修正 `.guide-toc-mobile-wrapper` `z-index`（`90` -> `var(--z-index-raised, 10)`），確保不蓋過行動導覽抽屜（`--z-index-drawer: 80`）。

### 5. 資料庫變更
- **Prisma Schema**：無新增或破壞既有 Migration（維持 `backend/prisma/migrations/` 既有 10 個已驗證 Migration；`TeacherProfile` 與 `GamePlaySession` 表已存在於現有 Schema 與 Migration 中，本機 PostgreSQL 已套用全部 10 項）。
- **權限清單**：`backend/src/utils/ownership.ts` 將 `TeacherProfile` 之 `apiStatus` 更新為 `IMPLEMENTED`。

### 6. API 變更
- 新增 `GET /api/teachers/profile`（`authenticate` ＋ `requireRoles(['TEACHER', 'ADMIN'])`）
- 新增 `PATCH /api/teachers/profile`（`authenticate` ＋ `requireRoles(['TEACHER', 'ADMIN'])` ＋ `rejectForgedOwnerFields(['userId', 'id', 'isVerified'])` ＋ `updateTeacherProfileSchema`）
- 新增 `POST /api/announcements/game-configs/sessions`（`optionalAuthenticate` ＋ 禁止偽造 `userId`/`id` ＋ `recordGamePlaySessionSchema`）

### 7. GAS 與 Email 實際狀態（指定寄件帳號：`codetoknow.notification@gmail.com`）
- **程式碼與安全稽核（PASS）**：`gas/` 5 個正式檔案（`appsscript.json`、`Main.gs`、`Security.gs`、`Templates.gs`、`Mailer.gs`）均為最新且完整實作 v1 Canonical JSON + HMAC-SHA256、±300 秒時間窗、`LockService` + 15 分鐘 `CacheService` Replay 防護、`Job ID`/`Nonce` 追蹤、Staging Origin 與單一收件者／allowlist 檢查，並強制驗證執行帳號等於 `codetoknow.notification@gmail.com`。
- **最新執行實測 `npm --prefix backend run verify:email:predeploy -- --skip-tests`**：**`PASS=6 | FAIL=0 | NEEDS USER ACTION=4`**（#04 欠缺 Render Staging ENV、#05 欠缺 `GAS_HMAC_SECRET`、#06 欠缺非空測試白名單、#10 欠缺線上部署 `GAS_WEBHOOK_URL`）。本機零真實寄信與零 `Live Probe`（維持 `NEEDS USER ACTION`）。

### 8. Staging 部署版本與現況驗證
- 實機 HTTPS 探測結果：
  - `https://code-to-know-staging-web.onrender.com/` → **HTTP 200**
  - `https://code-to-know-staging-api.onrender.com/api/health` → **HTTP 200**（`status: "healthy"`, `database.status: "connected"`）
  - `https://code-to-know-staging-api.onrender.com/api/resources/catalog` → **HTTP 404**（`API endpoint not found.`）
- **結論**：Staging API 仍停留在舊版本 `3ddd7ff`，與最新 `develop` (`c03de6c`) 不一致；受限於無 Render/Supabase Staging 登入授權，Staging 部署與 Migration 標註為 **`BLOCKED / NEEDS USER ACTION`**。

### 9. 第一輪測試結果
- `npm --prefix backend run build`：**PASS**
- `npm --prefix frontend run build`：**FAIL**（發現 `GameCenterPage.tsx`、`gameStorage.ts` 匯入 `announcementApi` 拼寫誤植）
- 修正後重測 `ctk-final-completion-01.test.ts`：**2 passed / 1 failed**（`POST /api/announcements/game-configs/sessions` 訪客端遭 `rejectForgedOwnerFields` 回傳 `401`）。
- 36 組 CDP RWD（12 頁 × Desktop/Tablet/Mobile）：**36/36 `overflowX <= 0`、5/5 術科預覽端點 HTTP 200、遊戲 API PostgreSQL HTTP 201、0 Console Errors**；惟因腳本內選擇器名稱差異，觸發我們核實並修正腳本以驗證 519 共同題組點擊「確認送出此題答案」展開 `DeepExplanationAiPanel`。

### 10. 修補紀錄
- 修正 `GameCenterPage.tsx`、`gameStorage.ts` 匯入為 `announcementsApi`。
- 修改 `backend/src/modules/announcements/announcement.routes.ts` 之 `/game-configs/sessions` 欄位保護中介軟體，解除未登入訪客 `401` 誤殺。
- 修正 `ctk-final-completion-01.test.ts` 匯入 `{ app }` 與實際 Cookie 常數名稱。

### 11. 第二輪測試結果（全部程式修改完成後執行）
- `npm --prefix backend run build`：**PASS**（exit code `0`）
- `npm --prefix frontend run build`：**PASS**（`tsc && vite build`，`1718 modules transformed`，exit code `0`）
- `npm --prefix backend run test:offline`：**PASS**（**55 個測試檔、621 個測試案例 100% 通過**，0 失敗，0 略過）
- **無頭 Chrome CDP 全站實測**（`http://localhost:3000` ＋ `http://localhost:4001` ＋ PostgreSQL `127.0.0.1:5432`）：**PASS**
  - 五大術科標準答案 `/api/resources/preview/answer/1..5/index.html`：**5/5 HTTP 200**，`sandbox="allow-scripts allow-forms allow-modals allow-popups"`（不含 `allow-same-origin`）。
  - 共同科目 519 題 `#theory` 實測切換「共同科目 (519)」＋送出作答：`DeepExplanationAiPanel` 正常展開 `1. 本題考點`、`2. 正確答案解析` 與選項分析（`hasDeepPanel: true, hasDistractorAnalysis: true`）。
  - 遊戲寫入 PostgreSQL 實測：`POST /api/announcements/game-configs/sessions` 回傳 **HTTP 201**（取得真實 `sessionId`）。
  - **36 組跨三裝置寬度（12 頁 × 桌機 `1440`／平板 `768`／手機 `390`）**：`overflowCount: 0`、`blankCount: 0`、`consoleErrors: []`、`exceptions: []`。

### 12. 尚未完成項目
1. Staging 資料庫同步套用 Migration #6–#10 及種子資料匯入（目前 Staging API 為 `3ddd7ff`）。
2. Google Apps Script 雲端部署（`codetoknow.notification@gmail.com`）、`--probe-gas` 與真實寄送測試信驗證。
3. Render Staging API 與 Staging Web 手動對齊至最新 `origin/develop`。
4. Supabase Storage Staging 私有 Buckets（`teacher-verification-docs`、`learning-resources`）建置與大於 50 MiB 之 `173003B13.7z` 分流方案執行。
5. Production 環境（`code-to-know-api` 建置、Production DB Migration、域名與 Production GAS）。
6. 非本次範圍但需誠實保留揭露之既有技術邊界：AI Coach 為 `OFFLINE_RULES` 規則引擎（無商業 LLM API）；程式查核為 `DOMParser` 35 項靜態初檢＋人工確認（無後端 Playwright 自動截圖評分引擎）。

### 13. NEEDS USER ACTION 一次精確人工操作清單
請依嚴格先後順序於個人終端與雲端主控台完成：

1. **Google Apps Script（以 `codetoknow.notification@gmail.com` 登入）**
   - 開啟專案 `CODE TO KNOW - Email Notification`，貼入並儲存倉庫 `gas/` 目錄中 5 個正式檔案（`appsscript.json`、`Main.gs`、`Security.gs`、`Templates.gs`、`Mailer.gs`）。
   - 於「專案設定 → 指令碼屬性」確認填入（切勿貼出明文密鑰）：
     - `CTK_ENV=staging`
     - `CTK_GAS_HMAC_SECRET`（與待會 Render 設定同一組 64 字元 hex）
     - `CTK_ALLOWED_ORIGIN=https://code-to-know-staging-web.onrender.com`
     - `CTK_SENDER_NAME=CODE TO KNOW`
     - `CTK_EXPECTED_SENDER_EMAIL=codetoknow.notification@gmail.com`
     - `CTK_MANDATORY_RESERVE=15`
     - `CTK_TEST_RECIPIENT_ALLOWLIST=<僅填允許收測試信之可控 Email>`
   - 建立「新增部署 → 網頁應用程式」：`執行身分 = 我 (codetoknow.notification@gmail.com)`、`誰可以存取 = 所有人`，完成 OAuth 同意授予權限並複製新 `/exec` URL。

2. **Supabase Staging (`jgtmtlrckujfkcyoheqy`) 備份、Migration 與 Storage**
   - 於本機執行既有的安全備份腳本 `.\scripts\database\backup-supabase-staging.ps1`。
   - 設定指向 Staging `postgres` 連線字串後執行 `npm --prefix backend run prisma:deploy`，再於 Staging SQL Editor 執行 `supabase_staging_teacher_storage_bucket.sql`、`supabase_staging_resource_storage_bucket.sql` 與檢查版 `supabase_staging_least_privilege_rls.sql`。

3. **Render Dashboard Staging (`code-to-know-staging-api` 與 `code-to-know-staging-web`)**
   - 確認 `code-to-know-staging-api` Branch=`develop`、Root=`backend`，核對環境變數（`EMAIL_PROVIDER=gas`、`GAS_ENVIRONMENT=staging`、`GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`、`EMAIL_FROM=codetoknow.notification@gmail.com`、`EMAIL_EXPECTED_SENDER=codetoknow.notification@gmail.com`、`GMAIL_SENDER_NAME=CODE TO KNOW`、`EMAIL_TEST_RECIPIENT_ALLOWLIST`、`SUPABASE_STORAGE_URL`、`SUPABASE_STORAGE_SERVICE_KEY`）。
   - 手動部署 `code-to-know-staging-api` 與 `code-to-know-staging-web` 至最新 `origin/develop`。

4. **Staging 上線驗收指令（完成上述三步後於本機執行）**
   ```powershell
   npm --prefix backend run verify:staging:smoke
   npm --prefix backend run verify:email:predeploy -- --probe-gas
   ```
   最後以受控測試帳號於 Staging 網站實測註冊／登入、1 封真實白名單寄信，確認 `#admin/email` 日誌出現 `SENT`。

### 14. Production 上線前置條件
已獨立彙整「部署・備份・回復・驗收」四合一完整規範於 [`docs/reports/CTK_PRODUCTION_LAUNCH_PLAN_2026-12-07.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_PRODUCTION_LAUNCH_PLAN_2026-12-07.md)。未完成 Staging 全面同步與取得明確核准前，禁止動用 `main` 分支或 Production 服務。

### 15. Git Commit SHA（`develop` 分支）
- 使用指南頁面與整合：`c2316f2`（`feat(guide): add UserGuidePage, integrate home/navbar entry points, and document platform audit`）
- 本次全站補完實作程式：`c03de6c`（`c03de6c52635789a61b6902805a15c79e826a917` — `feat(completion): add 519 common theory explanations, TeacherProfile API, and GamePlaySession sync`）
- 本交付報告與上線準備文件：於緊接之後單獨提交並推送至 `origin/develop`。
