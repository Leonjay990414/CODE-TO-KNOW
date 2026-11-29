# CODE TO KNOW｜獨立品質修復實施計畫就緒度審查報告 (Readiness Review)

## 一、審查目標與執行基準

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **審查文件**：[docs/quality/WEBSITE_INDEPENDENT_REMEDIATION_PLAN.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/WEBSITE_INDEPENDENT_REMEDIATION_PLAN.md)
- **審查性質**：唯讀實施計畫就緒度與技術假設健全性審查 (READ-ONLY REMEDIATION READINESS REVIEW)
- **執行日期**：2026-11-20
- **Git 分支**：`develop`｜HEAD Commit `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **安全防護確認**：
  - 本次審查為 100% 唯讀，**禁止修改任何網站原始碼、CSS、套件或環境設定**。
  - P08 實作授權閘門 [W3B1_IMPLEMENTATION_APPROVAL_GATE.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/master/wave3/batch1/W3B1_IMPLEMENTATION_APPROVAL_GATE.md) 嚴格維持 **`NOT AUTHORIZED`**。
  - 唯一新增檔案為本報告。

---

## 二、批次就緒度審查總表 (Readiness Verdict Matrix)

| 批次代號 | 批次主題 | 就緒度判定 | 核心核定意見與補充要求 |
| :--- | :--- | :--- | :--- |
| **Batch Q1** | **系統錯誤韌性**<br>(`CTK-QUAL-001`) | **`READY WITH CONDITIONS`** | • 雙層架構合理，但重試機制**必須強制加入 `key={resetKey}` 重新掛載模式**，防止相同錯誤連續崩潰<br>• Fallback UI 必須為純靜態無依賴組件 |
| **Batch Q2** | **路由動態載入與 Bundle**<br>(`CTK-QUAL-002`) | **`READY WITH CONDITIONS`** | • 路由分割方向正確，但 `Suspense` **必須包裹在 `ProtectedRoute` 內層**，避免未授權用戶下載受保護代碼<br>• 主 Chunk 目標應改以「體積縮減 $\ge 40\%$、gzip 低於 120KB」為基準，不宜設定僵化之絕對值門檻 |
| **Batch Q3** | **表單與次要彈窗無障礙**<br>(`CTK-QUAL-003`, `004`) | **`READY`** | • 表單缺漏清單已排除誤判，目標明確<br>• `useFocusTrap` 抽象自 `AuthModal` 成熟邏輯，支援 Tab 首尾循環、開啟自動聚焦與關閉焦點歸還 |
| **Batch Q4** | **題庫渲染效能評估**<br>(`CTK-QUAL-005`) | **`READY`** | • 明確定位為「基準量測驅動之可選優化」<br>• 嚴格保護 605 題題庫與錯題本完整性；若實測收益小於 0.1ms 允許維持現狀 |
| **Batch Q5** | **React Key 與清單穩定性**<br>(`CTK-QUAL-007`) | **`READY`** | • 確認 AI 對話為 Append-only、模考紀錄已有唯一 `sessionId`<br>• 嚴禁在 Render 階段宣告隨機 Key，不更動底層資料結構 |
| **P08 保留** | **教室名冊競爭與單檔拆分**<br>(`CTK-QUAL-006`, `008`) | **`DEFERRED TO P08`** | • 繼續鎖定，**本輪實作 `NOT AUTHORIZED`**，留待 P08 實作正式獲授權時一併解決 |

---

## 三、各批次深度就緒度審查與技術假設核定

### 1. Batch Q1｜系統錯誤韌性 (CTK-QUAL-001) — `READY WITH CONDITIONS`

#### (1) 雙層 Error Boundary 之必要性與責任邊界
- **核定結論**：**雙層架構具備充分技術合理性**。
  - **頂層邊界 (Global Boundary)**：包裹於 `App` 最外層，職責在於防止 React 全域崩潰為完全空白頁面。當全域 Context 或根佈局崩潰時，提供全螢幕硬性重整與清除異常快取按鈕。
  - **路由層邊界 (Route-level Boundary)**：包裹各非首頁子路由。當特定頁面（如 `TheoryPracticePage`）因題庫資料解析拋錯時，僅該頁面內容替換為錯誤提示卡片，而全站頂部 `Navbar` 與頁尾 `Footer` **完整保留且依然可點擊**，學生可即時跳轉至其他安全頁面。

#### (2) 錯誤重試機制之可行性缺陷與補充條件
- **計畫原始假設**：點選「重新嘗試」呼叫 `setState({ hasError: false })`。
- **審查發現缺陷**：若子元件因持久化狀態（如 LocalStorage 中的受損物件）或相同的 props 崩潰，僅重設 state 會立即觸發相同的 Render 例外，導致 Fallback 閃爍後再次崩潰。
- **強制補充條件 (Condition 1)**：
  重試按鈕必須觸發重置計數器，以 `key={retryCount}` 賦予子容器，**強制 React 徹底卸載舊實例並掛載初始狀態之全新元件**：
  ```tsx
  handleReset = () => {
    this.setState((prev) => ({ hasError: false, error: null, resetKey: prev.resetKey + 1 }));
  };
  ```

#### (3) Fallback UI 自身崩潰防禦
- **強制補充條件 (Condition 2)**：
  Fallback UI 必須為**純靜態 HTML/Inline CSS**，嚴禁呼叫自訂 Hooks、嚴禁存取外部非同步 Context、嚴禁在 Render 期間進行字串複雜轉換，確保 Fallback 本身絕對零拋錯。

---

### 2. Batch Q2｜路由動態載入與 Bundle 最佳化 (CTK-QUAL-002) — `READY WITH CONDITIONS`

#### (1) 候選頁面與載入骨架評估
- **核定結論**：
  - `TeacherDashboardPage` (103 KB)、`TheoryPracticePage` (81 KB)、`AdminDashboardPage` (76 KB)、`MockExamPage` (48 KB)、`PracticalLearningPage` (37 KB) 等重型頁面，**非常適合動態載入**。
  - 首頁 `HomePage`、導航 `Navbar`、`Footer` 與全域登入彈窗 `AuthModal` 必須保留為同步靜態載入，確保首屏秒開。
  - 現有 `GameLoadingFallback` 內部文案為「模組載入中，正在準備智慧學習環境...」，視覺質感優雅，但名稱帶有 `Game` 字眼，計畫中應重命名或別名為 `PageLoadingFallback`，避免語意混淆。

#### (2) 路由權限與登入流程防護（重大架構約束）
- **審查發現風險**：若將 `Suspense` 置於 `ProtectedRoute` 外部，未經認證的訪客在造訪 `/admin` 或 `/teacher` 路由時，瀏覽器會先行下載 100KB 的受保護頁面 Chunk，隨後才被重定向，造成頻寬浪費與資安疑慮。
- **強制補充條件 (Condition 1)**：
  `Suspense` 必須包裹於 `ProtectedRoute` **內層**：
  ```tsx
  <ProtectedRoute requiredRoles={['ADMIN']} ...>
    <Suspense fallback={<PageLoadingFallback />}>
      <AdminDashboardPage ... />
    </Suspense>
  </ProtectedRoute>
  ```
  如此一來，未授權用戶將被攔截器直接阻斷，**完全不會下載任何受保護頁面的 JS 代碼**。

#### (3) ChunkLoadError 失敗與重整策略
- **強制補充條件 (Condition 2)**：
  前端靜態資源在版本發布更新後，舊 Chunk 可能返回 404。實裝 `lazy` 時必須採用帶有重試機制之載入包裝：
  ```tsx
  const lazyWithRetry = (factory: () => Promise<any>) =>
    lazy(() =>
      factory().catch((error) => {
        // 若為 Chunk 載入失敗，觸發一次性全頁刷新重新拉取最新 index.html
        if (!sessionStorage.getItem('chunk_retry')) {
          sessionStorage.setItem('chunk_retry', '1');
          window.location.reload();
        }
        throw error;
      })
    );
  ```

#### (4) 250～300KB 主 Chunk 目標之重新校準
- **現狀實測數據**：
  - 當前主 Chunk `index-*.js`：未壓縮 **926 kB**，Minified **791.13 kB**，gzip **238.02 kB**。
  - 獨立 Vendor Chunk：`vendor-react` (133.9 kB)、`theory-data` (212.7 kB)、`vendor-icons` (48.1 kB)。
- **審查意見**：
  首頁本身包含 Hero、Navbar、Footer、DualTab、AuthModal、全域樣式與路由映射，設定僵化的「必須低於 250KB」容易促使開發者過度切割細碎模組。
- **校準後驗收門檻**：
  - **主 Chunk 未壓縮 Minified 體積縮減 $\ge 40\%$**（目標由 791KB 降至 400~450KB 以下）。
  - **主 Chunk gzip 傳輸大小低於 120 kB**。
  - 以實測前後數據為準，不以消除 Vite 500KB 告警為唯一妥協目標。

---

### 3. Batch Q3｜表單與次要彈窗無障礙 (CTK-QUAL-003, 004) — `READY`

#### (1) Focus Trap 共用 Hook 可行性審核
- **核定結論**：**可行且具備成熟前例**。
  `AuthModal.tsx`（L90-148）已經過生產環境驗證，包含 `firstInput` 優先聚焦、Tab / Shift+Tab 循環與 Escape 處理。
- **抽象相容性檢核**：
  - `FeedbackModal`、`NotificationCenterModal`、`StudentClassJoinModal` 皆具備 `isOpen` 狀態與最外層容器 `ref`。
  - Hook 介面設計為 `useFocusTrap(containerRef, isOpen, options?: { initialFocusRef, returnFocus })`，完全向後相容現有行為。
  - 關閉時以 `triggerElementRef.current?.focus()` 自動歸還焦點，徹底解決鍵盤導航遺失焦點之缺陷。

#### (2) 表單缺漏清單確認（精確 6 處）
1. `AdminDashboardPage.tsx` L510：搜尋框加 `aria-label="搜尋教師資格申請記錄"`。
2. `AICoachPage.tsx` L556：提問框加 `aria-label="輸入檢定技術問題"`。
3. `QuizRushPage.tsx` L487：`<select id="quiz-rush-section">` 關聯 `<label htmlFor="quiz-rush-section">`。
4. `CodeEditorPage.tsx` L115：題組切換 `<select aria-label="選擇實務題組任務骨架">`。
5. `PracticalSandboxPage.tsx` L218：題組切換 `<select aria-label="切換實務題組">`。
6. `TheoryPracticePage.tsx` L693 & L708：章節篩選與排序 `<select>` 分別加入明確 `aria-label`。
- *確認排除誤判*：`CertificationsPage.tsx` L158 搜尋框已具備 `aria-label="搜尋證照"`，本次零更動。

---

### 4. Batch Q4｜題庫渲染效能評估 (CTK-QUAL-005) — `READY`

#### (1) 基準核對與可選優化定位
- **核定結論**：
  - 官方題庫確實為 **605 題**，非 `'all'` 篩選時每次 Render 重新跑 `.filter()` 屬實。
  - 實測 605 題過濾耗時小於 0.2ms，**不影響一般操作**。
  - 計畫已明確將其設定為「基準測試驅動之可選優化（Optional Performance Tuning）」，若加了 `useMemo` 後收益不明顯，**允許維持原實作**，此規劃非常務實。

#### (2) 核心資產保護防線
- 嚴格禁止修改 `officialTheoryQuestionBank.json`、題號、題目、選項、官方解析與正確答案。
- 嚴格禁止修改 `wrongQuestionsStorage.ts` 與錯題複習演算法。

---

### 5. Batch Q5｜React Key 與清單穩定性 (CTK-QUAL-007) — `READY`

#### (1) 核定結論
- **AI 教練對話清單**：
  二次核驗已證明訊息為純追加（Append-only），無重排或刪除行為，`key={idx}` 實質無害。若需滿足靜態規範，可於訊息生成時賦予穩定 `id`，**嚴禁在 Render 階段呼叫 `Math.random()`**。
- **模考歷史清單**：
  資料儲存層（`mockExamStorage.ts` L131）在建立測驗時已強制產生唯一 `sessionId: exam_${Date.now()}_...`，因此 `MockExamPage` L379 的 key 簡化為 `key={item.sessionId}` 即可，零風險。

---

## 四、跨批次依賴與執行順序檢驗

```
[Batch Q1: 錯誤韌性] ──(提供Chunk載入失敗安全網)──► [Batch Q2: 路由動態載入]
                                                            │
    ┌──────────────────────平行解耦無衝突─────────────────────┴──────────────────────┐
    ▼                                                                                 ▼
[Batch Q3: 表單與彈窗無障礙]                                          [Batch Q4: 題庫效能評估] & [Batch Q5: Key穩定]
```

1. **Q1 與 Q2 相依性**：
   - 強烈建議先完成 `Batch Q1`。當全域 Error Boundary 與 ChunkLoadError 機制到位後，`Batch Q2` 的動態路由若遇網絡異常便具備了天然的安全網。
2. **Q2 與 Q3 平行可行性**：
   - Q2 僅異動 `App.tsx` 路由匯入；Q3 異動表單輸入與次要 Modal，**雙方修改之檔案集合完全互斥**，可安全平行或任意順序執行。
3. **Q4 與 Q5 獨立性**：
   - 分屬 `TheoryPracticePage` 與 `AICoachPage`/`MockExamPage`，完全獨立。
4. **回滾策略 (Rollback Strategy)**：
   - 每個批次異動均限定在單一職責與少數檔案中，若驗收不通過，只需針對該批次之變更檔案執行局部還原（`git checkout`），不會波及其他批次。

---

## 五、P08 授權與相依關係重申 (DEFERRED TO P08)

```
================================================================================
  P08 IMPLEMENTATION STATUS:  NOT AUTHORIZED (實作邊界鎖死)
================================================================================
```

- **CTK-QUAL-006（教室名冊非同步競爭）** 與 **CTK-QUAL-008（教師儀表板單檔過大）**，**嚴格禁止在本輪品質修復中實施**。
- 這兩項議題直接隸屬於 Phase P08 之業務邏輯與 API 對接範疇，必須留待未來 Phase P08 實作正式獲使用者指令授權後，於開發 `TeacherDashboardPage.tsx` 與 `classroom.service.ts` 時一併遵循防護規格落實。

---

## 六、最終就緒度審查結論

1. **審查總結**：
   [WEBSITE_INDEPENDENT_REMEDIATION_PLAN.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/WEBSITE_INDEPENDENT_REMEDIATION_PLAN.md) 之整體批次架構與規格設計具備高度可操作性。
2. **補齊條件後之執行準備度**：
   - **Batch Q1**：在實作時落實 `key={resetKey}` 重新掛載條件後，即可進入授權執行。
   - **Batch Q2**：在將 `Suspense` 鎖定於 `ProtectedRoute` 內層並校準目標體積後，即可進入授權執行。
   - **Batch Q3 / Q4 / Q5**：已完全就緒，可直接依需求進入授權執行。
3. **安全承諾**：
   本次就緒度審查為 100% 唯讀，**未修改任何業務原始碼、未修改樣式、未修改 P08 文件**。
