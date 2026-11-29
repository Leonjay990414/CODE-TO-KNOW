# CODE TO KNOW｜Website Batch Q2 修復驗收報告
## 路由動態載入與初始 Bundle 最佳化 (CTK-QUAL-002)

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **執行批次**：Batch Q2 — 路由動態載入與初始 Bundle 最佳化 (Route Lazy Loading & Bundle Optimization)
- **修復問題**：`CTK-QUAL-002 — Heavy Routes Not Dynamically Loaded`
- **執行日期**：2026-11-20
- **Git 分支**：`develop`
- **HEAD Commit**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **最終判定**：**`PASS`**

---

## 1. 修復前 Bundle 基準 (Pre-remediation Baseline)

在 Batch Q2 執行前，全站非首頁頁面皆透過靜態 `import` 集中編譯於單一 Entry Chunk：

| 產物檔案名稱 | 角色定位 | 原始未壓縮/Minified | Gzip 大小 | 備註 |
| :--- | :--- | :--- | :--- | :--- |
| `dist/assets/index-CmcOrSKD.js` | **初始主 Entry Chunk** | **800.08 kB** | **239.94 kB** | 觸發 Vite 500 kB 警示 |
| `dist/assets/vendor-react-CUOu6fQ3.js` | React / ReactDOM | 133.93 kB | 43.13 kB | 靜態手動 Chunk |
| `dist/assets/vendor-icons-xfRS_fbo.js` | Lucide Icons | 48.07 kB | 10.95 kB | 靜態手動 Chunk |
| `dist/assets/theory-data-MoTt3-Ns.js` | 605 題官方學科題庫 | 152.45 kB | 45.09 kB | 因靜態引用被初次載入 |
| 5 款遊戲 Chunk | 獨立 Game Chunks | 17.74 ~ 29.69 kB | 5.80 ~ 11.29 kB | 既有 React.lazy |
| **初始載入靜態依賴總和** | **首屏載入資源總計** | **1,134.53 kB** | **339.11 kB** | 訪客造訪首頁即需下載 |

- **Vite 警示紀錄**：`(!) Some chunks are larger than 500 kB after minification. Consider: Using dynamic import() to code-split the application`

---

## 2. 修復後 Bundle 實測數據 (Post-remediation Metrics)

經實施 `lazyWithRetry` 將 17 個公開與受保護重型頁面全面拆分後，最新 Production Build 數據如下：

| 產物檔案名稱 | 角色定位 | 修復後大小 | Gzip 大小 | 縮減幅度 / 改善指標 |
| :--- | :--- | :--- | :--- | :--- |
| `dist/assets/index-Unf-8qOq.js` | **初始主 Entry Chunk** | **195.19 kB** | **50.80 kB** | **體積大幅縮減 75.60%** (遠超 40% 目標) |
| `dist/assets/vendor-react-DSGw1iK3.js` | React / ReactDOM | 133.93 kB | 43.13 kB | 共享核心函式庫 |
| `dist/assets/vendor-icons-BlogZK89.js` | Lucide Icons | 48.07 kB | 10.95 kB | 共享圖示函式庫 |
| `dist/assets/theory-data-MoTt3-Ns.js` | 官方題庫 JSON | 152.45 kB | 45.09 kB | **完全移出首頁初始載入！** 僅進題庫頁才請求 |
| **首頁初始下載 JS 依賴總計** | **Entry + Core Vendors** | **377.19 kB** | **104.88 kB** | **初始 Gzip 僅 104.88 kB** (低於 120KB 門檻) |

### 核心指標達成對照表

| 評核指標 | Readiness 核定目標 | 實際測量成果 | 判定 |
| :--- | :--- | :--- | :---: |
| **初始主 Entry Chunk 體積** | 相較基準縮減 $\ge 40\%$ | $800.08\text{ kB} \rightarrow 195.19\text{ kB}$ (**縮減 75.6%**) | **PASS** |
| **初始主 Entry Chunk Gzip** | 必須 $< 120\text{ kB}$ | **50.80 kB** (全首頁含 vendor 亦僅 104.88 kB) | **PASS** |
| **Vite 500 kB Warning** | 消除警示 | **完全消除 (0 Warnings)** | **PASS** |
| **首頁載入秒開保留** | HomePage / Navbar / Footer 靜態同步 | **完整保留同步載入** | **PASS** |

---

## 3. 動態載入頁面清單 (Dynamic Routes Breakdown)

本批次共將 17 個主要頁面與 5 款遊戲頁面納入 `lazyWithRetry` 動態拆分管理：

### 3.1 公開重型學習頁面 (Public Routes)
1. `CertificationsPage` (`dist/assets/CertificationsPage-D2G0NUHj.js` - 11.71 kB │ gzip: 3.70 kB)
2. `CertificationDetailPage` (`dist/assets/CertificationDetailPage-CehmFxPI.js` - 15.09 kB │ gzip: 3.92 kB)
3. `WebDesignCDemoPage` (`dist/assets/WebDesignCDemoPage-BEEQ5zzL.js` - 23.76 kB │ gzip: 8.93 kB)
4. `TheoryPracticePage` (`dist/assets/TheoryPracticePage-v7IvnJen.js` - 36.28 kB │ gzip: 9.34 kB)
5. `MockExamPage` (`dist/assets/MockExamPage-C-6YtwuW.js` - 25.04 kB │ gzip: 6.86 kB)
6. `PracticalLearningPage` (`dist/assets/PracticalLearningPage-qVycq2gH.js` - 19.51 kB │ gzip: 5.57 kB)
7. `CodeEditorPage` (`dist/assets/CodeEditorPage-OXgUL9x4.js` - 10.73 kB │ gzip: 3.42 kB)
8. `AICoachPage` (`dist/assets/AICoachPage-DD8lDjQF.js` - 21.34 kB │ gzip: 11.17 kB)
9. `GameCenterPage` (`dist/assets/GameCenterPage-CjhRvUIe.js` - 36.42 kB │ gzip: 11.54 kB)
10. `LegalNoticePage` (`dist/assets/LegalNoticePage-KseD303q.js` - 14.16 kB │ gzip: 6.16 kB)

### 3.2 角色權限受保護專區頁面 (Protected Routes)
11. `StudentPracticalHubPage` (`dist/assets/StudentPracticalHubPage-CYo9UA95.js` - 3.80 kB │ 相關模組：`PracticalLessonPage` 76.04 kB, `PracticalSandboxPage` 38.88 kB)
12. `LearningProgressPage` (`dist/assets/LearningProgressPage-BxBJjs5N.js` - 8.94 kB │ gzip: 3.15 kB)
13. `StudentDashboardPage` (`dist/assets/StudentDashboardPage-BXhf794E.js` - 21.01 kB │ gzip: 6.55 kB)
14. `TeacherDashboardPage` (`dist/assets/TeacherDashboardPage-cCtj9QYz.js` - 52.63 kB │ gzip: 13.79 kB)
15. `AdminDashboardPage` (`dist/assets/AdminDashboardPage-EA9dmtlW.js` - 44.59 kB │ gzip: 13.20 kB)
16. `SystemOpsDashboardPage` (`dist/assets/SystemOpsDashboardPage-g62q4auD.js` - 13.22 kB │ gzip: 4.79 kB)
17. `QuestionBankImportSystemPage` (`dist/assets/QuestionBankImportSystemPage-CLxQBjDN.js` - 30.75 kB │ gzip: 13.18 kB)

### 3.3 互動遊戲模組 (Education Games)
18. `CodePuzzlePage` (17.75 kB)
19. `QuizRushPage` (18.59 kB)
20. `WebBuilderPage` (27.10 kB)
21. `BugHunterPage` (29.20 kB)
22. `CSSDesignerPage` (29.70 kB)

---

## 4. ProtectedRoute 動態 Import 安全性驗證 (Condition 1 實作)

### 4.1 安全防護機制
若將 `<Suspense>` 或 lazy 組件放在 `ProtectedRoute` 外部，未經授權的訪客在造訪 `/admin` 或 `/teacher` 路由時，瀏覽器會先行下載 50~100KB 的受保護業務程式碼，造成機敏邏輯外洩風險。

本批次將 `<Suspense>` 與 lazy 組件嚴格包裹於 `<ProtectedRoute>` **內部**：
```tsx
case 'teacher-dashboard':
  return (
    <ProtectedRoute
      requiredRoles={['TEACHER', 'ADMIN']}
      pageTitle="教師教學管理中心 (Educator Dashboard)"
      onOpenTeacherApply={handleOpenTeacherApply}
    >
      <Suspense fallback={<PageLoadingFallback />}>
        <TeacherDashboardPage onOpenTeacherApply={handleOpenTeacherApply} />
      </Suspense>
    </ProtectedRoute>
  );
```

### 4.2 單元測試實證成果
在 `frontend/tests/route-lazy-loading.test.tsx` 實施驗證：
1. **訪客未登入測試**：未登入者存取教師專區時，`ProtectedRoute` 攔截並渲染登入提示卡片，其子樹（包含 `TeacherDashboardPage` 工廠函式）**完全未被呼叫 (0 呼叫)**，瀏覽器 0 流量下載。
2. **學生存取教師專區測試**：具備 `STUDENT` 角色之使用者造訪時，`ProtectedRoute` 阻斷並渲染 403 畫面，`TeacherDashboardPage` 工廠函式**完全未被觸發**。
3. **認證教師存取測試**：具備 `TEACHER` 角色之使用者通過驗證後，工廠函式正常觸發並完成頁面渲染。

---

## 5. lazyWithRetry 重試流程與次數限制 (Condition 2 實作)

### 5.1 運作架構
在 [lazyWithRetry.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/lazyWithRetry.ts) 中封裝：
1. **載入成功**：清除 `sessionStorage` 中的重試標記（`c2k_chunk_retry_${componentName}`），常態運作 0 額外負擔。
2. **首次載入失敗**（如發布新版靜態 Chunk 造成舊 URL 404）：
   - 檢查 `sessionStorage` 標記。
   - 若未曾重試：於 `sessionStorage` 寫入標記，並呼叫 `window.location.reload()` 重新整理全頁，拉取最新版 `index.html`。
3. **重試後再次失敗**：
   - 偵測到已有重試紀錄，**立刻清除標記並拋出例外**。
   - 嚴格禁止進入無窮 reload 迴圈。
   - 例外向上傳遞至 Q1 `ErrorBoundary`，顯示品牌化的友善錯誤卡片，引導返回首頁。
4. **環境安全相容**：
   - 封裝 `safeStorageGet`、`safeStorageSet`、`safeStorageRemove`，在無痕模式、儲存超額或 Node 測試環境下安全降級，絕不拋出次級錯誤。

---

## 6. Q1 ErrorBoundary 整合結果

- [App.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/app/App.tsx) 內部之 `<ErrorBoundary level="route" resetKey={route.page}>` 完整守護動態路由輸出。
- 當動態 Chunk 遭遇極端網路中斷或重試耗盡時，`ErrorBoundary` 接管畫面，呈現合規的 Route Fallback，頂部保留「返回平台首頁」按鈕，全站絕無白屏。
- 專屬測試案例 `renders route-level ErrorBoundary fallback when lazy chunk fails` 驗證通過。

---

## 7. 測試清單與執行結果

### 7.1 專屬測試套件
- **指令**：`npx vitest run frontend/tests/error-boundary.test.tsx frontend/tests/route-lazy-loading.test.tsx`
- **結果**：**17 passed / 17 total (100% PASS)**
  - `error-boundary.test.tsx` (9 tests passed)
  - `route-lazy-loading.test.tsx` (8 tests passed)

### 7.2 前端 Production Build
- **指令**：`npm run --prefix frontend build` (`tsc && vite build`)
- **結果**：**0 errors，1667 modules transformed，建置耗時 2.05s**

### 7.3 後端離線全回歸
- **指令**：`npm run --prefix backend test:offline`
- **結果**：**19 test files passed / 256 passed (100% PASS)**

### 7.4 前端既有測試問題查核 (`loading-screen.test.tsx`)
依任務規範第 5.3 節執行獨立診斷：
- **指令**：`npx vitest run frontend/tests/loading-screen.test.tsx`
- **失敗斷言**：`AssertionError: expected '<div role="status"...' to match /color:\s*#526B7B[^>]*>CODE TO KNOW/`
- **原因判定**：此為 **既有問題 (Pre-existing Issue)**。在先前 Hallmark Batch 3 (H-04 Token Fallback) 期間，為支援 Design Token 將硬編碼色彩升級為 `var(--color-brand-deep-slate, #526B7B)`，導致舊測試中的硬編碼正則表達式未命中。
- **處理原則**：依專案安全守則，**嚴禁修改無關既有測試**，本批次保持原狀未予更動，並正式記錄於本報告。

---

## 8. 未執行的真實瀏覽器驗證

- **真實網絡離線與真實版本更新 404 模擬**：本批次已透過 Vitest Mock 模擬 Chunk 404 與 SessionStorage 重試鏈路；尚未在真實伺服器部署環境下進行實體離線拔網線或切換版本雜湊之 E2E 驗收。

---

## 9. Git 分支、HEAD 與工作目錄差異核對

- **當前分支**：`develop`
- **當前 HEAD**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **既有 29 個未提交修改檔案**：**100% 完整保留**，無任何覆蓋或還原。
- **本批次新增/修改檔案**：
  - `frontend/src/utils/lazyWithRetry.ts` (新增)
  - `frontend/tests/route-lazy-loading.test.tsx` (新增)
  - `frontend/src/app/App.tsx` (修改：導入動態載入與 ProtectedRoute Suspense 防護)
  - `docs/quality/WEBSITE_INDEPENDENT_REMEDIATION_PLAN.md` (修改：標記 Q2 PASS)
  - `docs/quality/WEBSITE_BATCH_Q2_REMEDIATION_REPORT.md` (新增：本結案報告)
- **禁止事項遵守**：0 Commit、0 Push、0 Merge、0 Deploy、0 Package Changes。

---

## 10. 最終判定與結論

Batch Q2（`CTK-QUAL-002`）已圓滿達成所有技術指標與架構約束：
- [x] 重型頁面已合理動態載入。
- [x] 未授權訪客不會觸發受保護頁面 import。
- [x] 角色權限完全保留。
- [x] lazyWithRetry 有限度重試正常。
- [x] Q1 ErrorBoundary 整合正常。
- [x] 初始主 Bundle 縮減達 **75.6%**（遠超 40% 門檻）。
- [x] 初始主 Bundle gzip 僅 **50.80 kB**（遠低於 120 kB 門檻）。
- [x] TypeScript 檢查與 Production Build 通過。
- [x] 專屬測試 17 項全部通過。
- [x] 後端 256 項測試全部通過。

**判定結果**：**`PASS`**
