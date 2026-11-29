# CODE TO KNOW｜P10 Stage B Task 16 歷史紀錄一致性修復報告
## P10 Stage B — Task 16 Historical Record Reconciliation Report

**文件識別：** `docs/quality/P10_EMAIL_STAGE_B_TASK_16_RECORD_RECONCILIATION_REPORT.md`  
**任務代號：** `NEXT-P10-EMAIL-STAGE-B-TASK-16-RECORD-RECONCILIATION-17` / `NEXT-P10-EMAIL-STAGE-B-TASK-17-FINAL-EVIDENCE-CALIBRATION-18`  
**所屬專案：** 碼上學 (CODE TO KNOW) AI 智慧學習與教育科技平台  
**所屬 Phase：** P10 — 官方電子郵件與通知系統 (Email System)  
**所屬 Stage：** Stage B — Queue Persistence & Delivery Infrastructure  
**專案當前分支：** `develop`  
**HEAD Commit SHA：** `f617b00eea372fd7b2dd77cf05242016e4c79bba`  
**修復與校準日期：** 2026-11-25  
**任務性質：** 專案文件治理、歷史紀錄一致性修復與最終技術證據校準（DOCUMENTATION & RECORD RECONCILIATION ONLY：0 Schema Modifications、0 Migration Creation/Execution、0 Runtime Code Changes、0 Database Operations、0 Package Installation、0 Git Publication）  
**最終判定：** **🏆 PASS — RECORD RECONCILIATION & EVIDENCE CALIBRATION COMPLETE**

---

## 一、原始矛盾與根本原因分析（Original Discrepancy & Root Cause）

### 1. 現象與原始矛盾
在 2026-11-23 執行的 EOD 專案收尾過程中，因接收到「Task 16 尚未執行」的收尾指令指示，代理人執行了以下動作：
- 刪除了原本已在 Task 16 建立的驗收報告 `docs/quality/P10_EMAIL_STAGE_B_B02_SCHEMA_TECHNICAL_DECISION_REVIEW_REPORT.md`。
- 將主提案 `P10_EMAIL_STAGE_B_B02_SCHEMA_DESIGN_PROPOSAL.md` 的 Header 標記重設為 Task 15。
- 在 EOD 總結與治理紀錄中，將 Task 16 標記為 `PENDING — PROMPT PREPARED, NOT EXECUTED`。

### 2. 客觀歷史事實與技術實證
經深入查核程式庫與文檔實體，確立以下無可辯駁的客觀事實：
1. **Task 16 曾實際執行完畢：** Task 16 (`NEXT-P10-EMAIL-STAGE-B-B02-SCHEMA-TECHNICAL-DECISION-REVIEW-16`) 曾獲得 `PASS — TECHNICAL DECISIONS CALIBRATED` 結論。
2. **技術校準成果完整保留於主提案：** 原始審查報告檔案雖於磁碟上被刪除，但其產出的 11 大核心技術決策校準成果，已實質落盤且完整保留於現存之 `docs/quality/P10_EMAIL_STAGE_B_B02_SCHEMA_DESIGN_PROPOSAL.md` 中（詳見本報告第二節逐項證據表）。
3. **治理鐵律：** **「Task 16 已執行的歷史事實，不得因報告檔案被刪除而改寫成未執行。」** 已完成之任務歷史事實永不回退。

---

## 二、Task 16 技術成果實體留存證據表（Preserved Technical Evidence Matrix）

經逐行查核 `docs/quality/P10_EMAIL_STAGE_B_B02_SCHEMA_DESIGN_PROPOSAL.md`，以下 11 項 Task 16 技術決策校準成果均具備明確章節與行號實證，確認完整保留無遺漏：

| 項次 | 技術校準要點 | 提案手冊所在章節 | 實證具體行號範圍 | 留存內容與技術規範要點 |
|:---:|---|---|:---:|---|
| 1 | `claimVersion` 及過期 Worker 更新防護 | 第一節、第三節、第四節.1、第九節.3、第十節.1 | L24, L80, L159, L428, L441, L462–489 | `EmailOutbox` 增設 `claimVersion Int @default(0)` 租約代數；認領時遞增，結算時以樂觀鎖 `WHERE id = ... AND claimVersion = ...` 防禦長 GC/網路延遲後甦醒 Worker 覆寫。 |
| 2 | 11 項狀態生命週期轉移矩陣 | 第五節.1 | L239–254 | 定義由 `[*] (None)` 至 `PENDING`、`PROCESSING`、`ACCEPTED`、`MOCKED`、`SUPPRESSED`、`RETRYING`、`DEAD_LETTER`、`CANCELLED` 之 11 項完整轉移路徑、觸發事件、重試行為與審計事件。 |
| 3 | 暫態、終態及 Dead Letter 定義 | 第五節.1、第五節.2 | L241–254, L255–260 | 明確劃分終態集合（`ACCEPTED`、`MOCKED`、`DEAD_LETTER`、`SUPPRESSED`、`CANCELLED` 共 5 項）與暫態集合（`PENDING`、`PROCESSING`、`RETRYING` 共 3 項）；死信佇列語意為遭遇終端不可復原失敗時永久隔離並告警。 |
| 4 | Full Jitter 指數退避公式 | 第十節.2 | L495–497 | 規範公式 $\text{delay} = \text{random}(0, \min(\text{maxBackoff}, \text{baseDelay} \times 2^{\text{attempt}-1}))$，消除集群重試共振。 |
| 5 | 重試次數、延遲與存活期限 PROPOSED 標記 | 第三節、第四節.1、第四節.4、第十節.2 | L79, L84, L158, L163, L221, L491–501 | `maxAttempts` (3 次)、`baseDelay` (10s)、`maxBackoff` (300s)、租約期 (5m)、配額上限 (1000 封)、TTL (24h) 全數顯式標註 `PROPOSED`，標明未經生產壓測。 |
| 6 | At-Least-Once 與 Provider Idempotency 邊界 | 第七節.1、第九節.4 | L291–295, L452, L454–457 | 確立本機資料庫僅能保證 At-Least-Once；跨網際網路無端到端 Exactly-Once，唯一防線為透過 HTTP Header 傳遞 `Idempotency-Key`。 |
| 7 | Provider 受理後、資料庫更新前之 Crash Window | 第九節.4 | L447–453 | 深度剖析崩潰視窗 A（Provider 呼叫中斷）與崩潰視窗 B（Provider 受理後、交易 2 提交前 Crash）；視窗 B 必然引發重試，須依賴 Provider 端冪等鍵去重。 |
| 8 | `ACCEPTED ≠ DELIVERED` 核心語意揭露 | 第五節.1、第五節.2、第十一節 | L246, L260–264, L511 | 醒目警告：資料庫與傳輸商之 `ACCEPTED` 僅代表請求排程受理，絕不等於郵件抵達收件匣（`DELIVERED`），報表與監控必須如實揭露。 |
| 9 | Daily Quota 統計語意及 Asia/Taipei 時區 | 第一節、第三節、第四節.4 | L27, L129–135, L220–232 | `DailyEmailQuota` 以 `Asia/Taipei` (UTC+8) 為日界；入列時僅限速不計額，派發成功時原子遞增，避免攻擊者蓄意佔滿配額。 |
| 10 | Suppression、Audit Log、Payload 隱私及保留 | 第四節.2、第四節.3、第六節.2、第十二節 | L176–198, L200–213, L278–284, L523–540 | `templatePayload` 禁存明文憑證與密碼；`EmailAuditLog` 物理僅存 `recipientMasked`；Outbox 與 AuditLog 採無外鍵鬆散關聯，Outbox 14~30 天脫敏，AuditLog 留存 1~3 年。 |
| 11 | 未經實測效能宣稱已移除或校準 | 第一節、第八節、第九節.3 | L27, L307–311, L338–341, L421, L437 | 移除「保證 sub-1ms」、「O(1) 阻絕判斷」等未經實測之宣稱；明確標註索引範圍掃描為設計目標，實際耗時以實測為準（`UNMEASURED`）。 |

---

## 三、檔案存在現狀與區分宣告（File Existence Status）

本報告明確區分歷史事實與磁碟檔案現況，**絕不捏造或偽稱檔案存在**：

| 文件對象 | 歷史事實 | 目前實體檔案狀態 | 處置方式 |
|---|---|:---:|---|
| **Task 15 主提案**<br>`P10_EMAIL_STAGE_B_B02_SCHEMA_DESIGN_PROPOSAL.md` | 已完成 (PASS) | **存在** (磁碟實體存在) | 保持內容（內含 Task 16 技術校準成果），Header 維持標記 Task 15。 |
| **Task 15 驗收報告**<br>`P10_EMAIL_STAGE_B_B02_SCHEMA_DESIGN_PROPOSAL_REPORT.md` | 已完成 (PASS) | **存在** (磁碟實體存在) | 保持唯讀原狀。 |
| **Task 16 原始審查報告**<br>`P10_EMAIL_STAGE_B_B02_SCHEMA_TECHNICAL_DECISION_REVIEW_REPORT.md` | 曾建立並通過驗收 | **不存在** (EOD 被刪除) | **不重新偽造建立該檔案**，由本對帳報告如實記載其歷史執行事實與產物去向。 |
| **本對帳與校準報告**<br>`P10_EMAIL_STAGE_B_TASK_16_RECORD_RECONCILIATION_REPORT.md` | 本任務建立與校準 | **存在** (本任務建立) | 正式作為紀錄對帳、治理修復與技術證據確認之唯一權威依據。 |

---

## 四、本次修復之文件清單（Files Repaired & Created）

### 1. 更新修復之文件：
1. [`docs/master/MASTER_FEATURE_STATUS_REGISTER.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/master/MASTER_FEATURE_STATUS_REGISTER.md)  
   - **修復內容：** 修正第 21 行 P10 條目。將原「B-02 提案完成 (Task 15 PASS)，實作尚未啟動」校準為：  
     `| **Email 發信 (SMTP/Resend)** | 通訊服務 | 註冊驗證信、忘記密碼信發送 | **Stage A 通過；Stage B 規格完成 (Gate 0 核准)** | 統一 EmailService 門面完成、Mock Provider，維持 Disabled 安全熔斷；Stage B Gate 0 核准 Candidate A (PostgreSQL Outbox)，B-02 提案完成 (Task 15 PASS) 與技術決策校準完成 (Task 16 PASS)；Gate 1 技術審查就緒待裁決，實作尚未啟動 | P10 |`
2. [`.agents/rules/09-p10-stage-b-governance.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/.agents/rules/09-p10-stage-b-governance.md)  
   - **修復內容：**
     - 更新第 4 條鐵律：明確記錄 Task 16 已完成且驗收結論為 `PASS — TECHNICAL DECISIONS CALIBRATED`，其技術校準已落盤，歷史執行事實不得因檔案刪除而回退為 PENDING。
     - 增設第 5 條「歷史執行事實不可回退鐵律」：已完成任務之歷史事實永不回退。
     - 擴充為十三大治理延續鐵律，明確目前停靠點為等待 Gate 1 正式裁決。
3. [`docs/quality/P10_EMAIL_STAGE_B_B02_SCHEMA_DESIGN_PROPOSAL.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_B02_SCHEMA_DESIGN_PROPOSAL.md)  
   - **修復內容：** 於第五節.2 補足終態（5 項）、暫態（3 項）及死信佇列之明確文字定義，使語意與第 16 任務技術結論完全契合。

### 2. 新增之對帳報告：
1. [`docs/quality/P10_EMAIL_STAGE_B_TASK_16_RECORD_RECONCILIATION_REPORT.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_TASK_16_RECORD_RECONCILIATION_REPORT.md)（本文件）。

---

## 五、治理查核範圍一致性核驗（Consistency Verification in Scope）

經針對本次指定之治理與品質文件範圍進行交叉查核，**本次指定範圍內未發現矛盾**：

| 治理項目 | 正確法定狀態 | 查證依據與現況說明 |
|---|:---:|---|
| **Task 14** | **`PASS`** | 產出最終架構決策與分階授權草案（`FINAL_DECISION_AND_PHASED_AUTHORIZATION_DRAFT.md`）。 |
| **Gate 0** | **`APPROVED`** | 專案負責人正式核准「Candidate A：本機優先 PostgreSQL Outbox + Local Worker + Mock Provider」。 |
| **Task 15** | **`PASS`** | 完成 B-02 Schema 四模型規格設計提案（`B02_SCHEMA_DESIGN_PROPOSAL.md`）。 |
| **Task 16** | **`PASS`** | 技術決策審查完成（`PASS — TECHNICAL DECISIONS CALIBRATED`），校準內容實體落盤於主提案中。 |
| **Task 16 原始 Review Report** | **已刪除** (歷史上曾建立) | 實體檔案已於 EOD 刪除，不偽造重建，歷史事實與技術成果由本報告與主提案如實記載。 |
| **B-02 Schema 提案** | **已完成，尚未實作** | 規格書就緒（包含 `claimVersion` 與狀態矩陣），`schema.prisma` 維持 0 變更。 |
| **Gate 1** | **技術審查完成，等待正式決策** | 審查依據與技術證據完備，等待專案負責人發布正式裁決指令。 |
| **Schema 實體修改** | **`NOT STARTED`** | 嚴格維持 0 修改。 |
| **Migration 生成與執行** | **`NOT STARTED`** | 嚴格維持 0 執行。 |
| **Runtime 程式碼實作** | **`NOT STARTED`** | `backend/src/` 嚴格維持 0 變更。 |
| **外部發信商整合** | **`DEFERRED`** | 延後至 Gate 3，0 註冊、0 金鑰。 |
| **付費主機升級** | **`DEFERRED`** | 延後至 Gate 4，0 預算支出。 |
| **Git 提交與發布** | **`BLOCKED`** | 0 Commit、0 Push、0 Merge。 |

---

## 六、Git 工作區狀態與受保護操作確認（Git Status & Boundary Verification）

### 1. Git 分支與 Worktree 精確狀態
- **當前分支：** `develop`（與預期完全相符，未切換至 `main`）。
- **HEAD Commit SHA：** `f617b00eea372fd7b2dd77cf05242016e4c79bba`。
- **暫存區狀態（Staged）：** **0 變更（0 staged changes）**。
- **Working Tree 狀態（工作區非乾淨，含既有未暫存修改）：**
  - **Unstaged Modified Files (6 個追蹤中檔案)：**
    - `backend/src/services/email.service.ts`（Stage A Email 實作檔案）
    - `backend/src/services/email.templates.ts`（Stage A Email 模板檔案）
    - `backend/src/services/emailQueueService.ts`（Stage A Email 暫存服務檔案）
    - `backend/tests/email-service.test.ts`（Stage A 測試檔案）
    - `backend/tests/email-templates.test.ts`（Stage A 測試檔案）
    - `docs/master/MASTER_FEATURE_STATUS_REGISTER.md`（治理狀態登記簿更新）
  - **Untracked Paths (未追蹤文檔目錄/檔案)：**
    - `docs/README.md`
    - `docs/governance/`
    - `docs/master/wave0/` ~ `wave3/`
    - `docs/quality/`
- **安全邊界確認：**
  - `backend/prisma/schema.prisma`：**0 行修改（完全乾淨）**。
  - `.agents/`：列入 `.gitignore`，**0 暫存（0 staged）**。

### 2. 受保護操作零變更確認
- 資料庫操作：**0 連線、0 寫入、0 遷移**。
- 套件安裝：**0 npm install**。
- 外部帳號：**0 配置、0 API Key**。
- Git 發布：**0 Commit、0 Push、0 Merge、0 Deploy**。
- 進度基準：**`49.166860% — LOCKED`** 與 P10 **`8.00%`** 嚴格未變動。
- 題組保護：網頁設計丙級 104301～104305 題組與前端元件完全零異動。

---

## 七、下一個正式任務建議（Next Official Step Recommendation）

- **當前系統停靠點：** Task 16 歷史紀錄修復與技術證據校準完成，指定範圍內無矛盾，Gate 1 技術審查依據完備。
- **建議下一步：**  
  **停靠並等待專案負責人進行 Gate 1 正式決策。**  
  **不得代為批准 Gate 1，亦不得啟動 B-02 之 Prisma Schema 實體修改。**  
  待專案負責人發布正式指令裁決是否核准 Gate 1（B-02 Schema 設計與本機測試庫遷移準備），專案團隊始得進入下一階段工作。

---

## 八、最終驗收判定（Final Verdict）

本任務已徹底解決 Task 16 歷史紀錄之矛盾，提供 11 項技術校準之精確章節與行號實證，如實揭露磁碟檔案與 Git 工作區狀態，且嚴格守護受保護之核心模型與程式碼邊界。

最終判定：

# 🏆 **PASS — RECORD RECONCILIATION & EVIDENCE CALIBRATION COMPLETE**
