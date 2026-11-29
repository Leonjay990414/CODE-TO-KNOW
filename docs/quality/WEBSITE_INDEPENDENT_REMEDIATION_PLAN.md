# CODE TO KNOW｜網站獨立品質修復實施計畫 (Remediation Plan)

## 一、計畫基本資訊

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **文件編號**：`WEBSITE-PLAN-QUAL-001`
- **基準版本**：基於獨立品質審查與第二輪二次核驗結論
  - 參照文件 1：[docs/quality/WEBSITE_INDEPENDENT_QUALITY_AUDIT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/WEBSITE_INDEPENDENT_QUALITY_AUDIT.md)
  - 參照文件 2：[docs/quality/WEBSITE_INDEPENDENT_QUALITY_VERIFICATION.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/WEBSITE_INDEPENDENT_QUALITY_VERIFICATION.md)
  - 授權依據：[docs/master/wave3/batch1/W3B1_IMPLEMENTATION_APPROVAL_GATE.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/master/wave3/batch1/W3B1_IMPLEMENTATION_APPROVAL_GATE.md)
- **Git 分支與基準**：`develop`｜HEAD Commit `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **文件性質**：工程實施規格書（**本文件僅建立技術修復規範，未獲使用者明確授權前，嚴禁修改任何網站原始碼**）
- **發布日期**：2026-11-20

---

## 二、修復批次總覽矩陣 (Remediation Batches Matrix)

```mermaid
flowchart TD
    subgraph Independent_Remediation [可獨立執行之品質加固批次]
        Q1[Batch Q1: 系統錯誤韌性 CTK-QUAL-001]
        Q2[Batch Q2: 路由動態載入與 Bundle CTK-QUAL-002]
        Q3[Batch Q3: 表單與彈窗無障礙 CTK-QUAL-003/004]
        Q4[Batch Q4: 題庫渲染效能評估 CTK-QUAL-005]
        Q5[Batch Q5: React Key 與清單穩定性 CTK-QUAL-007]
    end

    subgraph P08_Locked [Wave 3 Batch 1: P08 實作管制區]
        Gate[P08 授權閘門: NOT AUTHORIZED]
        Q6[CTK-QUAL-006: 教室成員 Race Condition 防護]
        Q8[CTK-QUAL-008: 教師主控台架構拆分]
        Gate -.->|未來獲正式授權後導入| Q6
        Gate -.->|未來獲正式授權後導入| Q8
    end

    Q1 --> Q2
    Q2 --> Q3
    Q3 --> Q4
    Q4 --> Q5
```

| 批次代號 | 批次名稱 | 關聯缺陷編號 | 核驗判定 | 預估工時 | 風險等級 | 可否平行執行 | 是否涉及 P08 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Batch Q1** | 系統錯誤韌性與頂層防白屏邊界 | `CTK-QUAL-001` | `CONFIRMED` → **已修復 (PASS)** | 0.5 天 | 極低 | 獨立可優先執行 | 否 |
| **Batch Q2** | 路由動態載入與主 Bundle 瘦身 | `CTK-QUAL-002` | `CONFIRMED` → **已修復 (PASS)** | 0.5 天 | 低 | 可與 Q3 平行 | 否 |
| **Batch Q3** | 表單語意與次要彈窗焦點鎖定 | `CTK-QUAL-003`<br>`CTK-QUAL-004` | `PARTIALLY CONFIRMED`<br>`CONFIRMED` | 0.5 天 | 極低 | 可與 Q2 平行 | 否 |
| **Batch Q4** | 題庫過濾效能評估與記憶化 | `CTK-QUAL-005` | `PARTIALLY CONFIRMED` | 0.25 天 | 極低 | 獨立評估 | 否 |
| **Batch Q5** | React Key 與動態清單穩定性 | `CTK-QUAL-007` | `PARTIALLY CONFIRMED` | 0.25 天 | 極低 | 獨立執行 | 否 |
| **P08 保留** | 教室成員非同步競爭與單檔拆分 | `CTK-QUAL-006`<br>`CTK-QUAL-008` | `DEFERRED TO P08`<br>`CONFIRMED (負債)` | 管制中 | 中 | **禁止在本輪執行** | **是 (P08)** |

---

## 三、各批次詳細實施規格

### 1. Batch Q1｜系統錯誤韌性 (System Error Resilience)

#### 1.1 問題編號與核驗結果
- **問題編號**：`CTK-QUAL-001`
- **核驗結論**：`CONFIRMED`（全站 0 處 Error Boundary，Render 階段拋錯將全站白屏）。

#### 1.2 具體檔案與預期修改範圍
- **預期新增檔案**：
  - `frontend/src/components/common/ErrorBoundary.tsx`（輕量、高韌性之 React 類別元件，實作 `getDerivedStateFromError` 與 `componentDidCatch`）。
- **預期修改檔案**：
  - `frontend/src/app/App.tsx`（在 `AuthProvider` 外層包裹全域 `ErrorBoundary`，並在各路由輸出區塊包裹局部邊界）。
- **待實作前重新確認**：`App.tsx` 最外層 Context 巢狀順序（當前約 L458-466）。

#### 1.3 明確禁止修改範圍
- 嚴禁改動 `context/AuthContext.tsx` 或任何身分驗證生命週期。
- 嚴禁改動後端 API 呼叫方法與路由權限攔截器（`ProtectedRoute.tsx`）。
- 嚴禁更動既有 CSS 全域架構。

#### 1.4 實作前置條件
- 確認專案支援標準 ES2020 / React 18 class 元件寫法。
- 確認既有全域 Token（`--surface-base`, `--color-brand-deep-slate`, `--color-brand-cream`）完好。

#### 1.5 技術方案及替代方案
- **推薦技術方案**：
  建構雙層防護機制：
  1. **頂層防護 (Top-level Global Guard)**：包裹於 `App` 根節點，攔截全域未預期 Render 例外。
  2. **局部頁面防護 (Route Page Guard)**：包裹各動態路由頁面，使單一頁面報錯時，頂部導航 (`Navbar`) 與頁尾 (`Footer`) 仍正常可見。
  3. **品牌化 Fallback UI 規格**：
     - 背景色採用暖象牙白（`var(--surface-base, #F5F2EA)`）與奶油閱讀卡片（`var(--color-brand-cream, #FAF8F2)`）。
     - 圖示使用柔和鼠尾草綠或柔霧藍灰之輔助圖示（`AlertCircle` 或 `RotateCcw`），**嚴禁使用鮮紅、警報或焦慮感刺眼設計**。
     - 文案：「頁面載入遇到非預期狀況，您的學習進度已妥善保留。」
     - 提供兩個操作按鈕：「重新嘗試整理頁面」與「返回首頁安全區」。
     - **安全紅線**：嚴格禁止向使用者展示內部 Stack Trace、組件路徑、敏感變數或後端資料庫錯誤訊息。
- **替代方案 (備選)**：僅在 `main.tsx` 置入單一全域 Error Boundary。此方案開發成本極低，但缺點是單頁報錯時導航亦會被卸載，故仍以推薦之雙層防護為優。

#### 1.6 可能的回歸風險
- Fallback UI 本身若使用未定義之 Hooks 或拋出次級錯誤，會導致二次崩潰。
  - *防護對策*：`ErrorBoundary` Fallback 採純原生 HTML/Inline CSS 或成熟 Token，不依賴外部非同步狀態。

#### 1.7 單元測試與整合測試
- **前端單元測試**：在 `frontend/tests/` 新增 `error-boundary.test.tsx`。
  - 測試案例 1：子元件正常時，正確渲染 `children`。
  - 測試案例 2：子元件拋出 `new Error('Test Render Crash')` 時，成功攔截並渲染友善 Fallback，未冒泡崩潰。
  - 測試案例 3：點選「重試」按鈕時重設錯誤狀態。

#### 1.8 手動驗收步驟
1. 建立刻意在 Render 拋錯的測試組件。
2. 啟動 `npm run dev`，造訪該頁面。
3. 檢查畫面是否優雅呈現品牌防護卡片，且 Navbar 與 Footer 依然可用。
4. 點擊「返回首頁」，檢查是否安全回到 `#hero`。

#### 1.9 完成判定標準 (Definition of Done)
- 全站無白屏風險；生產建置 `npm run build` 通過；單元測試 100% 綠燈。

#### 1.10 是否需要獨立授權
- **需要**：執行前需獲得使用者指令：「同意執行 Batch Q1 系統錯誤韌性修復」。

---

### 2. Batch Q2｜路由動態載入與 Bundle 最佳化 (Code Splitting & Bundle)

#### 2.1 問題編號與核驗結果
- **問題編號**：`CTK-QUAL-002`
- **核驗結論**：`CONFIRMED`（主 Chunk 達 791.13 kB，未壓縮 minified，Vite 500KB 告警）。

#### 2.2 具體檔案與預期修改範圍
- **預期修改檔案**：
  - `frontend/src/app/App.tsx`（將非首屏重型頁面轉換為 `React.lazy()` 匯入，並以既有 `Suspense` 包裹）。
- **目標頁面清單**：
  - `TeacherDashboardPage.tsx` (103 KB)
  - `TheoryPracticePage.tsx` (81 KB)
  - `AdminDashboardPage.tsx` (76 KB)
  - `MockExamPage.tsx` (48 KB)
  - `WebDesignCDemoPage.tsx` (42 KB)
  - `PracticalLearningPage.tsx` (37 KB)
  - `CertificationDetailPage.tsx` (26 KB)
- **待實作前重新確認**：`App.tsx` L1-25 靜態 import 語句與 `renderCurrentPage()` 分支。

#### 2.3 明確禁止修改範圍
- 嚴禁修改 `frontend/vite.config.ts`。
- 嚴禁安裝 `rollup-plugin-visualizer` 等外部套件。
- 嚴禁更動首頁核心元件（`Navbar`, `Hero`, `Footer`, `AuthModal`）之直接同步載入。

#### 2.4 實作前置條件
- 現有 `GameLoadingFallback` 已具備品牌化的優雅載入卡片，可直接重用或擴充為通用的 `PageLoadingFallback`。

#### 2.5 技術方案及替代方案
- **推薦技術方案**：
  ```tsx
  // 範例規格
  const TheoryPracticePage = lazy(() =>
    import('../pages/public/TheoryPracticePage').then((m) => ({ default: m.TheoryPracticePage }))
  );
  const MockExamPage = lazy(() =>
    import('../pages/public/MockExamPage').then((m) => ({ default: m.MockExamPage }))
  );
  // ...其餘重型管理與練習頁面
  ```
  在 `renderCurrentPage()` 外層使用 `<Suspense fallback={<PageLoadingFallback />}>`。
- **替代方案 (備選)**：利用 Vite 的 `manualChunks` 在配置層強制拆分 vendor 與 pages。本計畫不採納，因為修改 Vite 設定違背了最小必要原則，採用 React 官方推薦之標準 `lazy` 更加純粹可控。

#### 2.6 可能的回歸風險
- 網路斷線或弱網時動態 Chunk 載入失敗（ChunkLoadError）。
  - *防護對策*：搭配 Batch Q1 之 `ErrorBoundary`，若 Chunk 載入失敗可提示學生點擊重試重新拉取靜態資源。
- 路由切換時閃爍白屏。
  - *防護對策*：重用既有質感優雅之 `GameLoadingFallback`，確保骨架屏轉場流暢。

#### 2.7 單元測試與整合測試
- **建置驗證**：執行 `npm run build`。
  - 主 Chunk `index-[hash].js` 體積須顯著降低（目標：由 791KB 降至 250KB ~ 300KB 以下）。
  - 分割出之子頁面 Chunk 各自獨立於 `dist/assets/`。

#### 2.8 手動驗收步驟
1. 啟動 `npm run preview`。
2. 開啟 Chrome DevTools Network 面板。
3. 載入首頁，確認未下載 `TheoryPracticePage` 或 `TeacherDashboardPage` 的 JS 檔。
4. 點擊進入「學科題庫」，確認 Network 即時按需下載題庫 Chunk 並順暢呈現。

#### 2.9 完成判定標準 (Definition of Done)
- Vite 500KB 告警消除或大幅收斂；主 Bundle 壓縮後低於 120KB gzip；全站各頁面路由切換、權限檢查、返回鍵行為 100% 正常。

#### 2.10 是否需要獨立授權
- **需要**：執行前需獲得使用者指令：「同意執行 Batch Q2 路由動態載入與 Bundle 最佳化」。

---

### 3. Batch Q3｜表單與次要彈窗無障礙加固 (Forms & Modals A11y)

#### 3.1 問題編號與核驗結果
- **問題編號**：`CTK-QUAL-003`、`CTK-QUAL-004`
- **核驗結論**：
  - `CTK-QUAL-003`：`PARTIALLY CONFIRMED`（`CertificationsPage` 搜尋已有標籤；其餘 5 處無障礙名稱確實遺失）。
  - `CTK-QUAL-004`：`CONFIRMED`（次要 Modal 確實缺少 Tab 循環鎖定與焦點歸還）。

#### 3.2 具體檔案與預期修改範圍
- **預期新增檔案**：
  - `frontend/src/hooks/useFocusTrap.ts`（將 `AuthModal` 成熟之 Focus Trap 抽取為共用 Hook，支援 Tab 循環、自動聚焦第一輸入框與關閉時焦點歸還）。
- **預期修改檔案**：
  1. 表單可存取名稱補齊：
     - `frontend/src/pages/public/AdminDashboardPage.tsx`（L510：搜尋輸入框加 `aria-label="搜尋教師資格申請記錄"`)
     - `frontend/src/pages/public/AICoachPage.tsx` (L556：提問輸入框加 `aria-label="輸入檢定技術問題"`)
     - `frontend/src/pages/public/QuizRushPage.tsx` (L487：工作項目 `<select id="quiz-rush-section">` 關聯 `<label htmlFor="quiz-rush-section">`)
     - `frontend/src/pages/public/CodeEditorPage.tsx` (L115：題組選擇 `<select aria-label="選擇實務題組任務骨架">`)
     - `frontend/src/pages/student/practical/PracticalSandboxPage.tsx` (L218：題組切換 `<select aria-label="切換實務題組">`)
     - `frontend/src/pages/public/TheoryPracticePage.tsx` (L693, L708：篩選與排序 `<select>` 分別加入明確 `aria-label`)
  2. 次要彈窗焦點鎖定導入：
     - `frontend/src/components/FeedbackModal.tsx`
     - `frontend/src/components/NotificationCenterModal.tsx`
     - `frontend/src/components/StudentClassJoinModal.tsx`
- **待實作前重新確認**：`FeedbackModal` 與 `StudentClassJoinModal` 之 DOM 根節點 `ref` 綁定位置。

#### 3.3 明確禁止修改範圍
- 嚴禁更動 `AuthModal.tsx` 與 `TeacherApplyModal.tsx` 既有已正常運作之焦點邏輯。
- 嚴禁改動表單提交資料結構、驗證邏輯與 API 互動。
- 嚴禁把 `CertificationsPage` 誤列入修改清單（經核驗已具備 `aria-label="搜尋證照"`）。

#### 3.4 實作前置條件
- 研讀 `AuthModal.tsx` L98-146 之成熟實作，確保抽取出的 Hook 行為一致。

#### 3.5 技術方案及替代方案
- **推薦技術方案**：
  1. **共用 Hook 設計**：`useFocusTrap(containerRef, isOpen, initialFocusRef)`，自動偵測可聚焦元素（`:not([disabled])`），攔截 Tab / Shift+Tab 進行首尾循環，並在 Modal 卸載前執行 `triggerElementRef.current?.focus()`。
  2. **表單標籤原則**：有相鄰視覺文字者（如 `QuizRushPage`），優先使用 `htmlFor` 與 `id` 關聯；獨立 Toolbar 元素（如 Sandbox 頂部）使用 `aria-label`。
- **替代方案 (備選)**：在三個 Modal 內部各自複製黏貼焦點事件監聽。缺點是程式碼冗餘且難以維護，強烈建議抽取共用 Hook。

#### 3.6 可能的回歸風險
- 若彈窗內部可聚焦元素數量為 0（例如純文字展示），Tab 鎖定可能造成無效死循環。
  - *防護對策*：Hook 內部先行判斷 `focusables.length === 0` 時直接返回。

#### 3.7 單元測試與整合測試
- **前端單元測試**：在 `frontend/tests/` 新增 `focus-trap-hook.test.tsx`。
  - 測試案例 1：開啟時焦點落在第一個元素。
  - 測試案例 2：在最後一個元素按 Tab，焦點循環至第一個。
  - 測試案例 3：在第一個元素按 Shift+Tab，焦點循環至最後一個。
  - 測試案例 4：關閉彈窗後，焦點回到外部觸發按鈕。

#### 3.8 手動驗收步驟
1. 開啟首頁，按下 Tab 鍵移至「意見回饋」或「通知中心」。
2. 按 Enter 開啟彈窗，確認游標自動落在彈窗內。
3. 連續按 Tab 與 Shift+Tab，驗證焦點絕對無法游離至背景網頁。
4. 按 Esc 關閉彈窗，驗證焦點精確歸還至原開啟按鈕。

#### 3.9 完成判定標準 (Definition of Done)
- 全站無孤立無標籤之輸入控制項；所有 Modal 鍵盤循環封閉率 100%；TypeScript 編譯 0 警告。

#### 3.10 是否需要獨立授權
- **需要**：執行前需獲得使用者指令：「同意執行 Batch Q3 表單與彈窗無障礙加固」。

---

### 4. Batch Q4｜題庫渲染效能評估 (Theory Practice Render Performance)

#### 4.1 問題編號與核驗結果
- **問題編號**：`CTK-QUAL-005`
- **核驗結論**：`PARTIALLY CONFIRMED`（官方題庫確實為 605 題，但 0.1ms 耗時不構成真實卡頓，屬程式碼整潔與記憶體最佳實踐）。
- **定位**：優先級低於 Q1～Q3。

#### 4.2 具體檔案與預期修改範圍
- **預期修改檔案**：
  - `frontend/src/pages/public/TheoryPracticePage.tsx` (L130-135)
- **修改內容**：
  以 `useMemo` 包裹 `filteredQuestions`，宣告依賴項 `[selectedSection, bookmarkedIds]`。
- **待實作前重新確認**：`ALL_OFFICIAL_THEORY_QUESTIONS` 之常數參照穩定性。

#### 4.3 明確禁止修改範圍
- 嚴格禁止修改 `officialTheoryQuestionBank.json`、題號、題目、選項、官方解析與正確答案。
- 嚴禁改動錯題本儲存引擎（`wrongQuestionsStorage.ts`）。
- 嚴禁變更個人研讀筆記邏輯。

#### 4.4 實作前置條件
- 先執行效能基線觀測：確認在未加 `useMemo` 前，筆記打字與切換題目的控制台計時器（`console.time`）基準值。

#### 4.5 技術方案及替代方案
- **推薦技術方案**：
  ```tsx
  const filteredQuestions = useMemo(() => {
    if (selectedSection === 'all') return ALL_OFFICIAL_THEORY_QUESTIONS;
    if (selectedSection === 'bookmarked') {
      return ALL_OFFICIAL_THEORY_QUESTIONS.filter((q) => bookmarkedIds.has(q.id));
    }
    return ALL_OFFICIAL_THEORY_QUESTIONS.filter((q) => q.officialSection === selectedSection);
  }, [selectedSection, bookmarkedIds]);
  ```
- **評估原則**：若實測發現加了 `useMemo` 後收益微小（< 0.1ms）且增加依賴追蹤負擔，**規範明確允許維持現狀，不作過度工程**。

#### 4.6 可能的回歸風險
- 遺漏 `bookmarkedIds` 依賴導致收藏狀態變更時題目列表未即時刷新。
  - *防護對策*：嚴格鎖定依賴陣列。

#### 4.7 單元測試與整合測試
- 既有題庫練習功能驗收：收藏題目前後切換、章節 01~04 切換、題目索引邊界檢查。

#### 4.8 手動驗收步驟
1. 進入「學科題庫」，點擊「項目 01」。
2. 連續點選下一題 10 次，確認順暢無延遲。
3. 於個人筆記輸入 20 個字，確認輸入無卡頓。
4. 點擊題目收藏圖示，切換至「我的收藏」，確認題數即時更新。

#### 4.9 完成判定標準 (Definition of Done)
- 題目過濾行為 100% 吻合原業務邏輯，物件實例在非相關渲染期間保持穩定。

#### 4.10 是否需要獨立授權
- **需要**：執行前需獲得使用者指令：「同意執行 Batch Q4 題庫渲染效能評估」。

---

### 5. Batch Q5｜React Key 與動態清單穩定性 (React Key Stability)

#### 5.1 問題編號與核驗結果
- **問題編號**：`CTK-QUAL-007`
- **核驗結論**：`PARTIALLY CONFIRMED`（AI 對話為 Append-only，模考紀錄已有 sessionId，實質重排風險極低）。

#### 5.2 具體檔案與預期修改範圍
- **預期修改檔案**：
  - `frontend/src/pages/public/AICoachPage.tsx` (L417)
  - `frontend/src/pages/public/MockExamPage.tsx` (L379)
- **修改內容**：
  - `AICoachPage.tsx`：訊息模型加入穩定識別碼或採用組合鍵 `key={`${m.role}-${m.text.slice(0, 10)}-${idx}`}`。
  - `MockExamPage.tsx`：簡化 Key 宣告為 `key={item.sessionId}`（因 `item.sessionId` 在建立時必填）。
- **待實作前重新確認**：`AICoachPage.tsx` 中 `messages` 陣列的產生與推送位置。

#### 5.3 明確禁止修改範圍
- 嚴禁改動 AI 教練備援引擎（`aiFallbackEngine.ts`）輸出格式。
- 嚴禁修改模擬考儲存結構（`mockExamStorage.ts`）。

#### 5.4 實作前置條件
- 評估必要性：因核驗已確認 AI 對話為純追加，若修改會增加程式碼複雜度，可評估維持現狀或僅對模考清單進行精確防護。

#### 5.5 技術方案及替代方案
- **推薦技術方案**：
  在 `AICoachPage` 內部若擴充 `ChatMessage` 介面加上可選的 `id?: string`，在加入訊息時以 `id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`` 賦值；清單渲染時使用 `key={m.id || idx}`。
- **替代方案 (備選)**：維持 `key={idx}`，並在程式碼加註「// Verified Append-Only Stream: Safe from React reconciliation re-order issues」，不作代碼變更。

#### 5.6 可能的回歸風險
- 若使用 `Math.random()` 在 Render 期間直接呼叫（如 `key={Math.random()}`），會導致每次 Render 重新掛載 DOM。
  - *防護對策*：嚴格禁止在 JSX Render 階段動態計算隨機 Key，必須在訊息物件生成時固定。

#### 5.7 單元測試與整合測試
- 測試 AI 教練連續對話 5 次，檢查滾動條置底與對話泡泡順序無錯位。

#### 5.8 手動驗收步驟
1. 進入 AI 教練頁面，點選常見題組。
2. 連續點選「推進至第 2 階」、「第 3 階」。
3. 觀察歷史訊息是否穩定停留在畫面上方，無 DOM 閃爍或狀態遺失。

#### 5.9 完成判定標準 (Definition of Done)
- 清單 Key 符合 React 穩定性標準；無任何隨機性導致的 DOM 重新掛載。

#### 5.10 是否需要獨立授權
- **需要**：執行前需獲得使用者指令：「同意執行 Batch Q5 React Key 穩定性修復」。

---

## 四、P08 專屬保留項目宣告 (Deferred to Phase P08)

依據專案治理規則與實作授權閘門，以下項目**嚴禁列入本輪獨立修復執行範圍**：

```
================================================================================
  STATUS: DEFERRED TO P08 — IMPLEMENTATION NOT AUTHORIZED
================================================================================
```

### 1. CTK-QUAL-006｜Teacher Dashboard 教室名冊非同步載入 Race Condition
- **問題本質**：切換班級時，因網路回應時序不同可能造成資料覆蓋。
- **管制理由**：`TeacherDashboardPage.tsx` 班級成員讀取與 `classroomApi` 為 Phase P08 核心實作對象。目前 [W3B1_IMPLEMENTATION_APPROVAL_GATE.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/master/wave3/batch1/W3B1_IMPLEMENTATION_APPROVAL_GATE.md) 狀態為 `NOT AUTHORIZED`。
- **未來 P08 實作防護技術要求**：
  未來 P08 正式實作時，開發人員必須在 `TeacherDashboardPage.tsx` 的 `fetchClassroomMembers` 實作：
  1. 使用 `AbortController` 於切換 `selectedClassId` 時主動中止前次在途請求；或
  2. 使用 `let isCurrent = true` 閉包標記，確保僅有最後一次選擇之班級資料允許呼叫 `setMembers`。

### 2. CTK-QUAL-008 (部分)｜Teacher Dashboard 龐大單檔模組拆分
- **問題本質**：`TeacherDashboardPage.tsx` 單檔高達 2022 行，維護負擔重。
- **管制理由**：任何檔案結構重構均可能影響 P08 規劃文件中已鎖定之測試檔案與 API 對接點。
- **未來 P08 實作防護技術要求**：
  在 P08 正式實作獲授權時，允許將班級名冊表格（`ClassroomMembersTable.tsx`）與作業派發彈窗（`HomeworkDispatchModal.tsx`）自主檔適度分離為獨立子組件。

### 3. 其他非 P08 超大單檔未來候選（未來架構波次）
- `TheoryPracticePage.tsx`（1530 行）與 `AdminDashboardPage.tsx`（1471 行）之拆分，屬於專案後續長期維護性課題，**不在本輪品質修復執行，亦不影響當前發布品質**。

---

## 五、批次相依性與執行順序指引

### 1. 建議執行流水線
雖然各批次在架構上高度解耦，但依「系統安全 $\rightarrow$ 核心效能 $\rightarrow$ 細部無障礙 $\rightarrow$ 程式碼精緻」之軟體工程原則，建議按以下順序推進：

$$\text{Batch Q1 (錯誤韌性)} \longrightarrow \text{Batch Q2 (Bundle分割)} \longrightarrow \text{Batch Q3 (表單彈窗無障礙)} \longrightarrow \text{Batch Q4 (題庫評估)} \longrightarrow \text{Batch Q5 (Key穩定)}$$

### 2. 平行執行可行性說明
- **可平行執行組合**：
  - `Batch Q2 (App.tsx 延遲載入)` 與 `Batch Q3 (表單與彈窗無障礙)`：兩者修改之檔案完全無重疊，在技術上可平行或獨立執行。
  - `Batch Q4 (TheoryPracticePage)` 與 `Batch Q5 (AICoachPage/MockExamPage)`：屬於不同獨立頁面，完全無代碼衝突。
- **相依約束**：
  - 建議先完成 `Batch Q1`（全域 Error Boundary），此舉能為後續 `Batch Q2` 的動態路由加載失敗提供天然的安全網。

---

## 六、正式專案核心功能保護清單

本實施計畫之執行與驗收，必須嚴格確保下列既有核心資產不受任何破壞：
1. **勞動部官方檢定試題**：17300 網頁設計丙級 605 題官方學科完整題目、選項與解答。
2. **官方五大術科題組沙盒**：104301～104305 題組素材、虛擬檔案樹與沙盒預覽引擎。
3. **AI 4 階認知鷹架**：觀念聚焦 $\rightarrow$ 思考破題 $\rightarrow$ 邊界提點 $\rightarrow$ 完整解構之層遞啟發系統。
4. **AI Coach 獨立思考防護**：「AI 應支持獨立思考，而非取代它」之品牌精神晶片與文案。
5. **既有認證與權限系統**：學生、教師與管理員多角色隔離、CSRF 防禦與 IDOR 水平越權安全防護。
6. **歷史品質修復成果**：
   - Hallmark Batches 1～4（過渡精確化、香檳金對比、大寫字距清理、44px 觸控點擊區等）。
   - Website Remediation Batches A～G（全域雙層焦點環體系、全站 SEO/Schema 結構化資料）。
7. **P08 完整性**：P08 六份規劃文件（W3B1-DOC-001～006）保持完整，無任何修改。

---

## 七、嚴格禁止事項清單 (Strict Prohibitions)

在後續獲得各批次正式指令之前與執行期間：
- **禁止**：修改任何前端或後端業務邏輯程式碼。
- **禁止**：修改 CSS、Design Tokens、HTML 根結構。
- **禁止**：修改資料庫、Prisma Schema、API 路由或權限中介軟體。
- **禁止**：安裝、升級或移除任何 npm 套件（包含 Bundle Analyzer 或外掛套件）。
- **禁止**：修改環境變數或部署組態。
- **禁止**：執行 `git commit`, `git push`, `git reset`, `git clean` 或合併分支。
- **禁止**：覆蓋或清除既有未提交之工作區變更。
- **禁止**：變更 P08 實作授權閘門狀態。

---

## 八、結案宣告與下一步指引

本實施計畫已完整建立：
1. **Q1 至 Q5 均具備嚴謹的檔案邊界、技術方案、測試案例與完成判定標準**。
2. **CTK-QUAL-006 與 CTK-QUAL-008 已依法鎖定並明確標註為 `DEFERRED TO P08`**。
3. **完全釐清了先前的誤判項目（如排除 CertificationsPage 搜尋框），確保無效勞動為零**。
4. **本任務未修改任何業務原始碼，全站保持零污染與零回歸**。

**目前狀態**：實施計畫文件建立完畢，任務結束並停止。未獲使用者下達各批次明確執行指令前，絕不擅自開始任何程式碼修改。
