# CODE TO KNOW｜第 0 波第三批執行計畫
# Wave 0 — Batch 3 Execution Plan

文件編號：`W0B2-DOC-010`  
版本：v1.0.0  
基準分支：`develop` (HEAD: `763d649`)  
執行範圍：歷史原型標記、文件衝突收斂、候選工作正式化歸檔、第 1 至第 7 波啟動準備  
前置參照文件：
- `docs/master/wave0/batch2/W0B2_ISSUE_MASTER_LIST.md`
- `docs/master/wave0/batch2/W0B2_PROTOTYPE_TO_PRODUCTION_MAPPING.md`
- `docs/master/wave0/batch2/W0B2_P01_P20_UID_CROSSCHECK.md`

---

## 一、第三批任務目標與定位

「第 0 波・第三批（Wave 0 — Batch 3）」是第 0 波全專案盤點收斂的最後收尾批次。其主要任務為：
1. **歷史成果正式歸檔與免責標記**：在不刪除任何檔案原則下，為 `prototype/` 與 `games/` 建立清晰的歷史歸檔說明檔，避免後續開發誤用舊原型。
2. **文件數據衝突正式校正**：統一全專案頁面數（27 頁）、元件數（22 個 TSX 元件 + 1 個 common/index.ts）、測試數量（60 個測試檔、637 項測試通過）。
3. **候選工作正式納入追蹤**：將第二批識別出的 9 項候選工作 (`CAND-P01-001`～`CAND-P16-001`) 正式映射至 P01～P20 既有階段中，維持 226 UID 不變，確保後續波次開發時有清晰規格與歸屬。
4. **問題清單（21 項）落地排程**：將 `W0B2_ISSUE_MASTER_LIST.md` 中的 21 項問題精確指派至第 1 至第 7 波執行路徑。
5. **建立第 1 波啟動門檻與準入清單**：產出第 0 波總結結案報告與第 1 波（P01～P04 核心學習體系深化）之啟動指南。

---

## 二、第三批主要執行任務拆解

### 任務 1：歷史原型封存與導引標記（ARCHIVE NOTICE）
- **目標**：在 `prototype/` 與根目錄 `games/` 新增 `README.md`，明確標註其為歷史靜態原型，不具備雲端同步、後端 API 或身分驗證能力，引導開發者移步至 `frontend/src/` 正式 React 模組。
- **具體動作**：
  1. 建立 `prototype/README.md`：說明 FEAT-001～FEAT-018 原型已全數遷移至 `frontend/src/pages/public/` 與 `frontend/src/pages/student/practical/`。
  2. 建立 `games/README.md`：說明遊戲模組已整合至前端單頁應用架構（如 `CodeCombatPage.tsx`、`AlgoWorldPage.tsx`、`SyntaxSniperPage.tsx`），根目錄 games 為歷史占位符號。
- **限制**：嚴格禁止刪除或移動 `prototype/` 與 `games/` 內任何既有檔案。

---

### 任務 2：文件數據衝突收斂與歷史文件過期標記
- **目標**：解決 [W0B2_ISSUE_MASTER_LIST.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/master/wave0/batch2/W0B2_ISSUE_MASTER_LIST.md) 中之 `ISS-INC-001`、`ISS-INC-002`、`ISS-INC-003`、`ISS-INC-004`。
- **具體動作**：
  1. 建立統一專案指標說明檔 `docs/master/PROJECT_CANONICAL_METRICS.md`，明定官方基準：
     - 總註冊頁面：27 頁（21 公開/學生/教師/管理 + 5 術科實作題組 + 1 系統運維監控）。
     - 前端元件庫：22 個獨立 `.tsx` 元件檔（19 根目錄 + 3 通用）+ 1 個 `common/index.ts` 聚合出口。
     - 單元與整合測試：實體 62 個測試檔案、641 項案例（安全離線模式下 60 檔、637 項測試 100% 通過；2 檔 DB 整合測試受限於本機無 PG17 測試容器）。
  2. 標記歷史階段報告（如 `PROJECT_20_PHASE_PROGRESS_FINAL_20261115.md` 等）之時間戳記，註明歷史進度 49.166860% 與目前實作狀態之關聯性，避免新進工程師混淆。

---

### 任務 3：226 UID 之外 9 項候選工作（CAND）正式化歸檔
- **目標**：將第二批所發掘的實際代碼成果納入追蹤系統（解決 `ISS-GAP-007`）。
- **映射對應表**：
  | 候選工作編號 | 項目名稱 | 歸屬階段 | 執行波次 | 後續處理方針 |
  |:---|:---|:---:|:---:|:---|
  | `CAND-P01-001` | 術科題組代碼範本整合載入器 | P01 | 第 1 波 | 作為 P01-WEB-001 實作附屬強化模組 |
  | `CAND-P04-001` | 系統歷史架構遷移與向下相容說明 | P04 | 第 1 波 | 補充於系統基礎文件庫 |
  | `CAND-P10-001` | 雙向即時 WebRTC / 協作編輯器適配器 | P10 | 第 3 波 | 規劃入線上白板與協作教學體系 |
  | `CAND-P11-001` | 智慧自適應題目推薦引擎 (Adaptive) | P11 | 第 5 波 | 銜接 AI 弱點診斷與自動出題機制 |
  | `CAND-P14-001` | 遊戲錯題快速復原與重試沙盒 (Retry) | P14 | 第 5 波 | 整合進錯題本與遊戲關卡重試流程 |
  | `CAND-P14-002` | 虛擬星幣獎勵商城原型 (Shop) | P14 | 第 5 波 | 納入遊戲化獎勵激勵機制 |
  | `CAND-P15-001` | 雲端資料同步離線隊列 (Offline Sync) | P15 | 第 4 波 | 納入進度同步與容錯快取機制 |
  | `CAND-P16-001` | 系統操作行為安全稽核日誌 (Audit Trail)| P16 | 第 6 波 | 整合至 L5 運維日誌脫敏與審計模組 |
  | `CAND-P16-002` | 全站功能開關動態配置中心 (Feature Flags)| P16 | 第 6 波 | 納入平台運維管理後台 |

---

### 任務 4：21 項收斂議題（ISSUE LIST）之後續波次排程
依據 [W0B2_ISSUE_MASTER_LIST.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/master/wave0/batch2/W0B2_ISSUE_MASTER_LIST.md)，將各問題安排至正式開發波次：

```mermaid
flowchart TD
    W0B3["第 0 波 第三批\n歷史歸檔與指標統整\n(ISS-DUP-001~006, ISS-INC-001~004)"] --> W1["第 1 波: 核心學習 (P01~P04)\n(ISS-GAP-006 術科題組深化)"]
    W1 --> W2["第 2 波: 評量題庫 (P05~P07)\n(ISS-GAP-005 題庫解析擴充)"]
    W2 --> W3["第 3 波: 教師與班級 (P08~P10)\n(ISS-GAP-003, ISS-GAP-004 RBAC/指派)"]
    W3 --> W4["第 4 波: 後端與資料庫 (P12~P13, P15)\n(ISS-GAP-001, ISS-GAP-002 遊戲作業API/DB)"]
    W4 --> W5["第 5 波: AI與遊戲化 (P11, P14)\n(P14-GAM-014/015 正式雲端化)"]
    W5 --> W6["第 6 波: 系統運維 (P16, P18)\n(ISS-GAP-010 L4/L5 路由實體守護)"]
    W6 --> W7["第 7 波: 整合發布 (P19~P20)\n(ISS-GAP-011, Git Release & Render)"]
```

---

## 三、第 0 波第三批產出文件規劃

第三批執行時將產出以下 3 份正式交付文件於 `docs/master/wave0/batch3/`：
1. `W0B3_HISTORICAL_ARCHIVE_REGISTER.md`：原型與歷史文件封存註冊清冊。
2. `W0B3_MASTER_METRICS_AND_GLOSSARY.md`：全專案權威指標、詞彙與基準規範。
3. `W0B3_WAVE0_FINAL_CONSOLIDATION_REPORT.md`：第 0 波（Batch 1 + Batch 2 + Batch 3）完整結案報告與第 1 波啟動授權建議書。

---

## 四、安全與品質查核準則

第三批執行同樣遵循最高安全原則：
- 僅新增說明與對照文件，不改動現有功能程式碼。
- 不刪除任何既有程式碼或歷史原型檔案。
- 不執行未授權之 Git Commit、Push、Merge 或 Deploy。
- 產出需具備完整 Markdown 與超連結，方便隨時跨文件追溯。
