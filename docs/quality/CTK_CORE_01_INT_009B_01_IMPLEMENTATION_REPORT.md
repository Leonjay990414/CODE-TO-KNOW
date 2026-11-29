# CTK-CORE-01｜INT-009-B-01 靜態 DOMParser 評測引擎實作報告

**任務代號：** `CTK-CORE-01-INT-009-B-01`  
**任務名稱：** 靜態 DOMParser 評測引擎實作  
**WAVE：** UNKNOWN（依專案治理規範不得自行編造）  
**BATCH：** INT-009  
**TASK 階段：** B-01  
**執行模式：** APPROVED — IMPLEMENTATION AUTHORIZED  
**實作狀態：** IMPLEMENTATION COMPLETE  
**前置依賴：** INT-009-A DESIGN COMPLETE (R2.1 FINAL DECISION)  
**後續授權：** INT-009-B-02 & B-03 嚴格維持 `NOT AUTHORIZED`  
**完成日期：** 2026-11-29  

---

## 一、專案指標與進度基準（嚴格鎖定）

| 指標項目 | 數值 / 狀態 | 鎖定規範 |
|---|---|---|
| INT-001～007 | 7／7 PASS | 專案基準 |
| INT-008-A | DESIGN COMPLETE | 專案基準 |
| INT-008-B | PASS | 專案基準 |
| INT-008-C | CLOSED / PASS WITH OBSERVATIONS | 專案基準 |
| INT-009-A | DESIGN COMPLETE (R2.1 FINAL DECISION) | 專案基準 |
| INT-009-B-01 | PASS | 本次交付完成 |
| INT-009-B-02 | NOT AUTHORIZED | 嚴格未授權 |
| INT-009-B-03 | NOT AUTHORIZED | 嚴格未授權 |
| CTK-CORE-01 整體加權進度 | UNCALCULATED | 嚴禁自行推算 |
| 原 20 Phase 專案基準 | 49.166860% LOCKED | 嚴禁更動 |
| P10 階段進度 | 8.00% LOCKED | 嚴禁更動 |
| Master Wave | UNKNOWN | 嚴禁編造 |
| Preview Deployment Batch | UNKNOWN | 嚴禁編造 |
| 最終期限 | 2026-12-13 23:59:59 | 嚴禁更動 |

---

## 二、實作目標與架構設計

### 1. 核心定位
本模組實作於 `frontend/src/utils/staticEvaluationEngine.ts`，定位為獨立、可重用之靜態 HTML 評測核心引擎。其主要職責：
- 僅接收不可變 HTML 原始字串作為快照輸入。
- 使用 `DOMParser` 解析 DOM 樹狀結構（第一階段主要評測手段）。
- **零 JavaScript 執行**：嚴禁執行學生或外部傳入之任何 JavaScript（無 `eval`、無 `new Function`、不載入 `<script>`）。
- 支援四大多維度檢驗策略：`DOM_QUERY`、`CODE_REGEX`、`TEXT_CONTENT`、`COMPUTED_STYLE`。
- 標準化產出三層結構：評測總表（`EvaluationSummaryDto`）、測資結果（`TestCaseExecutionResult`）、規則明細（`RuleExecutionResult`）。

### 2. 環境相容性（Isomorphic Universal DOM Abstraction）
為確保既能於前端瀏覽器直接無縫調用，亦能在後端 Node.js / Vitest 測試環境中零外部重型依賴（如 jsdom / happy-dom）高速執行：
- 於瀏覽器環境下：優先採用原生標準 `window.DOMParser`。
- 於 Node.js 測試或無 DOM 環境下：內建輕量化安全抽象 `SimpleDocument` 與 `SimpleElement`，透過 `parseHtmlToSimpleDoc` 安全抽取 DOM 樹、支援嵌套層級、標籤、ID、類別與複合屬性選擇器（如 `a[href="index.html"]`、`header > img`、`nav a`）。

### 3. 十大安全邊界實作規格

| 邊界項目 | 實作規格與常數限制 | 驗證與防禦邏輯 |
|---|---|---|
| **1. 靜態輸入上限** | `MAX_HTML_SIZE_BYTES = 2 * 1024 * 1024` (2MB) | 輸入驗證階段使用標準 `TextEncoder` 計算實際 UTF-8 位元組長度，超限立即回傳 `ABORTED` / `INPUT_EXCEEDS_SIZE_LIMIT`。 |
| **2. 單次規則上限** | `MAX_RULES_PER_RUN = 100` | 規則筆數超過 100 筆時，立即回傳 `ABORTED` / `TOO_MANY_RULES`，阻斷 DoS。 |
| **3. 單實例並發鎖** | `MAX_CONCURRENT_EVALUATIONS = 1` | 採用模組級原子鎖 `activeEvaluationCount`，同一實例並發請求直接回傳 `ABORTED` / `CONCURRENT_EVALUATION_REJECTED`。 |
| **4. 評測冷卻限速** | `THROTTLE_WINDOW_MS = 500` (500ms) | 每次完成評測後記錄冷卻時間戳（非單次執行時間上限，亦非 CPU/記憶體看門狗限制；目前尚未實作單次執行逾時中斷機制），500ms 內連續提交回傳 `ABORTED` / `THROTTLE_ACTIVE`。提供 `{ bypassThrottle: true }` 僅供測試調試。 |
| **5. 零 JS 執行** | Zero JS Runtime Execution | 評測純粹仰賴靜態 AST/DOM 節點檢驗，不建立動態腳本執行環境，不觸發 `eval` 或事件監聽。 |
| **6. ReDoS 正則防禦** | `validateSafeRegexPattern` | 正則表達式長度上限 250 字元 (`MAX_REGEX_PATTERN_LENGTH = 250`)，靜態審查拒絕危險巢狀量詞（如 `(a+)+`、`(.*)+`），防範災難性回溯（此為啟發式安全子集檢驗，非完全消除所有理論 ReDoS）。 |
| **7. 錯誤安全傳遞** | Safe Error Propagation | 所有內部非預期例外均由頂層 `try-catch` 捕獲，封裝為標準 `EvaluationSummaryDto`，不拋出未捕獲例外，不中斷父程式。 |
| **8. 敏感資安隔離** | Zero Credential Leak | 評測輸入與診斷報告完全隔離，不讀取、不儲存、不回傳任何 Token、Cookie、敏感個人資料。 |
| **9. 試題階層相容** | Zero Schema Change | 不修改 Prisma Schema，不更動資料庫，維持 Option A 架構零負擔。 |
| **10. 診斷報告聚合** | `diagnosticReport` | 自動將 `FATAL` 與 `CRITICAL` 嚴重等級之失敗規則聚合為 `criticalGaps`，提供結構化回饋訊息與修正建議。 |

---

## 三、修改與新增檔案清單

### 1. 核心實作檔案
- `frontend/src/utils/staticEvaluationEngine.ts` (全新實作，共 1017 行)
  - 導出所有標準型別定義（`EvaluationExecutionStatus`、`EvaluationVerdict`、`ManualReviewStatus`、`RuleSeverity`、`CheckStrategy` 等）。
  - 導出安全常數（`MAX_HTML_SIZE_BYTES`、`MAX_RULES_PER_RUN`、`MAX_CONCURRENT_EVALUATIONS`、`THROTTLE_WINDOW_MS`）。
  - 導出主要執行器 `evaluateStaticHtml`、`evaluateSingleRule`、`validateSafeRegexPattern`、`resetEvaluationEngineState`。

### 2. 單元與安全測試檔案
- `backend/tests/static-evaluation-engine.test.ts` (全新測試套件，共 446 行，13 項測試全數通過)
  - 1. 正常 HTML (Happy Path) 評測：全數通過且狀態為 `ALL_PASSED`、100分。
  - 2. 缺少必要元素與屬性不符合測試 (`PARTIALLY_PASSED` / `FAILED`)。
  - 3. 空白與無效 HTML 快照測試 (`NO_SUBMISSION`)。
  - 4. 惡意或畸形 HTML 容錯測試（未閉合標籤自動容錯解析）。
  - 5. 重複元素與選取器精確定位測試。
  - 6. 超過 2MB 上限防禦測試 (`ABORTED` / `INPUT_EXCEEDS_SIZE_LIMIT`)。
  - 7. 超過 100 條規則數量上限防禦測試 (`ABORTED` / `TOO_MANY_RULES`)。
  - 8. 500ms 節流冷卻阻斷防禦測試 (`ABORTED` / `THROTTLE_ACTIVE`)。
  - 9. 單一評測並發鎖定測試 (`ABORTED` / `CONCURRENT_EVALUATION_REJECTED`)。
  - 10. 規則設定錯誤容錯測試 (`INVALID_RULE`)。
  - 11. ReDoS 風險正則表達式攔截測試 (阻擋巢狀重疊量詞)。
  - 12. 零 JS 執行防禦驗證 (含惡意語意腳本無執行危害)。
  - 13. 計算樣式安全提取測試。

---

## 四、驗證結果

1. **專屬測試套件執行結果：**
   ```bash
   npm run test --prefix backend -- tests/static-evaluation-engine.test.ts
   # 結果：13 passed (13 tests), Duration: 442ms, Exit Code: 0
   ```
2. **後端全量迴歸測試（Offline）：**
   ```bash
   npm run test:offline --prefix backend
   # 結果：31 passed (31 test files), 404 passed (404 tests), Exit Code: 0
   ```
3. **前端 TypeScript 編譯與打包驗證：**
   ```bash
   npm run build --prefix frontend
   # 結果：tsc && vite build 成功完成 (built in 2.24s), 0 TypeScript Errors, Exit Code: 0
   ```

---

## 五、後續階段狀態宣告

- **INT-009-B-01 階段：** `PASS` (實作完成並通過完整檢驗)。
- **INT-009-B-02 階段（多測資題組規則庫整合）：** 嚴格維持 `NOT AUTHORIZED`。
- **INT-009-B-03 階段（前端評測介面與執行整合）：** 嚴格維持 `NOT AUTHORIZED`。
- **資料庫與遠端環境：** 零 Prisma Schema 修改、零 Migration、零連線 Supabase / Render。
