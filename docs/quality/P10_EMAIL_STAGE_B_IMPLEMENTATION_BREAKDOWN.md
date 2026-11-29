# CODE TO KNOW｜P10 Stage B 工程實施任務拆分與依賴藍圖
## Stage B Implementation Task Breakdown & Engineering Roadmap

**文件識別：** `docs/quality/P10_EMAIL_STAGE_B_IMPLEMENTATION_BREAKDOWN.md`  
**任務代號：** `NEXT-P10-EMAIL-STAGE-B-SPEC-04`  
**所屬 Phase：** P10 — 官方電子郵件與通知系統 (Email System)  
**所屬 Stage：** Stage B — Queue Persistence & Delivery Infrastructure  
**當前狀態：** `PLANNING ONLY — NOT STARTED`（候選拆分，尚未授權啟動）  
**進度基準：** `49.166860% LOCKED` (維持不變)  
**撰寫日期：** 2026-11-23  
**任務規範：** 本文件僅供未來正式授權實作時之工程批次規劃；**禁止於本任務中啟動任何一項實作**。

---

## 一、Stage B 任務依賴網路拓撲圖

```mermaid
flowchart TD
    B01["B-01: Architecture Formal Sign-off<br/>(架構審查與負責人簽核)"]
    --> B02["B-02: Data Model & Schema Migration<br/>(Prisma Outbox/Audit/Suppression 表設計)"]

    B02 --> B03["B-03: Persistent Outbox Core Service<br/>(底層資料庫讀寫與鎖定封裝)"]
    
    B03 --> B04["B-04: Transactional Enqueue Integration<br/>(與 AuthService 交易無縫接軌)"]
    B03 --> B05["B-05: Outbox Worker Daemon & Lifecycle<br/>(SKIP LOCKED 輪詢與 SIGTERM 優雅關閉)"]
    
    B05 --> B06["B-06: Exponential Backoff & Retry Logic<br/>(抖動退避、429/網路錯誤分類處理)"]
    B04 --> B07["B-07: Idempotency Key & Deduplication<br/>(防重複發送與唯一鍵約束)"]
    
    B05 --> B08["B-08: Distributed Quota & Anti-Abuse<br/>(資料庫滑動視窗計數與 1,000/日防護)"]
    B05 --> B09["B-09: Audit Log Persistence & Retention<br/>(長期審計落盤與個資脫敏清理)"]
    
    B06 --> B10["B-10: Queue Observability & Health Metrics<br/>(佇列深度監控、死信警報與健康檢查)"]
    B07 --> B11["B-11: Security & Injection Protection Suite<br/>(威脅模型防禦與惡意 Payload 測試)"]
    
    B08 --> B12["B-12: End-to-End Integration Tests<br/>(本地 PG17 完整多並發搶單與災難注入測試)"]
    B09 --> B12
    B10 --> B12
    B11 --> B12
    
    B12 --> B13["B-13: Deployment Readiness & Feature Flag<br/>(平滑灰度切換開關與環境變數防護)"]
    B13 --> B14["B-14: Rollback & Disaster Recovery SOP<br/>(全鏈路回滾驗證與結案交接)"]
```

---

## 二、Stage B 候選任務詳細規格清冊（B-01 ～ B-14）

### B-01: Architecture Formal Sign-off（架構審查與正式簽核）
- **目標：** 召開架構會議，由專案負責人正式簽核 Stage B 規格藍圖與 PostgreSQL Outbox 選型。
- **前置依賴：** `NEXT-P10-EMAIL-STAGE-B-SPEC-04` (本規格任務完成)。
- **範疇 (In-Scope)：** 審查決策矩陣、確立 Render 方案預算、簽署實施授權令。
- **排除 (Out-of-Scope)：** 任何程式碼異動。
- **預期產物：** `docs/quality/P10_STAGE_B_APPROVAL_RECORD.md`。
- **驗收標準：** 取得專案負責人明確核准紀錄。
- **複雜度：** `LOW`｜**必要核准：** 專案負責人 (Lead)。

---

### B-02: Data Model & Schema Migration Design（資料模型與遷移設計）
- **目標：** 於 `backend/prisma/schema.prisma` 新增 `EmailOutbox`、`EmailAuditLog`、`EmailSuppression` 與 `DailyEmailQuota` 模型並生成受控 Migration。
- **前置依賴：** B-01。
- **範疇 (In-Scope)：** Schema 定義、佇列索引（`@@index([status, nextAttemptAt, priority])`）、租約索引（`@@index([status, lockedAt])`，或 PostgreSQL Partial Index `WHERE status = 'PROCESSING'`）、唯一冪等鍵約束（`@unique([idempotencyKey])`）、本機 PG17 遷移驗證。
- **排除 (Out-of-Scope)：** 連線遠端雲端資料庫；修改既有使用者或題庫資料表。
- **預期產物：** `backend/prisma/schema.prisma`、`backend/prisma/migrations/xxxx_add_email_outbox/`。
- **驗收標準：** `prisma migrate dev` 於本機測試庫成功執行；`prisma generate` 產生型別無誤；包含原子配額單表。
- **複雜度：** `MEDIUM`｜**必要核准：** 資料庫架構師 / 負責人。

---

### B-03: Persistent Outbox Core Service（持久化發信箱核心服務）
- **目標：** 建立 `backend/src/services/emailOutboxService.ts`，封裝對 `EmailOutbox` 資料表的 CRUD 操作與原子鎖定。
- **前置依賴：** B-02。
- **範疇 (In-Scope)：** 實作 `enqueue()`、`claimBatch(limit: number, workerId: string)`、`markSuccess()`、`markFailed()`、`markDeadLetter()`。
  - **重要架構約束：** 因 Prisma 7 查詢構建器原生不支持 `SKIP LOCKED` 語法，`claimBatch()` **必須採用參數化 `prisma.$queryRaw`** 執行 `SELECT ... FOR UPDATE SKIP LOCKED` 與隨後的原子狀態更新，嚴格防範 SQL Injection。
- **排除 (Out-of-Scope)：** 背景定時器迴圈；外部傳輸商串接。
- **預期產物：** `backend/src/services/emailOutboxService.ts`、`backend/tests/email-outbox-service.test.ts`。
- **驗收標準：** 單元與整合測試覆蓋多並發 claim（無重複認領）、狀態更新與租約標記，100% 通過。
- **複雜度：** `HIGH`｜**必要核准：** 後端工程組。

---

### B-04: Transactional Enqueue Integration（交易型入列業務接軌）
- **目標：** 重構 `backend/src/modules/auth/auth.service.ts` 與 `backend/src/services/email.service.ts`，將註冊與忘記密碼業務變更與 Outbox 入列封裝於同一個 `prisma.$transaction(async (tx) => ...)` 交易區塊中。
- **前置依賴：** B-03。
- **範疇 (In-Scope)：**
  - 將 `auth.service.ts` 中 `register()` 與 `forgotPassword()` 的使用者建立/Token 更新與 Outbox 入列操作原子綁定。
  - **嚴格執行交易邊界約束：** 在資料庫交易 Commit 成功之前，**絕對禁止**呼叫任何外部 Email Provider 進行實際網路發送；所有實際外發動作僅能由交易提交後的背景 Worker 異步處理。
  - 驗證業務交易失敗（如使用者衝突）時 Outbox 記錄同步回滾。
- **排除 (Out-of-Scope)：** 異動前端 API 契約。
- **預期產物：** `backend/src/services/email.service.ts`、`backend/src/modules/auth/auth.service.ts`。
- **驗收標準：** 註冊交易失敗測試中，Outbox 表記錄數維持為 0；註冊成功則存在對應 `PENDING` 記錄。
- **複雜度：** `HIGH`｜**必要核准：** 後端安全組。

---

### B-05: Outbox Worker Daemon & Lifecycle（背景輪詢與守護進程）
- **目標：** 建立 `backend/src/services/emailWorker.ts`，實作符合 Render 部署策略之 Outbox 派發器，並整合 `server.ts` 優雅關閉。
- **前置依賴：** B-03。
- **範疇 (In-Scope)：**
  - **部署架構適配：**
    - 方案一（正式推薦）：Render Starter 不休眠實例，運行持續背景定時輪詢 Daemon。
    - 方案二（零預算備選）：Render Free 實例，採「即時同步派發 + 持久化 Outbox 容災降級」模式，**徹底捨棄外部 Ping 防休眠反模式**。
  - 實作 Polling 計時器、`isShuttingDown` 標記、`SIGTERM` 優雅等待中任務結算、5 分鐘租約超時恢復機制。
- **排除 (Out-of-Scope)：** 依賴外部定時 Ping 作為背景任務保證。
- **預期產物：** `backend/src/services/emailWorker.ts`、`backend/src/server.ts` (掛載 worker)。
- **驗收標準：** 發送 `SIGTERM` 時，運行中任務能在寬限時間內結算，未完成任務釋放鎖定。
- **複雜度：** `HIGH`｜**必要核准：** 架構組。

---

### B-06: Exponential Backoff & Retry Logic（指數退避與抖動重試）
- **目標：** 實作精確錯誤分類（可重試 vs 不可重試）與 Full Jitter 指數退避排程。
- **前置依賴：** B-05。
- **範疇 (In-Scope)：** 網路超時重試、429 Rate Limit `Retry-After` 解析、不可重試錯誤直接進死信。
- **排除 (Out-of-Scope)：** 無限重試。
- **預期產物：** `backend/src/services/emailRetryPolicy.ts`、單元測試。
- **驗收標準：** 連續 3 次模擬網路失敗後，任務狀態準確轉移至 `DEAD_LETTER`。
- **複雜度：** `MEDIUM`｜**必要核准：** 後端工程組。

---

### B-07: Idempotency Key & Deduplication（三層冪等與防重複機制）
- **目標：** 建立應用層、Worker 認領層與供應商層之完整三層冪等性架構，防止重複入列與重複外發。
- **前置依賴：** B-04。
- **範疇 (In-Scope)：**
  - **應用層：** 生成業務冪等鍵（`hash(type, recipient, payload)`），Outbox 表唯一鍵約束防止連擊重複入列。
  - **Worker 層：** 採用原子租約認領，防止多 Worker 同時處理同一任務。
  - **供應商層：** 外發請求強制附帶 HTTP `Idempotency-Key` 標頭（如 Resend 支持），消除 Worker 當機重發時之第三方雙發風險。
  - 規格書中明確標記外發語意為 **At-Least-Once**，杜絕本機資料庫能實現端到端 Exactly-Once 之不實宣稱。
- **排除 (Out-of-Scope)：** 不支援冪等標頭之非相容 Provider 的強行保證。
- **預期產物：** 冪等工具模組與重複請求單元測試。
- **驗收標準：** 同一參數 1 秒內並發呼叫 5 次，Outbox 僅落盤 1 筆記錄且均回傳正確 Job ID。
- **複雜度：** `MEDIUM`｜**必要核准：** 後端工程組。

---

### B-08: Distributed Quota & Anti-Abuse（專用資料庫原子配額防護）
- **目標：** 升級 Stage A 記憶體配額為基於專用 `DailyEmailQuota` 資料表之 O(1) 原子計數，禁止全表掃描。
- **前置依賴：** B-02, B-03。
- **範疇 (In-Scope)：**
  - 嚴格禁止對 `EmailAuditLog` 執行 `COUNT(1)` 全表掃描。
  - 以 PostgreSQL `INSERT ... ON CONFLICT ("date") DO UPDATE SET "sentCount" = "sentCount" + 1 WHERE "sentCount" < "limit"` 實現原子檢查與遞增。
  - 配額基準統一採用 `Asia/Taipei` (UTC+8) 日期鍵。
  - 80% 閾值警報日誌、1,000 封/日上限嚴格阻絕與熔斷。
- **排除 (Out-of-Scope)：** 引入外部 Redis。
- **預期產物：** `backend/src/services/emailQuotaService.ts`。
- **驗收標準：** 多實例並發測試下，累計發送量嚴格不超過配額上限，0 全表掃描。
- **複雜度：** `MEDIUM`｜**必要核准：** 資安組。

---

### B-09: Audit Log Persistence & Retention（長期審計落盤與個資維護）
- **目標：** 每次派發結算時將脫敏記錄寫入 `EmailAuditLog`，並排程清理過期 Payload。
- **前置依賴：** B-05。
- **範疇 (In-Scope)：** 審計寫入異步隔離、信箱強制脫敏、7 天過期 Payload 清除維護函式。
- **排除 (Out-of-Scope)：** 審計日誌失敗阻礙主發信流程。
- **預期產物：** 審計持久化模組、清理 Cron 腳本。
- **驗收標準：** 資料庫 `EmailAuditLog` 內無任何明文未脫敏信箱；成功執行過期清理。
- **複雜度：** `LOW`｜**必要核准：** 資安與法規組。

---

### B-10: Queue Observability & Health Metrics（佇列可觀測性與健康檢查）
- **目標：** 擴充 `/api/health` 端點，回傳佇列深度、最舊待處理任務時間與死信計數。
- **前置依賴：** B-05。
- **範疇 (In-Scope)：** 健康度指標聚合、日誌警報格式標準化。
- **排除 (Out-of-Scope)：** 洩漏敏感內部堆疊至公開端點。
- **預期產物：** `backend/src/app.ts` (健康檢查擴充)。
- **驗收標準：** 佇列堆積超過閾值時，`/api/health` 準確回傳 `degraded` 狀態。
- **複雜度：** `LOW`｜**必要核准：** 維運組。

---

### B-11: Security & Injection Protection Suite（資安威脅防護與注入測試）
- **目標：** 針對 TM-01～TM-06 威脅模型執行全套滲透與防禦回歸測試。
- **前置依賴：** B-04, B-07。
- **範疇 (In-Scope)：** 惡意 URL Scheme、Header Injection、超長畸形字串、SQL Injection 安全測試。
- **排除 (Out-of-Scope)：** 外部滲透測試。
- **預期產物：** `backend/tests/email-security-hardening.test.ts`。
- **驗收標準：** 所有安全邊界攻擊測試均被成功攔截，0 漏洞洩漏。
- **複雜度：** `MEDIUM`｜**必要核准：** 資安負責人。

---

### B-12: End-to-End Integration Tests（全鏈路端到端整合測試）
- **目標：** 在本地 PG17 環境下執行包含併發搶單、斷線重連、當機復原的全套整合測試。
- **前置依賴：** B-01 ～ B-11。
- **範疇 (In-Scope)：** 模擬 100 筆混合信件、模擬 Worker 中途終止、模擬傳輸商 429 退避。
- **排除 (Out-of-Scope)：** 真實外聯。
- **預期產物：** `backend/tests/email-outbox-integration.test.ts`。
- **驗收標準：** 100 筆信件全數無損結算（ACCEPTED 或 DEAD_LETTER），0 幽靈任務，0 死鎖。
- **複雜度：** `HIGH`｜**必要核准：** QA 與技術負責人。

---

### B-13: Deployment Readiness & Feature Flag（部署準備與特性旗標）
- **目標：** 實作 `ENABLE_PERSISTENT_EMAIL_QUEUE` 環境變數開關，確保生產環境安全受控灰度啟用。
- **前置依賴：** B-12。
- **範疇 (In-Scope)：** 旗標為 `false` 時自動降級回 Stage A 記憶體模式；為 `true` 時啟動持久化輪詢。
- **排除 (Out-of-Scope)：** 實際發布生產。
- **預期產物：** `backend/src/config/env.ts` 更新、降級切換單元測試。
- **驗收標準：** 開關切換無需修改程式碼，即時生效且兩套路徑均可正常運作。
- **複雜度：** `LOW`｜**必要核准：** 架構師。

---

### B-14: Rollback & Disaster Recovery SOP（回滾演練與結案手冊）
- **目標：** 撰寫詳細的回滾操作手冊與災難復原驗證報告，正式將 Stage B 推進至完備驗收狀態。
- **前置依賴：** B-13。
- **範疇 (In-Scope)：** 模擬生產異常回滾情境、驗證歷史資料零遺失、編寫維護文檔。
- **排除 (Out-of-Scope)：** 啟動 Stage C。
- **預期產物：** `docs/quality/P10_EMAIL_STAGE_B_CLOSURE_REPORT.md`。
- **驗收標準：** 演練手冊完整，所有驗證項目 100% 通過。
- **複雜度：** `MEDIUM`｜**必要核准：** 專案負責人 (Lead)。
