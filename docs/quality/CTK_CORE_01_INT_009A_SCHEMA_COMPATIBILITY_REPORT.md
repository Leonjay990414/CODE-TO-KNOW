# CTK-CORE-01｜INT-009-A 評測狀態機與零 Schema 變更相容性架構報告
## Evaluation State Machine & Zero-Schema Compatibility Architecture (R2.1 Revision)

**任務代號：** `CTK-CORE-01-INT-009-A-SCHEMA`  
**所屬批次：** `INT-009` (術科沙盒自動評測與 DOM 檢驗規格設計)  
**修訂版本：** `R2.1` (最終安全措辭、進度版本語意與官方規範依據補正)  
**設計日期：** 2026-11-29  
**架構決策：** OPTION A — ZERO SCHEMA CHANGE (Stateless MVP 方案)  
**核心修訂：** 嚴格界定 `PracticalStepProgress` 僅代表練習步驟勾選，嚴禁曲解為評測版本追蹤；明訂編輯與重新整理之 UI 指引；揭露資料模型真實局限。

---

## 一、三維解耦狀態機與生命週期流轉

```
[流程維度: EvaluationExecutionStatus]
                   ┌──────────────┐
                   │    DRAFT     │ (沙盒草稿編輯中)
                   └──────┬───────┘
                          │ 點擊「提交並評測」
                          ▼
                   ┌──────────────┐
                   │  SUBMITTED   │ (鎖定不可變代碼快照，產生唯一 evaluationRunId)
                   └──────┬───────┘
                          │ 進入評測排程
                          ▼
                   ┌──────────────┐
                   │    QUEUED    │ (佇列排隊，準備解析環境)
                   └──────┬───────┘
                          │ 載入 DOMParser 靜態解析 (免腳本優先)
                          ▼
                   ┌──────────────┐
     ┌────────────►│  EVALUATING  │ (執行靜態規則斷言)
     │             └──────┬───────┘
     │                    │
     │                    ├─── [使用者點擊取消] ──────► ABORTED (verdict: USER_CANCELLED)
     │                    ├─── [逾時 (>3s) / 格式異常] ─► ABORTED (verdict: EVALUATION_ERROR)
     │                    │
     │                    └─── [完成測資斷言] ────────► COMPLETED
     │                            │
     └── 重試 (上限 2 次) ────────┴──────────────────────────┐
                                                             │
                                                             ▼
[判定維度: EvaluationVerdict] (僅在 COMPLETED 或 ABORTED 時賦值)
┌────────────────────────────────────────────────────────────────────────┐
│ • ALL_PASSED        : 自動測資通過 (解鎖對應步驟勾選)                   │
│ • PARTIALLY_PASSED  : 部分測資通過 (得基本分，列出修正清單)             │
│ • FAILED            : 核心結構缺失或嚴重不符合 (紅燈)                   │
│ • EVALUATION_ERROR  : 環境異常或逾時 (灰燈，不扣分，提供重試按鈕)        │
│ • INSUFFICIENT_DATA : 代碼過於空泛 (無從評測，友善提示)                 │
│ • USER_CANCELLED    : 使用者主動取消 (不扣分，無系統錯誤)               │
└────────────────────────────────────────────────────────────────────────┘
                                     │
                                     ▼
[人工審查維度: ManualReviewStatus] (獨立於自動通過，絕不被 UI 當作正式通過)
┌────────────────────────────────────────────────────────────────────────┐
│ • NOT_REQUIRED      : 純代碼題，無須人工審核                           │
│ • PENDING_REVIEW    : 包含影像合成/美工，待人工覆核 (藍色待審徽章)      │
│ • APPROVED          : 人工覆核合格                                     │
│ • REJECTED          : 人工覆核退回 (需補強細節)                        │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 二、進度與代碼版本語意分離規範 (TASK-02 規範)

為杜絕因零 Schema 變更而曲解資料庫語意，本架構正式確立以下核心規則：

### 1. `PracticalStepProgress` 的真實資料語意
- 在現有 INT-003 資料庫結構中：
  ```prisma
  model PracticalStepProgress {
    id          String    @id @default(uuid())
    progressId  String
    stepId      String
    isCompleted Boolean   @default(false)
    completedAt DateTime?
  }
  ```
  `PracticalStepProgress` **僅記錄學生在該練習步驟上的「手動/自動勾選完成狀態」與時間戳記**。
- **鐵律：絕對不得將既有的 `isCompleted = true` 解讀為「目前編輯器中的代碼依然通過自動評測」**。該欄位完全不具備程式碼 Hash、測資版本或驗證結果的記錄能力。

### 2. 編輯內容與提交快照不一致時之處理
- 評測執行前，系統鎖定不可變代碼快照；評測完成後產生當次評測摘要。
- **一旦學生在編輯器中修改代碼**（導致當前內容與上次評測快照 Hash 不符），前端評測摘要卡片立即切換為提示狀態：
  > **「代碼已修改，需重新評測以驗證最新版本」**
- 先前顯示的通過/扣分細項卡片標記為已過期（Stale），不自動賦予當前修改後的代碼。

### 3. 頁面重新載入後之狀態指引
- 當學生關閉瀏覽器、切換分頁或重新整理網頁時，由於前端記憶體中的評測摘要被清除，而資料庫僅存有歷史 `isCompleted: true`，系統無法確認目前資料庫保存的代碼是否能通過最新測資。
- 此時步驟卡片右側顯示客觀狀態：
  > **「目前代碼評測狀態尚未確認，建議點擊自動評測」**
- **不主動撤銷既有步驟完成狀態**（避免學生重複勾選的挫折），但誠實告知代碼狀態未經重驗。

### 4. Stateless MVP 之能力邊界聲明
- **Stateless MVP 明確不具備跨登入、跨重新整理的評測版本追蹤能力**。
- 所有的評測報告、扣分建議、規則得分均屬於客戶端暫態計算（Client-side Ephemeral State）。
- 嚴禁為了迎合「零 Schema 變更」而宣稱既有資料庫能做到版本追蹤。

### 5. 程式碼修改後之進度撤銷決策：`NEEDS DESIGN DECISION`
- 現有 API `POST /api/practical-tasks/:taskId/progress` 僅接收 `completedStepIds: string[]`。
- 若學生修改了代碼，系統是否應「強制撤銷」先前已標記為完成的步驟？
  - **MVP 當前決策**：不主動撤銷資料庫勾選（避免誤刪學生進度），僅在前端以視覺提示代碼已修改。
  - **未來升級決策（標記 NEEDS DESIGN DECISION）**：若 PO 與教學團隊要求嚴格的「代碼與步驟雙向綁定撤銷」，則必須實施 Option B，在資料庫建立 `PracticalEvaluationRun` 與 `codeHash` 關聯。

---

## 三、方案評估與決策

| 評估維度 | 方案 A (Stateless MVP - 本次採納) | 方案 B (Minimal Schema - 延後) |
|---|:---:|:---:|
| **Prisma Schema 變更** | **0 行 (Zero Change)** | +2 個 Model (~50 行) |
| **Database Migration** | **不需要 (Zero Risk)** | 需要 (存在失敗與回滾風險) |
| **對既有功能相容性** | **100% 向後相容** | 需處理舊有孤兒記錄相容 |
| **歷史時間序列能力** | **無 (僅前端暫存當次報告)** | 有 (支援歷次 Run 完整追蹤) |
| **進度撤銷與版本綁定** | **維持既有完成狀態 (標記 NEEDS DESIGN DECISION)** | 支援 codeHash 精準撤銷與版本鎖定 |
| **衝刺適切性 (2026-12-13)** | **極高 (專注當前評測反饋)** | 較低 (增加發布負擔) |

**結論：正式確認採納 OPTION A — STATELESS MVP。**
