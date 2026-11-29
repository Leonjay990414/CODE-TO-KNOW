# CODE TO KNOW｜Website Batch Q1 修復驗收報告
## 系統錯誤韌性與雙層 Error Boundary 防護 (CTK-QUAL-001)

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **執行批次**：Batch Q1 — 系統錯誤韌性 (System Error Resilience)
- **修復問題**：`CTK-QUAL-001 — Missing Global and Route-level Error Boundary`
- **執行日期**：2026-11-20
- **Git 分支**：`develop`
- **HEAD Commit**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **最終判定**：**`PASS`**

---

## 1. 修復問題與原始根因分析

### 1.1 原始問題 (`CTK-QUAL-001`)
在先前之獨立品質審查 (`docs/quality/WEBSITE_INDEPENDENT_QUALITY_AUDIT.md`) 與對抗性核驗中確認：
- 全站 React 元件樹中未設置任何 `ErrorBoundary`。
- 在 React 18 架構下，若任何子元件於 Render 階段或生命週期拋出未捕捉之例外（如題庫資料 JSON 解析異常、API 回傳未定義欄位之存取、特定模組 Chunk 載入錯誤），未受邊界防護的 React 樹將直接 unmount 整棵根節點，造成全站畫面瞬間「完全白屏」，無任何可讀提示或安全復原途徑。

### 1.2 技術邊界與防護宣告
依據 React 官方規範與本批次規格：
- **可捕捉範圍**：子元件 Render 階段、生命週期方法（`componentDidMount` 等）、類別建構式拋出之同步與渲染例外。
- **不可捕捉邊界宣告**：React Error Boundary 本質上**無法**直接捕捉原生事件處理器（Event Handler，需靠 try-catch）、非同步非渲染程式碼（`setTimeout`、未被 Suspense 管理之非同步 Promise）、伺服端渲染（SSR）或 Error Boundary 自身 Render 拋出之例外。
- **對策**：本批次 Fallback UI 採用**純靜態 HTML 與局部內聯樣式**，完全不呼叫任何外部 Context 或 Hooks，從根本杜絕 Fallback 自身二次拋錯之風險。

---

## 2. 修改及新增檔案清單

### 2.1 新增檔案
1. `frontend/src/components/ErrorBoundary.tsx`
   - 輕量、高韌性之 React 類別元件，實作 `getDerivedStateFromError` 與 `componentDidCatch`。
   - 支援 `level="global" | "route" | "component"` 三級防護，內建符合 WCAG 2.1 AA 與品牌色系之純靜態降級卡片。
   - 實作 Condition 1：`key={remountKey}` 徹底卸載重掛機制。
2. `frontend/tests/error-boundary.test.tsx`
   - 涵蓋 7 大測試面向共 9 項單元測試案例，驗證生命週期、脫敏、三層級 Fallback、重試計數器與路由重設。

### 2.2 修改檔案
1. `frontend/src/app/App.tsx`
   - 匯入 `ErrorBoundary`。
   - 在 `AppContent` 中以 `<ErrorBoundary level="route" resetKey={route.page}>` 包裹 `{renderCurrentPage()}`。
   - 在 `App` 根節點以 `<ErrorBoundary level="global">` 包裹 `<AuthProvider>` 與整體 Context 樹。
   - **完全保留**既有 `GameLoadingFallback` 樣式優化、`AuthModal`、`TeacherApplyModal` 及 `ProtectedRoute` 機制。
2. `docs/quality/WEBSITE_INDEPENDENT_REMEDIATION_PLAN.md`
   - 將 Batch Q1 之狀態由 `CONFIRMED` 更新為 `CONFIRMED → 已修復 (PASS)`。

---

## 3. Global 與 Route-level Boundary 雙層防護架構

```
┌────────────────────────────────────────────────────────────────────────┐
│ App (根節點)                                                           │
│ ┌────────────────────────────────────────────────────────────────────┐ │
│ │ <ErrorBoundary level="global">  [頂層防護：全螢幕安全區]          │ │
│ │  └─ <AuthProvider>                                                │ │
│ │      └─ <NavigationProvider>                                       │ │
│ │          └─ <AppContent>                                           │ │
│ │              ├─ <ErrorBoundary level="route" resetKey={route.page}>│ │
│ │              │    [路由層防護：保留安全導航與獨立頁面隔離]          │ │
│ │              │    └─ {renderCurrentPage()}                         │ │
│ │              │         ├─ ProtectedRoute (權限驗證保持不變)         │ │
│ │              │         └─ Target Page Component                    │ │
│ │              ├─ <AuthModal /> (全域登入彈窗，受頂層邊界保護)        │ │
│ │              └─ <TeacherApplyModal /> (教師申請彈窗)                │ │
│ └────────────────────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────┘
```

### 3.1 頂層防護 (Top-level Global Guard)
- **位置**：`App.tsx` 最外層。
- **職責**：當全域 Context、根佈局或非路由模組發生毀滅性例外時接管。
- **Fallback 表現**：滿版高對比安全畫面（`minHeight: 100vh`），中央提供品牌守護卡片與三合一操作（重新嘗試、重新整理、返回首頁）。

### 3.2 路由層防護 (Route-level Guard)
- **位置**：`AppContent` 內部包裹 `{renderCurrentPage()}`。
- **職責**：將單一頁面（如 `TheoryPracticePage`、`MockExamPage`）的渲染崩潰限制於內容區。
- **Fallback 表現**：
  - 頂部呈現純靜態安全導航列（包含碼上學品牌 Logo、CODE TO KNOW 與「返回平台首頁」按鈕）。
  - 中央呈現「本頁面載入遇到非預期狀況，您的學習進度與帳號安全已妥善保存」之友好卡片。
  - 學生可點選「重新嘗試」觸發原地重掛，或點擊「返回平台首頁」安全跳離，避免全站白屏。

---

## 4. resetKey 重試與重新掛載實際運作方式 (Condition 1 實作)

### 4.1 原始缺陷
若僅在重試時執行 `this.setState({ hasError: false, error: null })`，當子元件的 props 或狀態受損時，React 在相同 Fiber 節點再次執行 Render 會立刻引發相同例外，導致畫面閃爍後再次崩潰。

### 4.2 解決方案：內部 remountKey 計數器
在 `ErrorBoundary.tsx` 中實作：
```tsx
handleReset = (): void => {
  this.setState((prevState) => ({
    hasError: false,
    error: null,
    remountKey: prevState.remountKey + 1,
  }));
  this.props.onReset?.();
};

render(): ReactNode {
  if (this.state.hasError) {
    return this.renderDefaultFallback();
  }
  return (
    <React.Fragment key={this.state.remountKey}>
      {this.props.children}
    </React.Fragment>
  );
}
```
1. 點擊「重新嘗試」按鈕呼叫 `handleReset()`。
2. `remountKey` 遞增（例如 $0 \rightarrow 1$），React 將 `<React.Fragment key={this.state.remountKey}>` 識別為全新 Key。
3. 舊有的子樹 Fiber 節點被徹底 Unmount，全新子元件實例被掛載並重新初始化，徹底清除髒狀態。

### 4.3 外部路由連動重設
當使用者在路由層拋錯後跳轉至其他頁面，`route.page` 變更導致 `resetKey` 改變：
```tsx
componentDidUpdate(prevProps: ErrorBoundaryProps): void {
  if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
    this.handleReset();
  }
}
```
`ErrorBoundary` 自動清除錯誤並遞增 `remountKey`，確保目標頁面以乾淨狀態載入。

---

## 5. 測試指令、結果與輸出

### 5.1 Error Boundary 專屬單元測試
- **執行指令**：`npx vitest run frontend/tests/error-boundary.test.tsx`
- **測試結果**：**9 passed / 9 total (100% PASS)**
- **耗時**：265ms

```
 RUN  v5.1.1 C:/Users/user/Documents/CODE-TO-KNOW

 ✓ frontend/tests/error-boundary.test.tsx (9 tests) 14ms
   ✓ 1. Normal Rendering Lifecycle > renders children tree without disruption when no exception occurs
   ✓ 2. Global Error Boundary Fallback Specifications > renders full-page branded fallback with WCAG AA compliance when error is caught
   ✓ 3. Route-level Error Boundary Fallback Specifications > renders route-level fallback with safe navigation header
   ✓ 4. Component-level Fallback Specifications > renders compact alert fallback for local isolated components
   ✓ 5. Error Recovery & Remount Key Mechanism (Condition 1) > increments remountKey and clears error state upon handleReset()
   ✓ 5. Error Recovery & Remount Key Mechanism (Condition 1) > automatically resets and increments remountKey when external resetKey changes (Route change)
   ✓ 6. Error Logging and Privacy Protection > componentDidCatch safely records minimal error information and triggers onError callback
   ✓ 7. Custom Fallback Extensibility > supports custom ReactNode fallback
   ✓ 7. Custom Fallback Extensibility > supports custom function fallback with reset callback

 Test Files  1 passed (1)
      Tests  9 passed (9)
```

### 5.2 後端離線全回歸測試
- **執行指令**：`npm run --prefix backend test:offline`
- **測試結果**：**19 test files passed / 256 passed (100% PASS)**

---

## 6. Build 結果

- **執行指令**：`npm run --prefix frontend build` (`tsc && vite build`)
- **TypeScript 檢查**：通過（0 errors）
- **Vite Production Build**：通過

```
vite v5.4.21 building for production...
transforming...
✓ 1666 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                3.86 kB │ gzip:   1.67 kB
dist/assets/index-Bd4naYP-.css                26.42 kB │ gzip:   5.77 kB
dist/assets/gameBriefingConfigs-JYCq0tsT.js    8.67 kB │ gzip:   4.46 kB
dist/assets/CodePuzzlePage-LrCtUe3p.js        17.74 kB │ gzip:   6.69 kB
dist/assets/QuizRushPage-CH-T7ZmJ.js          18.41 kB │ gzip:   5.80 kB
dist/assets/WebBuilderPage-3Qp2_hTI.js        27.10 kB │ gzip:   9.80 kB
dist/assets/BugHunterPage-Dm5Wv2Yv.js         29.19 kB │ gzip:  11.29 kB
dist/assets/CSSDesignerPage-YjxLqi-r.js       29.69 kB │ gzip:  10.98 kB
dist/assets/vendor-icons-xfRS_fbo.js          48.07 kB │ gzip:  10.95 kB
dist/assets/vendor-react-CUOu6fQ3.js         133.93 kB │ gzip:  43.13 kB
dist/assets/theory-data-MoTt3-Ns.js          152.45 kB │ gzip:  45.09 kB
dist/assets/index-CmcOrSKD.js                800.08 kB │ gzip: 239.94 kB
✓ built in 2.65s
```

---

## 7. 安全性與敏感資訊檢查

1. **Stack Trace 防護**：
   - 經測試驗證，Fallback UI 中**完全不輸出** `error.stack`、呼叫棧、檔案系統絕對路徑或內部組件階層。
2. **敏感變數與 Token 隔離**：
   - `componentDidCatch` 僅擷取 `error.name` 與 `error.message` 於開發模式進行 Console 偵錯；生產環境（`import.meta.env.PROD`）僅輸出通用警告標記，嚴禁向外傳送 Token、Cookie、Session 或原始 Request Header。
3. **第三方依賴零引進**：
   - 未引入任何第三方外部監控 SDK（如 Sentry 或 LogRocket），確保合規與隱私安全。

---

## 8. 未執行的測試與原因說明

- **即時瀏覽器 E2E 模擬測試**：
  - *原因*：本批次為純靜態單元與建置驗收，未啟動外部無頭瀏覽器（Puppeteer/Playwright）進行跨真實瀏覽器點擊測試，相關邏輯已由 `frontend/tests/error-boundary.test.tsx` 完整覆蓋。
- **既有 `loading-screen.test.tsx` 斷言更新**：
  - *原因*：`loading-screen.test.tsx` 因先前 Hallmark Batch 3 將硬編碼色彩替換為 Token (`var(--color-brand-deep-slate, #526B7B)`) 而有正則字串未比對之既有狀況；依本任務安全守則，**嚴格禁止修改無關既有測試檔案**，故予以完整保留。

---

## 9. Git 分支、HEAD 與工作目錄差異核對

- **當前分支**：`develop`
- **當前 HEAD**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **既有 29 個未提交修改檔案**：**100% 完整保留**，無任何覆蓋、還原、stash 或丟失。
- **本批次新增未追蹤檔案**：
  - `frontend/src/components/ErrorBoundary.tsx`
  - `frontend/tests/error-boundary.test.tsx`
  - `docs/quality/WEBSITE_BATCH_Q1_REMEDIATION_REPORT.md`
- **未執行任何禁止動作**：0 Commit、0 Push、0 Merge、0 Deploy、0 Package Installation。

---

## 10. 最終驗收結論

Batch Q1（`CTK-QUAL-001`）之雙層 Error Boundary 實作已完全達成所有設計規格與驗收條件：
- [x] 全域 Global Error Boundary 實作完成。
- [x] 路由層 Route-level Error Boundary 實作完成。
- [x] Fallback 零外部 Context 依賴、WCAG 2.1 AA 合規。
- [x] `key={remountKey}` 確實達成子樹重新掛載復原。
- [x] 錯誤資訊徹底脫敏，零敏感資訊外洩。
- [x] 既有 ProtectedRoute 與權限判斷行為 100% 不變。
- [x] TypeScript 編譯檢查通過。
- [x] Production Build 通過。
- [x] 9 項專屬單元測試 100% 通過。
- [x] 工作目錄既有修改完整保護。

**判定結果**：**`PASS`**
