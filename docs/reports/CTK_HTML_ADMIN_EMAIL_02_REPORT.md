# CTK_HTML_ADMIN_EMAIL_02_REPORT — HTML 完整網頁預覽、程式沙盒修正、資料庫 API、管理後台與 GAS 全面驗收報告

> 任務代號：`CTK-HTML-ADMIN-EMAIL-02`
> 工作專案：`C:/Users/user/Documents/CODE-TO-KNOW`
> 開發分支：`develop`（程式碼實作 Commit：`15e77cc` / `15e77cc852cd4e365c6635172c537b11d4994d57`；基準點 `7d38f1d`；禁止修改 `main` 或執行 Production 部署／正式資料庫遷移）
> 報告產出時間：2026-12-07
> 安全聲明：本報告與 Git 儲存庫**絕未收錄**任何密碼、一次初始密碼、Token、HMAC Secret、GAS Webhook URL 或資料庫連線字串。

---

## 一、執行結果摘要（誠實分類統計）

| 狀態分類 | 項數 | 說明 |
| --- | ---: | --- |
| **PASS** | **14** | 共用隔離預覽元件與工具、教材中心術科即時預覽視窗尺寸與全頁開窗、程式沙盒 `index.html`/`index.htm`/CSS/JS/圖片/多層資料夾相對路徑渲染與檔案資料夾匯入、獨立安全來源 `/api/resources/sandbox-preview` 驗證（`CSP sandbox` 含 `null` origin 零 `allow-same-origin`）、A5 十項 HTML 測試全數實證、PostgreSQL 17 實際資料表與 `62` Prisma Model 核對（+1 安全加法欄位 `mustChangePassword` 遷移）、19 個管理後台模組桌機/手機實測與 Announcement CRUD、`local.admin@codetoknow.edu` 本機專用建立工具與首次改密鎖定、學生 403 RBAC 阻擋、`gas/` 五檔程式一致核對、`tsc` 建置、`vite build`（1,721 modules）、56 檔 625 項後端離線單元測試、Round 2 兩階段 Chrome CDP（0 Console Error / 0 Exception / 0 5xx / 60+ 視窗檢查零溢位） |
| **FAIL** | **0** | 第一輪發現之 4 項缺失（沙盒 `.svg` 編輯區連動、`AdminSystemAndDatabasePanel` React 重複 key、`AdminEmailManagementPanel` 顯示指定寄件帳號、CORS 安全標頭暴露 + 手機後台 `AdminLayout` `minWidth:0`）已全數修復並通過第二輪回歸測試 |
| **NEEDS USER ACTION** | **3** | 1. 以 `codetoknow.notification@gmail.com` 登入 Google Apps Script 完成 `gas/` 5 支檔案實際部署並取得 Web App URL。<br>2. 由授權維運人員將 GAS Script Properties 與 `GAS_WEBHOOK_URL` / `GAS_HMAC_SECRET` / `EMAIL_PROVIDER=gas` / `EMAIL_TEST_RECIPIENT_ALLOWLIST` 填入 Render Staging 後執行真實 `Live Probe` 與白名單實寄測試。<br>3. 本機使用者於自己終端執行 `npm --prefix backend run admin:provision-local` 產生個人專用一次性初始密碼後登入 `http://localhost:3000/#admin` 更換密碼（若 Staging 需要管理員亦需人工核准後另行建立）。 |
| **BLOCKED** | **2** | 1. 雲端 GAS 部署與實寄信探測（`Live Probe`）因無 `codetoknow.notification@gmail.com` Google 帳號與 Render 寫入憑證而受阻，**未偽造任何成功寄信或雲端健康結果**。<br>2. 後端獨立整合測試套件 `npm --prefix backend run test:db` 因環境安全機制強制要求獨立測試庫 `TEST_DATABASE_URL`（`127.0.0.1:5434/code_to_know_test`）而無法對 Port `5432` 開發庫放行；改以 `56` 檔離線單元測試搭配對 Port `5432` 本機資料庫的真實 HTTP API + Chrome CDP 端到端實測驗證。 |

---

## 二、HTML 即時預覽原始問題與統一修補（A1 / A2 / A3 / A4 / A5）

### 1. 原始問題診斷
- **A1 教材中心術科預覽（[PracticalAnswerPreviewPanel.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PracticalAnswerPreviewPanel.tsx)、[PracticalResourcesWorkspace.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PracticalResourcesWorkspace.tsx)、[PracticalCodeExplorerPanel.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PracticalCodeExplorerPanel.tsx)）：**
  - 原預覽區域使用固定高度（`520px`／`640px`）限制 iframe 高度，`PracticalResourcesWorkspace` 直接嵌入裸 `<iframe>` 而無放大檢視／開新分頁／重載控制列；`PracticalCodeExplorerPanel` 僅辨識 `.html` 而忽略 `.htm`；`/api/resources/preview/:edition/:taskNumber` 與 `/api/resources/html/:slug` 預設重導只找 `index.html`。
- **A2 程式沙盒（[PracticalSandboxPage.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/student/practical/PracticalSandboxPage.tsx)、[CodeEditorPage.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/CodeEditorPage.tsx)、[practicalSandboxEngine.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/practicalSandboxEngine.ts)）：**
  - 原版硬編碼僅認 `.endsWith('.html')` 與 `'index.html'`，完全忽略 **`index.htm`** 與其他 `.htm` 子頁；點擊編輯區檔案頁籤不會切換預覽目標頁；缺乏本機檔案／資料夾匯入與新建檔案能力。
  - 原 `compileMultiPagePreview` 只支援單層 CSS 替換（`replace('/', '\\/')` 無法處理多層與 `../` 相對路徑），不內聯 `<script src="...">`、不代換 `<img>` / CSS `url(...)` 相對圖片，也未遞迴編譯巢狀 `<iframe src="./main.html">` 或 `<iframe src="album5/album5.html">`，且沙盒缺少「開啟完整頁面（新分頁）」與全螢幕放大視窗。

### 2. 共用預覽架構與安全隔離實作
- **共用工具模組 [htmlPreviewUtils.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/htmlPreviewUtils.ts)**：
  - 統一 `isHtmlFilePath`（完整辨識 `.html` 與 `.htm`）、`findEntryHtmlPath`（優先序：`index.html` → `index.htm` → 最淺巢狀 `index.html?` → 任一 HTML）、`resolveRelativePosixRef`（完整支援 `./`、`../` 與深層資料夾相對路徑解析）及安全沙盒常數 `HTML_PREVIEW_SANDBOX_ATTR = "allow-scripts allow-forms allow-modals allow-popups"`。
- **共用預覽介面元件 [IsolatedHtmlPreviewPane.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/common/IsolatedHtmlPreviewPane.tsx)**：
  - 統一提供：響應式滿寬預設與巨大視窗空間（`clamp(620px, 76vh, 920px)`）、桌機 `1024px`／平板 `768px`／手機 `375px`／自適應滿寬切換、**放大全覽 Modal**（`calc(92vh - 150px)`）、**重新載入**、**開啟完整頁面（新分頁）**、可選 **返回教材** 與明確載入錯誤／重試介面。
  - 同時整合於教材中心術科預覽、教材整合工作區、程式碼並排預覽與「實戰與進度 → 程式沙盒（多頁與單頁演練模式）」。
- **多頁沙盒編譯器升級（[practicalSandboxEngine.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/practicalSandboxEngine.ts)）＋獨立安全來源後端端點**：
  - 前端即時預覽編譯支援 `.html`/`.htm`、多層 CSS + `url(...)`、外部 `<script src>`、SVG/Base64 圖片、巢狀 `<iframe src>` 遞迴 `srcdoc` 編譯，以及依 `target="<iframeName>"` 局部切換內層框架。
  - 程式沙盒點擊頁籤選取任意 `.html` / `.htm` 檔時自動切換預覽頁渲染（絕不以原始碼文字冒充預覽），並支援 **「匯入 .html / .htm / 素材」**、**「匯入整組網站資料夾（`webkitdirectory` 保留目錄樹）」** 與 **「+ 新增檔案」**。
  - 新增後端隔離沙盒快照端點 `POST /api/resources/sandbox-preview`（CSRF 防護、5 MB 與 150 檔上限、路徑遍歷攔截）與 `GET /api/resources/sandbox-preview/:previewId/*`（[resource.routes.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource.routes.ts)、[resource.controller.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource.controller.ts)、[resource.service.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource.service.ts)）：新分頁開啟之完整網頁一律由後端強制送出 **`Content-Security-Policy: sandbox allow-scripts allow-forms allow-modals allow-popups`**（明確排除 `allow-same-origin`）、`Cross-Origin-Resource-Policy: cross-origin`、`X-Content-Type-Options: nosniff` 與 `Referrer-Policy: no-referrer`，使瀏覽器以不透明 **`null` origin** 執行，完全阻隔主站 Cookie、Token、`localStorage` 與後台 API 存取。

### 3. A5 十項 HTML 測試與安全隔離驗證結果

| 測試項目 | 涵蓋驗證機制（自動化單元測試 + Chrome CDP 實機） | 實測結果 |
| --- | --- | --- |
| 1. 純 `index.html` 簡單頁面 | 單元測試 `ctk-html-preview-isolation.test.ts` #1 + CDP `sandboxInitial` | **PASS**（HTTP 200、`text/html`、實機 DOM 渲染 `height=648px`） |
| 2. **`index.htm` 副檔名入口頁** | 單元測試 #2 + CDP `htmRenderCheck`（UI 建立並點選 `index.htm`） | **PASS**（入口重導 `302 -> /index.htm`、切換頁籤即自動以網頁渲染 `<h1>INDEX_HTM_RENDERED</h1>`） |
| 3. 外部 CSS（`css/*.css`） | 單元測試 #3 + CDP `srcdocInlinedCss` & `#F5F2EA` 背景套用 | **PASS** |
| 4. 外部／互動 JavaScript | 單元測試 #3 + CDP `srcdocInlinedJs`（DOM 更新 `JS_EXEC_OK`） | **PASS** |
| 5. 多張圖片（PNG + SVG） | 單元測試 #3（`image/png`、`image/svg+xml`）+ CDP SVG 實測截圖（[audit02_sandbox_htm_1440.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/audit02_sandbox_htm_1440.png)） | **PASS** |
| 6. 多層資料夾相對路徑 | 單元測試 #3（`pages/home.htm` 引用 `../assets/css/main.css` 等）+ 教材題組 3/4/5 子目錄預覽 | **PASS** |
| 7. 長頁面與全螢幕滾動 | 單元測試 #7（120 section 長文件）+ 教材中心/沙盒 `648px~684px` 預設與 `92vh` 全覽框 | **PASS** |
| 8. RWD 響應式切換 | Chrome CDP 桌機 1024px／平板 768px／手機 375px／滿寬切換 + Mobile 390px `overflow=0` | **PASS** |
| 9. 表單與互動元件 | 單元測試 #9（`<form>` + 按鈕腳本）+ 題組 4 購物表單 / 題組 5 相簿互動 | **PASS** |
| 10. 不可信任 HTML 安全隔離 | 單元測試 #4/`#10`（無 CSRF 擋 `403`、路徑遍歷擋 `400`、`CSP sandbox` 零 `allow-same-origin`）+ CDP `hasNoSameOrigin: true` | **PASS** |

---

## 三、資料庫、API、RBAC 與 19 個管理後台模組核對（B / C）

1. **Prisma Schema 與本機 PostgreSQL 17 實測一致性：**
   - 核對 `backend/prisma/schema.prisma` 全數 **62 個 Models** 與 `9` 個 Enums；執行 `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;` 安全加法 Migration（`20261207203000_add_user_must_change_password`），實測本機 PG17 共 `63` 張資料表（62 張業務表 + `_prisma_migrations`）與 Schema 100% 同步，未破壞任何既有資料；已嚴格區分 Local（`127.0.0.1:5432`）、Staging 與 Production（未觸碰雲端）。
2. **19 個管理後台模組端到端驗證（D3 + Chrome CDP 1440px / 390px）：**
   - 所有管理模組路由皆受後端 `authenticate` + `requireRoles` 保護；實測一般學生帳號請求 `/api/admin/overview`、`/api/admin/users`、`/api/admin/email/status` 皆精準回傳 **HTTP `403 Forbidden`**（`rbacStudentCheck` 通過）。
   - 修補前揭靜默空渲染：`AdminTelemetrySecurityGovernancePanels.tsx`（`AdminAiGovernancePanel` 補上錯誤狀態與重試按鈕、修復 `_prisma_migrations` 重複 React key）、`AdminClassesAndLearningPanel.tsx`（補上空白分析提示卡）、`AdminLayout.tsx` 與 `AdminEmailManagementPanel.tsx`（修復 390px 手機版側邊溢出問題）。
   - 以本機管理員實機點擊全部 19 個模組分頁（`overview`, `users`, `teachers`, `students`, `classes`, `questions`, `html-materials`, `learning`, `standards`, `ai`, `email`, `announcements`, `game-configs`, `system`, `database`, `security`, `audit-logs`, `settings`, `roles`）並執行公告建立／刪除 CRUD（`201 Created` → `200 OK`）：19/19 正常顯示、桌機/手機水平溢位皆為 **0**、`Console Error = 0`、`Exception = 0`、`5xx Server Error = 0`。

---

## 四、管理員帳號檢查與本機開發專用建立機制（D1 / D2）

- **D1 帳號現況與安全合規**：經本機 DB 唯讀角色查詢，資料庫先前僅存 `admin.audit@codetoknow.edu`（`ADMIN` / `STUDENT`）測試帳號；嚴格遵守資安規範，未搜尋、讀取或猜測既有帳號密碼，亦未擅自提升現有使用者角色。
- **D2 本機開發專用管理員佈建機制**：
  - 新增專用 CLI 工具：[provision-local-admin.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/scripts/provision-local-admin.ts)（註冊於 `npm --prefix backend run admin:provision-local`）。
  - 安全防護：強制檢查 `NODE_ENV !== 'production'` 且 `DATABASE_URL` 主機僅限 `localhost`／`127.0.0.1`／`::1`（對 Staging／Production 資料庫位址自動中止阻擋）。
  - 行為設計：為本機專用帳號 `local.admin@codetoknow.edu`（`PLATFORM_ADMIN` + `ADMIN` + `STUDENT`）使用 CSPRNG 動態產生 20 碼高強度一次性初始密碼並以 `bcrypt`（12 rounds）雜湊寫入、`mustChangePassword = true`、`AuditLog` 僅記錄去識別事件（絕無密碼入庫或進 Git）。
  - 前端與認證串接：[auth.service.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/auth/auth.service.ts)、[api.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts)、[MustChangePasswordModal.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/MustChangePasswordModal.tsx) 與 [App.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/app/App.tsx) 已實作登入後偵測 `mustChangePassword === true` 即彈出強制更密視窗並呼叫 `PATCH /api/auth/password` 完成密碼輪替。
  - **使用者本機登入方式**：請於本機專案根目錄終端執行 `npm --prefix backend run admin:provision-local` 即會於您自己的終端機顯示一次性的臨時密碼，再前往 `http://localhost:3000/#admin` 登入後立即更換密碼（自動化驗收後已立即透過 `--reset-only` 作廢測試期間產生之臨時憑證）。

---

## 五、GAS 與網站 Email 稽核摘要（E）

- **雙軌信箱隔離**：
  - 系統寄件專用帳號：`codetoknow.notification@gmail.com`（於 `env.ts`、`gas/Security.gs`、`gas/README_GAS_DEPLOYMENT.md` 及後台「09. 郵件與通知」卡片明確核對一致）。
  - 網站公開聯絡信箱：`contact@codetoknow.edu`（與系統寄信信箱明確區隔，無任何混用）。
- **GAS 原始碼與安全規格核對**：
  - `gas/appsscript.json`（V8、`Asia/Taipei`、最小 OAuth Scopes）、`gas/Main.gs`（拒絕 `GET` 資訊探測、`POST` 簽章入口）、`gas/Security.gs`（`v1` HMAC-SHA256、±300 秒時間窗、`LockService + CacheService` 15 分鐘重放防護、Fail-Closed 帳號與 Staging Origin 白名單驗證）、`gas/Templates.gs`（8 種核准樣板嚴格白名單）與 `gas/Mailer.gs`（每日配額保留與 `MailApp.sendEmail` 單一收件人強制控管）皆與專案規格一致，且已由後端 `ctk-email-01-*.test.ts` 離線測試套件全面覆蓋。
- **本機狀態與雲端未完成項（誠實標註 `NEEDS USER ACTION` / `BLOCKED`）**：
  - 本機 `backend/.env` 目前依開發規範未填入 `GAS_WEBHOOK_URL` 與 `GAS_HMAC_SECRET`（後端 Fail-Closed 顯示 `CONSOLE` 模式 / `GAS：未啟用`；本機 PG `EmailDeliveryLog` 共 `84` 筆歷史紀錄、後台 8 種樣板正常顯示）。
  - **GAS 雲端部署、`Live Probe` 與 Staging 實際寄信** 必須由使用者以 `codetoknow.notification@gmail.com` 登入 Google Apps Script 與 Render Staging Console 操作驗證，本報告未偽造任何雲端探測結果。

---

## 六、Round 1 測試、問題修補與 Round 2 回歸驗證記錄（G）

### 第一輪（Round 1）實測與修補明細
1. `frontend run build` 發現 [PracticalResourcesWorkspace.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PracticalResourcesWorkspace.tsx) 未使用的圖示匯入 `Eye`、`ShieldAlert` → **已清除**。
2. `tests/ctk-html-preview-isolation.test.ts` 因 supertest Cookie 傳遞方式收到 `403 CSRF` → **修正為真實取得 `set-cookie` + `x-csrf-token` 雙重驗證（並新增未帶 CSRF `403` 測試）**。
3. Round 1 Chrome CDP 發現 4 項前端／架構改善點：
   - 沙盒預覽 `.svg` 檔無文字編輯區致使動態建立之 `.svg` 顯示空白破圖 → 更新 `PracticalSandboxPage.tsx` 使 `.svg` 同步顯示縮圖與 XML `<textarea>`。
   - 後台「系統健康與資料庫」`_prisma_migrations` 迴圈引發 3 筆 React 重複 Key 警告 → 修正 `AdminTelemetrySecurityGovernancePanels.tsx` 為複合唯一 Key（警告歸零）。
   - 後台「09. 郵件與通知」未明顯顯示固定寄件帳號與在手機 `390px` 寬度右側遭 Grid 擠壓裁切 → 於 `AdminEmailManagementPanel.tsx` 補上寄件帳號顯示並配合 `AdminLayout.tsx` 加上 `minWidth: 0` 與 `minmax(min(100%, ...), 1fr)`。
   - 後端 CORS 加入 `exposedHeaders: ['Content-Security-Policy', 'X-Content-Type-Options', 'Referrer-Policy']` 使跨來源測試得驗證回傳安全標頭。

### 第二輪（Round 2）所有程式碼與設定底定後最終回歸結果

| 檢查項目 | 執行指令 / 腳本 | 第二輪實際結果 |
| --- | --- | --- |
| 後端 TypeScript 編譯 | `npm --prefix backend run build` | **PASS**（`tsc` Exit Code `0`） |
| 前端 TypeScript + Vite 打包 | `npm --prefix frontend run build` | **PASS**（`1,721 modules transformed`、費時 `6.59s`、0 errors） |
| 後端完整離線單元與整合安全測試 | `npm --prefix backend run test:offline` | **PASS**（**56** files / **625** tests passed / **0** failed / **0** skipped） |
| Chrome CDP 實機驗收（A1–A5、RBAC、D2/D3 19 模組、手機版） | `node .../scratch/verify_ctk_html_admin_email_02.mjs` | **PASS**（`a1ZoomVisible: true`、`htmRenderCheck` 全 `true`、`sandboxFullPageApi` HTTP `201 -> 200` 且 `CSP sandbox` 無 `allow-same-origin`、`rbacStudentCheck` 學生皆 `403`、`sawMustChangeModal: true`、`19/19` 管理模組渲染、`adminCrudCheck` `201 -> 200`、桌機與 390px 手機溢位均 `0`、`consoleErrors: []`、`exceptions: []`、`serverErrors: []`） |
| 全站 20 路由 × 3 解析度（60 檢查）品質回歸 | `node .../scratch/verify_web_quality_audit_01.mjs` | **PASS**（`60/60`、`overflowCount: 0`、`blankCount: 0`、`loadedFontCount: 101`、`consoleErrors: []`） |

視覺存證截圖：
- [audit02_textbook_preview_1440.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/audit02_textbook_preview_1440.png)
- [audit02_sandbox_htm_1440.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/audit02_sandbox_htm_1440.png)
- [audit02_sandbox_mobile_390.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/audit02_sandbox_mobile_390.png)
- [audit02_admin_overview_1440.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/audit02_admin_overview_1440.png)
- [audit02_admin_email_1440.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/audit02_admin_email_1440.png)
- [audit02_admin_mobile_390.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/audit02_admin_mobile_390.png)

---

## 七、本次修改與新增檔案清冊

- 後端與資料庫：
  - `backend/package.json`
  - `backend/prisma/schema.prisma`
  - `backend/prisma/migrations/20261207203000_add_user_must_change_password/migration.sql`（新增）
  - `backend/scripts/provision-local-admin.ts`（新增）
  - `backend/src/app.ts`
  - `backend/src/modules/auth/auth.service.ts`
  - `backend/src/modules/resources/resource.schema.ts`
  - `backend/src/modules/resources/resource.service.ts`
  - `backend/src/modules/resources/resource.controller.ts`
  - `backend/src/modules/resources/resource.routes.ts`
  - `backend/tests/ctk-html-preview-isolation.test.ts`（新增）
- 前端核心、預覽、沙盒與後台：
  - `frontend/src/utils/htmlPreviewUtils.ts`（新增）
  - `frontend/src/components/common/IsolatedHtmlPreviewPane.tsx`（新增）
  - `frontend/src/components/common/index.ts`
  - `frontend/src/components/MustChangePasswordModal.tsx`（新增）
  - `frontend/src/app/App.tsx`
  - `frontend/src/services/api.ts`
  - `frontend/src/utils/practicalSandboxEngine.ts`
  - `frontend/src/components/resources/PracticalAnswerPreviewPanel.tsx`
  - `frontend/src/components/resources/PracticalCodeExplorerPanel.tsx`
  - `frontend/src/components/resources/PracticalResourcesWorkspace.tsx`
  - `frontend/src/pages/public/PracticalResourcesCenterPage.tsx`
  - `frontend/src/pages/student/practical/PracticalSandboxPage.tsx`
  - `frontend/src/pages/public/CodeEditorPage.tsx`
  - `frontend/src/components/admin/AdminLayout.tsx`
  - `frontend/src/components/admin/AdminEmailManagementPanel.tsx`
  - `frontend/src/components/admin/AdminClassesAndLearningPanel.tsx`
  - `frontend/src/components/admin/AdminTelemetrySecurityGovernancePanels.tsx`
- 報告文件：
  - `docs/reports/CTK_HTML_ADMIN_EMAIL_02_REPORT.md`（本報告）

*(工作區原有之 `Hero.tsx` / `AIScaffoldingDemo.tsx` 與 `scripts/database/`、`新增 文字文件.txt`、`CTK_AI_01_AUDIT_2026-12-05.md` 均未更動且不納入本次提交。)*
