# CTK-CORE-01｜INT-009-A-R1 術科沙盒自動評測規格一致性與安全邊界補正審查報告
## Sandbox Evaluation Specification Consistency & Security Boundary Remediation Report

**任務代號：** `CTK-CORE-01-INT-009-A-R1`  
**所屬批次：** `INT-009` (術科沙盒自動評測與 DOM 檢驗規格設計)  
**WAVE：** `UNKNOWN` (依專案治理準則，嚴格禁止自行編造)  
**任務分類：** PLAN / SECURITY REVIEW / DOCUMENTATION  
**審查日期：** 2026-11-29  
**授權狀態：** 文件補正授權完成  
**功能實作狀態：** `NOT AUTHORIZED` (嚴格保持唯讀治理邊界)  
**補正結論：** **REMEDIED & VERIFIED / READY FOR FINAL ACCEPTANCE**  

---

## 一、目前正式階段進度基準

| 項目 | 狀態 / 鎖定指標值 | 治理說明 |
|---|:---:|---|
| **INT-001 ～ INT-007** | **7／7 PASS** | 既有前七項垂直整合衝刺批次全數通過 |
| **INT-008-A** | **DESIGN COMPLETE** | 模考歷程規格設計核准 |
| **INT-008-B** | **PASS** | 後端實作獨立驗收通過 |
| **INT-008-C** | **CLOSED / PASS WITH OBSERVATIONS** | 前端整合通過實機驗收，完成治理對齊 |
| **INT-009-A** | **DESIGN COMPLETE (R1 REVISED)** | **本次規格設計、安全架構與相容性補正全數通過** |
| **INT-009-B** | **NOT AUTHORIZED** | 待 PO 核發實作任務指令 |
| **CTK-CORE-01 整體加權進度** | **UNCALCULATED** | 待全專案需求盤點後依精確公式核算 |
| **原 20 Phase 專案基準** | **49.166860% LOCKED** | 既有進度基準凍結鎖定，未經正式審查不得擅改 |
| **P10 階段進度** | **8.00% LOCKED** | 既有基準凍結鎖定 |
| **Master Wave** | **UNKNOWN** | 嚴格禁止自行編造 |
| **Preview Deployment Batch** | **UNKNOWN** | 待預覽環境重新對齊後確認 |
| **最終期限** | **2026-12-13 23:59:59** | 專案里程碑最終期限 |

---

## 二、R1 五大補正任務執行與成果核對

### TASK-01｜統一評測狀態與結果定義 (Status Decoupling)
- **問題診斷**：原規格書中將流程執行階段（如 `QUEUED`, `EVALUATING`）與評測成績（如 `PASSED`, `PARTIAL`, `FAILED`）混置於同一狀態機中，且型別定義出現 `ALL_PASSED` vs `PASSED`、`PARTIALLY_PASSED` vs `PARTIAL` 之命名衝突。
- **補正成果**：
  1. **正式正交解耦為雙維度**：
     - **流程狀態 (`EvaluationExecutionStatus`)**：`DRAFT` → `SUBMITTED` → `QUEUED` → `EVALUATING` → `COMPLETED` / `ABORTED`。
     - **判定結果 (`EvaluationVerdict`)**：`ALL_PASSED`、`PARTIALLY_PASSED`、`FAILED`、`EVALUATION_ERROR`、`INSUFFICIENT_DATA`、`NEEDS_MANUAL_REVIEW`。
  2. **消除所有命名歧異**：在 DTO 與型別系統中全面廢除 `PASSED` 與 `PARTIAL` 簡寫，統一採用標準列舉；`verdict` 僅在流程達終態（`COMPLETED` 或 `ABORTED`）時賦值，執行中嚴格為 `undefined`。
- **修改文檔**：`CTK_CORE_01_INT_009A_EVALUATION_SPECIFICATION.md`、`CTK_CORE_01_INT_009A_SCHEMA_COMPATIBILITY_REPORT.md`。

---

### TASK-02｜補強安全隔離設計 (Security Review & Iframe Boundaries)
- **問題診斷**：原安全審查未明確披露瀏覽器 Iframe 執行緒局限性，且缺乏父子視窗 postMessage 驗證細節與資源回收程序。
- **補正成果**：
  1. **Iframe 隔離能力與局限性誠實披露**：
     - 明訂沙盒只給 `sandbox="allow-scripts"`，**絕對禁止 `allow-same-origin`**，沙盒來源強制為 `null`，無法存取主頁面 Cookies / Storage。
     - **執行緒局限性**：誠實指出沙盒在同一瀏覽器分頁下共享執行緒，同步死迴圈（`while(true)`）會凍結渲染行程。
     - **架構對策**：實施分層檢驗，五大題組中 90% 的 DOM/樣式檢核優先採用 **Tier-1 靜態免腳本檢驗 (Inert Evaluation)**，完全不執行學生 JS 腳本，從根源免疫 DoS 死迴圈。
  2. **嚴格 PostMessage 協定**：
     - 驗證 `event.source === iframeElement.contentWindow`。
     - 驗證 `event.origin === "null"`。
     - 每次評測由父視窗生成隨機 UUID `evaluationRunId`，子視窗回傳必須一致，逾時或過期 RunId 一律拋棄。
     - 嚴格校驗 Payload Schema，禁止動態執行未知指令。
  3. **超時中斷與完整銷毀程序**：
     - 逾時（>3000ms）或中斷時，依序執行：`clearTimeout` → `removeEventListener` → `iframe.remove()` → `URL.revokeObjectURL()` → 標記 `ABORTED` / `EVALUATION_ERROR`。
  4. **絕對禁止傳遞主應用憑證**：父視窗嚴禁將 Token、JWT 或使用者隱私傳入沙盒。
- **修改文檔**：`CTK_CORE_01_INT_009A_SECURITY_REVIEW.md`。

---

### TASK-03｜重新確認零 Schema 變更方案 (Stateless MVP)
- **問題診斷**：原相容性報告對零 Schema 變更的資料落盤範圍描述不夠精確，容易誤導為資料庫能持久化評測日誌。
- **補正成果**：
  1. **明確定位為 Option A — Stateless MVP**：
     - 測資規格集（`PracticalTestCase`）以版本化靜態 TypeScript 代碼維護，**資料庫 0 修改**。
     - 輸入讀取現有 `PracticalProgress` 表的代碼快照欄位。
     - 資料庫**僅更新**對應步驟的 `PracticalStepProgress.isCompleted = true` 與 `completedAt`。
     - 詳細評測報告（包含各項測資結果、分數、扣分建議）僅為**前端記憶體暫態計算與呈現**。
  2. **誠實披露功能局限性**：
     - 無法跨登入提供「術科評測分數歷史消長曲線」（如需此功能需在未來階段採納 Option B）。
     - 重新整理頁面後，步驟完成標記保留，但評測報告彈窗重置，需再次點擊評測即時演算。
- **修改文檔**：`CTK_CORE_01_INT_009A_SCHEMA_COMPATIBILITY_REPORT.md`。

---

### TASK-04｜擴充測試計畫 (Test Plan Matrix)
- **問題診斷**：原測試計畫主要著重 Happy Path 與基礎錯誤，缺少惡意通訊攻擊、併發防抖與題組專屬斷言。
- **補正成果**：
  - 由原先 10 項擴充為 **18 大整合測試案例**，涵蓋三大測試集群：
    1. **安全隔離類**：`TC-SEC-01` (偽造 postMessage)、`TC-SEC-02` (格式錯誤 Payload)、`TC-SEC-03` (過期 RunId)、`TC-SEC-04` (逾時資源銷毀清理)、`TC-SEC-05` (CSP 外洩阻絕)。
    2. **強韌性與狀態類**：`TC-ROB-01` (重複提交防抖 Throttle)、`TC-ROB-02` (超過重試上限 ABORT)、`TC-ROB-03` (評測中編輯代碼快照凍結)、`TC-ROB-04` (版本不一致隔離)、`TC-ROB-05` (系統錯誤不扣分隔離)、`TC-ROB-06` (空檔案判定為 INSUFFICIENT_DATA)。
    3. **五大題組專屬功能類**：`TC-TASK-01` (Task 1 iframe 佈局)、`TC-TASK-02` (Task 2 跑馬燈與音訊)、`TC-TASK-03` (Task 3 Flex/Grid 相簿)、`TC-TASK-04` (Task 4 購物表單必填校驗)、`TC-TASK-05` (Task 5 CSS 動畫轉場)、`TC-TASK-06` (人工審查相容)、`TC-TASK-07` (部分通過扣分診斷)。
- **修改文檔**：`CTK_CORE_01_INT_009A_TEST_PLAN.md`。

---

### TASK-05｜文件一致性與治理驗收 (Governance Alignment)
- **交付與更新清單**：
  1. `docs/quality/CTK_CORE_01_INT_009A_EVALUATION_SPECIFICATION.md` (R1 狀態正交解耦、TestCase Schema)
  2. `docs/quality/CTK_CORE_01_INT_009A_SECURITY_REVIEW.md` (R1 安全局限、免腳本檢驗、postMessage 協定與銷毀)
  3. `docs/quality/CTK_CORE_01_INT_009A_SCHEMA_COMPATIBILITY_REPORT.md` (R1 解耦狀態機、Stateless MVP 定位與局限)
  4. `docs/quality/CTK_CORE_01_INT_009A_TEST_PLAN.md` (R1 18 大測試矩陣)
  5. `docs/quality/CTK_CORE_01_INT_009A_ACCEPTANCE_REPORT.md` (R1 驗收結論 DESIGN COMPLETE R1 REVISED)
  6. `docs/master/CTK_CORE_01_TASK_REGISTER.md` (更新 INT-009-A 狀態登記為 DESIGN COMPLETE R1 REVISED)
  7. `docs/quality/CTK_CORE_01_INT_009A_R1_REVIEW_REPORT.md` (本文件，補正審查總結)

---

## 三、治理紅線遵循自查 (Self-Audit of Governance Boundaries)

| 治理紅線要求 | 執行現況 | 查核結果 |
|---|---|:---:|
| **未修改任何功能程式碼** | 專案 `backend/src/` 與 `frontend/src/` 未新增或修改任何實作代碼 | **COMPLIANT** |
| **未修改 Prisma Schema** | `prisma/schema.prisma` 保持完全未異動 (0 變更) | **COMPLIANT** |
| **未執行任何 Migration** | 未執行 `prisma migrate dev/deploy`，本機庫無新增表 | **COMPLIANT** |
| **未連線或寫入正式資料庫** | 嚴格隔離，零生產環境連線 | **COMPLIANT** |
| **未執行 Git Commit / Push** | 工作目錄僅保留文件更新，未執行 commit 或 push | **COMPLIANT** |
| **未擅自啟動 INT-009-B** | INT-009-B 實作嚴格保持 `NOT AUTHORIZED` | **COMPLIANT** |
| **未編造進度數值** | 所有進度指標（49.166860%、8.00%、UNKNOWN 等）完全保持原樣鎖定 | **COMPLIANT** |

---

## 四、最終驗收審查結論

`CTK-CORE-01-INT-009-A-R1` 規格一致性與安全邊界補正任務**全數完成並符合規範**。  
所有文件均已消除狀態混淆、誠實披露瀏覽器安全極限、明確 Stateless MVP 邊界，並建立完整的 18 項防禦測試計畫。

**最終判定：`DESIGN COMPLETE (R1 REVISED) / READY FOR PO APPROVAL`**
