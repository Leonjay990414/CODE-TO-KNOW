# CODE TO KNOW｜每日工作紀錄與品質盤點日誌
## 日期：2026-11-20

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **當日焦點**：網站獨立品質審查與修復 (Website Independent Quality Remediation)
- **Git 分支**：`develop`
- **HEAD Commit**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **記錄性質**：本機工作盤點與進度保存（無程式碼異動、無 Commit/Push/Deploy、無資料庫變更）

---

## 一、正式開發進度與獨立品質進度雙軌紀錄

### 1.1 正式 20 波主線開發進度 (Strictly Preserved)
```
================================================================================
  OFFICIAL 20-WAVE DEVELOPMENT PROGRESS:  49.166860% (維持不變)
================================================================================
```
> **原則堅持**：獨立品質修復（Batch Q1～Q5）屬於既有品質技術債償還與邊界加固，**嚴格不灌水計入正式 20 波功能開發進度**。

### 1.2 獨立品質改善軌 (Independent Quality Track)
| 批次代碼 | 修復標的與問題編號 | 核定狀態 | 今日進度 | 備註 |
| :--- | :--- | :---: | :---: | :--- |
| **Batch Q1** | 全域與路由層 Error Boundary (`CTK-QUAL-001`) | `READY WITH CONDITIONS` | **`PASS`** | 雙層防護實裝，`remountKey` 卸載復原完成 |
| **Batch Q2** | 路由動態載入與 Bundle 最佳化 (`CTK-QUAL-002`) | `READY WITH CONDITIONS` | **`PASS`** | 主 Chunk 瘦身 75.6%，gzip 50.80 kB |
| **Batch Q3** | 表單語意與次要彈窗焦點鎖定 (`CTK-QUAL-003/004`) | `READY` | `PENDING` | 待明日接續執行 |
| **Batch Q4** | 題庫過濾效能評估與記憶化 (`CTK-QUAL-005`) | `READY` | `PENDING` | 選用優化，題庫資料 100% 保留 |
| **Batch Q5** | React Key 與動態清單穩定性 (`CTK-QUAL-007`) | `READY` | `PENDING` | 待後續排程執行 |
| **P08 保留** | 教室成員非同步競爭與單體拆分 (`CTK-QUAL-006/008`)| `DEFERRED TO P08` | `LOCKED` | 閘門維持 `NOT AUTHORIZED` |

---

## 二、今日完成項目與技術成果

### 2.1 Batch Q1：系統錯誤韌性 (CTK-QUAL-001) — PASS
1. **實裝雙層 Error Boundary**：
   - **全域頂層邊界**：在 `App.tsx` 外層包裹 `<ErrorBoundary level="global">`，涵蓋全域 Context 樹，杜絕白屏。
   - **路由層邊界**：在 `AppContent` 內部以 `<ErrorBoundary level="route" resetKey={route.page}>` 包裹動態路由，局部隔離單頁崩潰，頂部保留純靜態品牌安全導航列。
2. **卸載重掛機制 (Condition 1)**：
   - 實作內部 `remountKey` 計數器，重試時遞增做為 `<React.Fragment key={remountKey}>` 的唯一 Key，強制 React 銷毀受損實例並重新掛載全新實例。
3. **資訊脫敏與隱私安全**：
   - Fallback UI 採純靜態 HTML 與內聯樣式，零外部 Context 依賴；完全不暴露 Stack Trace、Token、Cookie 或檔案路徑。
4. **專屬單元測試**：
   - `frontend/tests/error-boundary.test.tsx` 9 項測試 100% 綠燈。

### 2.2 Batch Q2：路由動態載入與主 Bundle 最佳化 (CTK-QUAL-002) — PASS
1. **動態路由分割**：
   - 全站 17 個公開與受保護重型頁面及 5 款遊戲頁面全面轉換為動態載入。
   - `HomePage`、`Navbar`、`Footer`、`AuthModal` 保持同步靜態，首屏體驗不變。
2. **ProtectedRoute 權限載入保護 (Condition 1)**：
   - 受保護專區之 `<Suspense>` 與 lazy 組件嚴格放置於 `<ProtectedRoute>` 內部。
   - 單元測試實證：未登入者或權限不足之學生造訪教師/管理員專區時，`ProtectedRoute` 阻斷渲染，受保護頁面之動態 import 工廠函式**完全不被觸發（0 呼叫、0 流量下載）**。
3. **lazyWithRetry 彈性復原 (Condition 2)**：
   - 實作單次重整重試與 `sessionStorage` 標記保護，支援版本更新舊 Chunk 404 自動刷新，防範無窮 reload；重試耗盡後由 Q1 `ErrorBoundary` 接手。
4. **Bundle 實測對比成果**：
   - **初始主 Entry Chunk**：`800.08 kB` $\rightarrow$ **`195.19 kB`**（**體積縮減 75.60%**，遠超 $\ge 40\%$ 目標）。
   - **初始主 Entry Chunk Gzip**：`239.94 kB` $\rightarrow$ **`50.80 kB`**（遠低於 120 kB 目標）。
   - **首頁初始下載 JS 總量 (含 Vendor)**：未壓縮 `377.19 kB`，**Gzip 僅 `104.88 kB`**。
   - **Vite 500 kB Chunk Warning**：**完全消除 (0 Warnings)**。
   - 題庫 JSON（152 kB）完全移出首頁初始依賴。
5. **專屬單元測試**：
   - `frontend/tests/route-lazy-loading.test.tsx` 8 項測試 100% 綠燈。

---

## 三、文件盤點與完整性確認

確認下列文件皆存在且最新數據與狀態完全一致：

1. [WEBSITE_INDEPENDENT_QUALITY_AUDIT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/WEBSITE_INDEPENDENT_QUALITY_AUDIT.md)：原始 8 項獨立品質問題記錄。
2. [WEBSITE_INDEPENDENT_QUALITY_VERIFICATION.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/WEBSITE_INDEPENDENT_QUALITY_VERIFICATION.md)：8 項問題對抗性核驗與詞彙校正。
3. [WEBSITE_INDEPENDENT_REMEDIATION_PLAN.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/WEBSITE_INDEPENDENT_REMEDIATION_PLAN.md)：Q1～Q5 修復規格（Q1/Q2 已更新為 PASS）。
4. [WEBSITE_INDEPENDENT_REMEDIATION_READINESS.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/WEBSITE_INDEPENDENT_REMEDIATION_READINESS.md)：可行性與準備度審查核定條件。
5. [WEBSITE_BATCH_Q1_REMEDIATION_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/WEBSITE_BATCH_Q1_REMEDIATION_REPORT.md)：Batch Q1 正式驗收報告。
6. [WEBSITE_BATCH_Q2_REMEDIATION_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/WEBSITE_BATCH_Q2_REMEDIATION_REPORT.md)：Batch Q2 正式驗收報告。
7. [DAILY_WORK_LOG_2026-11-20.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/DAILY_WORK_LOG_2026-11-20.md)：本日工作總結與環境保存日誌。

---

## 四、測試與建置狀態彙整

- **Q1 & Q2 專屬單元測試**：
  - 指令：`npx vitest run frontend/tests/error-boundary.test.tsx frontend/tests/route-lazy-loading.test.tsx`
  - 結果：**17 passed / 17 total (100% 綠燈)**
- **前端 Production Build**：
  - 指令：`npm run --prefix frontend build` (`tsc && vite build`)
  - 結果：**0 errors，1667 modules transformed，產物建置通過，0 警告**
- **後端全離線測試**：
  - 指令：`npm run --prefix backend test:offline`
  - 結果：**19 test files passed / 256 passed (100% 綠燈)**

---

## 五、未完成事項與已知風險清單 (Transparent Log)

1. **既有測試字串斷言問題**：
   - `frontend/tests/loading-screen.test.tsx` 仍存在 1 項字串正則比對失敗。該失敗為先前 Hallmark Batch 3 將硬編碼顏色替換為 CSS 變數（`var(--color-brand-deep-slate, #526B7B)`）所產生的歷史問題。依專案安全守則，**嚴禁修改無關既有測試**，本輪維持原狀未動。
2. **完整前端測試套件覆蓋**：
   - 全前端現有 65 個測試檔中，64 個測試檔通過，僅受上述 1 項既有測試影響。
3. **缺乏真實瀏覽器離線與 404 E2E 實測**：
   - 目前以 Vitest 模組 Mock 驗證 `lazyWithRetry`；真實伺服器部署切換版本雜湊之實體離線測試尚未執行。
4. **P08 授權狀態鎖定**：
   - `W3B1_IMPLEMENTATION_APPROVAL_GATE.md` 維持 **`NOT AUTHORIZED`**，CTK-QUAL-006 與 CTK-QUAL-008 嚴格維持 **DEFERRED TO P08**。
5. **未進行 Git 遠端推送**：
   - 尚未執行 `git commit`、`git push`、`git merge` 或正式站部署。

---

## 六、Git 與工作目錄狀態

- **當前分支**：`develop`
- **當前 HEAD**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **工作目錄保護狀態**：
  - 既有 29 個未提交修改檔案 **100% 完整保留**，無任何覆蓋、還原、stash 或丟失。
  - 本日新增產物：
    - `frontend/src/components/ErrorBoundary.tsx`
    - `frontend/src/utils/lazyWithRetry.ts`
    - `frontend/tests/error-boundary.test.tsx`
    - `frontend/tests/route-lazy-loading.test.tsx`
    - `docs/quality/WEBSITE_BATCH_Q1_REMEDIATION_REPORT.md`
    - `docs/quality/WEBSITE_BATCH_Q2_REMEDIATION_REPORT.md`
    - `docs/quality/DAILY_WORK_LOG_2026-11-20.md`
  - 本日修改產物：
    - `frontend/src/app/App.tsx`
    - `docs/quality/WEBSITE_INDEPENDENT_REMEDIATION_PLAN.md`

---

## 七、明日接續規劃

- **預定執行項目**：**`Batch Q3｜表單語意與次要彈窗焦點鎖定 (CTK-QUAL-003, CTK-QUAL-004)`**
- **預期工作範圍**：
  1. 補齊 5 處已確認缺少無障礙名稱的表單欄位（`AdminDashboardPage` 搜尋、`AICoachPage` 輸入、`QuizRushPage` 下拉、`CodeEditorPage` 下拉、`TheoryPracticePage` 題庫下拉）。
  2. 抽離 `frontend/src/hooks/useFocusTrap.ts`，賦予次要彈窗（`FeedbackModal`、`NotificationCenterModal`、`StudentClassJoinModal`）Tab 鍵焦點循環與關閉後焦點歸還機制。
- **守則重申**：本輪工作已封存，靜待明日指示後啟動 Q3。
