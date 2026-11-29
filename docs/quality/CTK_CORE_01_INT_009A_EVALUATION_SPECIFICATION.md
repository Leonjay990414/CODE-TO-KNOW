# CTK-CORE-01｜INT-009-A 術科沙盒多測資自動評測架構與 DOM/正規式檢核策略規格書
## Sandbox Code Multi-TestCase Evaluation Specification & DOM/Regex Strategy (R2.1 Revision)

**任務代號：** `CTK-CORE-01-INT-009-A-SPEC`  
**所屬批次：** `INT-009` (術科沙盒自動評測與 DOM 檢驗規格設計)  
**修訂版本：** `R2.1` (最終安全措辭、進度版本語意與官方規範依據補正)  
**設計日期：** 2026-11-29  
**技術決策：** 第一階段以 DOMParser 靜態免腳本解析為主，輔以樣式計算；暫不執行未信任同步腳本  
**核心修訂：** 釐清 `PracticalStepProgress` 勾選與代碼評測之語意分離、規範代碼修改與重新整理之 UI 狀態指引、嚴謹界定官方規範符合性之證據來源。

---

## 一、三維狀態解耦模型 (Three-Dimensional State Model)

為防止將「流程生命週期」、「自動答題評分」與「人工覆核進度」混為一談，本系統正式確立三維正交解耦狀態定義：

```
┌────────────────────────────────────────────────────────────────────────┐
│ 1. 評測流程狀態 (EvaluationExecutionStatus)                             │
│    • DRAFT         : 沙盒草稿編輯中，未觸發評測                         │
│    • SUBMITTED     : 提交不可變代碼快照，產生唯一 evaluationRunId       │
│    • QUEUED        : 排程等待中，準備解析環境                           │
│    • EVALUATING    : 評測斷言執行中 (DOMParser 靜態檢核優先)            │
│    • COMPLETED     : 流程正常執行完畢 (不論學生答對或答錯)               │
│    • ABORTED       : 流程非正常中斷 (使用者主動取消或看門狗逾時)         │
└────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ (僅在 COMPLETED 或 ABORTED 時賦值)
┌────────────────────────────────────────────────────────────────────────┐
│ 2. 自動評測判定 (EvaluationVerdict)                                    │
│    • ALL_PASSED       : 自動測資通過 (達標當前測試用例規定)             │
│    • PARTIALLY_PASSED : 部分測資通過 (依權重給予基本分，列出修正指引)    │
│    • FAILED           : 缺少核心標籤或觸發扣分地雷 (未達通過標準)       │
│    • EVALUATION_ERROR : 環境異常、超時或格式錯誤 (不扣除學生分數)       │
│    • INSUFFICIENT_DATA: 代碼過於空泛或無有效標籤 (無從評測，友善提示)   │
│    • USER_CANCELLED   : 使用者在評測中途主動點擊取消 (無系統錯誤，不扣分)│
└────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼ (獨立審查維度，絕不自動代表正式通過)
┌────────────────────────────────────────────────────────────────────────┐
│ 3. 人工審查狀態 (ManualReviewStatus)                                   │
│    • NOT_REQUIRED     : 該步驟為純代碼檢核題，無須人工審查              │
│    • PENDING_REVIEW   : 包含影像合成/美工主觀項目，等待人工/教師核驗     │
│    • APPROVED         : 人工覆核確認美工與版面合格                      │
│    • REJECTED         : 人工覆核退回 (需補強合成細節或尺寸精確度)        │
└────────────────────────────────────────────────────────────────────────┘
```

> [!CRITICAL]
> **狀態邊界與禁止混用鐵律：**
> 1. **`ABORTED` 不得自動等同 `EVALUATION_ERROR`**：
>    - 使用者主動取消時，`executionStatus = 'ABORTED'`，`verdict = 'USER_CANCELLED'`，不屬於系統錯誤，不扣分。
>    - 環境異常或逾時，`executionStatus = 'ABORTED'`，`verdict = 'EVALUATION_ERROR'`，同樣不扣除學生答題分數。
> 2. **`PENDING_REVIEW` 絕非正式通過**：
>    - 人工審查項目未經確認前，顯示藍色徽章「程式碼檢核完成 · 待人工核驗」，**UI 不得呈現綠色打勾標記**。

---

## 二、進度與代碼版本語意分離規範 (TASK-02 規範)

為杜絕因零 Schema 變更而曲解資料模型語意，正式確立以下原則：

1. **`PracticalStepProgress` 語意定義**：
   - 資料表中的 `isCompleted: Boolean` 僅代表**既有練習步驟之歷史勾選狀態**。
   - **絕對不得將舊有的 `isCompleted = true` 解讀為「目前的代碼依然通過最新自動評測」**。
2. **編輯內容與提交快照不一致時之 UI 狀態**：
   - 學生在編輯器敲入新字元導致本地代碼與上次評測快照不一致時，評測摘要卡片立即轉為警示狀態，顯示：
     > **「代碼已修改，需重新評測以驗證最新版本」**
   - 舊的評測結果卡片標記為已過期（Stale），不自動套用於當前編輯器內容。
3. **頁面重新載入後之狀態指引**：
   - 當學生重新載入網頁，因前端暫態評測結果已被重置，且現有資料庫並未記錄代碼快照與評測時間戳之綁定關聯，系統無法確認目前儲存的代碼是否與歷史評測相符。
   - 此時步驟卡片右側顯示提示：
     > **「目前代碼評測狀態尚未確認，建議點擊自動評測」**
   - 不自動清空既有步驟勾選，但明確標明代碼正確性未經當前環境重驗。
4. **Stateless MVP 能力邊界誠實聲明**：
   - **Stateless MVP 明確不具備跨登入、跨重新整理的評測版本追蹤與時間序列回溯能力**。
   - 全專案嚴禁宣稱或曲解既有資料模型具備評測版本綁定功能。

---

## 三、第一階段評測策略：DOMParser 靜態檢核優先 (TASK-01 & TASK-03)

鑑於瀏覽器單執行緒共享事件循環之物理極限，本專案在第一階段實作中確立以下核心評測策略：

### 1. 主要檢核引擎：原生 DOMParser
- **實作方式**：
  ```typescript
  const parser = new DOMParser();
  const doc = parser.parseFromString(safeHtmlCodeSnapshot, 'text/html');
  ```
- **核心優勢**：
  - 純靜態 DOM 樹建構，**完全不執行學生撰寫的 JavaScript 腳本**。
  - 從根本上避免了同步死迴圈（`while(true)`）導致瀏覽器分頁凍結無回應的 DoS 風險。
  - 足以覆蓋五大題組中 90% 以上的 HTML 語意標籤、iframe 佈局、`target` 屬性、文字無錯字、CSS 樣式宣告與表格結構檢查。
- **輸入防護機制**：
  - **長度上限**：限制傳入 `DOMParser` 的代碼總長度上限為 2MB，防止超大型字串引發記憶體耗竭。
  - **頻率節流**：設置至少 500ms 節流閥，防止高頻連續解析。
  - **ReDoS 防範**：靜態正規式檢查規則必須為線性 $O(N)$ 複雜度，嚴禁巢狀回溯正則。

### 2. 動態腳本執行之嚴格限制
- **當前階段限制**：**在尚未建立具備獨立執行與搶佔式強制中斷能力之沙盒環境（如獨立 Web Worker 或後端容器化沙盒）前，系統暫不支援需要執行未受信任同步 JavaScript 的正式評測**。
- 所有需要 JS 互動驗證之項目（如動態換圖、表單送出事件），在第一階段優先以靜態代碼綁定（如是否有監聽器語法、是否有符合規範之函式名稱）及人工覆核輔助，不強行在主執行緒中執行學生腳本。

---

## 四、官方規範符合性審查之證據邊界 (TASK-04 規範)

為確保工程規格與審查結論之誠實客觀，本專案將五大題組之規範比對證據嚴格區分為三個層級：

1. **第一層級：INT-003 Seed 資產核對 (Verified against Seed Code)**
   - 依據 `backend/prisma/seed-practical-tasks.ts`，確認 104301 至 104305 五大官方題組代碼、標題、畫布尺寸（1024px 水平居中）、素材路徑已 100% 入庫，無非官方第六題組。
2. **第二層級：現有教材內容核對 (Verified against Curriculum Database)**
   - 依據 `frontend/src/data/practicalTasksData.ts` 與 `unifiedPracticalCurriculumData.ts`，確認五大題組各自的 7~10 個操作步驟、地雷扣分點、CSS 樣式要求與真實素材檔案清單（含檔案名與位元組長度）已完成雙版本結構化梳理。
3. **第三層級：官方正式規範符合性審查 (Official 173003B12 Formal Document Compliance)**
   - 考量官方 17300 技能檢定中心之最新紙本評分表、未公開考場補充說明等原始實體文件，目前專案工作目錄僅有既有文字摘要與現有教材資產，**尚無逐字對照之官方 PDF 審查簽核紀錄**。
   - **措辭規範**：在取得並完成官方最新正式試題規範逐項比對前，**嚴禁宣稱「100% 回歸勞動部官方規範」或「已完成全量官方審核」**。當前規格僅可客觀陳述為：**「已嚴格對齊專案現存 INT-003 Seed 與教材資產，並依現有 17300 試題摘要建立評測基準」**。

---

## 五、統一 TestCase 資料規格定義 (TestCase Schema)

依據現有 INT-003 種子資產與教材資料庫，建立標準化測試規格：

```typescript
export type CheckStrategy = 'DOM_QUERY' | 'CODE_REGEX' | 'COMPUTED_STYLE' | 'MANUAL_AFFIRMATION';
export type RuleSeverity = 'FATAL' | 'CRITICAL' | 'NORMAL' | 'HINT';

export interface TestCaseRule {
  ruleId: string;
  name: string;
  strategy: CheckStrategy;
  severity: RuleSeverity;
  weight: number;
  
  targetFile?: string;
  selector?: string;
  attribute?: string;
  expectedValue?: string | number | boolean;
  
  regexPattern?: string;
  regexFlags?: string;
  
  computedProperty?: string;
  
  passMessage: string;
  failFeedback: {
    title: string;
    description: string;
    suggestedFixZh: string;
    referenceStepNumber?: number;
  };
}

export interface PracticalTestCase {
  testCaseId: string;
  taskId: number;
  taskCode: string;
  version: 'VERSION_A' | 'VERSION_B';
  category: 'STRUCTURE' | 'LAYOUT' | 'CONTENT' | 'INTERACTION' | 'STANDARDS';
  title: string;
  description: string;
  isRequired: boolean;
  manualReviewStatus: 'NOT_REQUIRED' | 'PENDING_REVIEW';
  rules: TestCaseRule[];
}
```

---

## 六、評測結果資料契約 (EvaluationSummaryDto)

```typescript
export interface RuleExecutionResult {
  ruleId: string;
  passed: boolean;
  actualValue?: string | number | null;
  feedbackMessage: string;
}

export interface TestCaseExecutionResult {
  testCaseId: string;
  title: string;
  isPassed: boolean;
  scoreEarned: number;
  maxScore: number;
  evaluatedAt: string;
  ruleResults: RuleExecutionResult[];
}

export interface EvaluationSummaryDto {
  taskId: number;
  taskCode: string;
  version: 'VERSION_A' | 'VERSION_B';
  evaluationRunId: string;                     // 單次評測 UUID
  executionStatus: EvaluationExecutionStatus;  // COMPLETED | ABORTED
  verdict?: EvaluationVerdict;                 // ALL_PASSED | PARTIALLY_PASSED | FAILED | EVALUATION_ERROR | INSUFFICIENT_DATA | USER_CANCELLED
  manualReviewStatus: ManualReviewStatus;      // NOT_REQUIRED | PENDING_REVIEW | APPROVED | REJECTED
  totalScore: number;                          // 0 ~ 100
  passRate: number;                            // 0.0 ~ 1.0
  passedCount: number;
  failedCount: number;
  evaluatedAt: string;
  durationMs: number;
  results: TestCaseExecutionResult[];
  diagnosticReport: {
    criticalGaps: string[];
    improvementHints: string[];
  };
}
```
