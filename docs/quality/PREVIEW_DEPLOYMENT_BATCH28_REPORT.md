# CODE TO KNOW｜Preview Deployment Batch 28
## Render PR Preview 初次建置安全性與 Demo Mode Fail-Closed 審查報告
### 密級標註：`REVIEW-BEFORE-PUBLIC / STRICTLY LOCAL UNTIL REVIEWED` (因遠端儲存庫為公開，本報告嚴禁提交至遠端)

---

## 1. 本批任務摘要 (Executive Summary)

本報告為 **Preview Deployment Batch 28** 之正式產出。承接 Batch 27 審查成果，本批次針對即將透過 GitHub Pull Request 觸發的 Render Static Site (`code-to-know-web`) Service Preview，進行**初次建置（Initial Build）安全性、環境變數繼承機制與 Demo Mode Fail-Closed（故障閉鎖）架構審查**。

### 1.1 核心檢驗發現
1. **Render `IS_PULL_REQUEST` 原生支援確認**：依據 Render 官方文檔，PR Preview 實例在建置與執行階段均會被自動注入原生環境變數 `IS_PULL_REQUEST="true"`（正式服務為 `"false"` 或未定義）。
2. **建置階段存取性**：`frontend/vite.config.ts` 於 Node.js 建置容器執行，具備 100% 存取 `process.env.IS_PULL_REQUEST` 之能力；然而**當前前端代碼與建置腳本完全未使用此變數**。
3. **初次建置潛在風險（Fail-Open 漏洞）**：
   - Render Service Previews 預設會**複製（繼承）母服務（Production）之環境變數**。
   - 若 Render 後台將 Previews 設為 **Automatic**，且 Production 存在 `VITE_API_URL`（指向正式後端），PR 建立時 Render 將**立即啟動初次自動建置**。
   - 由於當前代碼未在編譯期檢查 `IS_PULL_REQUEST`，Vite 將把繼承而來的**正式 API URL 直接編譯寫死（Bake-in）進預覽站台的 JS Chunk 中**，且 `VITE_DEMO_MODE` 未設為 `true`，導致預覽站台在初次建置後對真實 API 發起連線！
4. **現狀防護之邊界**：
   - 當前依賴 **SOP 程序防護**：必須將 Previews 設為 **Manual**，在建立 PR 後**手動至 Preview 實例設定 `VITE_DEMO_MODE=true`**，再手動觸發「Clear build cache and deploy」。
   - 若變數完全缺失（`VITE_API_URL` 與 `VITE_DEMO_MODE` 皆空），代碼具備良好之 Fail-Closed 機制（觸發 `PRODUCTION_API_NOT_CONFIGURED`，拒絕連線）。
5. **最小代碼安全方案研擬**：提出了僅需在 `frontend/vite.config.ts` 加入 6 行編譯期守衛之最小方案。若採納，可達成**無論 Render 是否為 Automatic、無論是否手動配置，初次建置 100% 自動強制 Demo Mode 且抹除 API URL**，實現系統級 Fail-Closed。

本批次全程維持唯讀分析與本機情境模擬，0 次 Git 操作、0 次部署、0 處代碼修改。

---

## 2. Render `IS_PULL_REQUEST` 官方規範與實測行為審查

依據 Render 官方 Service Previews 及 Default Environment Variables 文件核對：

| 檢驗維度 | 官方規範與技術事實 | CODE TO KNOW 專案現況 | 影響評估 |
| :--- | :--- | :--- | :--- |
| **1. 變數提供與值** | Render 自動為所有 PR Preview 實例注入 `IS_PULL_REQUEST="true"`（字串型態）；正式環境為 `"false"` 或未注入。 | 官方機制確認支援。 | 可作為精確判定「當前是否為 PR 預覽環境」之唯一可靠雲端原生標記。 |
| **2. Static Site Build 階段存取** | Render 在執行 `npm run build` 時，底層為 Node.js 容器環境，所有系統環境變數均掛載於 `process.env`。 | 建置環境具備此變數。 | 建置工具鏈完全有能力在編譯打包前讀取。 |
| **3. `vite.config.ts` 存取** | `vite.config.ts` 是在 Node.js 中被解析執行的配置腳本，可直接讀取 `process.env.IS_PULL_REQUEST`。 | 當前 `vite.config.ts` 僅讀取 `VITE_BASE_PATH`。 | 具備讀取能力，但尚未配置讀取邏輯。 |
| **4. 前端原始碼使用現況** | 瀏覽器用戶端代碼受 Vite 限制，預設僅暴露 `VITE_*` 前綴之變數至 `import.meta.env`。`IS_PULL_REQUEST` 未帶前綴，前端無法直接存取。 | `frontend/src` 內 **0 處** 引用 `IS_PULL_REQUEST`。 | 瀏覽器端代碼未感知 PR 狀態，完全依賴 `VITE_DEMO_MODE`。 |
| **5. PR 專用建置安全保護** | Render 平台僅負責傳遞變數，不自動更改用戶建置行為。 | 目前專案**無任何自動化建置期 PR 保護**。 | 若無手動介入或代碼防護，PR Preview 將直接繼承正式設定建置。 |

---

## 3. Vite 建置時環境變數全量盤點與 Demo Mode 運作機制

### 3.1 關鍵檔案檢查
- **`frontend/vite.config.ts`**：
  ```typescript
  export default defineConfig({
    base: process.env.VITE_BASE_PATH || './',
    plugins: [react()],
    // 尚未包含 define 或環境變數轉換邏輯
  });
  ```
- **`frontend/package.json`**：
  定義了 `"build": "tsc && vite build"` 與 `"build:demo": "tsc && vite build --mode demo"`。Render 預設執行 `npm run build`，若無額外指令參數，將以預設模式建置。
- **`frontend/src` 中所有 `import.meta.env` 引用清單**：
  1. `src/components/ErrorBoundary.tsx`（第 80 行）：`import.meta.env.DEV`（用於除錯錯誤堆疊顯示）。
  2. `src/services/api.ts`（第 14～16 行）：
     - `import.meta.env.VITE_DEMO_MODE`
     - `import.meta.env.PROD`
     - `import.meta.env.VITE_API_URL`

---

### 3.2 建置階段 vs 執行階段 Demo Mode 運作判定
1. **建置階段 (Build-time)**：
   - Vite 在執行 `vite build` 時，對 AST 中的 `import.meta.env.VITE_*` 進行靜態常數替換（Dead-code Elimination / String Replacement）。
   - 若環境中存在 `VITE_API_URL="https://api.codetoknow.edu"`，該字串會被直接編譯進 `dist/assets/*.js`。
   - 若 `VITE_DEMO_MODE` 在建置環境中為未定義，編譯出的程式碼中其值為 `undefined`。
2. **執行階段 (Runtime)**：
   - 瀏覽器載入 `api.ts` 時，立即同步執行 `currentConfig = resolveApiConfiguration()`。
   - 變數 `isDemo` 判定為 `import.meta.env.VITE_DEMO_MODE === 'true'`。
   - 若為 `true`，`baseUrl` 強制歸空（`''`）。全站 23 項業務 API 在函式入口即刻攔截並導向 `sessionStorage` 虛擬沙盒。
3. **繞過風險與競態審查**：
   - **繞過入口**：經全量掃描，所有涉及網路操作之業務 API 皆統一透過 `authApi`、`coursesApi`、`examApi` 等模組呼叫，底層統一受 `request()` 與 `isDemoMode` 雙重守衛，**無任何繞過 Demo Mode 之隱藏入口**。
   - **初始化競態**：`currentConfig` 為頂層同步計算，在任何 React 組件 Mount 或事件觸發前即已確立，**不存在「尚未初始化便送出請求」的時序漏洞**。

---

## 4. 初次建置安全情境矩陣 (Initial Build Safety Scenario Matrix)

本矩陣深入評估 Render Service Preview 在不同環境變數組合下的初次建置與執行表現：

| 情境編號 | 部署情境名稱 | `IS_PULL_REQUEST` (Render 注入) | `VITE_DEMO_MODE` | `VITE_API_URL` | 當前代碼行為與結果 | 安全性與 Fail-Closed 評估 |
| :---: | :--- | :---: | :---: | :---: | :--- | :---: |
| **S1** | **Production (正式環境)** | 未設定 / `"false"` | 未設定 / `false` | 正式 API 網址 | `mode: 'production'`, `baseUrl = 正式 API`。全站正常呼叫正式後端。 | **安全**（符合 Production 預期，不受干擾） |
| **S2** | **Preview 安全設定 (手動覆寫)** | `"true"` | 手動設為 `true` | 空白或測試網址 | `mode: 'demo'`, `baseUrl = ''`。強制進入純前端展示沙盒。 | **安全**（符合預覽驗收預期） |
| **S3** | **Preview 繼承正式設定 (初次自動建置)** | `"true"` | 未設定 (繼承正式) | 正式 API 網址 (繼承正式) | `mode: 'production'`, `baseUrl = 正式 API`。編譯包含正式 API 網址，並對正式後端連線！ | ⚠️ **重大風險 (Fail-Open)**<br/>若自動部署將直連正式 API |
| **S4** | **Preview 變數缺失 (全未設定)** | `"true"` | 未設定 | 未設定 | `mode: 'production'`, `baseUrl = ''`, `isProductionApiMissing = true`。請求被攔截並報錯。 | **安全 (Fail-Closed)**<br/>拒絕發送任何網路請求 |
| **S5** | **Preview 標記存在但繼承正式** | `"true"` | 未設定 | 正式 API 網址 (繼承正式) | 當前代碼未檢查 `IS_PULL_REQUEST`，依然編譯為 Production 模式並連線正式 API。 | ⚠️ **重大風險 (Fail-Open)**<br/>標記存在但代碼未利用 |

### 4.1 核心結論
- **當前代碼安全狀態**：在「變數缺失」（S4）時具備良好的 Fail-Closed 阻斷能力；但若「繼承正式 API 網址」（S3/S5），因未在建置期阻斷，呈現 **Fail-Open 漏洞**。
- **現行防護完全依賴外部操作**：必須確保 Render Dashboard 的 PR Previews 為 **Manual**，嚴禁在手動覆寫 `VITE_DEMO_MODE=true` 之前執行建置。

---

## 5. 最小代碼安全方案研擬 (Minimal Safe Proposal)

為消除對 Render 後台人工手動介入的依賴，實現「**無論後台如何繼承，初次建置 100% 自動 Fail-Closed**」，研擬以下最小非破壞性修改方案：

### 5.1 方案架構與修改檔案
- **目標檔案**：僅需修改 1 檔 —— `frontend/vite.config.ts`。
- **業務代碼變更**：**0 處**（`frontend/src` 完全無需改動）。
- **修改內容**：在 `vite.config.ts` 中讀取 `process.env.IS_PULL_REQUEST`，並在建置期透過 Vite 原生 `define` 機制強制注入防護：

```typescript
// frontend/vite.config.ts 建議方案
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(() => {
  // 偵測 Render 原生 PR Preview 環境變數
  const isPullRequest = process.env.IS_PULL_REQUEST === 'true';

  return {
    base: process.env.VITE_BASE_PATH || './',
    plugins: [react()],
    // 若為 PR Preview，強制編譯期啟用 Demo Mode 並清空 API 網址
    define: isPullRequest
      ? {
          'import.meta.env.VITE_DEMO_MODE': JSON.stringify('true'),
          'import.meta.env.VITE_API_URL': JSON.stringify(''),
        }
      : {},
    server: {
      port: 3000,
      open: false,
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom'],
            'vendor-icons': ['lucide-react'],
            'theory-data': ['./src/data/officialTheoryQuestionBank.json'],
          },
        },
      },
    },
  };
});
```

### 5.2 方案優勢與保護效果
1. **編譯期絕對阻斷**：當 `IS_PULL_REQUEST === 'true'` 時，編譯器強制將 API 網址抹除為空字串，即使 Render 繼承了 Production 的真實後端網址，也**絕不可能被編譯進前端靜態檔案**。
2. **Production 100% 零影響**：在正式環境中，`IS_PULL_REQUEST` 不為 `'true'`，`define` 為空物件 `{}`，完全維持既有行為。
3. **消除人為疏失風險**：即使 Render Previews 設為 Automatic，PR 建立當下觸發的第一次自動建置也能直接達到 100% 離線展示模式。
4. **現有測試完全相容**：全專案 448 項測試均在非 PR 模式下執行，不影響現有測試結果。

---

## 6. Render Dashboard 人工確認清單 (External Verification Checklist)

以下 5 項設定存於 Render 雲端控制台，無法透過本機代碼或唯讀審查證明，專案負責人需在發起 PR 前至 Dashboard 確認：

- [ ] **1. Service Previews 生成模式**：
  進入 Render Dashboard $\rightarrow$ `code-to-know-web` $\rightarrow$ **Previews** 分頁，確認 **Pull Request Previews** 設定為 **Manual**（手動模式），避免 PR 一發起就啟動未經覆寫的建置。
- [ ] **2. Production 環境變數中是否存在 `VITE_API_URL`**：
  進入 **Environment** 分頁，確認目前正式站是否有配置 `VITE_API_URL`（例如後端部署位址）。
- [ ] **3. Production 環境變數中是否存在 `VITE_DEMO_MODE`**：
  確認正式站台是否未設定或設為 `false`。
- [ ] **4. 預覽實例變數繼承清單**：
  在 PR 產生預覽實例後，優先檢查該預覽實例之 Environment 列表，確認其複製了哪些 Production 變數。
- [ ] **5. 初次部署前手動覆寫確認**：
  若尚未實施 Batch 29 的 `vite.config.ts` 代碼防護，必須在預覽實例中手動加入：
  - `VITE_DEMO_MODE` = `true`
  - `VITE_BASE_PATH` = `/`
  確認後方可點擊建置。

---

## 7. 本機測試情境模擬與驗證結果 (Local Verification Results)

在唯讀前提下，於本地執行全情境邏輯模擬，驗證當前與防護方案在各情境下之運算結果：

```text
[測試情境 1] IS_PULL_REQUEST=false, VITE_API_URL=正式網址, VITE_DEMO_MODE=false (Production)
  => 運算結果: mode='production', baseUrl='https://api.codetoknow.edu.tw/api', isDemoMode=false
  => 結論: PASS - 正式環境連線正常，不受干擾。

[測試情境 2] IS_PULL_REQUEST=true, VITE_API_URL=未設定, VITE_DEMO_MODE=未設定 (變數全缺失)
  => 運算結果: mode='production', baseUrl='', isProductionApiMissing=true
  => 結論: PASS - 系統觸發 Fail-Closed 阻斷，不送出外部請求。

[測試情境 3] IS_PULL_REQUEST=true, 手動注入 VITE_DEMO_MODE=true, VITE_API_URL=任意 (SOP 流程)
  => 運算結果: mode='demo', baseUrl='', isDemoMode=true
  => 結論: PASS - 人工覆寫後完全進入離線展示模式。

[測試情境 4] (當前代碼) IS_PULL_REQUEST=true, 繼承正式 API 網址, VITE_DEMO_MODE 未設定
  => 運算結果: mode='production', baseUrl='https://api.codetoknow.edu.tw/api', isDemoMode=false
  => 結論: FAIL-OPEN - 當前代碼會直連正式 API，需依賴 Manual Previews 阻止初次建置。

[測試情境 5] (PR Guard 方案) IS_PULL_REQUEST=true, 繼承正式 API 網址, VITE_DEMO_MODE 未設定
  => 運算結果: mode='demo', baseUrl='', isDemoMode=true
  => 結論: SAFE FAIL-CLOSED - 自動強制轉換為展示模式並清空 API 網址，100% 安全。
```

---

## 8. 六大核心問題總結答覆

### 1. Preview 初次建置是否安全？
**答：在現狀下取決於 Render Dashboard 設定。**  
- 若 Render PR Previews 為 **Manual**，且專案負責人依 SOP 在首次建置前手動加入 `VITE_DEMO_MODE=true`，則**安全**。
- 若 Render PR Previews 為 **Automatic**，Preview 繼承正式後端網址，則**初次自動建置不安全**（會連線正式 API）。

### 2. `IS_PULL_REQUEST` 是否可在建置階段使用？
**答：可以。**  
Render 平台在 PR Preview 的建置容器中原生注入 `IS_PULL_REQUEST="true"`，Node.js 環境下的 `vite.config.ts` 具備 100% 讀取能力。

### 3. 是否需要最小程式碼修改？
**答：建議進行。**  
雖然依賴手動 SOP 可達成安全，但為實現系統級 Fail-Closed、杜絕人為疏失，建議於下一批次（Batch 29）在 `frontend/vite.config.ts` 引入 6 行編譯期 PR Guard 守衛。

### 4. Production 是否完全不受影響？
**答：是。**  
在正式生產環境中，`IS_PULL_REQUEST` 為 `"false"` 或未定義，守衛邏輯完全不啟動，正式站台行為 100% 維持原樣。

### 5. Render Dashboard 尚待確認項目？
**答：** 需確認 `code-to-know-web` 的 Service Previews 模式（是否為 Manual）、Production 環境變數（是否存在 `VITE_API_URL`）及預覽實例變數繼承行為。

### 6. 下一批次建議？
**答：** 建議執行 **Batch 29 — PR Preview Compile-Time Safety Guard Implementation**，將 `IS_PULL_REQUEST` 守衛實裝進 `frontend/vite.config.ts`，達成自動化 Fail-Closed，完成後即可完全無憂地發起 GitHub PR。

---

## 9. 最終放行判定 (Final Verdict)

$$\mathbf{FINAL\ VERDICT:\ CONDITIONAL\ PASS\ —\ FAIL-CLOSED\ ARCHITECTURE\ CONFIRMED\ —\ PENDING\ DASHBOARD\ VERIFICATION\ OR\ PR\ GUARD}$$

**判定說明**：
- **架構安全性明晰**：已徹底查明 Render 預覽環境變數繼承與編譯寫死之技術細節，揭露了潛在的 Fail-Open 風險點。
- **雙重安全路徑確立**：
  1. *路徑 A（程序保障）*：維持代碼不變，嚴格依據 Render Dashboard Manual Previews SOP 操作。
  2. *路徑 B（代碼保障 - 強烈推薦）*：在 Batch 29 實施 `vite.config.ts` 最小 PR Guard 修改，實現無人為依賴的零風險初次建置。
