# WAVE CTK-FULLSITE-AUDIT｜碼上學 CODE TO KNOW 全站完整檢查、修改、補強與驗收報告

- **執行日期：** `2026-12-03`
- **工作分支：** `develop`（**Production 分支 `main` `857ebc87`、正式站 `https://code-to-know-web.onrender.com` HTTP 200 與 Supabase Production `ypibmyfxfhsyfdwxprpi` 全程零異動**）
- **進度基準（嚴格獨立，絕不混用）：**
  - **CTK-FULLSITE-AUDIT：** **`PARTIAL`**（本機程式碼、UI/UX、品牌、建置、全量 43 套件 / 539 項測試與 28 組 Headless Chrome RWD 實測全數 `PASS`；雲端 Render Staging API 啟動失敗排查、Staging Web SPA Rewrite、Staging Email Migration 套用與 GAS 雲端部署標記 `NEEDS USER ACTION`）
  - **CTK-CORE-01 整體進度：** `UNCALCULATED`
  - **原 20 階段基準：** `49.166860%（LOCKED）`
  - **原 P10 基準：** `8.00%（LOCKED）`

---

## 一、TASK 01 全站頁面、路由與後端模組盤點表

### 1. 前端頁面完整盤點（共 27 個頁面元件 / 23 組路由）

| 分類 | 頁面檔案 | 路由 Hash | 權限保護 | 狀態 |
|---|---|---|---|---|
| 公開核心（8 頁） | `HomePage`, `CertificationsPage`, `CertificationDetailPage`, `WebDesignCDemoPage`, `TheoryPracticePage`, `MockExamPage`, `PracticalLearningPage`, `LegalNoticePage` | `#hero`, `#certifications`, `#certifications/:id`, `#web-design-demo`, `#theory`, `#mock-exam`, `#practical`, `#privacy/#terms/#legal` | 公開可覽（進階寫入需登入） | **PASS**（本機 Chrome 實測 0 空白頁、0px 溢出） |
| 互動學習與工具（3 頁） | `CodeEditorPage`, `AICoachPage`, `LearningProgressPage` | `#code-editor`, `#ai-coach`, `#progress` | `#progress` 受 `ProtectedRoute` 保護；`AICoachPage` 誠實標示展示版 | **PASS** |
| 學生術科專區（5 頁） | `StudentPracticalHubPage`, `PracticalHomePage`, `PracticalDetailPage`, `PracticalLessonPage`, `PracticalSandboxPage` | `#student/practical/*` | `ProtectedRoute`（需登入） | **PASS**（已通過 10 視口 RWD 與 35 條官方評測規則） |
| 互動教育遊戲（6 頁） | `GameCenterPage`, `CodePuzzlePage`, `CSSDesignerPage`, `BugHunterPage`, `QuizRushPage`, `WebBuilderPage` | `#games`, `#games/*` | 公開可玩 | **PASS** |
| 角色儀表板（5 頁） | `StudentDashboardPage`, `TeacherDashboardPage`, `AdminDashboardPage`, `SystemOpsDashboardPage`, `QuestionBankImportSystemPage` | `#student`, `#teacher`, `#admin`, `#ops`, `#sources` | `ProtectedRoute` + `requiredRoles`（`TEACHER`/`ADMIN`） | **PASS**（離線 RBAC/IDOR 測試全數通過） |
| 郵件驗證與重設落地（本次補齊） | `App.tsx` 內建落地處理 + `AuthModal` | `/verify-email?token=…`、`/#verify-email?token=…`、`/reset-password?token=…`、`/#reset-password?token=…` | 公開一次性 Token（落地立即從網址列清除） | **PASS**（Headless Chrome 實測 `urlHasToken=false, modalVisible=true`） |

### 2. 後端 API 模組盤點（共 12 組路由掛載）

- 路由掛載（[`backend/src/app.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/app.ts)）：`/api/health`、`/api/auth`、`/api/teachers`、`/api/admin`、`/api/admin/email`、`/api/classrooms`、`/api/certifications`、`/api/questions`、`/api/exams`、`/api/wrong-questions`、`/api/practical-tasks` & `/api/practicals`、`/api/student`、`/api/announcements`、`/api/notifications`。
- 安全防線：DB-backed HttpOnly Session（無 JWT 取代）、全域 Double-Submit CSRF、RBAC `requireRoles`、41 模型 IDOR 清單（`ownership.ts`）、Rate Limit、Helmet、脫敏錯誤處理。

---

## 二、TASK 02～05 視覺、品牌、文字、動態與無障礙檢查結果

| 檢查構面 | 實測證據與結論 | 狀態 |
|---|---|:---:|
| **品牌視覺系統** | 核對 [`tokens.css`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/tokens.css) 與 Headless Chrome 實測：完整保留 Sage `#5A7D6C`、Oat `#EBE5D8`、Cream `#FAF8F2`、Blue Grey `#526B7B`/`#8FA9B8`、Champagne Gold `#BDA77E`、品牌文字色 `#7C663D` 與 Footer 色 `#26343D`（`rgb(38, 52, 61)`）；已將 `NotificationCenterModal.tsx` 硬編碼灰階全面對齊設計 Token | **PASS** |
| **品牌 Logo** | 核對 [`symbol.svg`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/public/images/logo/symbol.svg) 與頁面內嵌 SVG：比例正確（`viewBox="0 0 256 256"`）、具 `role="img"` 與 `aria-label`、Chrome 實測尺寸正常無變形 | **PASS** |
| **文字與內容** | 掃描全專案零 `CodeSolv` 混用、零 `TODO`/`FIXME` 空按鈕；繁體中文用語、登入／重設／通知提示語氣一致 | **PASS** |
| **動態效果與 Loading** | 查獲全站 10 頁面共 **22 處 `.animate-spin` 因未引入 Tailwind 而漏定義導致轉圈靜止**，已於 [`base.css`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/base.css) 補齊 `@keyframes ctk-spin` + `.animate-spin` 並受 `@media (prefers-reduced-motion: reduce)` 約束，Chrome 實測確認已載入生效 | **PASS** |
| **多視口 RWD** | 本機 Headless Chrome 實測 **4 視口（`360px`, `768px`, `1280px`, `1920px`）× 7 頁面 = 28 組**：`maxOverflowPx = 0px`、`blankPages = 0`、`pageErrors = []` | **PASS（本機實測）**／雲端 Staging 待 API 恢復後複測 |
| **無障礙（A11y）** | 全站具 `:focus-visible` 雙色焦點環、行動端 44×44px 觸控區強化、Modal 具 `role="dialog"` / `aria-modal="true"` / Escape 關閉 / 焦點管理、`prefers-reduced-motion` 全域支援 | **PASS** |

---

## 三、TASK 06～08 API、資料庫、Render 與安全稽核結果

### 1. 雲端實時觀測結果（2026-12-03 20:48～20:50）

| 服務 | 實測結果 | 診斷與狀態 |
|---|---|---|
| **Production Web** (`https://code-to-know-web.onrender.com`) | **HTTP 200** | 正常運作，零異動（**PASS**） |
| **Staging Web** (`https://code-to-know-staging-web.onrender.com`) | 首頁 **HTTP 200**；bundle 實查 `VITE_API_URL=https://code-to-know-staging-api.onrender.com/api`、零 GAS 洩漏；`/verify-email` 回 **HTTP 404** | 首頁部署成功，但 Render Dashboard 尚缺 `/* → /index.html` SPA Rewrite（**PARTIAL / NEEDS USER ACTION**） |
| **Staging API** (`https://code-to-know-staging-api.onrender.com/api/health`) | 65 秒逾時（`The operation has timed out`） | 對應使用者回報之 `Exited with status 1 while running your code`，目前無健康實例監聽（**BLOCKED / NEEDS USER ACTION**） |

### 2. `Exited with status 1 while running your code` 根因調查

1. **本機實機模擬驗證：** 於 `backend/` 以 `NODE_ENV=production` 與合法 8 項 Staging 環境變數執行 `node dist/server.js`，服務穩定監聽（`BOOT_EXITED=False, EXIT_CODE=RUNNING`），排除程式碼語法、ESM 匯入或 Prisma Client 打包崩潰。
2. **全碼 `process.exit(1)` 位置盤點：** 全後端僅有 5 處 `process.exit(1)`，**100% 皆位於 [`backend/src/config/env.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts)**（以及啟動匯入期 [`db-validation.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/db-validation.ts) 的拋錯），代表 Render 啟動退出的根本原因為 Render Dashboard 環境變數缺漏或格式不符（例如缺少 `STAGING_SUPABASE_PROJECT_REF`／`FRONTEND_URL`／`CORS_ORIGIN`、誤填大寫 `COOKIE_SAME_SITE=None`、`CORS_ORIGIN` 帶尾斜線 `/`、或 `DATABASE_URL` 密碼特殊字元未 URL Encode）。
3. **本次已完成的啟動容錯加固（`ISS-AUDIT-01`）：**
   - `env.ts` 新增自動 `.trim()`、`COOKIE_SAME_SITE` 與 `EMAIL_PROVIDER` 自動轉小寫、自動去除 `CORS_ORIGIN`/`FRONTEND_URL` 尾斜線，且驗證失敗時輸出清晰零機密之 `[STARTUP CONFIG ERROR] Invalid environment variable format for keys: ...` 供 Render Runtime Logs 立即定位。
   - **限制揭露：** AI 無法直接登入 Render Dashboard 讀取 Runtime Logs，仍須使用者查看 Render Logs 確認精確失敗鍵名並補齊全部 8 項必填環境變數。

### 3. 資料庫與 Migration 狀態（嚴格區分程式碼 vs 雲端）

- **程式碼 Schema（41 Model / 4 Enum）：** **PASS**（`prisma validate` & `prisma generate` Exit `0`）
- **增量 Migration SQL（`20261203120000_add_ctk_email_01_notification_module`）與 RLS Append-Only SQL：** **PASS（靜態檢查完成）**
- **Supabase Staging（`jgtmtlrckujfkcyoheqy`）雲端套用狀態：** 原 3 項 Migration（36 張業務表）與 `DB-01～DB-08` 維持 **8/8 PASS**；第 4 項 `CTK-EMAIL-01` 增量 Migration（新增 5 張表至 41 張）**尚未套用至雲端（`NEEDS USER ACTION`）**。
- **既有業務容錯確認：** `persistent-email.service.ts` 具備缺表保護（`P2021` 降級不阻斷主流程），在套用第 4 項 Migration 前不影響既有登入、註冊與管理功能。

### 4. 第三方套件安全稽核（唯讀 `npm audit --omit=dev`，未執行 `--force`）

- **Frontend 生產依賴：** **0 漏洞**（**PASS**）
- **Backend 生產依賴：** 檢出 5 項相依性通告（`4 high, 1 critical`：`zod`、`prisma`、`@prisma/config`、`effect`、`cross-spawn`）。因升版涉及 Prisma 主版本／鎖檔風險，依規範**未執行 `npm audit fix --force`**，列為獨立升級排程追蹤。

---

## 四、第二階段已確認與修正問題明細（TASK 09～11）

| 編號 | 嚴重度 | 問題說明 | 檔案位置 | 修正方式與實測結果 | 狀態 |
|---|:---:|---|---|---|:---:|
| **ISS-AUDIT-01** | **P1** | Render 環境變數大小寫（如 `COOKIE_SAME_SITE=None`）或空白／尾斜線即導致 `process.exit(1)` 啟動失敗 | [`backend/src/config/env.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts) | 加入安全前處理（trim / lowercase / strip root trailing slash）與零機密鍵名診斷訊息；實測帶空白與 `None` 成功啟動（`EXIT_CODE=RUNNING`） | **PASS** |
| **ISS-AUDIT-02** | **P1** | 前端缺少 `/verify-email?token=…` 與 `/reset-password?token=…` 郵件落地流程與 `authApi.verifyEmail()`，且未設 SPA Rewrite 時純路徑連結會 404 | [`frontend/src/services/api.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts)、[`AuthModal.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/AuthModal.tsx)、[`App.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/app/App.tsx)、[`auth.service.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/auth/auth.service.ts) | 補齊 `authApi.verifyEmail()`、`initialResetToken`、同時支援路徑與 `#` 雜湊落地並監聽 `hashchange`、立即以 `history.replaceState` 清除 Token；Headless Chrome 實測 `urlHasToken=false, modalVisible=true` | **PASS** |
| **ISS-AUDIT-03** | **P2** | 全站 10 頁面共 22 處使用 `className="animate-spin"`，但專案未使用 Tailwind 且 CSS 未定義 `.animate-spin`，所有載入圖示靜止 | [`frontend/src/styles/base.css`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/base.css) | 新增 `@keyframes ctk-spin` + `.animate-spin`（遵守 `prefers-reduced-motion`）；Chrome 實測 `spinLoaded=true` | **PASS** |
| **ISS-AUDIT-04** | **P2** | `NotificationCenterModal` 部分表面與狀態色使用硬編碼灰階，未完全對齊 `tokens.css` 品牌色票 | [`frontend/src/components/NotificationCenterModal.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/NotificationCenterModal.tsx) | 全面對齊 `#26343D`、`#7C663D`、`#5A7D6C`、`#EBF2EE`、`#FAF8F2`、`#EBE5D8` 等設計 Token，Build 零錯誤 | **PASS** |
| **ISS-AUDIT-05** | **P2** | `AuthContext.register()` 在後端已原子建立 Session 後仍重覆呼叫 `authApi.login()` | [`frontend/src/context/AuthContext.tsx`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/context/AuthContext.tsx) | 直接套用 `register` 回傳的 `user` 與 Session Cookie，消除多餘跨洋 RTT 與 Rate Limit 消耗 | **PASS** |
| **ISS-AUDIT-06** | **P2** | 前端 `api.ts` `fetch()` 無逾時機制，當雲端 API 無回應時畫面將無限卡在載入中 | [`frontend/src/services/api.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts) | 加入 45 秒 `AbortController` 逾時保護與冷啟動友善提示（`REQUEST_TIMEOUT`） | **PASS** |
| **ISS-AUDIT-07** | **P0 (外部)** | Render Staging API 65 秒無回應（`Exited with status 1`）；Render Staging Web 缺 SPA Rewrite（`/verify-email` 404）；Staging Email Migration 與 GAS 未部署 | Render Dashboard / Supabase Staging / Google Apps Script | 須使用者檢視 Render Runtime Logs、補齊 8 項 API 變數、加設 Web SPA Rewrite、核准套用 Staging Migration 與部署 GAS | **NEEDS USER ACTION** |
| **ISS-AUDIT-08** | **P2 (待排程)** | 後端生產依賴 `npm audit --omit=dev` 回報 5 項通告（4 high / 1 critical：`zod`, `prisma`, `@prisma/config`, `effect`, `cross-spawn`） | `backend/package.json` | 依安全規範不執行 `npm audit fix --force`，建檔列管待獨立相依性升級窗口處理 | **PARTIAL / TRACKED** |

---

## 五、第三階段最新自動化測試實測紀錄（2026-12-03 20:53～20:55）

| 測試項目 | 結果 | 實測數據 |
|---|:---:|---|
| `npx prisma validate` & `npx prisma generate`（`NODE_ENV=production`，無 `DIRECT_URL`） | **PASS** | Exit `0`，Prisma v7.10.1，329ms，41 模型合法 |
| `npm --prefix backend run build`（`tsc`） | **PASS** | Exit `0`，0 錯誤 |
| `npm --prefix backend run test:offline` | **PASS** | **43 套件 / 539 項測試 100% PASS**（4.87s） |
| `node backend/dist/server.js` 容錯啟動模擬（含大寫 `None` 與尾斜線） | **PASS** | `BOOT_NORMALIZED_EXITED=False, EXIT_CODE=RUNNING` |
| `npm --prefix frontend run build`（`tsc && vite build`） | **PASS** | Exit `0`（2.36s），Entry 217.55 kB（gzip 56.97 kB） |
| Frontend `dist/` 機密與 Production Ref 掃描 | **PASS** | `FE_DIST_CLEAN`（零 GAS 機密／零 Production Ref） |
| 本機 Headless Chrome RWD & 品牌 & 落地流程實測 | **PASS** | 28/28 視口×頁面 **0px 溢出**、0 空白頁、0 錯誤、`#26343D`、`spinLoaded=true`、`resetLanding` 通過 |
| Staging 雲端實機 API/Web 整合與受控真實測試信 | **BLOCKED / NEEDS USER ACTION** | Staging API 尚待修正啟動；GAS 尚未部署 |
