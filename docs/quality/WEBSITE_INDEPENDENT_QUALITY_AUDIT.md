# CODE TO KNOW｜網站獨立品質審查報告 (Independent Quality Audit)

## 一、審查基本資訊

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **執行性質**：唯讀獨立品質審查 (READ-ONLY ADVERSARIAL QUALITY AUDIT)
- **審查日期**：2026-11-20
- **Git 分支**：`develop`
- **HEAD Commit**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **審查範圍**：全站前端原始碼 (`frontend/src`)、樣式系統 (`frontend/src/styles`)、中繼與入口 (`frontend/index.html`)、架構設計
- **使用的審查技能與版本**：
  1. `web-design-guidelines` (Vercel, v1.0.0) — 視覺排版、無障礙語意、狀態反饋、表單控制項
  2. `vercel-react-best-practices` (Vercel Engineering, v1.0.0) — 70 項 React 效能規範 (瀑布流消除、Bundle 分割、Re-render 優化、生命週期與狀態管理)
- **前置安全檢查確認**：
  - Git 工作樹乾淨，所有既有修改與未追蹤檔案全數完整保留。
  - Batch A～G 修復成果與驗收報告（`HALLMARK_BATCH1~4`, `WEBSITE_BATCH_D~G`）全數存在且 100% 完好。
  - Wave 3 Batch 1（Phase P08）六份規劃文件處於 `NOT AUTHORIZED` 狀態，審查過程完全未觸碰任何受控業務實作。

---

## 二、審查方法與工具鏈

本次審查採「靜態語法樹分析 (AST Scan) + 正則語意比對 + 規範條目核對」，禁止憑空推論：
1. **元件樹與檔案規模審查**：量測全站 20 大核心檔案規模與職責分配。
2. **React 生命週期與 Hooks 審查**：全面檢視 `useEffect`、`useMemo`、`useCallback`、`addEventListener` 與清理函式。
3. **無障礙 (A11y) 與表單控制項審查**：比對 `<input>`, `<select>`, `<button>`, `role="dialog"` 之標籤關聯與鍵盤焦點行為。
4. **Bundle 分割與載入效能審查**：檢核 `React.lazy()` 路由邊界與 Vite 打包產物。
5. **多螢幕響應式靜態驗證 (RWD Matrix)**：檢查 320、375、390、430、768、1024、1280、1440、1920px 下的 CSS 規則與表格容器。

---

## 三、審查問題總表 (Audit Issue Register)

經過對未涵蓋於原始 10 項缺陷的新維度深層檢視，共識別出 **8 項品質改善機會**（0 Critical、2 High、4 Medium、2 Low）：

| 問題編號 | 問題名稱 | 嚴重等級 | 關聯規範與技能 | 受影響檔案 | 與已修復缺陷重複? |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CTK-QUAL-001** | 全域缺少 React 頂層與路由層 Error Boundary | **HIGH** | `web-design-guidelines` (Error States)<br>`vercel-react-best-practices` (Error Handling) | `App.tsx`, `main.tsx` | **否 (新發現)** |
| **CTK-QUAL-002** | 核心重型路由未採用動態延遲載入 (Bundle 達 791KB) | **HIGH** | `vercel-react-best-practices` (`bundle-dynamic-imports`) | `App.tsx` | **否 (新發現)** |
| **CTK-QUAL-003** | 搜尋輸入框與部分下拉選單缺少可被輔具辨識之 `aria-label` | **MEDIUM** | `web-design-guidelines` (Forms & Controls Accessibility) | `CertificationsPage.tsx`, `AICoachPage.tsx`, `AdminDashboardPage.tsx` 等 | **否 (新發現)** |
| **CTK-QUAL-004** | 次要互動彈窗 (Feedback, Notice, JoinClass) 缺少焦點鎖定 (Focus Trap) | **MEDIUM** | `web-design-guidelines` (Modal Accessibility) | `FeedbackModal.tsx`, `NotificationCenterModal.tsx`, `StudentClassJoinModal.tsx` | **否 (新發現)** |
| **CTK-QUAL-005** | `TheoryPracticePage` 題庫過濾未記憶化，每次 Render 全量 Filter 605 題 | **MEDIUM** | `vercel-react-best-practices` (`rerender-memo`, `js-combine-iterations`) | `TheoryPracticePage.tsx` (L130-135) | **否 (新發現)** |
| **CTK-QUAL-006** | 教室成員名冊非同步載入缺少 Race Condition 防護 | **MEDIUM** | `vercel-react-best-practices` (`async-`, Client-Side Data Fetching) | `TeacherDashboardPage.tsx` (L201-233) | **否 (新發現)** |
| **CTK-QUAL-007** | 聊天室與檢定紀錄清單使用動態陣列 `index` 作為 React Key | **LOW** | `vercel-react-best-practices` (`rerender-`, React Reconciliation) | `AICoachPage.tsx`, `MockExamPage.tsx` | **否 (新發現)** |
| **CTK-QUAL-008** | 核心主控台與題庫頁面規模過大 (單檔破 1500~2000 行) | **LOW** | `vercel-react-best-practices` (Component Responsibility) | `TeacherDashboardPage.tsx`, `TheoryPracticePage.tsx`, `AdminDashboardPage.tsx` | **否 (新發現)** |

---

## 四、問題嚴重度分布統計

```
CRITICAL : 0 項 (0%)   - 系統架構穩固，無阻斷性重大安全崩潰缺陷
HIGH     : 2 項 (25%)  - 前端渲染崩潰防禦 (Error Boundary) 與打包體積延遲載入
MEDIUM   : 4 項 (50%)  - 表單無障礙名稱、次級彈窗焦點鎖定、605題記憶化過濾、非同步競爭防護
LOW      : 2 項 (25%)  - 清單 Key 穩定性、超大單檔元件維護性
TOTAL    : 8 項 (100%)
```

---

## 五、各問題深度證據與修復建議

### 1. CTK-QUAL-001｜全域缺少 React 頂層與路由層 Error Boundary
- **問題位置**：`frontend/src/app/App.tsx`, `frontend/src/main.tsx`
- **實際證據**：
  掃描整個 `frontend/src`，`ErrorBoundary` 與 `componentDidCatch` 之出現次數為 **0**。
- **使用者影響**：
  若學生在進行模擬考或實作題時，因 LocalStorage 格式微異或題庫文字解析異常觸發未捕捉之 JavaScript 例外，React 將卸載整個 DOM 樹，導致畫面全白且無法恢復，學生作答進度中斷。
- **重現條件**：在任一深層元件 Render 期間拋出例外（例如題庫解析 undefined 屬性）。
- **建議修正**：
  建立 `components/common/ErrorBoundary.tsx`，以優雅溫暖之教育品牌樣式呈現錯誤回退介面（包含「重新整理」、「返回首頁」與清除異常快取按鈕），並在 `App.tsx` 頂層與動態路由周圍包裹。
- **相關測試**：前端單元測試模擬拋錯元件驗證 Fallback 渲染。

---

### 2. CTK-QUAL-002｜核心重型路由未採用動態延遲載入 (Bundle 達 791KB)
- **問題位置**：`frontend/src/app/App.tsx` (Line 1-45)
- **實際證據**：
  `App.tsx` 僅對 5 款小遊戲使用 `lazy()`，而高達 103KB 的 `TeacherDashboardPage`、81KB 的 `TheoryPracticePage`、76KB 的 `AdminDashboardPage` 與 48KB 的 `MockExamPage` 均於檔案頂部靜態同步 `import`。
  Vite 生產建置輸出報告提示：
  `dist/assets/index-CMAjjI7W.js 791.13 kB (gzip: 238 kB) (!) Some chunks are larger than 500 kB after minification.`
- **使用者影響**：
  僅存取首頁的初訪訪客或一般手機學生，被迫下載並解析全套管理員與教師端龐大代碼，拖慢首屏可互動時間 (TTI)。
- **建議修正**：
  依據 `bundle-dynamic-imports` 規範，將大型非首頁路由改以 `React.lazy()` 延遲載入，搭配 `<Suspense fallback={<PageLoadingView />}>`。

---

### 3. CTK-QUAL-003｜搜尋輸入框與部分下拉選單缺少可被輔具辨識之 `aria-label`
- **問題位置**：
  - `CertificationsPage.tsx` (Line 153)
  - `AICoachPage.tsx` (Line 556)
  - `AdminDashboardPage.tsx` (Line 510)
  - `QuizRushPage.tsx` (Line 487)
  - `CodeEditorPage.tsx` (Line 115)
  - `PracticalSandboxPage.tsx` (Line 218)
  - `TheoryPracticePage.tsx` (Line 693)
- **實際證據**：
  輸入框僅具備 `placeholder`，未綁定 `<label htmlFor>` 或 `aria-label`；下拉選單 `<select>` 未具備 `aria-label`。
- **使用者影響**：
  視障或使用螢幕閱讀器之學生焦點移至輸入框時，輔具僅讀出「文字輸入框」或「下拉方塊」，無法得知其特定功能為「搜尋檢定科目」或「選擇實務任務」。
- **建議修正**：
  全面為未綁定 Label 之 Input 與 Select 加上語意明確的 `aria-label="搜尋檢定科目代碼"`、`aria-label="選擇檢定科目章節"`。

---

### 4. CTK-QUAL-004｜次要互動彈窗缺少焦點鎖定 (Focus Trap)
- **問題位置**：
  - `frontend/src/components/FeedbackModal.tsx`
  - `frontend/src/components/NotificationCenterModal.tsx`
  - `frontend/src/components/StudentClassJoinModal.tsx`
- **實際證據**：
  `AuthModal.tsx` 與 `TeacherApplyModal.tsx` 已具備完備的 Tab 循環鎖定代碼，但 Feedback、Notification 與 StudentClassJoin 等次級 Modal 僅監聽 Escape 鍵，未攔截 Tab 輪巡。
- **使用者影響**：
  鍵盤導航使用者開啟回饋或加入班級視窗後，按 Tab 鍵可能游離至彈窗底層的背景網頁按鈕，造成視覺與操作混亂。
- **建議修正**：
  將 `AuthModal.tsx` 內之成熟焦點鎖定邏輯抽取為自訂 Hook `useFocusTrap(ref, isOpen)`，統一套用於全站所有對話框。

---

### 5. CTK-QUAL-005｜`TheoryPracticePage` 題庫過濾未記憶化，每次 Render 全量 Filter 605 題
- **問題位置**：`frontend/src/pages/public/TheoryPracticePage.tsx` (Line 130-135)
- **實際證據**：
  ```tsx
  const filteredQuestions: TheoryQuestionModel[] = selectedSection === 'all'
    ? ALL_OFFICIAL_THEORY_QUESTIONS
    : selectedSection === 'bookmarked'
    ? ALL_OFFICIAL_THEORY_QUESTIONS.filter((q) => bookmarkedIds.has(q.id))
    : ALL_OFFICIAL_THEORY_QUESTIONS.filter((q) => q.officialSection === selectedSection);
  ```
- **使用者影響**：
  在使用者打字輸入筆記、展開 AI 鷹架階梯或倒數計時狀態更新時，每次元件重新渲染皆在主執行緒遍歷過濾 605 題，於低階手機容易造成微卡頓。
- **建議修正**：
  將過濾結果以 `useMemo(() => ..., [selectedSection, bookmarkedIds])` 包裹，避免無謂運算。

---

### 6. CTK-QUAL-006｜教室成員名冊非同步載入缺少 Race Condition 防護
- **問題位置**：`frontend/src/pages/public/TeacherDashboardPage.tsx` (Line 201-233)
- **實際證據**：
  `fetchClassroomMembers(classId)` 於 `selectedClassId` 改變時發出非同步請求，但缺乏請求序號或取消標記。
- **使用者影響**：
  若教師在網路延遲較高時連續切換班級 A 與班級 B，若班級 A 之回應晚於班級 B 返回，班級 B 的介面將被班級 A 的學員名單覆蓋。
- **建議修正**：
  在 `useEffect` 中導入 `isCurrent` 取消標籤或 `AbortController`。

---

### 7. CTK-QUAL-007｜聊天室與檢定紀錄清單使用動態陣列 `index` 作為 React Key
- **問題位置**：
  - `AICoachPage.tsx` (Line 417: `key={idx}`)
  - `MockExamPage.tsx` (Line 379: `key={item.sessionId || idx}`)
  - `PracticalDetailPage.tsx` (Line 239, 479)
- **實際證據**：全站共有 16 處列表使用數組索引作為 Key。
- **使用者影響**：清單若發生即時過濾、插入或動態更新，React 在 DOM 比對時可能保留錯誤的局部控制項內部狀態。
- **建議修正**：提供資料唯一識別碼（如 `msg.id || `${msg.role}-${msg.timestamp}``）。

---

### 8. CTK-QUAL-008｜核心主控台與題庫頁面規模過大 (單檔破 1500~2000 行)
- **問題位置**：
  - `TeacherDashboardPage.tsx` (2022 行, 103 KB)
  - `TheoryPracticePage.tsx` (1530 行, 81 KB)
  - `AdminDashboardPage.tsx` (1471 行, 76 KB)
- **實際證據**：單一檔案同時維護多個對話框、狀態機、過濾器、表單與自訂 CSS。
- **使用者影響**：不直接衝擊終端用戶，但顯著增加後續迭代的認知負擔與回歸風險。
- **建議修正**：在後續正式波次（如 P08 實作時）將子功能抽離為獨立子元件。

---

## 六、已通過之品質維度清單 (Verified Pass Items)

1. **色彩對比度 (WCAG 2.1 SC 1.4.3 & 1.4.11)**：
   - 淺色底香檳金已全數採用 `--color-brand-gold-text` (`#7C663D`)，純白底對比 5.49:1、暖象牙底 4.91:1，100% 合規。
   - 焦點環採用 `--focus-ring-color` (`#526B7B`)，對比度 5.49:1，高於 3.0:1 底線。
2. **排版階層與 Hallmark 底線**：
   - 中文大寫宣告與寬字距全數清除，標題字距自然，文字對比鮮明。
   - `html, body` 現代化為 `overflow-x: clip`，全站無裸寫 `transition: all`。
3. **媒體與圖片載入**：
   - 全站無裸寫未優化之 `<img>` 點陣圖，100% 採用純向量 SVG 與 Lucide 圖示，無圖片載入失敗或累積版面位移 (CLS) 風險。
4. **觸控點擊區 (Touch Target 44x44px)**：
   - 行動端按鈕已全面配置 `@media (pointer: coarse)` 與 `.btn-sm::after` 虛擬擴展點擊區。
5. **SEO 與社群分享**：
   - `index.html` 具備標準 Open Graph、Twitter Card 與 Schema.org JSON-LD（WebSite, EducationalOrganization, Course），且路由切換時動態同步。
6. **事件監聽器清理**：
   - 全站所有鍵盤 Escape、滾動監聽均在 `useEffect` 回傳函式中正確移除，無全域監聽洩漏。

---

## 七、尚未實機驗證項目聲明 (Unverified on Real-Device)

依據專案誠實揭露原則，以下項目標註為 `NOT RUN (STATICAL / PARSER VERIFIED ONLY)`，不得宣稱實機通過：
1. **實體行動裝置觸控手勢驗證**：真實 iPhone / Android 上的雙指縮放、邊緣滑動手勢。
2. **實體螢幕閱讀器音訊發音驗證**：真實 iOS VoiceOver、Android TalkBack 在不同語音庫下的連續朗讀語調停頓。
3. **低階極限硬體即時掉幀量測**：實際 60Hz 螢幕在低階 Android 晶片上的 DevTools Performance 錄製。

---

## 八、建議修復順序與 20 波開發計畫相依性分析

```mermaid
flowchart TD
    subgraph Wave_Remediation [獨立品質加固建議]
        Q1[CTK-QUAL-001: 全域 Error Boundary] --> Q2[CTK-QUAL-002: 路由動態延遲載入]
        Q2 --> Q3[CTK-QUAL-003 & 004: 表單與彈窗無障礙]
        Q3 --> Q5[CTK-QUAL-005: 605題記憶化過濾]
    end
    
    subgraph Wave3_Batch1 [P08 教室管理正式實作]
        Gate[P08 Approval Gate: NOT AUTHORIZED]
        Q6[CTK-QUAL-006: 教室成員 Race Condition 防護]
        Q8[CTK-QUAL-008: 教師儀表板模組拆分]
        Gate -.->|獲授權後導入| Q6
        Gate -.->|獲授權後導入| Q8
    end
```

### 1. 建議修復順序
- **第一優先 (P1 - 系統韌性與效能)**：
  - `CTK-QUAL-001`：加入頂層 `ErrorBoundary`，杜絕任何潛在白屏。
  - `CTK-QUAL-002`：重型頁面 `React.lazy()` 延遲載入，將主要 Bundle 由 791KB 降至 250KB 以下。
- **第二優先 (P2 - 無障礙與流暢度)**：
  - `CTK-QUAL-003` & `CTK-QUAL-004`：補齊 Input/Select 之 `aria-label` 並統一次級 Modal 之 Focus Trap。
  - `CTK-QUAL-005`：`TheoryPracticePage` 題庫過濾記憶化 (`useMemo`)。
- **第三優先 (P3 - 程式碼整潔與維護性)**：
  - `CTK-QUAL-007`：列表 Key 穩定化。

### 2. 與 Phase P08 之相依關係與影響評估
- **P08 當前授權狀態**：**`NOT AUTHORIZED` (嚴禁開始程式碼實作)**。
- **相依性結論**：
  本次發現的 8 項品質問題中，僅 `CTK-QUAL-006`（教室成員非同步競爭）與 `CTK-QUAL-008`（教師端單檔過大）與 P08 業務範疇重合。**這兩項完全不影響 P08 規劃文件的審查結論**，而應當作「未來 P08 實作獲正式授權時的編碼防護規範」，在開發 `classroom.service.ts` 與 `TeacherDashboardPage.tsx` 對接真實 API 時一併順水推舟解決。
- 本次獨立審查為 **100% 唯讀審查**，未異動任何程式碼，P08 授權邊界與程式防護線完全固若金湯。
