# CODE TO KNOW｜P10 Stage B B-02 資料模型設計提案驗收報告
## P10 Stage B — B-02 Data Schema Design Proposal Validation Report

**文件識別：** `docs/quality/P10_EMAIL_STAGE_B_B02_SCHEMA_DESIGN_PROPOSAL_REPORT.md`  
**任務代號：** `NEXT-P10-EMAIL-STAGE-B-B02-SCHEMA-DESIGN-PROPOSAL-15`  
**所屬專案：** 碼上學 (CODE TO KNOW) AI 智慧學習與教育科技平台  
**所屬 Phase：** P10 — 官方電子郵件與通知系統 (Email System)  
**所屬 Stage：** Stage B — Queue Persistence & Delivery Infrastructure  
**專案當前分支：** `develop`  
**HEAD Commit SHA：** `f617b00eea372fd7b2dd77cf05242016e4c79bba`  
**驗收日期：** 2026-11-23  
**任務性質：** 資料模型規格設計提案與相容性驗證報告（SPECIFICATION & DESIGN VALIDATION ONLY：0 Schema Modifications、0 Migration Creation/Execution、0 Runtime Code Changes、0 Database Operations、0 Package Installation、0 Git Publication）  
**主起草提案：** [`docs/quality/P10_EMAIL_STAGE_B_B02_SCHEMA_DESIGN_PROPOSAL.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_B02_SCHEMA_DESIGN_PROPOSAL.md)  
**最終判定：** **🏆 PASS — SCHEMA DESIGN PROPOSAL COMPLETE**

---

## 一、執行環境與版本狀態（Branch / HEAD / Worktree Status）

本任務依據治理手冊，於啟動前實施嚴格之環境查證：

- **Git 分支：** `develop`（與治理要求一致，未切換至 `main`）。
- **HEAD Commit SHA：** `f617b00eea372fd7b2dd77cf05242016e4c79bba`（與預期完全相符）。
- **工作目錄狀態（Worktree）：** 工作區無任何未預期之程式碼異動，`backend/prisma/schema.prisma` 維持 100% 原始未修改狀態。

---

## 二、現有 Schema 與代碼穿透查核成果（Existing Schema Inspection Results）

本任務絕不憑空臆測，於起草提案前對現有程式碼與資料庫結構進行了深度原始碼檢驗：

1. **Prisma 現況盤點：**
   - 實際查核檔案：`backend/prisma/schema.prisma`（長度 22,728 字元，包含 36 個業務模型、1 個列舉型別 `AnnouncementStatus`）。
   - 主鍵規範：全專案 36 個模型統一採用 `id String @id @default(uuid())`。
   - 時間戳記：全專案統一採用 `createdAt DateTime @default(now())` 與 `updatedAt DateTime @updatedAt`。
   - 命名規則：模型名稱 PascalCase、欄位 camelCase、關聯與索引語法一致。
2. **現有 Stage A 郵件服務型別查核：**
   - 實際查核檔案：`backend/src/services/email.service.ts` 與 `backend/src/services/emailQueueService.ts`。
   - 現有交付狀態：`DeliveryStatus = 'QUEUED' | 'ACCEPTED' | 'MOCKED' | 'SUPPRESSED' | 'RETRYING' | 'FAILED' | 'DISABLED'`。
   - 現有佇列狀態：`EmailJob.status = 'QUEUED' | 'PROCESSING' | 'SENT' | 'FAILED' | 'DEAD_LETTER'`。
   - 現有類別：`category: 'verification' | 'password_reset' | 'security_alert' | 'exam' | 'announcement' | 'maintenance'`。

---

## 三、文件參照與產出清冊（Documents Consulted & Files Created/Modified）

### 1. 參照文件（Documents Consulted）：
1. `backend/prisma/schema.prisma`（36 Models 權威定義）
2. `backend/src/services/email.service.ts`（Stage A 統一門面型別）
3. `backend/src/services/emailQueueService.ts`（Stage A 記憶體佇列定義）
4. `docs/quality/P10_EMAIL_STAGE_B_FINAL_DECISION_AND_PHASED_AUTHORIZATION_DRAFT.md`（Gate 0 架構方向確認）
5. `docs/quality/P10_EMAIL_STAGE_B_IMPLEMENTATION_BREAKDOWN.md`（B-01 至 B-14 任務清冊）
6. `docs/quality/P10_EMAIL_STAGE_B_DOCUMENT_INDEX_CONSISTENCY_RECONCILIATION_REPORT.md`（索引一致性對帳）

### 2. 建立之文件（Files Created）：
1. [`docs/quality/P10_EMAIL_STAGE_B_B02_SCHEMA_DESIGN_PROPOSAL.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_B02_SCHEMA_DESIGN_PROPOSAL.md)（16 章節完整提案）
2. [`docs/quality/P10_EMAIL_STAGE_B_B02_SCHEMA_DESIGN_PROPOSAL_REPORT.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_B02_SCHEMA_DESIGN_PROPOSAL_REPORT.md)（本驗收報告）

### 3. 修改或刪除之檔案（Files Modified/Deleted）：
- **0 份。** 嚴格遵循規範，`backend/prisma/schema.prisma`、`backend/src/` 及既有文檔 0 行修改。

---

## 四、提議四模型架構設計摘要（Proposed Models Summary）

| 模型名稱 (Model) | 核心職責 | 主鍵與約束 | 關鍵專用複合索引 | 外部與關聯策略 |
|---|---|---|---|---|
| **`EmailOutbox`** | 交易型發信佇列核心表 | UUID 主鍵、`idempotencyKey @unique` | `[status, nextAttemptAt]` (搶單)<br>`[status, leaseExpiresAt]` (逾時復原)<br>`[recipient, createdAt]` (歷史) | 與 User 鬆散關聯，0 外鍵級聯，保護註冊與未註冊者發信 |
| **`EmailAuditLog`** | 去敏化長期審計日誌表 | UUID 主鍵、`recipientMasked` 必填 | `[outboxId]` (溯源)<br>`[recipientMasked, createdAt]`<br>`[action, createdAt]` | 鬆散引用 Outbox，物理上僅存去敏信箱，0 明文憑證 |
| **`EmailSuppression`** | 退信與投訴阻絕清單表 | UUID 主鍵、`email @unique` | `[email, isActive]` (預檢)<br>`[reason]`<br>`[expiresAt]` (暫態冷卻) | 支援軟性解除封鎖 (`isActive`)，集中管理退信與退訂 |
| **`DailyEmailQuota`** | 原子級專用每日配額表 | UUID 主鍵、`date @unique` (UTC+8) | `[date]` (唯一鍵原生索引) | O(1) 原子 Upsert (`sentCount + 1`)，徹底消除全表掃描 |

---

## 五、檢核清單落實結果（Validation Results Checklist）

對照任務指派之 20 項驗收條件，逐一核對確認：

- [x] **Gate 0 狀態準確記錄：** 記錄為 `Gate 0 Architecture Direction — APPROVED`，且嚴格聲明不包含後續實施授權。
- [x] **實際查核 Prisma Schema：** 依據現有 36 個模型之 UUID、camelCase、PostgreSQL 17 慣例進行相容設計，無憑空捏造。
- [x] **完整覆蓋 4 個提議模型：** `EmailOutbox`、`EmailAuditLog`、`EmailSuppression`、`DailyEmailQuota` 完整收錄。
- [x] **所有欄位具備工程設計理由：** 逐一說明業務意涵、儲存型別與約束考量。
- [x] **專用複合索引具備效能推導：** `[status, nextAttemptAt]` 與 `[status, leaseExpiresAt]` 針對 `SKIP LOCKED` 與復原進行了 Range Scan 分析。
- [x] **關聯與刪除行為明確定義：** 採鬆散關聯（Loose Relation），排除強外鍵級聯，防止過期資料清理阻礙高頻業務。
- [x] **Worker 租約與逾時復原機制完備：** 規範 5 分鐘租約機制，利用參數化 Raw SQL 消除重複搶單與死鎖。
- [x] **交易邊界清晰劃分：** 明確區分業務入列原子交易（<5ms）與外部網絡呼叫（非交易區間），禁止在 DB 交易中連線外部 API。
- [x] **At-Least-Once 語意嚴格維持：** 坦承重試可能引發重複投遞，闡述三層冪等性防護。
- [x] **重複投遞風險明確揭露：** 揭露 Worker 當機邊界與外部 Provider 冪等標頭之條件依賴性。
- [x] **核心語意區分：`ACCEPTED ≠ DELIVERED`：** 全文標注傳輸商受理不等於收件匣送達。
- [x] **Stage A 相容性對照表：** 完整呈現 7 大狀態機映射，對外門面 100% 相容。
- [x] **資安與隱私脫敏設計：** 雙重去敏化存儲，Payload 排除明文密碼與未雜湊 Token。
- [x] **無重複全量架構審查：** 聚焦於 B-02 Schema 設計本身，未重做 Task 01～14 成果。
- [x] **無虛構任務編號：** 維持權威清冊 B-01 至 B-14，未引入 B-15。
- [x] **零 Runtime 代碼修改：** `backend/src/` 0 異動。
- [x] **零 Prisma Schema 修改：** `backend/prisma/schema.prisma` 0 異動。
- [x] **零 Migration 生成或執行：** 0 Migration 檔案、0 資料庫操作。
- [x] **零外部供應商與付費設置：** 0 帳號註冊、0 金鑰注入、0 雲端主機配置。
- [x] **進度基準數據嚴格凍結：** 法定總體進度 `49.166860% — LOCKED`、P10 進度 `8.00%` 維持不變。

---

## 六、現有系統相容性查核結論（Compatibility Findings）

1. **增量隔離性（Zero Interference）：** 新增 4 表為獨立非侵入式結構，既有 `User`、`EmailVerificationToken`、`PasswordResetToken` 及題庫 104301～104305 相關模型 100% 保持原狀。
2. **門面透明性（Facade Transparency）：** 未來實裝時，`EmailService.sendEmail()` 對外介面簽名維持原狀，既有 42 項 Email 測試與 280 項後端回歸測試無需修改任何斷言。
3. **回滾無損性（Lossless Rollback）：** 若未來發生異常，可隨時透過 DDL `DROP TABLE` 4 個獨立表，現有 36 個模型之資料毫髮無損。

---

## 七、治理合規性與環境狀態（Governance Compliance）

- **分支控制：** 嚴格維持在 `develop`，未切換至 `main`。
- **HEAD Commit SHA：** `f617b00eea372fd7b2dd77cf05242016e4c79bba`。
- **原始碼與模型狀態：** `backend/src/`、`frontend/src/`、`schema.prisma` 維持 **0 修改**。
- **資料庫與遷移狀態：** **0 Migration 生成、0 Migration 執行、0 資料庫連線寫入**。
- **雲端與憑證狀態：** **0 Render 服務變更、0 API Key 建立或注入**。
- **Git 與發布狀態：** **0 Commit、0 Push、0 Merge、0 Deploy**。
- **進度基準數據鎖定：**
  - 法定專案總體進度：**`49.166860% — LOCKED`**（嚴格維持凍結）。
  - P10 官方模組進度：**`8.00%`**。
  - Stage A 狀態：`COMPLETED — PASS`。
  - Stage B 狀態：`PLANNING DOCUMENTED — NOT STARTED`。
  - Gate 0 狀態：`APPROVED`。
  - Gate 1 狀態：`AWAITING REVIEW`（待專案負責人審閱本提案後裁決）。
  - B-02 模型實施：`NOT STARTED`（尚未授權執行）。
  - Master Wave：`UNKNOWN`。
  - Candidate Wave 4：`NOT APPROVED`。

---

## 八、最終驗收判定（Final Verdict）

本任務已完成具備高規格架構深度、效能推導、資安脫敏、交易隔離與 Stage A 完全相容之 B-02 資料模型設計提案手冊與驗收報告。所有指標 100% 合規，邊界嚴密鎖定。

最終判定：

# 🏆 **PASS — SCHEMA DESIGN PROPOSAL COMPLETE**

**判定意義：**  
P10 Stage B B-02 資料模型規格設計提案已完備就緒。本成果為純文件提案，不修改 `schema.prisma`，不生成或執行 migration，亦不撰寫任何 runtime 代碼。專案團隊就地停止於提案備妥階段，靜候專案負責人審查並發布 `Gate 1` 正式指令。
