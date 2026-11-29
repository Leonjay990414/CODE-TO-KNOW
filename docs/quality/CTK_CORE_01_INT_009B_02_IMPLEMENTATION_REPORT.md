# CTK-CORE-01｜INT-009-B-02 官方術科評測規則庫實作報告

**任務代號：** `CTK-CORE-01-INT-009-B-02`  
**任務名稱：** 官方術科評測規則庫建立與核心引擎整合  
**WAVE：** UNKNOWN（依專案治理規範嚴禁自行編造）  
**BATCH：** INT-009-B  
**TASK 階段：** B-02  
**執行模式：** APPROVED — IMPLEMENTATION AUTHORIZED  
**實作狀態：** IMPLEMENTATION COMPLETE  
**前置依賴：** INT-009-B-01 PASS WITH OBSERVATIONS (B-01-GOVERNANCE-CLOSURE)  
**後續授權：** INT-009-B-03 嚴格維持 `NOT AUTHORIZED`（UI 串接未授權）  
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
| INT-009-B-02 | IMPLEMENTATION COMPLETE（待驗收） | 本次任務交付 |
| INT-009-B-03 | NOT AUTHORIZED | 嚴格未授權 |
| CTK-CORE-01 整體加權進度 | UNCALCULATED | 嚴禁自行推算 |
| 原 20 Phase 專案基準 | 49.166860% LOCKED | 嚴禁更動 |
| P10 階段進度 | 8.00% LOCKED | 嚴禁更動 |
| Master Wave | UNKNOWN | 嚴禁編造 |
| Preview Deployment Batch | UNKNOWN | 嚴禁編造 |
| 最終期限 | 2026-12-13 23:59:59 | 嚴禁更動 |

---

## 二、實作目標與規則庫架構設計

### 1. 核心定位
本模組實作於 `frontend/src/data/officialPracticalRules.ts`，為勞動部 17300 網頁設計丙級五大官方術科題組建立專屬之靜態評測規則庫，並直接整合於 INT-009-B-01 靜態 DOMParser 核心評測引擎。

### 2. 嚴格可追溯性與零編造規則原則
規則庫所有檢驗項目均 100% 嚴格追溯至以下官方試題規範與既有資料資產：
- 勞動部勞動力發展署技能檢定中心 173003B12 術科試題說明與評分表
- 173003B13 檢定用檔案與素材清單
- `frontend/src/data/practicalTasksData.ts` 既有五大題組規格定義與示範骨架
- 絕無任何憑空捏造之規則；未經官方試題佐證者一律不予納入。

### 3. 五大題組規則統計與出處對照表

| 題組代碼 | 題組名稱 | 規則數量 | 評測策略分佈 | 嚴重等級分佈 | 核心官方出處 |
|---|---|---|---|---|---|
| **17300-104301** | 校園社團介紹網 | 7 條 | DOM_QUERY: 4<br>TEXT_CONTENT: 2<br>CODE_REGEX: 1 | FATAL: 2<br>CRITICAL: 2<br>NORMAL: 2<br>HINT: 1 | 173003B12 104301 參、測試說明 一、首頁設計 (一)~(六) 與 二、社團介紹選單 |
| **17300-104302** | 運動廣場連結網 | 7 條 | DOM_QUERY: 4<br>TEXT_CONTENT: 2<br>CODE_REGEX: 1 | FATAL: 2<br>CRITICAL: 3<br>NORMAL: 1<br>HINT: 1 | 173003B12 104302 參、測試說明 一、首頁設計 (一)~(五) 與 二、選單區 |
| **17300-104303** | 國家公園介紹網 | 7 條 | DOM_QUERY: 5<br>TEXT_CONTENT: 2 | FATAL: 2<br>CRITICAL: 2<br>NORMAL: 2<br>HINT: 1 | 173003B12 104303 參、測試說明 一、首頁設計 (一)~(四) 與 二、選單區 (park.mp3 下載) |
| **17300-104304** | 網路行銷購物網 | 7 條 | DOM_QUERY: 6<br>TEXT_CONTENT: 1 | FATAL: 1<br>CRITICAL: 3<br>NORMAL: 3 | 173003B12 104304 參、測試說明 一、首頁設計 (一)~(三)、二、網頁內容區與三、頁尾區 |
| **17300-104305** | 書曼的旅遊相簿 | 7 條 | DOM_QUERY: 6<br>TEXT_CONTENT: 1 | FATAL: 2<br>CRITICAL: 3<br>NORMAL: 2 | 173003B12 104305 參、測試說明 一、首頁設計 (一)~(四) 與 二、選單區 (0501.mp3、album5、0507.jpg) |
| **總計** | **5 大官方題組** | **35 條** | **全數相容純靜態引擎** | **零誤判扣分防禦** | **100% 官方試題可追溯** |

### 4. 資料結構標準
每條規則均實作 `OfficialTaskRule` 介面，完全擴展並相容 `TestCaseRule`：
```typescript
export interface OfficialTaskRule extends TestCaseRule {
  taskId: number;                      // 題組數字編號 (1~5)
  taskCode: string;                    // 試題代碼 (例如 "17300-104301")
  ruleName: string;                    // 規則中文名稱
  description: string;                 // 詳細檢驗說明
  evaluationStrategy: CheckStrategy;   // DOM_QUERY | CODE_REGEX | TEXT_CONTENT | COMPUTED_STYLE
  sourceReference: string;             // 精確官方條款出處
  enabled: boolean;                    // 是否啟用
  manualReviewRequired?: boolean;      // 是否需人工評閱
}
```

### 5. 引擎整合與便捷入口
導出高階封裝函式供未來評測呼叫：
- `getOfficialTaskRules(taskIdOrCode, options?)`: 獲取題組專屬規則。
- `getAllOfficialTaskRules()`: 獲取全題組規則庫字典。
- `getOfficialRuleById(ruleId)`: 查詢單條規則。
- `evaluateTaskHtml(taskIdOrCode, html, options?)`: 便捷評測入口，自動封裝 `EvaluationInput`、呼叫 `evaluateStaticHtml`，若遇無效題組或空規則則安全回傳 `INSUFFICIENT_DATA`。
- `normalizeTaskId(taskIdOrCode)`: 支援 `1`、`"1"`、`"104301"`、`"17300-104301"` 等多種格式輸入正規化。

---

## 三、修改與新增檔案清單

### 1. 新增規則庫實作檔案
- `frontend/src/data/officialPracticalRules.ts` (全新實作，共 1010 行)
  - 包含 `TASK_104301_RULES` 至 `TASK_104305_RULES` 共 35 條評測規則。
  - 包含題組映射、正規化、查詢與評測執行入口函式。

### 2. 增強核心引擎檔案
- `frontend/src/utils/staticEvaluationEngine.ts` (更新)
  - 於 `matchesSelector` 增加標準 CSS 選擇器群組支援（逗號分隔，例如 `header img, .site-header img`），維持 100% 原生與 Node.js 輕量抽象雙環境相容。

### 3. 新增單元測試檔案
- `backend/tests/official-practical-rules.test.ts` (全新測試套件，共 258 行，15 項測試全數通過)
  - 1. 規則庫載入與資料結構完整性（4 項測試）：欄位完整性、出處追溯、正規化、規則檢索。
  - 2. 正向評測（5 項測試）：五大題組官方示範骨架全數獲得 `ALL_PASSED` (100 分)。
  - 3. 負向評測（4 項測試）：針對缺少 iframe、缺少 target、缺少 download、跑馬燈錯字、缺少 autoplay 等試題扣分點進行準確攔截。
  - 4. 題組隔離性與防呆（2 項測試）：題組一代碼於題組二規則大幅失敗，杜絕跨題混用；無效題號回傳 `INSUFFICIENT_DATA`。

---

## 四、驗證結果

### 1. 專屬規則庫單元測試
```bash
npm run test:offline --prefix backend -- tests/official-practical-rules.test.ts
```
- **執行結果：** `1 passed (1 test file), 15 passed (15 tests)`
- **耗時：** 577ms
- **Exit Code：** 0

### 2. 核心評測引擎回歸測試
```bash
npm run test:offline --prefix backend -- tests/static-evaluation-engine.test.ts
```
- **執行結果：** `1 passed (1 test file), 13 passed (13 tests)`
- **耗時：** 544ms
- **Exit Code：** 0

### 3. 後端全域離線測試回歸檢核
```bash
npm run test:offline --prefix backend
```
- **執行結果：** `32 passed (32 test files), 419 passed (419 tests)`
- **耗時：** 6.49s
- **Exit Code：** 0 (零退化，既有 404 項測試 + 本次 15 項新測試全數通過)

### 4. 前端 TypeScript 與生產建構驗證
```bash
npm run build --prefix frontend
```
- **執行結果：** `tsc && vite build` 順利產出 `dist/`，零 TypeScript 型別錯誤，1676 模組轉換完成。
- **Exit Code：** 0

---

## 五、安全邊界與授權範疇落實確認

1. **零 JavaScript 執行：** 評測規則純依賴 DOM 標籤、屬性、文字與安全正則，絕不執行使用者腳本。
2. **零資料庫更動：** 未修改 Prisma Schema，未執行任何 migration，未連線至 Supabase 生產庫。
3. **安全邊界未減弱：** 2MB 上限、500ms 節流冷卻、單一併發鎖、250 字元正則上限完全維持。
4. **INT-009-B-03 範疇隔離：** 未建立任何 UI 評測按鈕、未串接前端評測元件，嚴格維持 `NOT AUTHORIZED`。
5. **Git 與治理狀態：** 本次任務為實作交付，無未授權之 git commit、push 或 merge。
