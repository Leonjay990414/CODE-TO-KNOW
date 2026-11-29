# CTK-CORE-01｜INT-009-B-03 術科沙盒評測前端整合實作報告

**任務代號：** `CTK-CORE-01-INT-009-B-03`  
**任務名稱：** 術科沙盒評測前端整合實作  
**WAVE：** UNKNOWN（依專案治理規範嚴禁自行編造）  
**BATCH：** INT-009-B  
**TASK 階段：** B-03  
**執行模式：** APPROVED — IMPLEMENTATION AUTHORIZED  
**實作狀態：** IMPLEMENTATION COMPLETE（待獨立驗收）  
**前置依賴：** INT-009-B-01 PASS WITH OBSERVATIONS, INT-009-B-02 PASS WITH OBSERVATIONS  
**完成日期：** 2026-11-29  

---

## 一、專案指標與進度基準（嚴格鎖定）

| 指標項目 | 數值 / 狀態 | 治理規範說明 |
|---|---|---|
| INT-001～007 | 7／7 PASS | 專案正式基準 |
| INT-008-A | DESIGN COMPLETE | 專案正式基準 |
| INT-008-B | PASS | 專案正式基準 |
| INT-008-C | CLOSED / PASS WITH OBSERVATIONS | 專案正式基準 |
| INT-009-A | DESIGN COMPLETE (R2.1 FINAL DECISION) | 規格基準 |
| INT-009-B-01 | PASS WITH OBSERVATIONS (GOVERNANCE CLOSED) | 引擎基準 |
| INT-009-B-02 | PASS WITH OBSERVATIONS | 規則庫基準 |
| INT-009-B-03 | IMPLEMENTATION COMPLETE（本次交付，待獨立驗收） | 前端整合交付 |
| CTK-CORE-01 整體加權進度 | UNCALCULATED | 嚴禁自行推算 |
| 原 20 Phase 專案基準 | 49.166860% LOCKED | 嚴禁更動 |
| P10 階段進度 | 8.00% LOCKED | 嚴禁更動 |
| Master Wave | UNKNOWN | 嚴禁編造 |
| Preview Deployment Batch | UNKNOWN | 嚴禁編造 |
| 最終期限 | 2026-12-13 23:59:59 | 嚴禁更動 |

---

## 二、任務目標與交付範疇

本任務為 `CTK-CORE-01-INT-009-B-03`，核心目標係將 `INT-009-B-01` 靜態 DOMParser 核心評測引擎與 `INT-009-B-02` 官方術科 35 條評測規則庫，無縫整合至學生術科練習核心場景 `PracticalSandboxPage.tsx`，並提供專屬且高質感的評測診斷視窗 `PracticalEvaluationModal.tsx`。

### 核心功能交付指標：
1. **沙盒評測手動觸發機制：**
   - 頂端操作列與編輯器工具列雙觸發「開始評測」按鈕。
   - 500ms 節流冷卻保護 (`THROTTLE_WINDOW_MS = 500`) 與並行狀態鎖 (`isEvaluating`)，防範學生連點或重複發送。
2. **多檔案沙盒評測隔離策略：**
   - 明確評測目標為首頁入口檔案（`index.html`）。
   - 嚴格禁止跨檔案混雜拼接（例如將 `main.html` 或 `style.css` 內容串接進 `index.html`），確保 DOM 選擇器與代碼特徵比對之精準性。
3. **評測診斷彈窗組件 (`PracticalEvaluationModal.tsx`)：**
   - 標準總分卡片、通過規則數、未通過項目數、評測耗時等量化指標呈現。
   - 狀態判定徽章清晰呈現：`ALL_PASSED`、`PARTIALLY_PASSED`、`FAILED`、`INSUFFICIENT_DATA`、`EVALUATION_ERROR`。
   - 官方重大扣分項目警示（`criticalGaps`）與繁體中文修復建議指引（`improvementHints`）。
   - 檢核規則多維度篩選（全部、未通過、已通過、致命扣分項）。
   - 規則逐條展開檢視：檢驗策略（`DOM_QUERY`、`TEXT_CONTENT`、`CODE_REGEX`）、檢測實證、錯誤原因反饋。
4. **安全與效能防護（零妥協）：**
   - 100% 純靜態 DOMParser 解析，絕不執行任何學生所編寫的 JavaScript 代碼。
   - 2MB 代碼上限防護，防範惡意大型字串造成記憶體耗盡。
   - 支援 320px～1920px 全視窗響應式排版（RWD），無水平溢出。

---

## 三、修改與新增檔案清單

### 1. 新增前端組件檔案
- `frontend/src/components/practical/PracticalEvaluationModal.tsx` (全新實作，共 729 行)
  - 完整實作評測診斷彈窗、指標統計卡片、重大缺陷警示盒、規則過濾抽屜與展開式實證面板。
- `frontend/src/components/practical/index.ts` (全新實作)
  - 統一導出 `PracticalEvaluationModal`。

### 2. 更新現有頁面檔案
- `frontend/src/pages/student/practical/PracticalSandboxPage.tsx` (整合更新)
  - 引入 `evaluateTaskHtml` 與 `PracticalEvaluationModal`。
  - 建立評測狀態機（`isEvaluating`, `evaluationSummary`, `evaluationError`, `showEvalModal`, `lastEvalTimestamp`）。
  - 實作防連點節流、多檔案隔離提取、非同步評測排程與彈窗掛載。
  - 頂端頂部列與編輯器右上工具列新增評測操作按鈕。

### 3. 新增整合測試套件
- `backend/tests/sandbox-evaluation-frontend-integration.test.ts` (全新實作，共 236 行，11 項測試全數通過)
  - 五大題組正向評測全滿分驗證。
  - 致命錯誤（FATAL）與文字不符負向案例阻斷。
  - 空白代碼與短標籤之 `INSUFFICIENT_DATA` 狀態驗證。
  - 超出 2MB 安全防護與 `EVALUATION_ERROR` 攔截。
  - 500ms 連續提交節流與並行鎖定保護。
  - 多檔案首頁入口隔離原則檢驗。
  - 彈窗資料契約與嚴重度標記完整性驗證。

---

## 四、測試驗證與質量稽核

### 1. 新增整合測試套件結果
執行命令：
```bash
npm run test:offline --prefix backend -- tests/sandbox-evaluation-frontend-integration.test.ts
```
**執行結果：**
- 測試套件數：1 passed (1)
- 測試案例數：11 passed (11)
- 耗時：549ms
- 測試涵蓋題組：104301、104302、104303、104304、104305 全數覆蓋。

### 2. 全專案離線回歸測試
執行命令：
```bash
npm run test:offline --prefix backend
```
**執行結果：**
- 測試套件數：**33 passed (33)**
- 測試總數：**430 passed (430)**
- 失敗數：**0 failed**
- 結論：舊有 419 項測試與新增 11 項測試完全通過，零功能退化，零回歸缺陷。

### 3. 前端 TypeScript 與生產編譯檢查
執行命令：
```bash
npm run build --prefix frontend
```
**執行結果：**
- `tsc` 型別檢查：**0 TS errors**
- `vite build` 生產封裝：**1680 modules transformed**，成功產出 `dist/`，耗時 2.27s。

### 4. Git 程式碼差異品質檢查
執行命令：
```bash
git diff --check
```
**執行結果：**
- 無任何語法衝突、無空白瑕疵。

---

## 五、響應式佈局 (RWD) 與視覺規格驗證

針對以下 9 種主流解析度進行樣式結構審查：
1. **極窄螢幕行動端 (320px, 360px, 375px, 390px, 430px)：**
   - `c2k-eval-modal-backdrop` 具備 16px 外邊距 padding，安全防止貼邊。
   - `c2k-eval-modal-container` 於 `<=640px` 啟用 `max-height: 95vh`，內部 `overflow-y: auto` 縱向滾動。
   - 總結卡片網格採用 `gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))'`，在 320px 自動切換為雙列或單列排列，零水平溢出。
   - 規則標題採用 `text-overflow: ellipsis; white-space: nowrap;`，超長文字自適應截斷，不破壞彈窗寬度。
2. **平板與中型螢幕 (768px, 1024px)：**
   - 頂部資訊列與底部按鈕列均設定 `flexWrap: 'wrap'`，維持操作動線舒適度。
3. **桌面端高解析度 (1280px, 1440px, 1920px)：**
   - 彈窗上限鎖定為 `maxWidth: '820px'`，居中浮動於畫面正中央，視覺重心平穩。
   - 色彩完全遵循 CODE TO KNOW 品牌色系：暖象牙白背景 (`#FAF9F5`)、青苔綠核心按鈕 (`#5A7D6C`)、深板岩灰文字 (`#26343D`)。

---

## 六、安全與邊界保護合規備忘

1. **零 JavaScript 執行安全承諾：**
   評測全生命週期僅仰賴瀏覽器內建 `DOMParser` 將字串轉化為隔離 DOM 樹進行唯讀屬性查詢，不掛載任何 `<script>` 執行期，從根源杜絕 XSS 與同步死迴圈。
2. **多檔案沙盒邊界隔離：**
   首頁評測僅鎖定 `index.html`。若學生切換至 `main.html`，沙盒依然能精準自專案檔案系統提取 `index.html` 進行官方版型評測，杜絕子檔案程式碼污染首頁評測結果。
3. **嚴格非通過判定：**
   當輸入為空或短於 15 字元時判定為 `INSUFFICIENT_DATA`，若超過 2MB 判定為 `EVALUATION_ERROR`，兩者得分皆為 0，且視窗狀態機絕不顯示為「已通過」或「部分通過」。

---

## 七、結論與後續驗收宣告

`CTK-CORE-01-INT-009-B-03` 術科沙盒評測前端整合任務已全數實作完畢，通過 11 項單元與整合測試及 33 個測試檔案之全量離線回歸測試。

- 本任務實作狀態標記為：**`IMPLEMENTATION COMPLETE（待獨立驗收）`**。
- 專案未經授權之 Git Commit / Push 與資料庫操作均嚴格維持 **`0 行動`**。
- 本報告提交後，靜待專案進行獨立驗收與後續治理程序。
