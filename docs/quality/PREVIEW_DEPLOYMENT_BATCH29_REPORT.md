# CODE TO KNOW｜Preview Deployment Batch 29
## PR Preview Compile-Time Safety Guard 實作與隔離驗證報告
### 密級標註：`REVIEW-BEFORE-PUBLIC / STRICTLY LOCAL UNTIL REVIEWED` (因遠端儲存庫為公開，本報告嚴禁提交至遠端)

---

## 1. 本批任務摘要 (Executive Summary)

本報告為 **Preview Deployment Batch 29** 之正式產出。承接 Batch 28 審查發現之初次建置潛在繼承風險（Fail-Open 漏洞），本批次正式實作並驗證了 **Vite 建置期 PR 安全守衛 (Compile-Time PR Guard)**。

### 1.1 核心實作成效
1. **最小 PR Guard 實裝**：於 `frontend/vite.config.ts` 引入編譯期判斷 `process.env.IS_PULL_REQUEST === 'true'`。當確認為 Render PR Preview 實例時，透過 Vite `define` 機制強制將 `import.meta.env.VITE_DEMO_MODE` 鎖定為 `"true"`，並將 `import.meta.env.VITE_API_URL` 清空為 `""`。
2. **雙組隔離建置實證 (Dual Isolated Builds)**：
   - **PR Preview 模擬建置**（`IS_PULL_REQUEST=true` + 假測試 API 網址 + `VITE_DEMO_MODE=false`）：Rollup 編譯器透過常數摺疊（Constant Folding）直接將 API 模組簡化為 `mode: "demo", baseUrl: ""`，假 API 網址在 `dist/assets/*.js` 中 **100% 徹底消失**。
   - **Production 模擬建置**（`IS_PULL_REQUEST=false` + 假測試 API 網址）：PR Guard 完全不啟動，假 API 網址與正式 Production 邏輯 **100% 如實保留**。
3. **全專案測試驗證**：
   - 新增 3 項 PR Guard 專屬單元測試，全數通過。
   - 核心安全 7 檔案測試全數通過（65/65 Passed，100% PASS）。
   - TypeScript 型別檢查 0 錯誤（`tsc --noEmit` PASS）。
   - 全專案 46 個測試檔案、451 項測試（**449 Passed, 2 Failed**，0 刪除、0 降低 Assertion，維持既有 2 項已知非阻斷限制）。
4. **追查 Batch 28 退出碼 1 之原因**：確核為 Windows PowerShell 不支援 `||` 語法錯誤，非專案代碼或測試缺陷。

---

## 2. 修改檔案與實作邏輯 (Implementation Details)

### 2.1 修改檔案清單
1. **`frontend/vite.config.ts`**：
   - **修改原因**：在編譯打包最源頭建立安全阻斷防線，避免依賴 Render Dashboard 人工介入。
   - **代碼異動**：保留所有既有 `base`、`plugins`、`server`、`manualChunks` 設定，改以工廠函式 `defineConfig(() => { ... })` 導出，注入 `define` 編譯常數。
2. **`frontend/tests/production-api-safety.test.ts`**：
   - **修改原因**：新增 PR Guard 編譯期防護之邏輯單元測試，確保防護邏輯具備自動化回歸檢驗能力。

---

### 2.2 `frontend/vite.config.ts` 實際完整代碼
```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig(() => {
  const isPullRequest = process.env.IS_PULL_REQUEST === 'true';

  return {
    base: process.env.VITE_BASE_PATH || './',
    plugins: [react()],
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

---

## 3. Render 環境變數使用依據

依據 [Render 官方 Service Previews 技術文檔](https://render.com/docs/service-previews)：
1. **原生存取**：Render 會在所有 Pull Request Preview 實例自動注入 `IS_PULL_REQUEST="true"`（字串型態）。在 Production 正式服務中則為 `"false"` 或未定義。
2. **建置容器環境**：Static Site 的 `npm run build` 命令執行於 Node.js 容器中，`process.env.IS_PULL_REQUEST` 可在編譯期被 `vite.config.ts` 穩定存取。
3. **安全性封閉**：透過 Vite 的 `define` 替換，編譯出的前端檔案僅含有純字串常數，**絕不將 Node.js `process.env` 或任何敏感物件暴露至瀏覽器 Window/Global 範疇**。

---

## 4. 隔離建置產物實測對比 (A/B Build Output Verification)

本批次建立兩組完全隔離的 Vite 生產級建置，以不具連線能力的測試假網址 `https://api.production-codetoknow-test.internal/api` 作為攻擊探針，直接檢驗編譯後 `dist/assets/*.js` 的真實文字：

### 4.1 建置 A：PR Preview 模擬建置
- **輸入環境變數**：
  ```powershell
  $env:IS_PULL_REQUEST="true"
  $env:VITE_DEMO_MODE="false"  # 模擬未手動配置 Demo Mode
  $env:VITE_API_URL="https://api.production-codetoknow-test.internal/api" # 模擬繼承正式 API
  ```
- **建置執行**：`npx vite build`（耗時 2.16s，Exit Code 0）
- **產物字串檢驗結果**：
  - 搜尋 `production-codetoknow-test`：**0 筆相符（完全不存在）**。
  - 編譯後核心代碼（`dist/assets/index-CvQep_Ny.js` 實錄）：
    ```javascript
    function Gt(t){return{mode:"demo",baseUrl:"",isDemoMode:!0,isProduction:!0,isProductionApiMissing:!1,configured:!0}}
    const et=Gt(),qt=et.isDemoMode;
    ```
- **結論**：Rollup 編譯器在 AST 分析時識別出 `isDemo` 恆為真，直接將整個 API 解析函式常數摺疊（Constant Folding）為單純回傳 `mode: "demo", baseUrl: ""`，**正式 API 網址在編譯階段被物理級抹除**。

---

### 4.2 建置 B：Production 正式環境模擬建置
- **輸入環境變數**：
  ```powershell
  $env:IS_PULL_REQUEST="false" # 模擬 Production 環境
  $env:VITE_DEMO_MODE="false"
  $env:VITE_API_URL="https://api.production-codetoknow-test.internal/api"
  ```
- **建置執行**：`npx vite build`（耗時 2.11s，Exit Code 0）
- **產物字串檢驗結果**：
  - 搜尋 `production-codetoknow-test`：**命中 1 處**（位於 `dist/assets/index-C-lBZNUt.js` 第 10 行）。
  - 編譯後核心代碼實錄：
    ```javascript
    function Gt(t){
      const a="https://api.production-codetoknow-test.internal/api".trim(),
            o=!a,
            i=a||"";
      return{mode:"production",baseUrl:i,isDemoMode:!1,isProduction:!0,isProductionApiMissing:o...}
    }
    ```
- **結論**：PR Guard 完全不啟動，正式環境變數處理邏輯 100% 保留，**Production 受到零影響**。

---

## 5. 測試套件全量執行與異常追查 (Full Test Suite Audit)

### 5.1 全專案 Vitest 測試執行數據
- **執行指令**：`cd frontend ; npx vitest run`
- **測試檔案總數**：46 檔（44 Passed, 2 Failed）
- **測試案例總數**：**451 項**
  - **通過 (Passed)**：**449 項**
  - **失敗 (Failed)**：**2 項**（維持既有已知項目，詳見 5.2）
  - **略過 / 待辦 (Skipped / Todo)**：**0 項**
- **統計數據差異說明**：
  - Batch 27 總數為 448 項（446 Passed, 2 Failed）。
  - 本批次總數為 451 項（449 Passed, 2 Failed）。
  - **變動原因**：本批次於 `production-api-safety.test.ts` 新增了 3 項針對 PR Guard 的單元測試，3 項測試全部通過，因此通過數恰好增加 3 項（446 $\rightarrow$ 449），總數增加 3 項（448 $\rightarrow$ 451）。

---

### 5.2 2 項既有失敗測試狀態覆核
全專案 2 項失敗維持原樣，嚴格未調降斷言、未刪除、未略過：
1. `tests/loading-screen.test.tsx:57`：WCAG AA 色彩對比度測試中的 CSS 變數正則比對差異（實測對比度 5.47:1 合規）。
2. `tests/sources-route-protection.test.tsx:150`：React 同步 `renderToStaticMarkup` SSR 渲染動態 `lazyWithRetry` 組件時的回退畫面限制。

---

### 5.3 Batch 28 情境模擬指令退出碼 1 追查分析
- **現象記錄**：在 Batch 28 執行情境矩陣模擬時，曾出現一次退出碼為 1 之紀錄。
- **根本原因**：
  - 檢視終端機記錄，該指令使用了 Unix shell 常見之 `||` 運算符（`node -e "..." 2>$null || node -e "..."`）。
  - Windows PowerShell 5.1 解析器無法辨識行末之 `||` 語法，回傳 `ParserError: The token '||' is not a valid statement separator in this version.`。
  - 此為 **Windows PowerShell 指令語法錯誤**，非 Node.js、Vite 或專案代碼執行異常。改以標準 PowerShell 單行指令執行後，退出碼即為正常之 `0`。

---

### 5.4 核心安全測試與型別檢查
- **核心安全 7 檔案測試**：
  `npx vitest run tests/production-api-safety.test.ts tests/practical-task-code-map.test.ts tests/account-storage-isolation.test.ts tests/api-integration-resilience.test.ts tests/error-boundary.test.tsx tests/student-class-join.test.ts tests/route-lazy-loading.test.tsx`
  - **結果**：7 個檔案、**65 項測試全數通過 (100% PASS)**，退出碼 `0`。
- **TypeScript 檢查**：
  `npx tsc --noEmit`
  - **結果**：**0 Errors，退出碼 `0`**。

---

## 6. 六大核心問題總結答覆

### 1. Preview 初次建置是否安全？
**答：絕對安全（100% Fail-Closed）。**  
透過 `vite.config.ts` PR Guard，凡 `IS_PULL_REQUEST === 'true'` 之建置，編譯器強制注入 `VITE_DEMO_MODE='true'` 且將 `VITE_API_URL` 抹為空字串，即使 Render 繼承正式 API 設定，亦絕不可能外洩至前端產物。

### 2. `IS_PULL_REQUEST` 是否可在建置階段使用？
**答：是。**  
已在真實 Vite 生產打包中實證，Node.js 建置容器可直接讀取 `process.env.IS_PULL_REQUEST`，並在編譯期驅動常數替換。

### 3. 是否需要最小程式碼修改？
**答：已在本批次完成最小修改。**  
僅修改 `frontend/vite.config.ts`（25 行完整配置）及更新 `frontend/tests/production-api-safety.test.ts`（新增 3 項測試），業務代碼維持 0 修改。

### 4. Production 是否完全不受影響？
**答：是。**  
已透過 A/B 兩組隔離建置充分證明，在 `IS_PULL_REQUEST=false` 下，PR Guard 完全不介入，正式環境變數與連線邏輯 100% 維持原樣。

### 5. Render Dashboard 尚待確認項目？
**答：** 由於代碼已具備系統級 Fail-Closed 防護，即使 Render Dashboard 誤開為 Automatic，初次建置亦不會外洩正式 API。但仍建議專案負責人在 Dashboard 確認 Production 環境變數健全度。

### 6. 下一批次建議？
**答：建議推進至 GitHub Pull Request 建立階段。**  
所有建置期防線、差異審查、測試追蹤均已封頂，已具備發起 `develop` $\rightarrow$ `main` PR 之完整充要條件。

---

## 7. 最終放行判定 (Final Verdict)

$$\mathbf{FINAL\ VERDICT:\ PASS\ —\ COMPILE-TIME\ PR\ GUARD\ VERIFIED\ —\ FULLY\ QUALIFIED\ FOR\ PR\ CREATION}$$

**判定總結**：
- **PR Preview 建置產物已證明 100% 不會包含 Production API URL**。
- **Production 模擬建置已證明完全維持原有行為，零破壞、零回歸**。
- **系統由「依賴人工 SOP 的條件放行」升級為「代碼級原生阻斷的完全放行」**。
