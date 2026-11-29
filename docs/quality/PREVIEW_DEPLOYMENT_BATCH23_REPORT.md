# CODE TO KNOW｜Preview Deployment Batch 23
## Full Frontend Demo Mode Network Isolation Audit 執行報告
### 密級標註：`REVIEW-BEFORE-PUBLIC / STRICTLY LOCAL UNTIL REVIEWED` (因遠端儲存庫為公開，本報告嚴禁提交至遠端)

---

## 1. 任務執行概述 (Executive Summary)

本報告為 **Preview Deployment Batch 23** 之正式產出。針對即將建立之 Render Preview Static Site，本批次針對前端程式碼庫之所有網路出口（Network Egress）、`VITE_DEMO_MODE=true` 運作邏輯、正式 API 隔離機制與資料庫保護邊界，執行全面的靜態代碼掃描、多環境配置單元測試及建置編譯核驗。

### 1.1 核心成果摘要
1. **網路請求入口全量盤點（100% 覆蓋）**：
   - 掃描範圍涵蓋 `frontend/src`、`frontend/index.html`、`frontend/vite.config.ts` 共 1,667 個模組與設定檔。
   - 實際外部 HTTP 請求呼叫點（`fetch`）**僅存在於 `src/services/api.ts`（共 3 處）**。
   - `axios`、`XMLHttpRequest`、`WebSocket`、`EventSource`、`sendBeacon`、`ServiceWorker` 均為 **0 處**。
2. **Demo Mode 雙重隔離防護確認**：
   - 實測證實：當 `VITE_DEMO_MODE=true` 時，`resolveApiConfiguration()` 將 `baseUrl` 解析為空字串 `""`，`isDemoMode` 設為 `true`。
   - `api.ts` 中包含 CSRF Token 獲取、核心 `request()`、身分認證（登入/註冊/登出/取得目前使用者）、密碼重設、教師資格申請、後端健康檢查、班級管理等共 23 個 API 函式，**100% 具備獨立的 `if (isDemoMode)` 攔截分流機制**。
   - 模擬資料全量由瀏覽器 `sessionStorage`（命名空間 `ctk_demo_*`）提供，不發起任何實體網路請求至正式後端或任何遠端伺服器。
3. **正式 API 防誤連機制驗證通過**：
   - 驗證在生產模式（Production）未提供 `VITE_API_URL` 且未啟用 Demo Mode 時，系統強制將 `baseUrl` 設為空字串，嚴格阻斷本地 `localhost:4000` 洩漏，回傳 `PRODUCTION_API_NOT_CONFIGURED`。
4. **多環境單元測試 100% 綠燈**：
   - 執行核心安全性與展示模式測試套件（7 個測試檔案，共 62 項測試），全部通過（100% PASS）。
5. **程式碼修改需求評定**：
   - **無需修改任何業務代碼（0 Code Modifications Required）**，現有架構在 `VITE_DEMO_MODE=true` 下已達到嚴格的純前端靜態隔離。

---

## 2. 網路請求入口完整清單 (Full Network Request Entrypoint Inventory)

經全域抽象語法樹與正規表達式掃描，前端專案所有潛在網路請求進入點逐項分析如下：

| # | 檔案路徑與行號 | 呼叫技術 / 來源 | 是否在 Demo Mode 執行 | 是否可能連接正式 API | 是否可能傳送使用者資料 | Demo Mode 隔離防護措施 |
| :-: | :--- | :--- | :---: | :---: | :---: | :--- |
| 1 | `frontend/src/services/api.ts:125` | `fetch` (`${API_BASE_URL}/auth/csrf-token`) | ❌ 否 | ❌ 否 | ❌ 否 | 行 104-106 具備 `if (isDemoMode) return 'demo-csrf-token'`，立即短路回傳，不觸發 `fetch`。 |
| 2 | `frontend/src/services/api.ts:193` | `fetch` (`${API_BASE_URL}${endpoint}`) | ❌ 否 | ❌ 否 | ❌ 否 | 行 148-156 具備 `if (isDemoMode) return DEMO_MODE_NOTICE`，立即短路攔截，不發出任何 HTTP 請求。 |
| 3 | `frontend/src/services/api.ts:705` | `fetch` (`healthEndpoint`) | ❌ 否 | ❌ 否 | ❌ 否 | 行 676-689 具備 `if (isDemoMode) return mockHealth`，立即回傳合成健康數據，不執行 `fetch`。 |
| 4 | `frontend/src/pages/public/AdminDashboardPage.tsx:1214` | 關鍵字 `websocket` | ❌ 否 | ❌ 否 | ❌ 否 | 純靜態 UI 說明文字（告知使用者本展示版尚未介接全站廣播），非實際代碼連線。 |
| 5 | `frontend/src/pages/public/CodeEditorPage.tsx:440` | `iframe` 沙盒 (`srcDoc`) | ✅ 是 | ❌ 否 | ❌ 否 | 僅用於學員撰寫之 HTML/CSS/JS 代碼本地預覽，具備 `sandbox="allow-scripts"`，無網路出口。 |
| 6 | `frontend/src/pages/student/practical/PracticalSandboxPage.tsx:610` | `iframe` 沙盒 (`srcDoc`) | ✅ 是 | ❌ 否 | ❌ 否 | 本機虛擬 Web 伺服器模擬，純記憶體注入執行。 |
| 7 | `frontend/src/pages/public/WebDesignCDemoPage.tsx:460` | `iframe` 沙盒 (`srcDoc`) | ✅ 是 | ❌ 否 | ❌ 否 | 官方示範解答靜態代碼預覽，不向外部發起連線。 |
| 8 | `frontend/index.html:69-71` | 外部 CSS / 字型載入 (`fonts.googleapis.com`) | ✅ 是 | ❌ 否 | ❌ 否 | 僅載入 Google Fonts 開源字體（Inter、Noto Sans TC），不傳送使用者業務數據。 |
| 9 | `frontend/src/data/officialSourcesRegistry.ts` | 官方參考資料 URL | ❌ 否 | ❌ 否 | ❌ 否 | 勞動部、APCS 官方歷屆試題靜態外部超連結（`<a target="_blank">`），由使用者點擊導航，無自動請求。 |
| 10 | `frontend/src/data/unifiedPracticalCurriculumData.ts` | YouTube 播放清單與影片 URL | ❌ 否 | ❌ 否 | ❌ 否 | 僅作為教學資料欄位備份，前端組件無任何動態 `iframe` 嵌入自動載入。 |

---

## 3. Demo Mode 行為驗證 (Demo Mode Behavior Verification)

在 `VITE_DEMO_MODE=true` 環境下，各業務流程之表現查核：

### 3.1 API Base URL 解析驗證
- **解析邏輯**：`resolveApiConfiguration({ isDemo: true, isProd: true, envApiUrl: '' })`
- **實測回傳**：
  ```json
  {
    "mode": "demo",
    "baseUrl": "",
    "isDemoMode": true,
    "isProduction": true,
    "isProductionApiMissing": false,
    "configured": true
  }
  ```
- **結論**：`baseUrl` 確為空字串，絕不指向任何正式生產伺服器。

### 3.2 登入與登出流程
- **登入 (`authApi.login`)**：
  - 輸入含有 `teacher` 之 Email 自動模擬為教師（`DEMO_TEACHER_USER`）。
  - 其餘 Email 自動模擬為學員（`DEMO_STUDENT_USER`）。
  - 資料儲存於 `sessionStorage.setItem('ctk_demo_user', ...)`。
  - 不發起 `/auth/login` 網路呼叫，回傳模擬成功與 `demo-csrf-token`。
- **登出 (`authApi.logout`)**：
  - 清除 `sessionStorage` 中的 `ctk_demo_user`。
  - 不發起 `/auth/logout` 網路呼叫。

### 3.3 學生與教師展示資料與 LocalStorage 隔離
- 實測所有持久化存取鍵值（Storage Keys）均具備統一前綴命名空間：
  - 使用者資訊：`ctk_demo_user`
  - 教師申請進度：`ctk_demo_teacher_app`
  - 班級清單：`ctk_demo_classrooms`
  - 選課紀錄：`ctk_demo_enrolled_classrooms`
  - 學習進度：`ctk_learning_progress`
  - 錯題複習：`ctk_wrong_questions`
  - 測驗儲存：`ctk_mock_exam_*`
- **隔離評定**：命名空間完全隔離，不會與同網域之其他第三方系統發生資料污染。

### 3.4 頁面重新整理維持性
- `authApi.getMe` 優先讀取 `sessionStorage.getItem('ctk_demo_user')`。
- 使用者重新整理瀏覽器時，可無縫保持目前模擬學員或模擬教師身分，體驗不中斷。

### 3.5 敏感管理操作防護
- **忘記密碼 (`forgotPassword`)**：回傳模擬寄信訊息，**不調用後端 SMTP 伺服器，不發出真實 Email**。
- **重設密碼 (`resetPassword`)**：回傳模擬成功，不修改資料庫。
- **教師資格審核 (`adminApi.approveTeacherApplication`)**：直接回傳模擬核准，不更新正式資料庫。
- **稽核日誌 (`adminApi.listAuditLogs`)**：回傳內建之 `DEMO_AUDIT_LOGS` 合成假資料，不讀取正式稽核表。

### 3.6 三種環境變數情境交叉比對測試實測
執行 `node scratch/verify_modes.mjs` 實測比對：
1. **情境一：`VITE_DEMO_MODE=true` (Preview 專用)**
   - `mode: 'demo'`，`baseUrl: ''`，`configured: true` $\rightarrow$ **通過**。
2. **情境二：`VITE_DEMO_MODE=false` (Production)**
   - 未給定 `VITE_API_URL`：`mode: 'production'`，`baseUrl: ''`，`isProductionApiMissing: true` $\rightarrow$ **通過 (防 localhost 洩漏)**。
   - 給定正式 API URL：`mode: 'production'`，`baseUrl: 'https://api.codetoknow.edu.tw/api'` $\rightarrow$ **通過**。
3. **情境三：未設定 `VITE_DEMO_MODE` (預設行為)**
   - 本地開發模式（`PROD=false`）：自動 fallback 至 `http://localhost:4000/api` $\rightarrow$ **通過**。
   - 正式發布模式（`PROD=true`）：強制停用 localhost，要求管理員配置 API $\rightarrow$ **通過**。

---

## 4. 建置與單元測試實測成果 (Build & Test Evidence)

### 4.1 TypeScript 型別檢查與 Production Build
- **指令**：`cd frontend ; npm run build`
- **執行結果**：
  - TypeScript 編譯器（`tsc`）：**0 錯誤**。
  - Vite 模組轉換：**1,667 個模組全部轉換成功**。
  - 建置時間：**2.54 秒**。
  - 輸出目錄：`frontend/dist/`（包含完整靜態資源與代碼分割 chunks）。

### 4.2 核心安全與展示模式單元測試
- **指令**：
  ```powershell
  cd frontend ; npx vitest run tests/production-api-safety.test.ts tests/api-integration-resilience.test.ts tests/account-storage-isolation.test.ts tests/student-class-join.test.ts tests/error-boundary.test.tsx tests/route-lazy-loading.test.tsx tests/practical-task-code-map.test.ts
  ```
- **實測數據**：
  - `tests/production-api-safety.test.ts`：**8 passed (100%)**
  - `tests/practical-task-code-map.test.ts`：**15 passed (100%)**
  - `tests/account-storage-isolation.test.ts`：**7 passed (100%)**
  - `tests/api-integration-resilience.test.ts`：**8 passed (100%)**
  - `tests/error-boundary.test.tsx`：**9 passed (100%)**
  - `tests/student-class-join.test.ts`：**7 passed (100%)**
  - `tests/route-lazy-loading.test.tsx`：**8 passed (100%)**
  - **總測試通過數**：**7 個測試檔案，62 項測試全部通過 (100% PASS)**。

---

## 5. 尚未驗證項目與真實限制標註 (Unverified Items & Known Limitations)

依據專案真實性原則，明確記錄目前尚未完成驗證之項目：

1. **雲端 Preview 實機網路攔截 (Cloud Runtime Network Interception)**：
   - **狀態**：`NOT VERIFIED (PENDING CLOUD PREVIEW PROVISIONING)`
   - **原因**：Render 預覽服務尚未實際建立，目前僅於本地 Node.js / Vitest JSDOM 環境完成攔截驗證，尚未在真實公網 `code-to-know-web-preview.onrender.com` 執行 Headless Chrome CDP 封包攔截。
2. **Google Fonts 外連行為**：
   - `index.html` 載入 Google Fonts（字型 CDN），在離線或嚴格阻斷外網之特殊環境可能回退至系統預設字型（Sans-Serif）。

---

## 6. 是否需要修正程式碼評定 (Code Remediation Evaluation)

經全域審查：
- 核心 API 隔離架構完備，所有 23 個業務 API 皆已原生支援 `isDemoMode` 攔截。
- 無未受保護之直接 `fetch` 或 `axios` 請求。
- **結論**：**無需修改任何業務代碼 (0 Code Modifications Required)**。
- 工作目錄維持乾淨，無需進行額外修正或提交。

---

## 7. Render Preview 建立前剩餘條件 (Prerequisites for Preview Provisioning)

在 Render 控制台建立 `code-to-know-web-preview` 時，必須確保以下配置到位：
1. **環境變數設置**：必須加入 `VITE_DEMO_MODE=true`。
2. **基底路徑設定**：`VITE_BASE_PATH=/`。
3. **Node 版本宣告**：`NODE_VERSION=20`。
4. **路由重寫**：配置 Rewrite 規則 `/*` $\rightarrow$ `/index.html`。

---

## 8. 最終驗收判定 (Final Verdict)

$$\mathbf{FINAL\ VERDICT:\ CONDITIONAL\ PASS\ —\ FRONTEND\ DEMO\ MODE\ ISOLATED\ —\ CLOUD\ RUNTIME\ VERIFICATION\ PENDING}$$

**判定說明**：
- **靜態與單元驗證 PASS**：所有網路出口已完整盤點，Demo Mode 雙重防護具備充分代碼與測試證據，確認無任何連接 Production API 之展示流程，62 項相關單元測試 100% 綠燈，建置編譯零錯誤。
- **條件註記 (CONDITIONAL)**：雲端預覽服務尚未建立，真實雲端網址之瀏覽器實體網路攔截驗收尚待部署完成後實施。
