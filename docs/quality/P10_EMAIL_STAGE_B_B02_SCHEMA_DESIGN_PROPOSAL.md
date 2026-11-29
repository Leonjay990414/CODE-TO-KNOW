# CODE TO KNOW｜P10 Stage B B-02 資料模型與 Schema 設計提案手冊
## P10 Stage B — B-02 Data Schema Design Proposal (Documentation Only)

**文件識別：** docs/quality/P10_EMAIL_STAGE_B_B02_SCHEMA_DESIGN_PROPOSAL.md  
**任務代號：** NEXT-P10-EMAIL-STAGE-B-B02-SCHEMA-DESIGN-PROPOSAL-15  
**所屬專案：** 碼上學 (CODE TO KNOW) AI 智慧學習與教育科技平台  
**所屬 Phase：** P10 — 官方電子郵件與通知系統 (Email System)  
**所屬 Stage：** Stage B — Queue Persistence & Delivery Infrastructure  
**專案當前分支：** develop  
**HEAD Commit SHA：** f617b00eea372fd7b2dd77cf05242016e4c79bba  
**起草日期：** 2026-11-23  
**文件性質：** 資料庫模型規格與設計提案手冊（SPECIFICATION & DESIGN PROPOSAL ONLY：0 Schema Modifications、0 Migration Creation/Execution、0 Runtime Code Changes、0 Database Operations、0 Package Installation、0 Git Publication）  
**前置決策狀態：** Gate 0 Architecture Direction — APPROVED  
**本任務狀態：** PROPOSAL ONLY — AWAITING GATE 1 FORMAL REVIEW  


---

## 一、執行摘要（Executive Summary）

在 `Gate 0：架構技術方向確認` 正式獲得專案負責人核准（確認採用「本機優先 PostgreSQL Transactional Outbox + 本機背景 Worker + Mock Provider」方向）後，本文件依據 `NEXT-P10-EMAIL-STAGE-B-B02-SCHEMA-TECHNICAL-DECISION-REVIEW-16` 的技術審查指示，完成深度的技術決策校準。

本提案針對持久化郵件佇列、長期審計日誌、退信與黑名單阻絕、以及原子級防刷配額設計了 4 個專用資料模型：
1. **`EmailOutbox`**：交易型發信佇列核心表，支撐原子入列、`SKIP LOCKED` 並發安全搶單、租約鎖定、代數（`claimVersion`）過期 Worker 防護、指數退避與死信隔離。
2. **`EmailAuditLog`**：去敏化長期審計日誌表，記錄發信全生命週期事件，嚴格排除明文憑證與敏感個資，採鬆散關聯確保 Outbox 清理不影響法規審計。
3. **`EmailSuppression`**：發信阻絕清單表，集中管理退信（Bounce）、投訴（Complaint）與主動退訂（Unsubscribe），支援暫態冷卻與軟性解除。
4. **`DailyEmailQuota`**：專用每日配額表，採原子單行 Upsert 檢查與遞增，設計目標為避免因查詢日誌而執行全表掃描（實際操作耗時與連線開銷以實測為準）。

> [!IMPORTANT]
> **【治理邊界聲明】**  
> 本文件僅為規格設計提案。**嚴禁在此時修改 `backend/prisma/schema.prisma`**，**嚴禁生成或執行任何 Prisma Migration**，亦**嚴禁對資料庫進行任何讀寫**。本提案需待專案負責人獨立簽署 `Gate 1：Schema 設計與遷移準備` 授權後，方可進入下一階段的實體檔案變更。

---

## 二、現有 Prisma Schema 慣例與環境盤點（Existing Schema Conventions）

經實際讀取並查核 `backend/prisma/schema.prisma`（現有 36 個業務模型、1 個列舉型別），確立以下必須遵循的專案通用慣例：

1. **資料庫引擎與 Provider：**
   - 資料庫：PostgreSQL 17。
   - Prisma Provider：`postgresql`。
   - Generator：`prisma-client-js`。
2. **主鍵策略（Primary Key Convention）：**
   - 全專案 36 個模型統一採用 UUID v4 字串作為主鍵：
     ```prisma
     id String @id @default(uuid())
     ```
   - 提案模型嚴格維持此規範，確保型別與查詢一致性，不自作主張引入 CUID 或 BigInt。
3. **命名慣例（Naming Conventions）：**
   - 模型名稱（Model Name）：採 **PascalCase**（例如 `EmailOutbox`、`EmailAuditLog`）。
   - 欄位名稱（Field Name）：採 **camelCase**（例如 `nextAttemptAt`、`idempotencyKey`、`sentCount`）。
   - 時間戳記（Timestamps）：統一採用 `createdAt DateTime @default(now())` 與 `updatedAt DateTime @updatedAt`。
4. **現有模型無侵入性原則：**
   - 既有 36 個模型（涵蓋 `User`、`Role`、題庫 `PracticalProgress`、考試 `ExamAttempt` 等）結構完全不變。
   - 新增之 4 個模型為獨立專用表，不對既有高頻業務表施加外鍵強約束，避免干擾既有使用者認證與題庫操作。

---

## 三、四個提議模型總覽（Four Proposed Models Overview）

```mermaid
erDiagram
    EmailOutbox ||--o{ EmailAuditLog : "generates events (loosely coupled)"
    User ||--o{ EmailOutbox : "optional business recipient"
    EmailSuppression ||..o{ EmailOutbox : "blocks pre-send"
    DailyEmailQuota ||..o{ EmailOutbox : "throttles dispatch rate"

    EmailOutbox {
        string id PK "UUID"
        string recipient "Normalized Email"
        string recipientMasked "Masked Email for logs"
        string category "verification, password_reset, etc."
        string subject "Email Subject"
        string templateId "Template Identifier"
        json templatePayload "Sanitized Variables"
        string locale "zh-TW"
        string status "PENDING, PROCESSING, ACCEPTED, etc."
        int attempts "Default 0"
        int maxAttempts "Default 3 (PROPOSED)"
        int claimVersion "Default 0 (Stale-worker protection)"
        datetime nextAttemptAt "Polling Schedule"
        datetime lockedAt "Lease Acquisition Time"
        string lockedBy "Worker Identifier"
        datetime leaseExpiresAt "Lease Expiry Time (PROPOSED 5m)"
        datetime processedAt "Terminal State Time"
        string lastError "Sanitized Error Message"
        string lastErrorCode "Normalized Error Code"
        string idempotencyKey UK "Deterministic Hash"
        string correlationId "Trace ID"
        string provider "mock, resend, etc."
        string providerMessageId "Vendor Message ID"
        datetime createdAt "Default now()"
        datetime updatedAt "Updated at"
    }

    EmailAuditLog {
        string id PK "UUID"
        string outboxId "Loose Reference"
        string userId "Loose Reference"
        string recipientMasked "Strictly Masked"
        string category "Email Category"
        string subject "Email Subject"
        string action "ENQUEUED, CLAIMED, ACCEPTED, etc."
        string provider "Vendor Identifier"
        string providerMessageId "Vendor Message ID"
        int attempt "Attempt Number"
        string status "Outcome Status"
        json details "Safe Metadata"
        string errorCode "Error Category"
        string errorMessage "Sanitized Error"
        string ipAddress "Client IP"
        string userAgent "Client User-Agent"
        datetime createdAt "Default now()"
    }

    EmailSuppression {
        string id PK "UUID"
        string email UK "Normalized Lowercase Email"
        string reason "BOUNCE, COMPLAINT, UNSUBSCRIBE"
        string source "SYSTEM, WEBHOOK, ADMIN"
        boolean isActive "Default true"
        datetime expiresAt "Optional Expiration"
        datetime createdAt "Default now()"
        datetime updatedAt "Updated at"
    }

    DailyEmailQuota {
        string id PK "UUID"
        string date UK "YYYY-MM-DD (Asia/Taipei)"
        int limit "Default 1000 (Proposal)"
        int sentCount "Default 0 (Accepted count)"
        int reservedCount "Default 0 (Optional reserve)"
        int failedCount "Default 0"
        int suppressedCount "Default 0"
        datetime createdAt "Default now()"
        datetime updatedAt "Updated at"
    }
```

---

## 四、提議欄位與資料型別詳細定義（Proposed Fields & Types）

### 1. `EmailOutbox` — 交易型發信佇列核心表

| 欄位名稱 (Field) | 資料型別 (Prisma / PG) | 預設值 / 約束 | 業務意涵與工程設計理由 |
|---|---|---|---|
| `id` | `String` / `TEXT` | `@id @default(uuid())` | 符合作業規範之 UUID 主鍵。 |
| `recipient` | `String` / `TEXT` | 必填 | 正規化之收件者信箱（小寫、去除前後空白）。 |
| `recipientMasked` | `String` / `TEXT` | 必填 | 預先遮罩之信箱（如 `u***r@domain.com`），供非機敏查詢與管理介面展示。 |
| `category` | `String` / `TEXT` | 必填 | 郵件類別（`verification`、`password_reset`、`security_alert` 等）。 |
| `subject` | `String` / `TEXT` | 必填 | 郵件主旨（已處理換行防注入跳脫）。 |
| `templateId` | `String` / `TEXT` | 必填 | 模板識別碼（如 `verification`、`password-reset`）。 |
| `templatePayload` | `Json` / `JSONB` | 必填 | 模板渲染參數。**嚴格禁止存放明文密碼或長期密鑰**；僅存放動態名稱、時效驗證碼雜湊等安全變數。 |
| `locale` | `String` / `TEXT` | `@default("zh-TW")` | 國際化語言設定，預設為繁體中文。 |
| `status` | `EmailOutboxStatus` (或 `String`) | `@default(PENDING)` | 當前生命週期狀態（詳見第五節狀態轉移表）。 |
| `attempts` | `Int` / `INTEGER` | `@default(0)` | 已嘗試投遞次數。 |
| `maxAttempts` | `Int` / `INTEGER` | `@default(3)` | 最大允許重試上限（**PROPOSED：建議預設 3 次，尚未經生產壓測驗證**）。 |
| `claimVersion` | `Int` / `INTEGER` | `@default(0)` | **租約代數計數器（Claim Generation / Version）**。每次 Worker 認領時自動遞增。當 Worker 遭遇長停頓（GC/網路延遲）後甦醒嘗試結算時，若資料庫中 `claimVersion` 已被新 Worker 搶單遞增，則樂觀鎖更新影響行數為 0，安全阻絕過期 Worker 覆寫新資料。 |
| `nextAttemptAt` | `DateTime` / `TIMESTAMPTZ` | `@default(now())` | 下次預計派發時間點，供 Worker 輪詢與指數退避排序。 |
| `lockedAt` | `DateTime?` / `TIMESTAMPTZ` | 選填 | Worker 認領並鎖定此任務之時間戳記。 |
| `lockedBy` | `String?` / `TEXT` | 選填 | 認領 Worker 識別碼（如 `worker-pid-8841`），便於排查並發衝突（注意：`lockedBy` 單獨不足以防禦甦醒覆寫，必須搭配 `claimVersion`）。 |
| `leaseExpiresAt` | `DateTime?` / `TIMESTAMPTZ` | 選填 | 租約到期時間（**PROPOSED：建議為 `lockedAt + 5 分鐘`**，具體長度需視發信逾時動態配置）。 |
| `processedAt` | `DateTime?` / `TIMESTAMPTZ` | 選填 | 進入終態（ACCEPTED, DEAD_LETTER, SUPPRESSED）之完成時間。 |
| `lastError` | `String?` / `TEXT` | 選填 | 最後一次失敗之安全脫敏錯誤訊息（截斷至 500 字元以內）。 |
| `lastErrorCode` | `String?` / `TEXT` | 選填 | 標準化錯誤代碼（`TIMEOUT`, `HTTP_429`, `INVALID_EMAIL` 等）。 |
| `idempotencyKey` | `String` / `TEXT` | `@unique` | 業務層與傳輸層之全域唯一冪等鍵（SHA-256 雜湊）。 |
| `correlationId` | `String?` / `TEXT` | 選填 | 關聯追蹤 ID（如註冊請求 Trace ID），便於跨服務分散式追蹤。 |
| `provider` | `String?` / `TEXT` | 選填 | 實際外發適配器（`mock`, `resend`, `sendgrid`）。 |
| `providerMessageId`| `String?` / `TEXT` | 選填 | 外部發信商受理後回傳之 Message ID。 |
| `createdAt` | `DateTime` / `TIMESTAMPTZ` | `@default(now())` | 記錄建立時間。 |
| `updatedAt` | `DateTime` / `TIMESTAMPTZ` | `@updatedAt` | 記錄最後更新時間。 |

---

### 2. `EmailAuditLog` — 去敏化長期審計日誌表

| 欄位名稱 (Field) | 資料型別 (Prisma / PG) | 預設值 / 約束 | 業務意涵與工程設計理由 |
|---|---|---|---|
| `id` | `String` / `TEXT` | `@id @default(uuid())` | UUID 主鍵。 |
| `outboxId` | `String?` / `TEXT` | 選填 | 關聯之 `EmailOutbox.id`（鬆散關聯，Outbox 清理時不被連鎖刪除）。 |
| `userId` | `String?` / `TEXT` | 選填 | 關聯之操作使用者 `User.id`（鬆散關聯）。 |
| `recipientMasked` | `String` / `TEXT` | 必填 | **嚴格去敏化信箱**（如 `a***c@gmail.com`），確保審計日誌不外洩使用者完整 PII。 |
| `category` | `String` / `TEXT` | 必填 | 郵件類別。 |
| `subject` | `String` / `TEXT` | 必填 | 郵件主旨。 |
| `action` | `String` / `TEXT` | 必填 | 審計動作（`ENQUEUED`, `CLAIMED`, `DISPATCHED_MOCK`, `ACCEPTED_PROVIDER`, `RETRY_SCHEDULED`, `DEAD_LETTERED`, `SUPPRESSED_INTERCEPT`）。 |
| `provider` | `String?` / `TEXT` | 選填 | 執行發送之供應商識別碼。 |
| `providerMessageId`| `String?` / `TEXT` | 選填 | 外部供應商訊息識別碼。 |
| `attempt` | `Int` / `INTEGER` | 必填 | 觸發該事件時之重試次數。 |
| `status` | `String` / `TEXT` | 必填 | 該事件之結果狀態（`SUCCESS`, `FAILED`, `PENDING`）。 |
| `details` | `Json?` / `JSONB` | 選填 | 安全元數據（耗時毫秒數、HTTP 回應碼、退避秒數；**嚴格禁止憑證、明文密碼與未雜湊 Token**）。 |
| `errorCode` | `String?` / `TEXT` | 選填 | 錯誤分類代碼。 |
| `errorMessage` | `String?` / `TEXT` | 選填 | 脫敏後之錯誤摘要。 |
| `ipAddress` | `String?` / `TEXT` | 選填 | 發起請求之客戶端 IP（與既有 `AuditLog` 慣例一致）。 |
| `userAgent` | `String?` / `TEXT` | 選填 | 發起請求之客戶端 User-Agent（與既有 `AuditLog` 慣例一致）。 |
| `createdAt` | `DateTime` / `TIMESTAMPTZ` | `@default(now())` | 事件落盤時間戳記。 |

---

### 3. `EmailSuppression` — 發信阻絕清單表

| 欄位名稱 (Field) | 資料型別 (Prisma / PG) | 預設值 / 約束 | 業務意涵與工程設計理由 |
|---|---|---|---|
| `id` | `String` / `TEXT` | `@id @default(uuid())` | UUID 主鍵。 |
| `email` | `String` / `TEXT` | `@unique` | 正規化之受阻絕信箱（全小寫）。建立全域唯一約束，防止重複黑名單記錄。 |
| `reason` | `String` / `TEXT` | 必填 | 阻絕原因（`BOUNCE` 硬退信、`COMPLAINT` 垃圾信投訴、`UNSUBSCRIBE` 使用者退訂、`ADMIN_BLOCKED` 管理員手動封鎖）。 |
| `source` | `String` / `TEXT` | 必填 | 阻絕來源（`SYSTEM_INTERNAL`, `WEBHOOK_RESEND`, `USER_SETTING`, `ADMIN_CONSOLE`）。 |
| `isActive` | `Boolean` / `BOOLEAN` | `@default(true)` | 是否生效。支援軟性解除封鎖（Soft Reactivation），保留歷史歷史追蹤脈絡。 |
| `expiresAt` | `DateTime?` / `TIMESTAMPTZ` | 選填 | 暫時性阻絕過期時間（如特定軟退信冷卻 24 小時後自動失效）。查詢時若 `expiresAt < NOW()` 視為已失效。 |
| `createdAt` | `DateTime` / `TIMESTAMPTZ` | `@default(now())` | 加入黑名單時間。 |
| `updatedAt` | `DateTime` / `TIMESTAMPTZ` | `@updatedAt` | 最後更新狀態時間。 |

---

### 4. `DailyEmailQuota` — 專用每日配額表

| 欄位名稱 (Field) | 資料型別 (Prisma / PG) | 預設值 / 約束 | 業務意涵與工程設計理由 |
|---|---|---|---|
| `id` | `String` / `TEXT` | `@id @default(uuid())` | UUID 主鍵。 |
| `date` | `String` / `TEXT` | `@unique` | 基準日期，格式統一為 `YYYY-MM-DD`（依據 `Asia/Taipei` UTC+8 時區計算，因平台使用者主要位於台灣）。唯一鍵約束防止同日多表記錄。 |
| `limit` | `Int` / `INTEGER` | `@default(1000)` | 當日最高外發配額上限（**PROPOSED：建議值為 1,000 封/日**，尚未經運維會議核准，保持為可配置提案值）。 |
| `sentCount` | `Int` / `INTEGER` | `@default(0)` | 當日已成功受理或外發（`ACCEPTED` 或 `MOCKED`）之累計數量（遞增計數）。 |
| `reservedCount` | `Int` / `INTEGER` | `@default(0)` | 入列時可選預扣計數（若未來啟用入列前預佔機制）。 |
| `failedCount` | `Int` / `INTEGER` | `@default(0)` | 當日致命失敗/死信累計計數。 |
| `suppressedCount`| `Int` / `INTEGER` | `@default(0)` | 當日因黑名單主動攔截累計計數。 |
| `createdAt` | `DateTime` / `TIMESTAMPTZ` | `@default(now())` | 記錄初始化時間。 |
| `updatedAt` | `DateTime` / `TIMESTAMPTZ` | `@updatedAt` | 最後一次配額變更時間。 |

**配額計算政策定義（Quota Accounting Policy）：**
- **入列階段：** 僅執行應用層速率限制（如單一用戶 5 封/小時驗證碼），不佔用 `DailyEmailQuota` 每日發信額度，避免攻擊者故意大量入列佔滿每日配額。
- **派發階段：** Worker 派發成功（收到 Provider 200/202 回應或 Mock 攔截成功）時，原子遞增 `sentCount`。若派發前發現 `sentCount >= limit`，Worker 暫停後續任務發送並告警。

---

## 五、狀態機轉移表與生命週期規範（Queue Status Transition Lifecycle）

為確保狀態轉移具備嚴謹性與可追溯性，定義以下生命週期轉移矩陣：

### 1. 狀態生命週期轉移矩陣（State Transition Matrix）

| 來源狀態 (Source) | 觸發事件 (Trigger) | 目標狀態 (Destination) | 重試行為 (Retry Behavior) | 終態? (Terminal) | 審計事件 (Audit Action) |
|---|---|---|---|:---:|---|
| `[*] (None)` | 業務交易成功提交 (Commit) | `PENDING` | 不適用 (等待 Worker 認領) | 否 | `ENQUEUED` |
| `PENDING` | Worker 批次搶單成功 (`SKIP LOCKED`) | `PROCESSING` | `claimVersion + 1`，啟動租約計時 | 否 | `CLAIMED` |
| `PENDING` | 業務主動取消 (如重複重設密碼) | `CANCELLED` | 終止派發 | **是** | `CANCELLED` |
| `PROCESSING` | 外部發信商回傳 HTTP 200/202 | `ACCEPTED` | 終止派發 (`ACCEPTED ≠ DELIVERED`) | **是** | `ACCEPTED_PROVIDER` |
| `PROCESSING` | `MockEmailProvider` 離線攔截成功 | `MOCKED` | 終止派發 (離線驗證成功) | **是** | `DISPATCHED_MOCK` |
| `PROCESSING` | 預檢收件者存在於有效黑名單 | `SUPPRESSED` | 終止派發 (主動安全攔截) | **是** | `SUPPRESSED_INTERCEPT` |
| `PROCESSING` | 暫態錯誤 (429/網路超時) 且 attempts < maxAttempts | `RETRYING` | 計算 Full Jitter 退避，更新 `nextAttemptAt` | 否 | `RETRY_SCHEDULED` |
| `PROCESSING` | 致命錯誤 (格式無效/400/422) 或 attempts >= maxAttempts | `DEAD_LETTER` | 終止自動重試，轉入死信隔離 | **是** | `DEAD_LETTERED` |
| `PROCESSING` | 租約逾時 (`leaseExpiresAt < NOW()`) | `RETRYING` (或 `PENDING`) | 殭屍復原 Daemon 重排任務，清除鎖定 | 否 | `LEASE_EXPIRED_REQUEUED` |
| `RETRYING` | `nextAttemptAt <= NOW()` 且 Worker 認領 | `PROCESSING` | `claimVersion + 1`，重試次數遞增 | 否 | `CLAIMED` |
| `RETRYING` | 隊列停留時間超過上限 (PROPOSED: 24 小時) | `DEAD_LETTER` | 終止自動重試 | **是** | `EXPIRED_DEAD_LETTERED` |

### 2. 狀態集合與死信語意定義（State Categorization & Dead-Letter Semantics）
- **終態集合（Terminal States）：** ACCEPTED、MOCKED、DEAD_LETTER、SUPPRESSED、CANCELLED（共 5 項狀態）。一旦進入終態，任務生命週期即告結束，Worker 絕不再次輪詢或認領處理。
- **暫態集合（Transient / Non-Terminal States）：** PENDING（初始就緒）、PROCESSING（Worker 處理中）、RETRYING（待退避重試）（共 3 項狀態）。處於工作佇列與租約生命週期調度管轄範圍。
- **死信佇列語意（Dead-Letter Semantics）：** DEAD_LETTER 代表任務遭遇不可自動復原之終端失敗（如重試超過上限 ttempts >= maxAttempts、格式語法錯誤 HTTP 400/422、硬退信、或隊列停留超過 24 小時上限）。任務永久退出自動重試迴圈，安全隔離並留存以供人工運維排查與告警分析。

> [!CAUTION]
> **【核心語意警告：ACCEPTED ≠ DELIVERED】**  
> 資料庫與 Worker 中的狀態 `ACCEPTED` 僅代表發送請求已通過認證並被外部傳輸商（如 Resend / SendGrid）成功排程受理；**絕不代表該郵件已穿越網際網路成功抵達收件者的收件匣（DELIVERED）**。此語意差異必須在所有內部報表與監控介面中如實揭露。

---

## 六、關聯架構與解耦設計（Relations & Decoupling Strategy）

在資料庫關聯設計上，本提案採用**「業務鬆散關聯、強容災隔離」**的現代微服務/模組化單體架構原則：

### 1. 與 `User` 模型的關聯設計
- **提案策略：鬆散關聯（Loose Relation）。**
- `EmailOutbox.recipient` 儲存標準字串信箱，不與 `User.id` 綁定外鍵強制約束。
- **架構理由：**
  1. 郵件系統需支援向非註冊使用者（如潛在諮詢者、企業訪客、未完成註冊前之信箱驗證者）發信。
  2. 若 `User` 記錄因個資法 GDPR 刪除，不應因外鍵約束阻礙使用者刪除或破壞 Outbox 審計追蹤歷史。
  3. `EmailAuditLog.userId` 為可選欄位（`String?`），採非強制索引查詢。

### 2. `EmailOutbox` 與 `EmailAuditLog` 的關聯設計
- **提案策略：單向邏輯引用，0 外鍵級聯（Zero Foreign Key Cascade）。**
- `EmailAuditLog.outboxId` 僅記錄原始 Outbox 的 UUID，**不建立 Prisma 強外鍵關聯**。
- **架構理由：**
  1. **生命週期解耦：** `EmailOutbox` 作為暫態工作佇列，在完成 7～30 天後可安全執行 Payload 清理或資料歸檔；而 `EmailAuditLog` 作為長期法規審計依據需保留 1～3 年。
  2. 若存在強外鍵約束，清除過期 Outbox 記錄時將引發大量外鍵檢查鎖定，嚴重拖垮高頻交易效能。

---

## 七、資料約束與防護策略（Constraints & Integrity Rules）

為防範髒資料、並發重複與非預期覆寫，提案設置以下 4 項關鍵約束：

1. **唯一冪等約束（Outbox Idempotency Constraint）：**
   - 約束：`@unique([idempotencyKey])` 於 `EmailOutbox`。
   - 機制：`idempotencyKey = sha256(category + ":" + recipient + ":" + payloadHash)`。
   - 效益：即使前端發生網路連擊或使用者快速連按 10 次註冊，資料庫唯一鍵約束保證僅有第 1 筆能成功入列，其餘 9 筆觸發 P2002 唯一鍵衝突並安全回傳既有 Job ID，達成應用層零重發。
2. **阻絕信箱唯一約束（Suppression Email Constraint）：**
   - 約束：`@unique([email])` 於 `EmailSuppression`。
   - 效益：保證同一信箱在黑名單中僅存在單一權威記錄，避免多重狀態衝突。
3. **每日配額日期唯一約束（Quota Date Constraint）：**
   - 約束：`@unique([date])` 於 `DailyEmailQuota`。
   - 效益：以日期字串 `YYYY-MM-DD`（UTC+8）為鍵，支撐 PostgreSQL 原子級 `INSERT ... ON CONFLICT DO UPDATE`。
4. **正整數檢查約束（Check Constraints - SQL 遷移層）：**
   - 於遷移 DDL 增設：`CHECK ("attempts" >= 0)`、`CHECK ("sentCount" >= 0)`、`CHECK ("limit" > 0)`。

---

## 八、索引設計與查詢效能分析（Index Design & Performance Justification）

依據背景 Worker 的輪詢模式與高頻查詢情境，設計專用複合索引。**所有查詢效能預期均標註為設計預期（UNMEASURED），取決於主機規格、快取命中率與資料表規模，絕不作保證 sub-1ms 等不實宣稱**：

### 1. `EmailOutbox` 索引矩陣

```prisma
model EmailOutbox {
  // ... 欄位定義 ...

  // 1. Worker 核心搶單佇列索引 (Queue Selection Index)
  @@index([status, nextAttemptAt], name: "idx_outbox_queue_dispatch")

  // 2. 殭屍租約與逾時搶單復原索引 (Stale Lease Recovery Index)
  @@index([status, leaseExpiresAt], name: "idx_outbox_lease_recovery")

  // 3. 收件者歷史狀態追蹤索引 (Recipient History Lookup)
  @@index([recipient, createdAt], name: "idx_outbox_recipient_timeline")

  // 4. 分散式關聯追蹤索引 (Correlation Trace Index)
  @@index([correlationId], name: "idx_outbox_correlation")
}
```

- **索引 1 效益（`idx_outbox_queue_dispatch`）：**
  Worker 執行之高頻 SQL 為：
  ```sql
  SELECT id FROM "EmailOutbox"
  WHERE status IN ('PENDING', 'RETRYING') AND "nextAttemptAt" <= NOW()
  ORDER BY "nextAttemptAt" ASC
  LIMIT 20
  FOR UPDATE SKIP LOCKED;
  ```
  複合索引 `[status, nextAttemptAt]` 旨在支援 PostgreSQL 透過 Index Range Scan 定位就緒任務，避免全表循序掃描。實際查詢耗時屬設計預期（UNMEASURED）。
- **索引 2 效益（`idx_outbox_lease_recovery`）：**
  當 Worker 發生非預期重啟（Crash/SIGKILL）時，復原常駐程式定期掃描：
  ```sql
  SELECT id FROM "EmailOutbox"
  WHERE status = 'PROCESSING' AND "leaseExpiresAt" < NOW();
  ```
  複合索引 `[status, leaseExpiresAt]` 確保快速定位逾時任務並釋放回 `RETRYING`。

### 2. `EmailAuditLog` 索引矩陣

```prisma
model EmailAuditLog {
  // ... 欄位定義 ...

  // 1. 任務關聯溯源索引
  @@index([outboxId], name: "idx_audit_outbox")

  // 2. 去敏信箱時間線索引
  @@index([recipientMasked, createdAt], name: "idx_audit_recipient_timeline")

  // 3. 事件類別與審計操作索引
  @@index([action, createdAt], name: "idx_audit_action_timeline")
}
```

### 3. `EmailSuppression` 與 `DailyEmailQuota` 索引
- `EmailSuppression`:
  - 唯一索引：`@@unique([email])`（提供 B-tree 唯一性約束與點查詢支援，實際延遲未經實測）。
  - 狀態複合索引：`@@index([isActive, expiresAt])`（提供快取預熱與過期清理）。
- `DailyEmailQuota`:
  - 唯一索引：`@@unique([date])`（提供單行記錄原子更新支援，避免日誌全表掃描，實際延遲未經實測）。

---

## 九、資料庫交易邊界與崩潰視窗分析（Transactional Boundaries & Crash Windows）

本架構的核心安全性在於**「嚴格分離資料庫交易與外部網路呼叫」**，杜絕長交易鎖死連線池之架構反模式：

### 1. 使用者註冊發信交易邊界（Registration Email Flow）

```text
[HTTP Request: POST /api/auth/register]
  │
  ├── 1. 進入 prisma.$transaction (強原子性區塊)
  │      ├── INSERT INTO "User" (...)
  │      ├── INSERT INTO "EmailVerificationToken" (...)
  │      └── INSERT INTO "EmailOutbox" (
  │             status = 'PENDING',
  │             templateId = 'verification',
  │             idempotencyKey = hash(...)
  │          )
  │      COMMIT (若任一步驟失敗，全體原子回滾；Outbox 零殘留)
  │
  ├── 2. 資料庫交易完成釋放連線
  │
  └── 3. 回傳 HTTP 201 Created 給前端 (絕不在交易內等待發信！)
```

### 2. 忘記密碼發信交易邊界（Password Reset Email Flow）

```text
[HTTP Request: POST /api/auth/forgot-password]
  │
  ├── 1. 進入 prisma.$transaction
  │      ├── UPDATE "PasswordResetToken" SET usedAt = now() WHERE ...
  │      ├── INSERT INTO "PasswordResetToken" (...)
  │      └── INSERT INTO "EmailOutbox" (
  │             status = 'PENDING',
  │             templateId = 'password-reset',
  │             idempotencyKey = hash(...)
  │          )
  │      COMMIT
  │
  └── 2. 回傳 HTTP 200 OK (防枚舉通用訊息)
```

### 3. 背景 Worker 認領與派發邊界（Worker Claim & Dispatch Flow）

```text
[Background Worker Loop]
  │
  ├── 交易 1：認領批次 (Transaction 1 - 原子短交易，目標維持在毫秒級，耗時以實測為準)
  │      SELECT id FROM "EmailOutbox"
  │      WHERE status IN ('PENDING', 'RETRYING') AND nextAttemptAt <= now()
  │      LIMIT 10 FOR UPDATE SKIP LOCKED;
  │      
  │      UPDATE "EmailOutbox"
  │      SET status = 'PROCESSING', lockedAt = now(), leaseExpiresAt = now() + 5min,
  │          claimVersion = claimVersion + 1
  │      WHERE id IN (...);
  │      COMMIT (釋放資料庫鎖定)
  │
  ├── 非交易區間：外部網路與適配器發送 (NO DB CONNECTION OPEN)
  │      ├── 檢查 EmailSuppression (快取或獨立短查詢)
  │      ├── 原子檢查並遞增 DailyEmailQuota (獨立短查詢)
  │      └── 呼叫 Provider (MockEmailProvider / 外部 API，耗時 100ms~2000ms)
  │
  └── 交易 2：結算結果 (Transaction 2 - 原子短交易，耗時以實測為準)
         UPDATE "EmailOutbox"
         SET status = 'ACCEPTED' (或 'MOCKED'/'RETRYING'/'DEAD_LETTER'),
             processedAt = now(), providerMessageId = ...
         WHERE id = ... AND claimVersion = ...;
         
         INSERT INTO "EmailAuditLog" (...);
         COMMIT
```

### 4. 崩潰視窗與重複發信風險深度分析（Crash Windows & Duplicate Risks）

| 崩潰視窗 (Crash Window) | 故障情境描繪 | 資料庫狀態與後果 | 緩解與防禦手段 |
|---|---|---|---|
| **崩潰視窗 A**<br>（Provider 呼叫中斷） | Worker 向外部 Provider 送出 HTTP 請求期間，Worker 進程遭遇 OOM 當機或網路中斷。 | Outbox 狀態停留在 `PROCESSING`。若請求未到達 Provider，租約逾時後由新 Worker 重新認領發送（正常重試）。 | 屬 At-Least-Once 正常自癒行為。 |
| **崩潰視窗 B**<br>（Provider 受理後、交易 2 提交前當機） | 外部 Provider 已成功接收並排程發信，但在回傳 HTTP 200 給 Worker 後、Worker 尚未提交交易 2 前，Worker 突然 Crash。 | Provider 端已外發，但資料庫 Outbox 仍為 `PROCESSING`。租約到期後，新 Worker 必然重新認領該任務並再次呼叫 Provider！ | **此為分散式系統無可避免之物理邊界**。本機資料庫無法單獨阻止外部重複發送，**唯一防線為向外部 Provider 強制傳遞 `Idempotency-Key` HTTP Header**（前提為 Provider 支援該標頭）。 |

> [!WARNING]
> **【絕對不實宣稱警示：無法達成端到端 Exactly-Once】**  
> 跨網際網路呼叫第三方服務時，任何宣稱本機資料庫單獨可達成端到端 Exactly-Once 交付的說法均屬技術不實。本架構提供嚴格的 At-Least-Once 交付保證，並在應用層、Worker 層與傳輸商層實施三層防重機制。

---

## 十、Worker 租約防護、過期甦醒隔離與重試政策（Worker Lifecycle, Stale Protection & Retry Policy）

### 1. 租約代數（`claimVersion`）過期 Worker 防護機制
單靠 `lockedBy` 無法防範「Worker A 遭遇長垃圾回收 (GC) 或網路延遲，導致租約過期被 Worker B 重新認領並處理，隨後 Worker A 甦醒並嘗試更新已完成任務」之競爭條件。

本提案引入樂觀鎖代數計數器 `claimVersion`：
- **認領時遞增代數：**
  ```sql
  UPDATE "EmailOutbox"
  SET "status" = 'PROCESSING',
      "lockedAt" = NOW(),
      "lockedBy" = ${workerInstanceId},
      "claimVersion" = "claimVersion" + 1,
      "leaseExpiresAt" = NOW() + INTERVAL '5 minutes', -- PROPOSED
      "attempts" = "attempts" + 1,
      "updatedAt" = NOW()
  WHERE id = ${jobId};
  ```
- **結算時強制校驗代數：**
  ```sql
  UPDATE "EmailOutbox"
  SET "status" = 'ACCEPTED',
      "processedAt" = NOW(),
      "providerMessageId" = ${providerMessageId},
      "updatedAt" = NOW()
  WHERE id = ${jobId}
    AND "claimVersion" = ${myClaimVersion}
    AND "status" = 'PROCESSING';
  ```
  若更新影響行數為 0，代表租約已遭搶佔或過期，Worker 立即放棄後續結算，拋出 `StaleWorkerError` 並記錄審計日誌。

### 2. 重試政策規範（Retry Policy - 數值標註 PROPOSED）
- **`maxAttempts`：** 建議預設 3 次（**PROPOSED：非生產驗證值**）。
- **基礎延遲（`baseDelay`）：** 建議預設 10 秒（**PROPOSED**）。
- **最大延遲（`maxBackoff`）：** 建議預設 300 秒（5 分鐘，**PROPOSED**）。
- **退避公式（Full Jitter Exponential Backoff）：**
  $$\text{delay} = \text{random}(0, \min(\text{maxBackoff}, \text{baseDelay} \times 2^{\text{attempt}-1}))$$
- **錯誤分類與處理策略：**
  - **暫態可重試錯誤（Retryable Errors）：** HTTP 429（解析 `Retry-After` Header）、HTTP 500/502/503/504、DNS 查詢逾時、連線重置（`ECONNRESET`）、連線逾時（`ETIMEDOUT`）。狀態轉移為 `RETRYING`，更新 `nextAttemptAt`。
  - **致命不可重試錯誤（Terminal Errors）：** HTTP 400（語法結構錯誤）、HTTP 401/403（金鑰或授權失效）、HTTP 422（收件者信箱格式錯誤）、硬退信（Mailbox Not Found）、黑名單阻絕命中。狀態直接轉移為 `DEAD_LETTER`，終止重試。
- **隊列存活時間上限（Queue Time-to-Live）：** 任務在隊列中停留超過 24 小時（**PROPOSED**）未成功派發者，自動標記為 `DEAD_LETTER`。

---

## 十一、現有 Stage A 相容性映射表（Existing Stage A Compatibility Mapping）

在不破壞現有 `backend/src/services/email.service.ts` 的前提下，Stage A 既有狀態與本 Schema 狀態之對應矩陣如下：

| Stage A `DeliveryStatus` | 提議 `EmailOutboxStatus` | 映射行為與適配器處理邏輯 | 相容性影響 |
|---|---|---|:---:|
| `QUEUED` | `PENDING` | 入列成功之初態，代表已持久化至資料庫 Outbox 表。 | **100% 相容** |
| `ACCEPTED` | `ACCEPTED` | 傳輸商受理發送（`ACCEPTED ≠ DELIVERED`）。 | **100% 相容** |
| `MOCKED` | `MOCKED` | 本機開發或離線測試環境下由 `MockEmailProvider` 處理完成。 | **100% 相容** |
| `SUPPRESSED` | `SUPPRESSED` | 收件者存在於 `EmailSuppression` 表，由 Worker 主動攔截。 | **100% 相容** |
| `RETRYING` | `RETRYING` | 遭遇暫態錯誤，已計算 Full Jitter 退避並寫入 `nextAttemptAt`。 | **100% 相容** |
| `FAILED` | `DEAD_LETTER` | 超過最大重試次數或致命錯誤，轉入死信隔離狀態。 | **100% 相容** |
| `DISABLED` | `CANCELLED` 或跳過入列 | 發信功能全域熔斷時，直接拒絕或標記為取消。 | **100% 相容** |

**適配器策略：**  
現有 `EmailService` 門面維持簽名 `sendEmail(options): Promise<EmailDeliveryResult>` 不變。內部透過最小轉譯函式 `mapOutboxStatusToDeliveryStatus(status: EmailOutboxStatus): DeliveryStatus` 進行轉換，對外部呼叫方（如 `auth.service.ts`）完全透明。

---

## 十二、資安防護、隱私脫敏與過期清理（Security, Privacy & Retention）

本提案從 Schema 層面內建資安與隱私防護：

1. **嚴格禁止機敏資料入庫（Zero Credential Storage）：**
   - `templatePayload` 僅允許存放安全變數（如使用者暱稱 `displayName`、驗證有效期限等）。
   - **嚴禁**在 Outbox 或 AuditLog 內儲存使用者明文密碼、密鑰金鑰、OAuth Token 或未雜湊之重設密碼憑證。
2. **個資去敏化雙重存儲（PII Masking by Design）：**
   - `EmailOutbox` 具備 `recipientMasked`，管理介面或監控儀表板查詢時預設僅暴露去敏信箱。
   - `EmailAuditLog` 物理上**僅存儲 `recipientMasked`**，即便審計日誌遭外洩，攻擊者亦無法拼湊出使用者信箱清冊。
3. **注入攻擊結構性防禦（Injection Neutralization）：**
   - 郵件標頭（`subject`, `recipient`）在入庫前由服務層進行 CRLF (`\r`, `\n`) 清理。
   - 模板參數在入庫前經嚴格 JSON 結構校驗，杜絕惡意 HTML/JavaScript 腳本注入。
4. **過期資料清理與脫敏政策（Payload Redaction & Data Retention）：**
   - **Payload 脫敏清理：** Outbox 記錄在達到終態（`ACCEPTED` 或 `DEAD_LETTER`）滿 14～30 天（**PROPOSED**）後，排程作業將其 `templatePayload` 覆寫為 `{}`（清空非必要個資），僅保留狀態與主旨。
   - **審計日誌存活：** 因 `EmailAuditLog` 與 Outbox 採鬆散引用（無外鍵級聯），即使過期 Outbox 記錄被物理清理，審計日誌仍可完整保留 1～3 年以符合作業法規要求。

---

## 十三、遷移評估與平滑部署設計（Migration Considerations）

若未來 Gate 1 獲准實施，本 Schema 遷移具備極高安全性：

1. **純增量遷移（Additive-Only Migration）：**
   - 本次新增 4 個全新資料表（`EmailOutbox`, `EmailAuditLog`, `EmailSuppression`, `DailyEmailQuota`）。
   - **完全不修改、不重新命名、亦不刪除既有 36 個模型之任何既有欄位與索引**。
2. **零停機上線能力（Zero-Downtime Safe）：**
   - 新增獨立表在 PostgreSQL 17 執行僅需毫秒級排他鎖，完全不影響線上讀寫。
3. **本機隔離驗證原則：**
   - 嚴格要求未來遷移腳本必須先在本地獨立測試資料庫執行 `prisma migrate dev` 驗證，成功出具驗證報告後，始得提報。

---

## 十四、無損回滾預案與災難復原考量（Rollback Considerations）

若在測試或部署過程中需進行緊急回滾，具備清晰且無損的還原路徑：

1. **Schema 層次回滾：**
   - 因四表為完全獨立表，回滾僅需執行純 DDL 刪除：
     ```sql
     DROP TABLE IF EXISTS "EmailAuditLog" CASCADE;
     DROP TABLE IF EXISTS "EmailOutbox" CASCADE;
     DROP TABLE IF EXISTS "EmailSuppression" CASCADE;
     DROP TABLE IF EXISTS "DailyEmailQuota" CASCADE;
     DROP TYPE IF EXISTS "EmailOutboxStatus";
     ```
   - 既有 36 個模型之資料、關聯與索引 **100% 毫髮無損**。
2. **應用層次回滾：**
   - 將特性旗標 `ENABLE_PERSISTENT_EMAIL_QUEUE=false`，系統立即無縫降級回 Stage A 記憶體佇列模式。

---

## 十五、待決事項與未來決策點（Open Decisions to be Finalized）

以下工程細節保持為開放選項，建議於 Gate 1 審查時由架構組進一步確認：

1. **Prisma Enum vs Native String Check：**
   - 選項 A：採用 Prisma `enum EmailOutboxStatus`（型別安全佳，但未來新增枚舉需 DDL 變更）。
   - 選項 B：採用 `String` 搭配應用層 TypeScript Union 與資料庫 Check Constraint（擴充彈性高）。
   - *提案建議：初期採選項 A，若專案團隊偏好低 DDL 風險則切換為選項 B。*
2. **每日配額預設數值裁定：**
   - 目前草案設定 `@default(1000)`。此數值需待未來商業發信商免費額度確立後最終裁定。
3. **Payload 過期清理排程週期：**
   - 建議 Outbox Payload 於 `ACCEPTED` 或 `DEAD_LETTER` 滿 14 天後自動清空（置為 `{}`）以節省資料庫磁碟空間。

---

## 十六、建議後續工程實施順序（Recommended Implementation Order）

本提案建議之標準推進路徑如下：

```mermaid
flowchart LR
    Task16["Task 16: B-02 Technical Decision Review<br/>(本技術審查與校準)"]
    --> Gate1["Gate 1 Review & Approval<br/>(專案負責人獨立簽核)"]
    --> B02Local["B-02 Local Isolated Migration<br/>(本機測試庫生成與驗證)"]
    --> Gate2["Gate 2 Review & Approval<br/>(本地實作授權)"]
    --> B03Plus["B-03～B-12 Runtime Implementation<br/>(Outbox Core / Worker / Tests)"]
```

1. **當前停靠點：** 產出本校準手冊與審查驗收報告，就地停止。
2. **等待負責人裁決：** 專案負責人審閱本提案，裁決是否簽發 `Gate 1 授權`。
3. **獲准後之 B-02 實施：** 僅在獲得 Gate 1 明確指令後，方可於本機 `schema.prisma` 鍵入模型，於本機獨立測試資料庫執行 `prisma migrate dev` 並檢驗型別生成。
4. **B-03+ 啟動前提：** 需待本機 Migration 驗證無誤並獲 Gate 2 授權後，方可編寫任何服務代碼。
