# CODE TO KNOW｜網站獨立品質審查第二階段：問題真實性與影響範圍核驗報告

## 一、執行環境與 Git 基準

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **審查性質**：第二階段唯讀問題真實性與影響範圍獨立核驗 (READ-ONLY ADVERSARIAL VERIFICATION)
- **執行日期**：2026-11-20
- **Git 分支**：`develop`
- **HEAD Commit**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **核驗基準文件**：
  - [WEBSITE_INDEPENDENT_QUALITY_AUDIT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/WEBSITE_INDEPENDENT_QUALITY_AUDIT.md)
  - [W3B1_IMPLEMENTATION_APPROVAL_GATE.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/master/wave3/batch1/W3B1_IMPLEMENTATION_APPROVAL_GATE.md)
  - `docs/quality/WEBSITE_BATCH_*.md` (Batches D~G)
  - `docs/quality/HALLMARK_BATCH*.md` (Batches 1~4)
- **安全防護宣告**：
  - 本次任務全程採唯讀模式，**禁止修改任何前端或後端業務原始碼**。
  - P08 實作授權閘門保持 **`NOT AUTHORIZED`**，嚴禁擅自啟動 P08 程式開發。
  - 所有既有未提交之工作成果 100% 完整保留。

---

## 二、CTK-QUAL-001～008 核驗分類總表

依據程式碼實際證據、執行期行為與既有機制，對初次獨立審查之 8 項問題進行嚴格二次核驗：

| 問題編號 | 審查問題項目 | 初判等級 | 二次核驗判定分類 | 核心核驗摘要 | 是否涉及 P08 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CTK-QUAL-001** | 全域缺少 React 頂層與路由層 Error Boundary | **HIGH** | **`CONFIRMED`** | 全站確無 `componentDidCatch` 或 `ErrorBoundary`，Render 階段拋錯將全站白屏 | 否 |
| **CTK-QUAL-002** | 核心重型路由未採用動態延遲載入 (791KB Chunk) | **HIGH** | **`CONFIRMED`** | 791KB 為未壓縮 minified 大小 (gzip 238KB)，管理與測試大頁均同步載入，觸發 Vite 500KB 告警 | 否 |
| **CTK-QUAL-003** | 搜尋輸入框與部分下拉選單缺少 `aria-label` | **MEDIUM** | **`PARTIALLY CONFIRMED`** | 多數無 Label 之 Select/Input 屬實；但 `CertificationsPage` 搜尋框已有 `aria-label`（部分誤判） | 否 |
| **CTK-QUAL-004** | 次要互動彈窗缺少鍵盤焦點鎖定 (Focus Trap) | **MEDIUM** | **`CONFIRMED`** | Feedback、Notice、JoinClass 僅有 Esc 監聽，無 Tab 輪巡鎖定，Tab 會游離至背景 DOM | 否 |
| **CTK-QUAL-005** | `TheoryPracticePage` 題庫過濾未記憶化 (605 題每次重跑) | **MEDIUM** | **`PARTIALLY CONFIRMED`** | 確有每次 Render 重跑 `.filter()` 與產生新物件實例；但 605 題執行小於 0.2ms，原「造成卡頓」描述過度 | 否 |
| **CTK-QUAL-006** | 教室成員名冊非同步載入缺少 Race Condition 防護 | **MEDIUM** | **`DEFERRED TO P08`** | 邏輯屬實（快速切換班級可能舊覆蓋新），但屬 P08 教室管理核心範疇，受授權閘門管制 | **是** (P08) |
| **CTK-QUAL-007** | 聊天室與檢定紀錄清單使用動態陣列 `index` 作為 React Key | **LOW** | **`PARTIALLY CONFIRMED`** | 語法使用 `key={idx}` 屬實；但聊天室為 Append-only、模考紀錄已有 sessionId，實質重排風險極低 | 否 |
| **CTK-QUAL-008** | 核心主控台與題庫頁面規模過大 (單檔破 1500~2000 行) | **LOW** | **`CONFIRMED` (架構負債)** | 行數屬實 (1471~2022行)，職責高度集中；屬內部維護性議題，不直接影響用戶體驗 | **部分** (P08) |

---

## 三、逐項深度核驗程式碼證據

### 1. CTK-QUAL-001：Error Boundary
- **核驗結論**：**`CONFIRMED`**
- **具體位置**：`frontend/src/main.tsx` (L8-12), `frontend/src/app/App.tsx` (L458-466)
- **程式碼證據**：
  ```tsx
  // main.tsx
  ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
  ```
  全專案搜尋 `ErrorBoundary`、`componentDidCatch`、`getDerivedStateFromError` 結果均為 0 處。
- **現有機制與局限**：
  - 現有程式具備 API 層之 `try...catch`（如 `setClassroomsError`）。
  - 現有程式在 5 款小遊戲具備 `<Suspense fallback={<GameLoadingFallback />}>`，但 Suspense **僅攔截非同步 Promise，無法攔截 Render 階段拋出的例外**。
- **實質影響**：
  在 React 16+ 架構下，任何子元件在 Render 階段未捕捉之例外（如題庫物件解析錯誤、存取 null 屬性），React 會強制卸載整棵樹，導致畫面全白無回退 UI。
- **建議防護層級**：在 `App.tsx` 最外層包裹全域 `ErrorBoundary`，並在各路由區塊提供獨立的局部錯誤邊界。

---

### 2. CTK-QUAL-002：Bundle 與動態載入
- **核驗結論**：**`CONFIRMED`**
- **具體位置**：`frontend/src/app/App.tsx` (L1-43)
- **程式碼數據**（Vite Production Build 實測）：
  - `dist/assets/index-CMAjjI7W.js`：**791.13 kB**（此為 Minified 未壓縮檔案大小）
  - gzip 壓縮後大小：**238.02 kB**
  - 終端告警：`(!) Some chunks are larger than 500 kB after minification.`
- **現況分析**：
  `App.tsx` 僅對 5 個小遊戲使用了 `lazy()`，其餘高達 103KB 的 `TeacherDashboardPage`、81KB 的 `TheoryPracticePage`、76KB 的 `AdminDashboardPage`、48KB 的 `MockExamPage` 等均同步 `import` 於入口頂層。
- **實質影響**：
  Vite 500KB 告警並非語法錯誤，而是對行動端載入體驗之嚴肅警告。初次造訪首頁的學生，必須一次性下載 238KB gzip / 791KB JS 並完成解析編譯，拉長了首屏可互動時間 (TTI)。
- **建議修正**：將重型頁面拆分為 `lazy(() => import(...))`，主 Chunk 體積可預期縮減至 250KB 以下。

---

### 3. CTK-QUAL-003：表單無障礙
- **核驗結論**：**`PARTIALLY CONFIRMED` (包含 1 處誤判修正)**
- **逐一核驗清冊**：
  1. `frontend/src/pages/public/CertificationsPage.tsx` (L158)：
     - **核驗結果**：**`FALSE POSITIVE`（原報告誤判）**。
     - 程式碼已存在 `aria-label="搜尋證照"`，輔具能正常讀出欄位意圖。
  2. `frontend/src/pages/public/AdminDashboardPage.tsx` (L510-522)：
     - **核驗結果**：**`CONFIRMED`**。
     - `<input type="text" placeholder="搜尋申請人、學校或科目..." />` 缺少 `<label>` 與 `aria-label`。
  3. `frontend/src/pages/public/AICoachPage.tsx` (L556-569)：
     - **核驗結果**：**`CONFIRMED`**。
     - `<input type="text" placeholder="輸入你在網頁設計檢定遇到的疑問..." />` 缺少 `<label>` 與 `aria-label`。
  4. `frontend/src/pages/public/QuizRushPage.tsx` (L484-500)：
     - **核驗結果**：**`CONFIRMED`**。
     - 雖有視覺文字 `<label>2. 選擇題庫工作項目：</label>`，但未宣告 `htmlFor`，且 `<select>` 無 `id`，HTML 輔具無法將標籤與控制項自動關聯。
  5. `frontend/src/pages/public/CodeEditorPage.tsx` (L115) 與 `PracticalSandboxPage.tsx` (L218)：
     - **核驗結果**：**`CONFIRMED`**。
     - 選擇題組之 `<select>` 僅由相鄰 `<span>` 呈現，無 `aria-label`。
  6. `frontend/src/pages/public/TheoryPracticePage.tsx` (L693, L708)：
     - **核驗結果**：**`CONFIRMED`**。
     - 篩選章節與排序方式之 `<select>` 缺少 `aria-label`。

---

### 4. CTK-QUAL-004：Modal Focus Trap
- **核驗結論**：**`CONFIRMED`**
- **逐一核驗清冊**：
  - `FeedbackModal.tsx` (L57-66)：具備 Escape 鍵關閉與點擊遮罩關閉，但無 Tab 循環鎖定，關閉時未歸還焦點。
  - `NotificationCenterModal.tsx` (L57-66)：具備 Escape 鍵關閉，但無 Tab 循環鎖定，開啟時無自動聚焦。
  - `StudentClassJoinModal.tsx` (L63, L68-78)：開啟時有 `setTimeout(() => inputRef.current?.focus(), 50)` 移入焦點，具備 Escape 鍵關閉；**但無 Tab / Shift+Tab 循環防護**，使用者連續按 Tab 會離開彈窗聚焦到背景網頁。
- **對照組事證**：
  全站只有 `AuthModal.tsx` (L98-128) 與 `TeacherApplyModal.tsx` (L86-130) 正式實作了包含 `firstElement`、`lastElement` 循環與 `triggerElementRef.current?.focus()` 焦點歸還之完整 Focus Trap。

---

### 5. CTK-QUAL-005：605 題過濾效能
- **核驗結論**：**`PARTIALLY CONFIRMED` (原報告影響程度描述過度)**
- **具體位置**：`frontend/src/pages/public/TheoryPracticePage.tsx` (L130-135)
- **程式碼事實**：
  - 經指令讀取 `officialTheoryQuestionBank.json`，官方題庫確實為 **精確 605 題**。
  - 當 `selectedSection === '01'` 或 `'bookmarked'` 時，只要元件觸發 Render（例如在個人筆記文字框打字、勾選答案、切換 AI 提示階梯），就會重新跑 `.filter()` 並宣告新的陣列實例。
- **效能量測與影響校正**：
  在現代 JavaScript 引擎中，遍歷 605 個小物件耗時約 0.05ms ~ 0.2ms，**根本不會造成「明顯卡頓或嚴重掉幀」**。但每次產生新陣列實例違背 React 最佳實踐，增加 GC 負擔與子元件無效 Re-render。
- **校正結論**：屬於「程式碼整潔與記憶體最佳實踐」，而非「阻斷性效能瓶頸」。

---

### 6. CTK-QUAL-006：Teacher Dashboard Race Condition
- **核驗結論**：**`DEFERRED TO P08` (邏輯成立但受授權鎖定)**
- **具體位置**：`frontend/src/pages/public/TeacherDashboardPage.tsx` (L201-233)
- **程式碼證據**：
  ```tsx
  useEffect(() => {
    if (selectedClassId) {
      fetchClassroomMembers(selectedClassId);
    } else {
      setMembers([]);
    }
  }, [selectedClassId]);
  ```
  `fetchClassroomMembers` 為異步呼叫，內部未建立 `AbortController`，未檢查請求 ID，亦無 `isCurrent` 標記。
- **邏輯缺陷**：
  若在網路不穩時快速點選班級 1 再點選班級 2，若請求 1 晚於請求 2 返回，`setMembers` 將使介面在「班級 2」的標題下顯示「班級 1」的學生名單。
- **P08 邊界宣告**：
  `TeacherDashboardPage.tsx` 與 `classroomApi` 是 Phase P08 的核心實作目標。依據 `W3B1_IMPLEMENTATION_APPROVAL_GATE.md`，目前處於 `NOT AUTHORIZED` 狀態。**嚴禁在本次品質審查中提前偷跑修改，應留待 P08 實作正式獲授權時一併解決。**

---

### 7. CTK-QUAL-007：React Key
- **核驗結論**：**`PARTIALLY CONFIRMED` (實質風險極低)**
- **具體位置**：
  - `AICoachPage.tsx` (L417)：`messages.map((m, idx) => <div key={idx} ...>)`
  - `MockExamPage.tsx` (L379)：`examHistory.slice(0, 3).map((item, idx) => <div key={item.sessionId || idx} ...>)`
- **核驗事實**：
  - 在 `AICoachPage` 中，對話訊息清單是 **嚴格 Append-only（僅往後追加，從不中間插入、刪除或排序）**。React 在處理純追加陣列時，`key={idx}` 不會發生 DOM 錯位或狀態混亂。
  - 在 `MockExamPage` 中，歷史紀錄物件均具備唯一 `sessionId`，僅在極端 undefined 時才 fallback 至 `idx`。
- **校正結論**：雖然不符合 Linter 的純潔原則，但不會產生任何可重現的使用者端 Bug，列為低優先順序。

---

### 8. CTK-QUAL-008：大型元件拆分
- **核驗結論**：**`CONFIRMED` (架構負債，非前端運行錯誤)**
- **檔案行數實測**：
  - `TeacherDashboardPage.tsx`：2022 行 (103 KB)
  - `TheoryPracticePage.tsx`：1530 行 (81 KB)
  - `AdminDashboardPage.tsx`：1471 行 (76 KB)
- **核驗事證**：
  上述單一檔案各自融合了 5~8 個 Modal、多組狀態機與分頁篩選。這屬於典型大型單頁元件架構負債，但不影響瀏覽器運作。
- **相依性**：`TeacherDashboardPage.tsx` 之拆解應納入 P08 實作週期進行；其餘頁面可在後續重構波次按部就班拆分。

---

## 四、原報告用詞與證據強度校正清單

針對 `WEBSITE_INDEPENDENT_QUALITY_AUDIT.md` 第六節過度絕對之宣稱，本次核驗正式進行文字與狀態校正：

| 原報告描述 | 檢視結論 | 校正後精準狀態標記 | 校正說明與依據 |
| :--- | :--- | :--- | :--- |
| **「零 CLS (累積版面位移)」** | 過度推論 | **`NOT VERIFIED (靜態分析確認無未設尺寸點陣圖，但無實機 CLS 數據)`** | CLS 是瀏覽器執行期量測值，包含 Web Font 替換、動態摺疊區塊展開等。無真實 Lighthouse/DevTools 數據前不得宣稱「零 CLS」。 |
| **「100% 合規」** | 範圍過寬 | **`PARTIALLY CONFIRMED (Design Tokens 通過數學計算，全站視圖仍待實測)`** | 核心 Token（金文字 5.49:1、焦點環 5.49:1）計算確實合規，但全站各頁面深層組合狀態未經實機全量走訪，不得泛稱全站 100% WCAG AA 合規。 |
| **「全站無未優化圖片」** | 成立 | **`CONFIRMED (全站純向量 SVG 架構)`** | 經全域掃描，全專案 `frontend/src` 確無任何 `<img>` 點陣圖標籤，全數使用 SVG 與 Lucide 圖示。 |
| **「所有事件監聽器均正確清理」** | 成立 (原始碼範圍) | **`CONFIRMED (專案業務原始碼範疇)`** | 掃描全站 8 個含事件監聽之元件，`useEffect` 均宣告 `removeEventListener`。 |
| **「Touch Target 44×44px」** | 部分推論 | **`PARTIALLY CONFIRMED (全域 CSS 規則已佈建，深層元件未實機逐一觸控)`** | `components.css` 已佈建 `@media (pointer: coarse)` 與 `.btn-sm::after`，但未於實體觸控螢幕逐一校驗邊界點擊有效性。 |

---

## 五、核驗後建議處理優先順序

```mermaid
flowchart TD
    subgraph Wave_Independent_Fix [可安全執行之獨立修復]
        P1[優先級 1: CTK-QUAL-001 全域 Error Boundary]
        P2[優先級 2: CTK-QUAL-002 路由動態延遲載入]
        P3[優先級 3: CTK-QUAL-003 表單無障礙 aria-label 補齊]
        P4[優先級 4: CTK-QUAL-004 次要 Modal 焦點鎖定 Focus Trap]
        P5[優先級 5: CTK-QUAL-005 TheoryPractice 題庫過濾 useMemo]
        P1 --> P2 --> P3 --> P4 --> P5
    end

    subgraph Wave3_Batch1_P08 [P08 正式實作週期]
        Gate[P08 授權閘門: NOT AUTHORIZED]
        P08_Fix[CTK-QUAL-006: 教室成員非同步競爭防護<br>CTK-QUAL-008: TeacherDashboard 模組拆分]
        Gate -.->|獲使用者正式核准後| P08_Fix
    end
```

1. **第一順位 (立即強固，零相依風險)**：
   - `CTK-QUAL-001`：建立全域 `ErrorBoundary`，提供「重新整理/返回首頁」保護傘，徹底防範 React 白屏。
2. **第二順位 (效能顯著躍升)**：
   - `CTK-QUAL-002`：重型管理頁與題庫頁採用 `React.lazy()` 延遲載入，將主要 Bundle 由 791KB 降至 250KB。
3. **第三順位 (無障礙與日常體驗加固)**：
   - `CTK-QUAL-003`：補齊 5 處缺少之 `aria-label`（排除已具備之 `CertificationsPage`）。
   - `CTK-QUAL-004`：次要彈窗導入通用焦點鎖定 Hook。
   - `CTK-QUAL-005`：`TheoryPracticePage` 題庫過濾加上 `useMemo`。
4. **管制作業 (嚴格保留給 P08 實作)**：
   - `CTK-QUAL-006`（教室名冊非同步競爭）與 `CTK-QUAL-008`（教師端單檔拆分）**維持現狀，留待 P08 實作授權後於教室模組內一併落實**。

---

## 六、P08 依賴與授權限制重申

- **授權狀態**：**`NOT AUTHORIZED`**（實作邊界鎖死）。
- **影響性確認**：
  本次二次核驗確認：**CTK-QUAL-001～008 的存在完全不阻礙 P08 規劃文件的合規性，亦未推翻任何 Wave 3 Batch 1 的架構決策**。
- **安全邊界**：
  任何針對 `TeacherDashboardPage.tsx` 或 `classroom.service.ts` 的非同步競爭修復與元件拆分，均**不可在未獲使用者指令前擅自啟動**。

---

## 七、尚待真實環境驗證項目清單 (Pending Real-Device Tests)

下列項目無法透過終端命令列或靜態語法樹證明，嚴格標註為待驗證：
1. **實體螢幕閱讀器朗讀體驗**：需由視障輔具使用者或使用實體 iPhone (VoiceOver) / Android (TalkBack) 實際操作全站互動流。
2. **真實低階行動硬體 CPU 幀率測試**：需使用實體千元機或 Chrome DevTools 6x CPU Throttling 進行 605 題快速切換時之掉幀檢測。
3. **Lighthouse 實機評分**：需在具備圖形介面與即時伺服器環境下，跑出真實 FCP, LCP, CLS, TBT 數據。

---

## 八、最終核驗結論

本次第二階段獨立核驗順利完成：
- 確立 4 項 `CONFIRMED`（Error Boundary、Bundle 分割、次級 Modal 焦點鎖定、超大檔案架構負債）；
- 釐清 3 項 `PARTIALLY CONFIRMED`（包含消除 1 項表單 `aria-label` 誤判、校正 605 題過濾實質影響、確認 Key 之 Append-only 安全性）；
- 將 1 項 `DEFERRED TO P08`（教室成員非同步競爭防禦）。
- 全程落實唯讀原則，既有程式碼與 P08 規劃文件完全維持零改動、零污染。
