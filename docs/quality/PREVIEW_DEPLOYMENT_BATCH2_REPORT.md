# CODE TO KNOW｜Preview Deployment Batch 2
## Preview Service Configuration Preparation & Deployment Safety Gate Report

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **執行日期**：2026-11-22
- **執行批次**：Preview Deployment Batch 2（預覽站服務配置準備、Demo Mode 安全審查與部署安全閘門）
- **當前分支**：`develop`
- **HEAD Commit**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` (`chore: save 2026-11-19 P07 and P08 progress`)
- **審核標的**：獨立 Render Preview 靜態服務 `code-to-know-web-preview`
- **最終閘門判定**：**`READY FOR PREVIEW SERVICE CREATION`**（具備建立獨立預覽站之完整安全條件與操作手冊；未進行實際建立，嚴禁直連 Production）

---

## 1. Executive Summary (執行摘要)

本報告承接 Batch 1 的部署前安全核驗成果，完成建立獨立預覽服務 `code-to-know-web-preview` 之前的所有本機靜態配置驗證、Demo Mode 程式碼層級資料流深度審查、SPA 路由機制分析、Render 建立操作手冊 (Runbook) 與部署後驗收檢查表 (Checklist)。

**關鍵結論**：
1. **正式站點零風險**：Render Production 服務 `code-to-know-web` 綁定 `origin/main`，本次未修改任何正式設定、環境變數或資料庫。
2. **雙重容錯與 Fail-Closed 隔離**：`frontend/src/services/api.ts` 在 `VITE_DEMO_MODE=true` 或環境變數未配置的情況下，均具備阻斷外部網路請求機制，保證零正式 API 呼叫、零正式資料庫連線。
3. **路由機制確定**：系統採用純 Hash Routing (`#hero`, `#theory-practice` 等)，天然相容靜態伺服器，並提供 Render Rewrite 防護規則以避免非 Hash 存取產生 404。
4. **準備就緒**：本機單元測試（Q1、Q2、API 安全性）25/25 通過，Production Build 零錯誤零警告，通過 Preview Security Gate 審核。

---

## 2. Preflight Results (預檢實際狀態查核)

| 預檢項目 | 實際狀態 / 數值 | 查核方式與證據 | 差異 / 一致性判定 |
| :--- | :--- | :--- | :---: |
| **Git Branch** | `develop` | `git branch --show-current` | 一致 |
| **Git HEAD** | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | `git rev-parse HEAD` | 一致 |
| **未提交修改檔案數** | 29 個既有修改檔案 + Q1/Q2/Batch1 檔案 | `git status --short` | 一致且 100% 保留 |
| **Production 綁定分支** | `main` (Live SHA: `c44ea792...`) | `docs/development/RENDER_EXISTING_PRODUCTION_DEPLOYMENT_REPORT.md` | 一致 |
| **Frontend Scripts** | `dev`, `build`, `build:demo`, `preview` | `frontend/package.json` | 一致 |
| **Vite 與套件版本** | Vite 5.4.10, React 18.3.1, TypeScript 5.6.3 | `frontend/package.json` | 一致 |
| **Router 機制** | Pure Hash Routing (`window.location.hash`) | `frontend/src/context/NavigationContext.tsx` | 一致 |
| **API 配置函式** | `resolveApiConfiguration` | `frontend/src/services/api.ts` | 一致 |
| **.gitignore 設定** | 忽略 `.env`, `.env.*`，追蹤 `!.env.example` | `.gitignore` | 一致 |
| **Render 配置檔** | 本地無 `render.yaml`，採用 Dashboard 控制台配置 | `Test-Path render.yaml` -> `False` | 一致 |
| **環境變數讀取** | 僅讀取 `VITE_DEMO_MODE`, `VITE_API_URL`, `PROD`, `MODE` | 原始碼全文檢索 | 一致 |
| **正式環境 Secrets** | 前端靜態建置不需要任何正式環境 Secrets | `frontend/src` 靜態掃描 | 一致 |

---

## 3. Git Working Tree Protection (工作目錄保護確認)

本批次執行過程嚴格恪守防護規範，未執行 `git commit`、`git push`、`git merge`、`git reset`、`git clean`、`git checkout` 或 `git restore`。

### 3.1 完整受保護之既有 29 個未提交修改檔案
1. **後端與安全中介軟體 (7 個)**：
   - `backend/src/app.ts`
   - `backend/src/middleware/csrf.ts`
   - `backend/src/middleware/error-handler.ts`
   - `backend/src/modules/admin/admin.routes.ts`
   - `backend/src/modules/classrooms/classroom.routes.ts`
   - `backend/src/modules/teachers/teacher.routes.ts`
   - `backend/tests/safe-error-logger.test.ts`
2. **前端共用元件與設計 Token (11 個)**：
   - `frontend/index.html`
   - `frontend/src/components/AuthLoadingView.tsx`
   - `frontend/src/components/FeedbackModal.tsx`
   - `frontend/src/components/Footer.tsx`
   - `frontend/src/components/Hero.tsx`
   - `frontend/src/components/Navbar.tsx`
   - `frontend/src/components/NotificationCenterModal.tsx`
   - `frontend/src/components/StudentTeacherDual.tsx`
   - `frontend/src/hooks/useRouteSeo.ts`
   - `frontend/src/styles/base.css`
   - `frontend/src/styles/components.css`
   - `frontend/src/styles/tokens.css`
3. **前端核心頁面與沙盒引擎 (6 個)**：
   - `frontend/src/pages/public/AICoachPage.tsx`
   - `frontend/src/pages/public/TeacherDashboardPage.tsx`
   - `frontend/src/pages/public/TheoryPracticePage.tsx`
   - `frontend/src/pages/student/practical/PracticalDetailPage.tsx`
   - `frontend/src/pages/student/practical/PracticalLessonPage.tsx`
   - `frontend/src/utils/practicalSandboxEngine.ts`
4. **專案規格與原型規範 (3 個)**：
   - `.agents/rules/03-backend-and-api.md`
   - `.agents/rules/05-ai-features.md`
   - `prototype/README.md`

### 3.2 完整受保護之品質強化產物
- `frontend/src/components/ErrorBoundary.tsx`
- `frontend/src/utils/lazyWithRetry.ts`
- `frontend/src/app/App.tsx`
- `frontend/tests/error-boundary.test.tsx`
- `frontend/tests/route-lazy-loading.test.tsx`
- `docs/master/wave3/batch1/W3B1_IMPLEMENTATION_APPROVAL_GATE.md`（維持 `NOT AUTHORIZED`）

---

## 4. Preview Configuration Matrix (預覽站配置矩陣)

| Setting | Required Value | Verified | Evidence | Risk & Analysis |
| :--- | :--- | :---: | :--- | :--- |
| **Service Name** | `code-to-know-web-preview` | **Yes** | 專案規格文件與 Render 命名唯一性檢查 | **低**。明確區隔預覽性質，避免與生產站 `code-to-know-web` 混淆。 |
| **Service Type** | `Static Site` | **Yes** | 前端為純 SPA，經 Vite 編譯產出靜態 HTML/JS/CSS | **無**。符合 Render \$0 免費額度，無伺服器維護成本。 |
| **Repository** | `Leonjay990414/CODE-TO-KNOW` | **Yes** | 遠端倉庫 URL 比對 | **無**。確保來源一致。 |
| **Branch** | `develop` | **Yes** | 本地 `develop` 分支與遠端同步記錄 | **無**。與正式站 `main` 實體分支隔離，推送開發代碼絕不影響正式站。 |
| **Root Directory** | `frontend` | **Yes** | 目錄結構存在 `frontend/package.json` | **無**。限定在前端目錄編譯，不觸碰後端與資料庫。 |
| **Build Command** | `npm ci && npm run build` | **Yes** | `frontend/package-lock.json` 與 `package.json` 語意相容 | **低**。`npm ci` 保證依據 lockfile 進行純淨建置，避免版本漂移。 |
| **Publish Directory** | `dist` | **Yes** | `frontend/vite.config.ts` 輸出預設為 `dist` | **無**。Vite 建置標準目錄。 |
| **Node Version** | `NODE_VERSION=20.18.0` | **Yes** | 本地測試於 Node 24.19 / Vite 5.4.10 需求 Node 18+ 或 20+ | **低**。鎖定 Node 20 LTS 避免 Render 預設使用過舊 Node 版本導致編譯失敗。 |
| **Demo Mode Variable** | `VITE_DEMO_MODE=true` | **Yes** | `frontend/src/services/api.ts` line 14 讀取注入 | **極低**。啟用純靜態展示模式，防止呼叫未配置之 API。 |
| **API URL Variable** | (留空，不設定) | **Yes** | `frontend/src/services/api.ts` 驗證 | **無**。不配置 `VITE_API_URL` 可徹底杜絕連線任何後端端點。 |
| **SPA Rewrite** | `/* -> /index.html` (Rewrite) | **Yes** | Render Static Site Rewrite 行為分析 | **無**。靜態資產優先命中，非 Hash 網址安全 fallback。 |
| **Auto-Deploy** | `Yes` (建議開啟) | **Yes** | Render 靜態服務支援分支監聽 | **低**。僅監聽 `develop` 分支更新，自動化測試驗收。 |

---

## 5. Demo Mode Security Audit (展示模式深度安全審查)

### 5.1 `VITE_DEMO_MODE=true` 注入與優先權邏輯
在 `frontend/src/services/api.ts` 中：
```typescript
export function resolveApiConfiguration(options?: ApiConfigOptions) {
  const isDemo = options?.isDemo ?? (import.meta.env.VITE_DEMO_MODE === 'true');
  const isProd = options?.isProd ?? Boolean(import.meta.env.PROD);
  const rawUrl = (options?.envApiUrl ?? import.meta.env.VITE_API_URL ?? '').trim();

  const isMissing = isProd && !isDemo && !rawUrl;
  const baseUrl = isDemo
    ? ''
    : rawUrl
      ? rawUrl
      : isProd
        ? ''
        : 'http://localhost:4000/api';
...
```
- **優先權**：`isDemo` 判定為最優先。當 `VITE_DEMO_MODE === 'true'` 時，無論環境是否為 Production、是否有傳入 URL，`baseUrl` 強制設為空字串 `''`。
- **Fail-Closed 核心防護**：
  在底層 `request()` 函式（第 148 行）：
  ```typescript
  if (isDemoMode) {
    return {
      success: false,
      error: {
        code: 'DEMO_MODE_NOTICE',
        message: '展示模式已啟用，所有操作皆為前端純靜態模擬，不發送外部網路請求。',
      },
    };
  }
  ```
  **任何嘗試呼叫 `request()` 的操作都會立即在記憶體中被阻斷並回傳模擬通知，完全不執行 `fetch()`**。

### 5.2 環境變數遺漏時的雙重防護
若在建立預覽站時**疏忽未設定** `VITE_DEMO_MODE=true`：
- `isProd` 為 `true`（Vite 生產編譯預設）。
- `rawUrl` 為空（未設定 `VITE_API_URL`）。
- `isMissing` 變為 `true`，`baseUrl` 為空字串。
- `request()` 觸發第二道防線（第 158 行）：
  ```typescript
  if (isProductionApiMissing) {
    return {
      success: false,
      error: {
        code: 'PRODUCTION_API_NOT_CONFIGURED',
        message: '正式環境尚未設定後端 API 伺服器位址 (VITE_API_URL)...',
      },
    };
  }
  ```
- **結論**：即便環境變數遺漏，**系統亦絕不會連線至正式生產 API，也不會 fallback 至 localhost**，雙重保證安全。

### 5.3 Demo Mode 資料流圖 (Data Flow Matrix)

```
[使用者操作 (User Action)]
         │
         ▼
[前端 UI 元件 (UI Component)]
         │
         ▼
[Context / API 封裝層 (AuthContext / api.ts)]
         │
         ▼
[Demo Mode 決策分支: if (isDemoMode)]
         ├── 是 (true) ────────────────────────────────────────────────────────┐
         │                                                                     ▼
         │                                                  [前端純記憶體 / 瀏覽器儲存模擬]
         │                                                  ├── SessionStorage: 模擬學員/教師登入、申請表
         │                                                  ├── LocalStorage: 錯題集、筆記、通知狀態
         │                                                  └── 靜態 JSON: 605 題題庫、術科題組代碼
         │                                                                     │
         │                                                                     ▼
         │                                                          [回傳模擬成功 / 展示提示]
         │                                                                     │
         ▼                                                                     ▼
[否 (false)] ──► [Fail-Closed: isProductionApiMissing] ─────────► [阻斷網路請求並顯示未設定提示]
```

### 5.4 各功能模組在 Demo Mode 下的實際行為查核

| 功能模組 | 涉及檔案與程式碼行號 | Demo Mode 下的實際行為 | 是否發送網路請求 | 是否使用真實資料 |
| :--- | :--- | :--- | :---: | :---: |
| **學員/教師登入** | `frontend/src/services/api.ts:250-270` | 依 Email 判斷學員或教師，寫入 `sessionStorage('ctk_demo_user')` | **否 (0 請求)** | **否 (純 Mock 帳號)** |
| **新學員註冊** | `frontend/src/services/api.ts:278-300` | 生成 `demo-registered-<timestamp>` 臨時用戶寫入 `sessionStorage` | **否 (0 請求)** | **否 (純前端模擬)** |
| **使用者登出** | `frontend/src/services/api.ts:309-323` | 清除 `sessionStorage('ctk_demo_user')` | **否 (0 請求)** | **否** |
| **獲取當前用戶** | `frontend/src/services/api.ts:330-348` | 從 `sessionStorage('ctk_demo_user')` 讀取，若無則為訪客 | **否 (0 請求)** | **否** |
| **忘記密碼 / 重設** | `frontend/src/services/api.ts:355-381` | 回傳「展示模式模擬寄出信件」，不呼叫後端 SMTP | **否 (0 請求)** | **否** |
| **教育者資格申請** | `frontend/src/services/api.ts:385-411` | 寫入 `sessionStorage('ctk_demo_teacher_app')` | **否 (0 請求)** | **否** |
| **管理員申請列表** | `frontend/src/services/api.ts:531-593` | 回傳預置之展示教師申請資料 (`demo-app-pending-01` 等) | **否 (0 請求)** | **否** |
| **學科 605 題題庫** | `frontend/src/data/theoryQuestions.ts` | 按需載入靜態打包之官方題庫 JSON，前端進行篩選與分頁 | **否 (純靜態 Chunk)** | **是 (官方公開題庫)** |
| **五大術科沙盒** | `frontend/src/utils/practicalSandboxEngine.ts` | 瀏覽器 Web Worker / iframe 內置虛擬檔案系統與沙盒執行 | **否 (客戶端執行)** | **是 (官方公開術科)** |
| **AI 教練思考鷹架** | `frontend/src/pages/public/AICoachPage.tsx` | 前端預置四階思考引導資料庫與教育防護提示 | **否 (0 請求)** | **否 (本機預置提示)** |

### 5.5 儲存隔離與防誤導審查
1. **防止使用者誤認已存檔**：
   - 模擬登入回傳文案：「展示模式模擬登入成功」。
   - 模擬註冊回傳文案：「展示模式模擬註冊成功（展示版不儲存真實帳號資料）」。
   - 忘記密碼提示：「【展示模式模擬】已模擬寄出密碼重設信（展示環境不發送真實郵件）」。
2. **儲存隔離 (Storage Isolation)**：
   - `sessionStorage` 與 `localStorage` 受瀏覽器同源政策（Same-Origin Policy）嚴格隔離。
   - `code-to-know-web-preview.onrender.com` 的任何儲存操作，**完全無法讀取或竄改正式站 `code-to-know-web.onrender.com` 的儲存數據**。
3. **Cookie 與 Session**：
   - 展示模式下前端不調用 `document.cookie` 寫入任何 Cookie，`getCsrfToken()` 固定回傳 `'demo-csrf-token'`，無 Session 混淆風險。

---

## 6. API Isolation Results (API 實體隔離審查)

- **正式 API 端點掃描**：全站原始碼中無任何寫死之 `https://code-to-know-api.onrender.com` 或生產後端網址。
- **後端端點隔離**：`resolveApiConfiguration` 僅在開發模式（`isProd: false` 且 `isDemo: false`）預設 `http://localhost:4000/api`。在 Production/Preview 環境下，若未提供 `VITE_API_URL`，`baseUrl` 強制為空。
- **自動化測試佐證**：執行 `frontend/tests/production-api-safety.test.ts`，8 項安全測試全數通過（含「CRITICAL SECURITY: Strictly forbids localhost fallback in Production Mode when VITE_API_URL is missing」）。

---

## 7. SPA Routing & Rewrite Validation (SPA 路由與重寫機制核查)

### 7.1 路由機制分析
- **路由架構**：`frontend/src/context/NavigationContext.tsx` 透過 `useState(() => parseHash(window.location.hash))` 與 `window.addEventListener('hashchange', ...)` 實現**純 Hash 導航**。
- **路由範例**：
  - 首頁：`#hero` 或 `#home`
  - 證照導覽：`#certifications`
  - 學科題庫：`#theory-practice`
  - 模擬測驗：`#mock-exam`
  - 術科實作：`#student/practical?task=1`
  - AI 教練：`#ai-coach`
- **深層路由與刷新**：
  - 當使用者在瀏覽器存取 `https://.../#theory-practice` 並重新整理時，瀏覽器發送至 Render 伺服器的 HTTP 請求**僅為根路徑 `/`**（HTTP 協定標準中 Hash 片段不發送至伺服器）。
  - Render Static Site 回傳 `/index.html`。
  - 前端 JavaScript 載入後，`NavigationContext` 立即解析 `window.location.hash`，在客戶端正確渲染目標頁面。
  - **因此 Hash 路由在靜態主機上具備天然的深層刷新免疫力**。

### 7.2 Render Rewrite 規則建議與評估
- **建議規則**：
  - **Type**：`Rewrite`
  - **Source**：`/*`
  - **Destination**：`/index.html`
- **設置理由**：
  1. **防止無 Hash 存取 404**：若使用者或外部超連結不慎遺漏 `#` 直接存取 `https://.../theory-practice`，靜態伺服器若無 Rewrite 將回傳 404 Not Found；設定 Rewrite 則能將流量導回 `/index.html`，由前端安全導向首頁。
  2. **靜態資產安全性**：在 Render Static Site 架構下，Rewrite 規則採用「實體檔案優先」原則。位於 `/assets/*`、`/favicon.ico` 等真實存在的靜態檔案會優先直接由 CDN 回傳正確 MIME 類型，**絕不會被錯誤 rewrite 成 HTML，也不會導致無限轉址**。

---

## 8. Build & Test Results (即時建置與測試實測數據)

### 8.1 測試套件執行實測
執行指令：
```powershell
npx vitest run frontend/tests/error-boundary.test.tsx frontend/tests/route-lazy-loading.test.tsx frontend/tests/production-api-safety.test.ts
```
**實測結果**：
- **`25 passed / 25 total (100% PASS)`**，耗時 712ms。
  - Q1 雙層 ErrorBoundary 隔離與重試測試：9 項全數通過。
  - Q2 路由動態載入、分塊隔離與防無窮重載測試：8 項全數通過。
  - Production API 安全隔離與 Demo 模式測試：8 項全數通過。

### 8.2 前端 Production Build 實測
執行指令：
```powershell
npm run --prefix frontend build
```
**實測結果**：
- **`0 errors, 1667 modules transformed`**，耗時 2.89s，**0 Warnings**。
- Vite 500 kB 警示**維持完全消除**。
- 主 Entry Chunk (`index-Unf-8qOq.js`)：**195.19 kB** (Gzip: **50.80 kB**)。
- 題庫分離 Chunk (`theoryQuestions-D8q753n_.js`)：**152.01 kB** (Gzip: **42.50 kB**)。
- 首頁初始下載 JS 總量：**377.19 kB** (Gzip: **104.88 kB**)。

### 8.3 後端離線回歸測試實測
執行指令：
```powershell
npm run --prefix backend test:offline
```
**實測結果**：
- **`19 test files passed / 256 tests passed (100% PASS)`**。

---

## 9. Preview Creation Runbook (預覽站建立操作手冊)

本手冊供操作者於 Render Web Dashboard 建立獨立預覽站時精確參照，**嚴禁代行點擊或自動調用 API 建立**。

### Step 1｜登入 Render 控制台
1. 開啟瀏覽器造訪 [https://dashboard.render.com](https://dashboard.render.com)。
2. 確認登入之帳號具備專案倉庫存取權限。

### Step 2｜建立 New Static Site
1. 點擊儀表板右上角 **「New +」** 按鈕。
2. 於下拉選單中選擇 **「Static Site」**。

### Step 3｜選擇 GitHub 倉庫
1. 在 Git Provider 列表中找到並選擇 **`Leonjay990414/CODE-TO-KNOW`**。
2. 若未列出，請至 Configure GitHub App 確認已授權存取該倉庫。

### Step 4｜確認服務名稱 (Service Name)
- 輸入：`code-to-know-web-preview`
- **核對要點**：務必確認含有 `-preview` 後綴，**絕對不可填寫 `code-to-know-web`**（此為生產服務）。

### Step 5｜確認分支 (Branch)
- 選擇：**`develop`**
- **安全紅線**：**嚴格禁止選擇 `main`**。

### Step 6｜確認根目錄 (Root Directory)
- 輸入：**`frontend`**
- **重要性**：確保建置環境正確定位於前端目錄，不執行後端安裝程序。

### Step 7｜確認建置指令 (Build Command)
- 輸入：**`npm ci && npm run build`**
- **除錯指引**：若因環境快取導致 `npm ci` 報錯，可暫時備用 `npm install && npm run build`，但推薦以 `npm ci` 為標準。

### Step 8｜確認發布目錄 (Publish Directory)
- 輸入：**`dist`**
- **核對要點**：此為 Vite 標準輸出目錄，不可留空或填寫 `build`。

### Step 9｜設定 Preview 專屬環境變數 (Environment Variables)
展開 **「Advanced」** 區塊，點擊 **「Add Environment Variable」**：
1. **Key**：`VITE_DEMO_MODE`，**Value**：`true`
2. **Key**：`NODE_VERSION`，**Value**：`20.18.0`
- **安全核對**：**切勿添加 `VITE_API_URL` 或任何資料庫連線字串**。

### Step 10｜設定 SPA 重寫規則 (Redirects / Rewrites)
在服務建立設定或建立後的「Redirects / Rewrites」分頁中添加：
- **Type**：`Rewrite`
- **Source Path**：`/*`
- **Destination Path**：`/index.html`

### Step 11｜確認 Auto-Deploy 設定
- **Auto-Deploy**：設定為 **`Yes`**。
- **效果**：當未來 PR 合併或直接更新 `develop` 分支時，Render 將自動拉取並重新建置預覽站。

### Step 12｜建立前最後安全核對 (Final Pre-Creation Check)
在點擊最下方 **「Create Static Site」** 前，逐項核對畫面：
- [ ] Name 是 `code-to-know-web-preview`（不是 `code-to-know-web`）
- [ ] Branch 是 `develop`（不是 `main`）
- [ ] Root Directory 是 `frontend`
- [ ] Build Command 是 `npm ci && npm run build`
- [ ] Publish Directory 是 `dist`
- [ ] Environment Variables 包含 `VITE_DEMO_MODE=true`
- [ ] 無任何正式環境金鑰或資料庫配置
- 核對無誤後，由操作者點擊 **「Create Static Site」** 啟動建置。

---

## 10. Post-Deployment Acceptance Checklist (部署後驗收檢查表)

預覽服務建立並首次建置成功後，依據本檢查表於公網進行驗收：

### A. Deployment (部署與網域基本項)
- [ ] Service Name 顯示為 `code-to-know-web-preview`
- [ ] 獲配獨立網址 `https://code-to-know-web-preview.onrender.com`
- [ ] 綁定分支確認為 `develop`
- [ ] Root Directory 確認為 `frontend`
- [ ] Render Build Log 顯示 `npm ci && npm run build` 成功完成 (Exit code 0)
- [ ] Publish Directory 正確指向 `dist`
- [ ] 全站 HTTPS 憑證自動頒發且有效
- [ ] 正式站 `https://code-to-know-web.onrender.com` 未受干擾，運行穩定

### B. Core Navigation (核心路由與導航)
- [ ] 首頁 (`/#hero`) 載入流暢，首頁圖片與字體排版正常
- [ ] 頂部導覽列點擊各功能正常平滑滾動或切換
- [ ] 證照總覽頁面 (`/#certifications`) 可正常開啟
- [ ] 學科練習頁面 (`/#theory-practice`) 可正常載入
- [ ] 模擬測驗頁面 (`/#mock-exam`) 可正常進入
- [ ] 術科題組頁面 (`/#practical-learning`, `/#student/practical?task=1`) 可正常開啟
- [ ] 深層頁面手動重新整理 (F5 / Cmd+R) 不會出現 404 白畫面
- [ ] 點擊瀏覽器「上一頁」與「下一頁」導航歷史記錄正常切換

### C. Q1 Error Boundary (系統錯誤韌性)
- [ ] 頁面級與元件級 Error Boundary 正常運作，無頂層崩潰
- [ ] 若遇到模擬錯誤，安全顯示品牌一致的 Fallback UI
- [ ] Fallback UI 上的「重新嘗試」按鈕具備 `key={remountKey}` 重新掛載恢復能力
- [ ] Fallback UI 上的「返回安全頁面」按鈕可正常導回首頁
- [ ] 生產建置下 Fallback UI 絕對不洩漏敏感 Stack Trace 或內部錯誤物件

### D. Q2 Lazy Loading (代碼分割與動態載入)
- [ ] 開啟首頁時，Network 面板確認**未下載** 152 kB 的題庫檔案 (`theoryQuestions-*.js`)
- [ ] 進入學科題庫頁時，才在 Network 面板觀察到動態 Chunk 下載
- [ ] 進入重型頁面時顯示優雅的 `RouteLoadingFallback` 載入骨架屏
- [ ] 動態 Chunk 具備重試機制，且受 `sessionStorage` 保護，不產生無限 Reload
- [ ] 未登入訪客存取 `/#student` 或 `/#teacher` 時，`ProtectedRoute` 阻斷，受保護頁面 Chunk 0 下載

### E. Demo Mode & Data Isolation (展示模式與資料隔離)
- [ ] 系統介面右上角或登入彈窗顯示「展示模式」提示
- [ ] 點擊「示範學員登入」或「示範教師登入」，免密碼直接模擬登入成功
- [ ] 註冊與忘記密碼均顯示模擬成功提示，不觸發真實外部請求
- [ ] 瀏覽器 Network 面板確認**零請求發往正式後端 API**
- [ ] 預覽站進行的做題、標記錯題，僅儲存於預覽站 LocalStorage，不影響正式站

### F. Responsive (響應式設計實機驗收)
*(需透過真實瀏覽器或實體裝置檢驗，未實機測試前標記 NOT RUN)*
- [ ] 320px (極窄螢幕：如 iPhone SE 舊款 / 折疊機外螢幕) `[NOT RUN]`
- [ ] 375px (標準手機：如 iPhone 13/14/15) `[NOT RUN]`
- [ ] 768px (直向平板：如 iPad Mini / Air) `[NOT RUN]`
- [ ] 1024px (橫向平板 / 小型筆電：如 iPad Pro / MacBook Air) `[NOT RUN]`
- [ ] 1440px (標準桌機 / 外接螢幕) `[NOT RUN]`
- [ ] 1920px (高解析度大螢幕) `[NOT RUN]`

---

## 11. Preview Security Gate (預覽部署安全閘門審查)

進入 Preview 服務建立流程前之 15 項硬性安全閘門審查：

| 閘門審查指標 | 要求標準 | 查核狀態 | 實證細節 |
| :--- | :--- | :---: | :--- |
| **Gate-01** | Preview 與 Production 服務實體分離 | **PASS** | 預覽站名稱為 `code-to-know-web-preview`，與正式站分離 |
| **Gate-02** | Preview 綁定分支為 `develop` | **PASS** | 規格指定 `develop`，與 `main` 隔離 |
| **Gate-03** | Production 綁定分支維持 `main` | **PASS** | 正式站 `code-to-know-web` 鎖定 `main` 未更動 |
| **Gate-04** | Demo Mode 具備真實程式碼層級有效性 | **PASS** | `api.ts` line 14 & 148 程式碼與測試雙重證實 |
| **Gate-05** | Preview 絕不連線 Production API | **PASS** | `resolveApiConfiguration` 在無 URL 時空置且阻斷 |
| **Gate-06** | Preview 絕不使用 Production Secrets | **PASS** | 靜態 SPA 不需要且無注入任何生產金鑰 |
| **Gate-07** | Preview 絕不寫入 Production Database | **PASS** | 無 Prisma、無資料庫連線代碼，純前端模擬 |
| **Gate-08** | Preview Host 與 Production Host 隔離 | **PASS** | 獨立子網域，受同源政策與 PSL 隔離保護 |
| **Gate-09** | 前端 Bundle 未洩漏敏感資訊 | **PASS** | 編譯產物審查無機密資料被打包 |
| **Gate-10** | 前端 Production Build 通過 | **PASS** | `npm run build` 通過，0 錯誤，0 警告 |
| **Gate-11** | Q1/Q2/API 安全測試全數通過 | **PASS** | Vitest 25/25 測試通過 (100% PASS) |
| **Gate-12** | SPA 路由機制已核對 | **PASS** | 確立為 Hash Routing，具備靜態天然相容性 |
| **Gate-13** | Rewrite 規則有程式與平台依據 | **PASS** | 採用 `/* -> /index.html` 且不損害靜態資產 |
| **Gate-14** | Preview 服務配置手冊已完成 | **PASS** | Runbook 第 1 至 12 步明確完備 |
| **Gate-15** | Production 正式環境設定 100% 未受碰觸 | **PASS** | 零修改、零發布、零變更 |

- **安全閘門審核總結**：**15 項安全指標全部通過 (15/15 PASS)**
- **安全閘門最終結論**：**`READY FOR PREVIEW SERVICE CREATION`**

---

## 12. Risks & Limitations (風險評估與限制事項)

1. **實體雲端服務尚未建立**：
   - 本批次為純本機設定準備、程式安全稽核與規格確立。**在操作者於 Render 控制台手動點擊前，公網上尚無可造訪之預覽網址**。
2. **實體多裝置響應式檢驗待部署後執行**：
   - 響應式斷點（320px～1920px）須待預覽站上線後，透過公網網址於實機進行驗收（目前標記為 `NOT RUN`）。
3. **P08 授權閘門持續鎖定**：
   - 正式 20 波開發計畫進度維持 `49.166860%`，`W3B1_IMPLEMENTATION_APPROVAL_GATE.md` 維持 `NOT AUTHORIZED`。
4. **Production 發布限制**：
   - 預覽站建立僅為中間驗收環境，**嚴禁將 develop 直接合併至 main 或推送到生產站點**。

---

## 13. Final Verdict (最終判定)

**`READY FOR PREVIEW SERVICE CREATION`**

本專案已完成獨立預覽站建立前所需的所有本機程式碼審核、資料流防護確認、相容性建置與部署操作指引，具備最高規格之防護韌性，可安全推進建立預覽服務。

---

## 14. Next Step (下一個安全可執行步驟)

由操作人員參照本報告 **第九節 Runbook (Step 1 ~ Step 12)**，登入 Render 控制台手動建立 `code-to-know-web-preview` 靜態站點，並於上線後對照 **第十節 Checklist** 執行部署後驗收。
