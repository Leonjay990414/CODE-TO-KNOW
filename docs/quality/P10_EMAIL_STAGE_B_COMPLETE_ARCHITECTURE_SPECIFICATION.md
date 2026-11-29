# CODE TO KNOW｜P10 Stage B 完整架構規格與技術藍圖
## Stage B Complete Technical Specification & Implementation Blueprint

**文件識別：** `docs/quality/P10_EMAIL_STAGE_B_COMPLETE_ARCHITECTURE_SPECIFICATION.md`  
**任務代號：** `NEXT-P10-EMAIL-STAGE-B-SPEC-04`  
**所屬 Phase：** P10 — 官方電子郵件與通知系統 (Email System)  
**所屬 Stage：** Stage B — Queue Persistence & Delivery Infrastructure  
**前置任務：** `NEXT-P10-EMAIL-CORE-CLOSE-03` (Stage A CLOSED — PASS)  
**當前狀態：** `PLANNING ONLY — NOT STARTED`（未獲授權實作）  
**法定進度基準：** `49.166860% LOCKED` (維持不變)  
**撰寫日期：** 2026-11-23  
**安全邊界：** 本規格僅供技術儲備與決策準備；**禁止實作程式碼、禁止安裝套件、禁止資料庫遷移、禁止發送真實郵件**。

---

## 目錄

1. [一、摘要與核心決策（Executive Summary）](#一一摘要與核心決策executive-summary)
2. [二、現況架構與 Stage A 整合點（Current Reality & Stage A Integration）](#二二現況架構與-stage-a-整合點current-reality--stage-a-integration)
3. [三、系統架構拓撲圖（System Architecture Diagram）](#三三系統架構拓撲圖system-architecture-diagram)
4. [四、郵件生命週期詳細規格（Email Delivery Lifecycle Specification）](#四四郵件生命週期詳細規格email-delivery-lifecycle-specification)
5. [五、資料庫資料模型提案（Queue Data Model Proposal）](#五五資料庫資料模型提案queue-data-model-proposal)
6. [六、狀態機設計與轉換規則（Job State Machine）](#六六狀態機設計與轉換規則job-state-machine)
7. [七、重試、退避與冪等性規格（Retry, Backoff & Idempotency）](#七七重試退避與冪等性規格retry-backoff--idempotency)
8. [八、背景 Worker 生命週期與 Render 部署模型（Worker Lifecycle & Deployment）](#八八背景-worker-生命週期與-render-部署模型worker-lifecycle--deployment)
9. [九、資安威脅模型與隱私保護邊界（Privacy, Security & Threat Model）](#九九資安威脅模型與隱私保護邊界privacy-security--threat-model)
10. [十、分散式配額與防濫用機制（Distributed Quota & Rate Limiting）](#十十分散式配額與防濫用機制distributed-quota--rate-limiting)
11. [十一、供應商適配器架構與憑證隔離（Provider Adapter Architecture）](#十一供應商適配器架構與憑證隔離provider-adapter-architecture)
12. [十二、系統可觀測性與指標監控（Observability & Metrics）](#十十二系統可觀測性與指標監控observability--metrics)
13. [十三、測試驗證與驗收矩陣（Testing & Acceptance Strategy）](#十十三測試驗證與驗收矩陣testing--acceptance-strategy)
14. [十四、平滑遷移、滾動部署與回滾防護（Migration, Deployment & Rollback Strategy）](#十十四平滑遷移滾動部署與回滾防護migration-deployment--rollback-strategy)
15. [十五、未決問題與專案負責人核准清冊（Open Questions & Approval Checklist）](#十十五未決問題與專案負責人核准清冊open-questions--approval-checklist)

---

## 一、摘要與核心決策（Executive Summary）

Stage A 已成功完成統一入口門面 `EmailService`、XSS/Injection 模板安全引擎與內存防護佇列之獨立驗收。然而，記憶體佇列在行程重啟時未發送信件將永久遺失，且無法支援多實例部署與長期資安審計。

依據決策矩陣（`docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_DECISION_MATRIX.md`）之加權權衡分析（綜合評分 4.62 / 5.00），Stage B 確立採用 **PostgreSQL Transactional Outbox Pattern（交易型發信箱模式）** 作為核心持久化佇列架構：
1. **業務與通知強原子性：** 透過 Prisma `prisma.$transaction`，業務寫入（如會員註冊）與待發郵件（寫入 `EmailOutbox` 表）共進共退，徹底消除「帳號已建卻無驗證信」或「註冊失敗卻收到幽靈信」的系統破口。
2. **零額外硬體與維運負擔：** 複用專案既有的 PostgreSQL 17 資料庫與 Prisma 工具鏈，無需引入 Redis、BullMQ 或第三方 SQS，財務成本維持 $0。
3. **高並發安全擷取：** 透過 PostgreSQL 原生 `FOR UPDATE SKIP LOCKED` 語法，支援多 Worker 或單 Worker 多執行緒安全領取任務，絕無競爭鎖死或重複派發。
4. **離線開發與資安邊界：** 完整維持本機離線隔離與 CI/CD 快速驗證能力，生產環境維持 `DisabledEmailProvider` 安全熔斷，直至取得專案負責人正式採購授權。

---

## 二、現況架構與 Stage A 整合點（Current Reality & Stage A Integration）

Stage B 設計嚴格遵循「外觀不變、內部升級」原則，對既有呼叫端完全透明：

```
[業務層呼叫端] (AuthService, ClassroomService, AdminService)
       │
       ▼
[EmailService (Stage A Facade)] ──── 保持原有 API: sendVerificationEmail(), sendPasswordResetEmail() 等
       │
       ├─ (原有 Stage A: emailQueueService 記憶體佇列)
       │
       ▼ 【Stage B 升級置換點】
[PersistentOutboxQueueService (Stage B)] ─── 寫入 PostgreSQL EmailOutbox 表 (支援 $transaction)
       │
       ▼
[OutboxWorker (背景輪詢與分發)] ─── 呼叫 Provider Adapter (Mock / Disabled / Resend)
```

- **無痛重構：** `auth.service.ts` 及未來業務服務無需改動任何方法簽章，僅需在需要交易保證的場景傳入現有之 `tx: Prisma.TransactionClient`。
- **向下相容：** 若未傳入 `tx`，`EmailService` 自動採用現有獨立交易寫入 Outbox，保持舊有同步/非同步呼叫習慣。

---

## 三、系統架構拓撲圖（System Architecture Diagram）

```mermaid
flowchart TD
    subgraph ClientLayer["客戶端與業務呼叫層"]
        UserReq["使用者註冊 / 忘記密碼請求"] --> AuthController["AuthController"]
        AuthController --> AuthService["AuthService"]
    end

    subgraph CoreService["Email 統一核心門面 (Stage A)"]
        AuthService --> EmailService["EmailService (Facade)"]
        EmailService --> ValidateInput["格式驗證 & Rate Limit"]
        ValidateInput --> SuppCheck["Suppression List 檢查"]
        SuppCheck --> QuotaCheck["每日 Quota 計數檢查"]
    end

    subgraph StorageLayer["資料庫持久化層 (PostgreSQL & Prisma)"]
        QuotaCheck --> DBTx["Prisma $transaction 交易邊界"]
        DBTx --> BizTable["User / Token 模型更新"]
        DBTx --> OutboxTable[("EmailOutbox 資料表<br/>(status: PENDING)")]
    end

    subgraph WorkerLayer["背景輪詢與派發層 (Outbox Worker)"]
        OutboxWorker["Outbox Worker (定時輪詢 / SKIP LOCKED)"]
        OutboxTable -.->|"SELECT ... FOR UPDATE SKIP LOCKED"| OutboxWorker
        OutboxWorker --> LeaseLock["鎖定租約 (status: PROCESSING, lockedAt)"]
        LeaseLock --> RenderTpl["Email Template 渲染 (XSS & URL 安全)"]
    end

    subgraph DispatchLayer["傳輸與供應商層 (Provider Adapter)"]
        RenderTpl --> ProviderAdapter{"Provider 派發適配器"}
        ProviderAdapter -->|開發/測試環境| MockProvider["MockEmailProvider (純記憶體/零外聯)"]
        ProviderAdapter -->|未配置憑證| DisabledProvider["DisabledEmailProvider (安全熔斷)"]
        ProviderAdapter -->|正式授權生產| ResendProvider["Resend / SES API (真實發送)"]
    end

    subgraph AuditLayer["審計與可觀測性"]
        MockProvider --> ResultHandle["交付狀態判定 (ACCEPTED / RETRY / DEAD_LETTER)"]
        DisabledProvider --> ResultHandle
        ResendProvider --> ResultHandle
        ResultHandle --> AuditTable[("EmailAuditLog 資料表<br/>(脫敏日誌)")]
        ResultHandle --> Metrics["Prometheus / 日誌監控指標"]
    end
```

---

## 四、郵件生命週期詳細規格（Email Delivery Lifecycle Specification）

| 生命週期節點 | 輸入參數 (Input) | 輸出結果 (Output) | 核心職責與安全要求 | 失敗處理與重試資格 | 日誌與審計規範 |
|---|---|---|---|---|---|
| **1. 業務請求**<br/>(Business Request) | 使用者 Email、Token、業務參數 | 發起發信呼叫 | 業務邏輯校驗合法性；檢查是否符合業務限制。 | 參數不合法直接由 Controller 攔截。 | 紀錄業務層請求起始日誌。 |
| **2. 輸入與合規驗證**<br/>(Validation) | `to`, `rawToken`, `displayName` | 通過 / 拒絕 | 驗證信箱格式合法性；檢查輸入長度防止畸形 Payload。 | 失敗回傳 `FAILED` / `INVALID_INPUT`，**不可重試**。 | 記錄格式拒絕事件，信箱脫敏。 |
| **3. 退訂攔截**<br/>(Suppression Check) | 正規化收件 Email | 通過 / 攔截 | 比對 `EmailSuppression` 表（不分大小寫、去空白）。 | 命中者直接標記 `SUPPRESSED`，終止流程，**不可重試**。 | 寫入審計日誌，標記 `status: SUPPRESSED`。 |
| **4. 配額檢核**<br/>(Quota Check) | 郵件類別、當前計數 | 許可 / 熔斷 | 檢查全域與類別配額（每日 1,000 封），達 80% 警戒。 | 超額回傳 `DAILY_QUOTA_EXCEEDED`，終止入列，**不可重試**。 | 觸發系統配額警報日誌。 |
| **5. 交易入列**<br/>(Transactional Enqueue) | 交易客戶端 `tx`、Outbox 載荷 | `outboxId` 落盤 | 與業務寫入（`User.create` / `Token.create`）強制打包在同一個 Prisma 資料庫交易（`prisma.$transaction`）；產生應用層冪等鍵。**嚴禁在交易尚未 Commit 前執行任何外部發信呼叫**。 | DB 寫入失敗則全交易原子回滾，業務資料與 Outbox 記錄共進共退。 | 記錄 Outbox 產生事件。 |
| **6. Worker 任務認領**<br/>(Worker Claim) | Polling 排程觸發 / Raw SQL | 鎖定之任務列 | 透過參數化 `prisma.$queryRaw` 執行 `FOR UPDATE SKIP LOCKED`，標記 `PROCESSING`，更新租約時間與 Worker 識別碼。 | 若無待發任務則休眠；資料庫斷線則等待下一輪退避。 | 記錄 Worker 認領批次數量。 |
| **7. 模板渲染**<br/>(Template Rendering) | `templateId`, `payload` | 純文字與 HTML | 動態代入參數全面強制 `escapeHtml`；URL 檢核 `sanitizeUrl`；標頭檢核 `sanitizeHeader`。 | 渲染出錯標記 `FAILED`，若為數據損壞則進入死信，**不可重試**。 | 記錄模板渲染錯誤與受影響任務 ID。 |
| **8. Provider 派發**<br/>(Provider Dispatch) | 渲染後信件、目標信箱、Idempotency Key | 傳輸商回應結構 | 依據環境動態路由至 Mock/Disabled/Resend；絕不明文打印 Token。**若傳輸商支援（如 Resend），必須透傳 `Idempotency-Key` 標頭**。 | 網路逾時或 429/5xx 標記可重試；4xx 格式錯誤不可重試。 | 記錄傳輸商回應 ID、HTTP 狀態與耗時。 |
| **9. 狀態結算與重試**<br/>(Settlement & Retry) | 派發結果 | 狀態更新 | 成功標記 `ACCEPTED`；失敗計算指數退避時間標記 `RETRY_WAIT`；超限標記 `DEAD_LETTER`。 | 可重試錯誤更新 `nextAttemptAt`；不可重試直接進死信。 | 更新 Outbox 狀態並寫入審計紀錄。 |
| **10. 審計與指標落盤**<br/>(Audit & Metrics) | 發信結果日誌 | 落盤審計紀錄 | 收件人信箱強制執行 `maskEmail` 脫敏；更新系統成功率與耗時指標。 | 審計日誌寫入若異常，不得阻塞主發信狀態。 | 長期保留於 `EmailAuditLog` 表。 |

---

## 五、資料庫資料模型提案（Queue Data Model Proposal）

> ⚠️ **聲明：本資料模型僅為規格提案，禁止於本任務中修改 `schema.prisma` 或建立 Migration。**

### 1. `EmailOutbox`（持久化發信佇列資料表）
用於保證交易原子性與佇列派發：

```prisma
model EmailOutbox {
  id              String    @id @default(uuid())
  eventType       String    // e.g. "auth.verification", "auth.password_reset", "exam.scheduled"
  recipient       String    // 標準化小寫電子信箱 (未脫敏，僅供發信傳輸)
  recipientMasked String    // 脫敏信箱 (e.g. s***t@example.com，供管理檢視)
  subject         String    // 信件主旨 (已剔除 CRLF)
  templateId      String    // e.g. "VERIFICATION", "PASSWORD_RESET", "EXAM_SCHEDULED"
  payloadJson     String    // 模板代入參數 (JSON 字串，嚴格禁止存放密碼或明文 Token)
  status          String    @default("PENDING") // PENDING, PROCESSING, ACCEPTED, FAILED, RETRY_WAIT, SUPPRESSED, DEAD_LETTER
  priority        Int       @default(10) // 數字越小優先權越高 (1: 驗證/密碼, 10: 一般通知)
  attemptCount    Int       @default(0)
  maxAttempts     Int       @default(3)
  nextAttemptAt   DateTime  @default(now())
  lockedAt        DateTime? // Worker 租約鎖定時間戳記
  lockedBy        String?   // 認領之 Worker 實例識別碼 (e.g. "worker-render-instance-1")
  lastErrorCode   String?
  lastErrorMessage String?
  idempotencyKey  String    @unique // 冪等鍵，格式: `${eventType}:${recipient}:${hash(payload)}`
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
  processedAt     DateTime?

  @@index([status, nextAttemptAt, priority])
  @@index([recipient])
  @@index([idempotencyKey])
  @@index([status, lockedAt]) // 複合索引，大幅優化 Worker 當機逾期租約掃描
}
```

> 💡 **PostgreSQL Partial Index 優化建議（供未來 Migration 參考）：**  
> 由於 `EmailOutbox` 95% 以上資料處於 `ACCEPTED` 或 `PENDING`，`lockedAt` 大多為 `NULL`。在執行原生 Migration 時，可建立部分索引：  
> ```sql
> CREATE INDEX idx_outbox_processing_lease ON "EmailOutbox" ("lockedAt") WHERE "status" = 'PROCESSING';
> ```  
> 此 Partial Index 僅針對處理中任務建立索引，體積極小且檢索極為高效。若 Prisma Schema 語法無法直接表達，應於 Migration SQL 中顯式補齊。

### 2. `DailyEmailQuota`（分散式每日配額專用計數表）
用於取代對 `EmailAuditLog` 的高成本全表掃描，提供 O(1) 原子配額檢查：

```prisma
model DailyEmailQuota {
  date       String   @id // YYYY-MM-DD，強制以 Asia/Taipei 時區計算
  sentCount  Int      @default(0) // 當日已接受/已發送計數
  limit      Int      @default(1000) // 當日配額上限
  updatedAt  DateTime @updatedAt
}
```

- **原子計數更新語法：**
  ```sql
  INSERT INTO "DailyEmailQuota" ("date", "sentCount", "limit", "updatedAt")
  VALUES ($1, 1, 1000, NOW())
  ON CONFLICT ("date") DO UPDATE 
  SET "sentCount" = "DailyEmailQuota"."sentCount" + 1, "updatedAt" = NOW()
  WHERE "DailyEmailQuota"."sentCount" < "DailyEmailQuota"."limit"
  RETURNING *;
  ```
  若回傳筆數為 0，即代表當日配額已滿，安全熔斷。

### 3. `EmailAuditLog`（長期發信審計資料表）
用於法規稽核與發送成功率統計：

```prisma
model EmailAuditLog {
  id              String   @id @default(uuid())
  outboxId        String?
  recipientMasked String   // 強制脫敏儲存，確保個資安全
  category        String   // verification, password_reset, security_alert, exam, announcement
  subject         String
  status          String   // ACCEPTED, FAILED, SUPPRESSED, DEAD_LETTER, DISABLED
  attempts        Int
  providerName    String   // Mock, Console, Disabled, Resend
  providerMsgId   String?  // 外部傳輸商回傳之 Message ID
  errorCode       String?
  latencyMs       Int?
  createdAt       DateTime @default(now())

  @@index([recipientMasked])
  @@index([category])
  @@index([status])
  @@index([createdAt])
}
```

### 4. `EmailSuppression`（持久化退訂與反垃圾名單）
```prisma
model EmailSuppression {
  id        String   @id @default(uuid())
  email     String   @unique // 標準化小寫全信箱
  reason    String   // UNSUBSCRIBED, BOUNCE, COMPLAINT, MANUAL_BLOCK
  source    String?  // USER_REQUEST, SYSTEM_AUTOMATIC, ADMIN
  createdAt DateTime @default(now())

  @@index([email])
}
```

### 5. 敏感資料分類與保存期限（Data Classification & Retention）
- **PayloadJson 機密等級：HIGH**：僅存最小必要欄位（如 `displayName`, `verificationUrl`）。信件成功標記 `ACCEPTED` 7 天後，應有定時清理程序將 `payloadJson` 清空（Redacted），釋放空間並防止過期個資滯留。
- **Raw Token 處置：STRICT FORBIDDEN**：資料表中**絕對禁止儲存原始驗證 Token**，僅於產生 URL 時即時組合。

---

## 六、狀態機設計與轉換規則（Job State Machine）

```mermaid
stateDiagram-v2
    [*] --> PENDING: 業務交易提交成功 (Transactional Enqueue)
    [*] --> SUPPRESSED: 黑名單檢查命中 (不入列)

    PENDING --> PROCESSING: Worker 認領任務 (SKIP LOCKED & 標記 Lease)
    
    PROCESSING --> ACCEPTED: Provider 派發成功 (MOCKED / ACCEPTED)
    ACCEPTED --> [*]: 任務完成 (保留審計紀錄)

    PROCESSING --> RETRY_WAIT: 傳輸暫時性錯誤 (429/網路逾時/5xx)
    RETRY_WAIT --> PENDING: 退避時間到達 (nextAttemptAt <= now())

    PROCESSING --> FAILED: 不可重試錯誤 (4xx格式錯/無效地址)
    FAILED --> DEAD_LETTER: 標記為死信 (人工介入審核)

    PROCESSING --> DEAD_LETTER: 重試次數達到上限 (attemptCount >= maxAttempts)
    DEAD_LETTER --> [*]: 進入死信隔離區 (保留排錯日誌)

    PROCESSING --> PENDING: Worker 租約逾時 (Lease Expiration / 當機自動復原)
    
    PENDING --> CANCELLED: 管理員手動取消或重複防護
    CANCELLED --> [*]
```

### 狀態轉換邊界防護與交付語意真確性：
1. **禁止的轉換（Forbidden Transitions）：**
   - `ACCEPTED` $\rightarrow$ `PENDING` 或 `PROCESSING`（已成功任務絕對不可重複發送）。
   - `DEAD_LETTER` $\rightarrow$ `PROCESSING`（未經手動審核與重置，死信不得自動重新派發）。
   - `SUPPRESSED` $\rightarrow$ `PENDING`（黑名單攔截項目永久終結）。
2. **租約過期當機復原（Lease Expiration）：**
   若任務處於 `PROCESSING` 狀態且 `lockedAt < NOW() - 5 分鐘`，判定該認領 Worker 已崩潰，由復原監控程序將狀態無損重置為 `PENDING`，`lockedBy` 清空，供其他正常 Worker 重新接管。
3. **交付狀態語意真確性（嚴格禁止虛假宣稱）：**
   - **`ACCEPTED`（已受理）：** 第三方發信供應商已驗證請求並受理排入其內部傳輸網路。**此狀態不等於收件者信箱已成功送達**。
   - **`DELIVERED` / `OPENED` / `BOUNCED`（已送達 / 已開啟 / 已退信）：** 屬於下游非同步投遞事件，**本系統在尚未建立 Webhook 接收機制前，嚴禁在狀態機中偽造或假裝支援此類狀態**。相關事件規劃於 Stage E 實裝 Webhook 接收器時擴充。

---

## 七、重試、退避與冪等性規格（Retry, Backoff & Idempotency）

### 1. 重試分類（Retryable vs Non-Retryable Errors）

| 錯誤類型 | 錯誤代碼範例 | 是否允許重試 | 處理機制 |
|---|---|:---:|---|
| **網路連線異常** | `ECONNRESET`, `ETIMEDOUT`, `ENOTFOUND` | **YES** | 進入指數退避重試，增加嘗試次數。 |
| **供應商頻率超限** | HTTP `429 Too Many Requests` | **YES** | 優先讀取 `Retry-After` 標頭；若無則加倍退避時間。 |
| **供應商服務端異常** | HTTP `500`, `502`, `503`, `504` | **YES** | 判定為服務端短暫故障，允許重試。 |
| **無效輸入 / 語法錯誤** | `INVALID_INPUT`, HTTP `400 Bad Request` | **NO** | 參數格式錯誤重試亦無法成功，直接標記 `FAILED`。 |
| **認證失敗 / 權限拒絕** | HTTP `401 Unauthorized`, `403 Forbidden` | **NO** | 供應商金鑰失效，觸發資安警報並停止重試。 |
| **收件者不存在 / 退信** | HTTP `422`, Hard Bounce (`550 User not found`) | **NO** | 硬退信不可重試，並自動將信箱登記至 `EmailSuppression`。 |

### 2. 指數退避與抖動演算法（Exponential Backoff with Full Jitter）
為避免多個失敗任務同時重試引發驚群效應 (Thundering Herd)，採用隨機抖動退避：

$$\text{Delay} = \min\left(\text{MaxDelay}, \text{BaseDelay} \times 2^{\text{attemptCount}}\right)$$
$$\text{ActualDelay} = \text{random}(0, \text{Delay})$$

- **候選參數：**
  - `BaseDelay`: 5 秒
  - `BackoffFactor`: 2
  - `MaxDelay`: 300 秒 (5 分鐘)
  - `DefaultMaxAttempts`: 3 次

### 3. 三層級冪等性架構與邊界約束（Three-Tier Idempotency Specification）

本系統明確宣稱：**「單靠本機資料庫無法達成跨系統之絕對 Exactly-Once Email Delivery」**。為最大程度消除重複寄送風險，架構實施三層級冪等性聯防：

#### A. 應用層冪等性（Application-Level Idempotency）
- **職責：** 防止前端使用者重複點擊、網路抖動重發或並發呼叫重複建立 Outbox 任務。
- **機制：** 產生穩定雜湊鍵 `idempotencyKey = sha256("${eventType}:${recipient}:${hash(payload)}")`，於 `EmailOutbox` 建立 `@unique` 約束。
- **防護邊界：** 徹底保證同一業務請求在資料庫中僅存在單一任務。

#### B. 工作者層冪等性（Worker-Level Idempotency）
- **職責：** 防止多個 Worker 實例或單一 Worker 內之並發迴圈重複認領同一封信。
- **機制：** 透過 `SELECT ... FOR UPDATE SKIP LOCKED` 原子性排他領取，並更新 `lockedAt = NOW()` 與 `lockedBy = workerId`。
- **防護邊界：** 徹底保證同一時間只有單一 Worker 執行該任務派發。

#### C. 供應商層冪等性（Provider-Level Idempotency）
- **痛點場景（關鍵邊界）：** Worker 呼叫 Provider 成功發信，但在接收 HTTP 回應前 Worker 崩潰或網路逾時，資料庫狀態仍為 `PROCESSING`。5 分鐘後租約過期，新 Worker 接管重試，將引發**二次發信**。
- **機制：**
  - 若供應商支援 HTTP 冪等標頭（例如 Resend 原生支援 `Idempotency-Key` HTTP Header），Adapter 必須透傳 Outbox 之 `idempotencyKey`。供應商閘道端在 24 小時內收到相同 Key 將直接回傳快取結果，絕不二次外發。
  - 若供應商不支援（如傳統 SMTP、AWS SES 舊 API）：系統明確標記其存在 At-Least-Once Delivery 下的極低機率重複寄送風險，並記錄於運維日誌中。

---

## 八、背景 Worker 生命週期與 Render 部署模型（Worker Lifecycle & Deployment）

### 1. 核心可用性維度區分（Four Operational Dimensions）
在設計背景 Worker 與 Render 整合時，必須嚴格區分以下四個不同維度，不得混為一談：
1. **Web Service Availability（Web 服務可用性）：** 處理 HTTP 請求能力。免費方案在無流量 15 分鐘後休眠，有流量時冷啟動（約需 30～50 秒）。
2. **Background Worker Availability（背景 Worker 可用性）：** 持續執行定時輪詢與派發能力。Web 服務休眠時，寄生於該行程之 Worker **完全停止運作**。
3. **Queue Persistence（佇列持久性）：** 任務落盤至 PostgreSQL，即使所有服務重啟或休眠，資料**絕對不遺失**。
4. **Delivery Latency（發信交付延遲）：** 使用者發起請求至收件匣收到信的時間。常駐 Worker 為秒級（3～5 秒）；休眠狀態下則取決於何時有外部 HTTP 請求喚醒服務。

### 2. 嚴格廢除「定時 Ping 保活機制」之反模式
- ❌ **嚴禁採用定時 Ping：** 嚴禁將「外部定時 Ping `/api/health` 防止 Render 休眠」作為背景任務執行的架構前提。此作法極為脆弱，外部 Ping 服務中斷、網路抖動或 Render 平台防刷機制生效時，將導致發信排程大面積停擺，產生重大客訴。
- ❌ **不得假設免費方案適合正式背景任務：** Render 官方免費方案明訂為展示與低流量設計，無法提供 SLA 與常駐保證。

### 3. 兩種可行部署策略評估

#### 策略一：Production Persistent Worker（生產推薦標準）
- **架構方案：** 將後端 Web 服務配置為 **Render Starter Web Service ($7/月，常駐不休眠)**。
- **運作模式：** Outbox Worker 以 In-Process 形式常駐執行於 Express 服務內，每 3～5 秒輪詢資料庫一次。
- **優點：** 零休眠風險、發信延遲保證在 5 秒內、失敗重試準時觸發、維運最簡潔。
- **實施條件：** 需專案負責人正式核准主機預算（$7/月）。

#### 策略二：Zero-Budget Strategy（零預算約束之 Inline Fallback 模式）
- **架構方案：** 若專案負責人明確裁定**預算為 $0，嚴禁任何主機付費**，則架構**不得依賴背景非同步輪詢**！
- **運作模式：**
  1. **同步優先派發（Inline Dispatch）：** 業務交易提交後，API 處理程序在同一個 HTTP 請求中立即嘗試呼叫 Provider 發送信件。成功直接更新 Outbox 為 `ACCEPTED`。
  2. **Durable Outbox Fallback：** 若遇發信逾時或失敗，將狀態標記為 `RETRY_WAIT`。
  3. **隨行補發（Opportunistic Worker）：** 僅在有使用者存取觸發後端活躍期間，順道執行逾期任務補發。
- **已知侷限性（必須明示）：** 網站若連續數小時無人存取，失敗重試將被延遲數小時，但能保證絕不丟信。

### 4. 優雅關閉（Graceful Shutdown & SIGTERM）規格
當 Render 發送 `SIGTERM` 準備重啟或重新部署時：
1. Worker 立即停止接收新的任務輪詢（`isShuttingDown = true`）。
2. 對於正在派發中的任務（In-flight Jobs），給予最多 8 秒之寬限時間等待傳輸商回應。
3. 若逾時仍未完成，安全釋放 DB 鎖定（將狀態重置為 `PENDING`），確保重啟後可立即被接管。
4. 安全關閉資料庫連線池後執行 `process.exit(0)`。

---

## 九、資安威脅模型與隱私保護邊界（Privacy, Security & Threat Model）

### 1. 威脅模型分析（Threat Modeling）

| 威脅面向 | 潛在攻擊 / 漏洞情境 | 系統防禦與安全反制機制 |
|---|---|---|
| **TM-01 佇列越權注入** | 惡意使用者直接向 API 注入大量未授權發信任務 | 佇列入列不對外暴露公開 API；僅限後端內部 Service 在通過身分驗證與業務校驗後發起。 |
| **TM-02 郵件炸彈攻擊 (Email Bombing)** | 攻擊者針對單一受害者信箱重複發起註冊/密碼重設 | 整合 `rate-limiter.ts`，同一信箱 60 秒內僅限請求 1 次；每日上限由配額熔斷。 |
| **TM-03 明文憑證洩漏** | 供應商 API Key 遺落在原始碼、Log 或前端 | 嚴格遵守 `env.ts` 伺服器端環境變數管理；日誌格式器強制對 API Key 執行過濾。 |
| **TM-04 驗證 Token 洩漏** | 原始 Token 明文寫入資料庫或 Log 被有權限者竊取 | 資料庫僅存雜湊值（SHA-256）；Log 強制過濾所有 Token 字串。 |
| **TM-05 個資長期滯留 (PII Leakage)** | 信箱與學生姓名在發信完成後長期滯留於 Outbox 表 | 設定定時維護任務，7 天後清除已完成信件之 `payloadJson`。 |
| **TM-06 惡意 XSS 郵件內容** | 攻擊者在使用者名稱代入 `<script>` 或 `javascript:` | 模板全面實施 `escapeHtml`、`sanitizeUrl`（僅限 http/https）、`sanitizeHeader`。 |

---

## 十、分散式配額與防濫用機制（Distributed Quota & Rate Limiting）

為解決 Stage A 記憶體計數無法跨多實例一致之限制，Stage B 規劃基於資料庫的專用原子配額表，嚴格禁止對歷史日誌表進行全表掃描：

1. **禁止全表掃描日誌（Anti-Pattern Warning）：**
   - 原規劃之 `SELECT COUNT(1) FROM "EmailAuditLog" WHERE "createdAt" >= CURRENT_DATE` 隨歷史日誌膨脹將造成嚴重的 Disk I/O 與 CPU 全表掃描，並可能引發資料庫鎖競爭。
   - Stage B 正式規格**嚴格廢棄**對 `EmailAuditLog` 進行 COUNT 統計作為即時發信前置檢查的作法。

2. **專用原子計數表（`DailyEmailQuota` Atomic Counter）：**
   - 採用獨立單表記錄每日發信量，以 `date`（格式 `YYYY-MM-DD`，時區固定為 `Asia/Taipei` / UTC+8）作為 Primary Key。
   - 在 Worker 嘗試發信前（或入列時，依實施策略），透過 PostgreSQL 原子 `INSERT ... ON CONFLICT DO UPDATE` 執行 O(1) 原子檢查與遞增：
     ```sql
     INSERT INTO "DailyEmailQuota" ("date", "sentCount", "limit", "updatedAt")
     VALUES ($1, 1, 1000, NOW())
     ON CONFLICT ("date") DO UPDATE 
     SET "sentCount" = "DailyEmailQuota"."sentCount" + 1,
         "updatedAt" = NOW()
     WHERE "DailyEmailQuota"."sentCount" < "DailyEmailQuota"."limit"
     RETURNING *;
     ```
   - **競爭防護與熔斷：** 若該原子操作返回 0 筆（或受影響列數為 0），代表當日累計已達 `limit` 上限，直接觸發配額熔斷，拒絕該批發信並將 Outbox 標註為配額告警或延遲重試。多 Worker / 多 Pod 同時競爭時完全由 PostgreSQL 行級排他鎖保護，無超額破防風險。

3. **時區標準：**
   - 全系統配額統一以 `Asia/Taipei` (UTC+8) 每日凌晨 00:00:00 作為配額計算基準線，日期鍵字串嚴格由伺服器端依據台灣時間生成（例如 `2026-11-23`）。

---

## 十一、供應商適配器架構與憑證隔離（Provider Adapter Architecture）

定義強型別 Provider Adapter 介面，支援零停機切換：

```typescript
export interface SendEmailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
  category: string;
  idempotencyKey?: string;
}

export interface ProviderSendResult {
  success: boolean;
  providerMessageId?: string;
  isRetryable: boolean;
  errorCode?: string;
  errorMessage?: string;
  rateLimitResetSeconds?: number;
}

export interface EmailProviderAdapter {
  readonly providerName: string;
  send(payload: SendEmailPayload): Promise<ProviderSendResult>;
  verifyConfiguration(): Promise<boolean>;
}
```

- **安全原則：** 若未在生產環境配置 `RESEND_API_KEY`，系統自動回退至 `DisabledEmailProvider`，記錄審計並回傳安全熔斷，**絕不崩潰、絕不阻礙使用者主要操作流程**。

---

## 十二、系統可觀測性與指標監控（Observability & Metrics）

| 監控指標名稱 | 指標類型 | 警報臨界值 (Alert Threshold) | 嚴重等級 | 應變處置 SOP |
|---|:---:|:---:|:---:|---|
| **`email_queue_depth`** | Gauge | > 100 封且持續 5 分鐘 | WARNING | 檢查 Worker 輪詢是否停滯或資料庫連線池是否耗盡。 |
| **`oldest_pending_age_sec`** | Gauge | > 300 秒 (5 分鐘) | CRITICAL | 判定佇列阻塞，檢查是否有單一異常任務造成死鎖。 |
| **`email_dead_letter_count`** | Counter | 1 小時內新增 > 5 封 | WARNING | 檢視死信日誌，分析是否為大量格式錯誤或硬退信。 |
| **`email_quota_utilization`** | Ratio | $\ge 80\%$ (800/1000 封) | NOTICE | 記錄警報，預警管理團隊評估是否提升發送配額。 |
| **`email_quota_utilization`** | Ratio | $\ge 100\%$ (1000/1000 封) | CRITICAL | 系統觸發熔斷，阻斷非關鍵通知，僅保留驗證信。 |
| **`provider_error_rate`** | Ratio | 5 分鐘內失敗率 > 10% | CRITICAL | 檢查第三方供應商服務狀態頁或 API Key 配額。 |

---

## 十三、測試驗證與驗收矩陣（Testing & Acceptance Strategy）

未來 Stage B 驗收必須 100% 通過以下四維測試矩陣：

1. **單元測試 (Unit Tests)：**
   - 佇列狀態機合法與非法轉換校驗。
   - 指數退避演算法與 Full Jitter 隨機範圍驗證。
   - 冪等鍵雜湊碰撞防護測試。
2. **整合測試 (Integration Tests with Local PG17)：**
   - Prisma `$transaction` 原子入列測試（驗證業務失敗時 Outbox 同步回滾）。
   - `SKIP LOCKED` 多並發認領測試（模擬 5 個並發 Worker 同步搶單，零重複認領）。
   - 租約逾時自動恢復測試（模擬 Worker 認領後當機，5 分鐘後被正常 Worker 接管）。
3. **異常情境與災難測試 (Fault Injection Tests)：**
   - 資料庫斷線後重連恢復測試。
   - 供應商 429 Rate Limit 回應退避重試驗證。
   - 惡意 Payload（SQL Injection、XSS、超長字串）拒絕測試。
4. **驗收及格標準（Definition of Done）：**
   - 所有單元與整合測試 Exit Code 為 0。
   - TypeScript `tsc --noEmit` 0 錯誤。
   - 離線回歸測試 0 破壞。

---

## 十四、平滑遷移、滾動部署與回滾防護（Migration, Deployment & Rollback Strategy）

### 1. 資料庫安全遷移原則（Zero-Downtime Migration）
1. **僅新增資料表：** 新增 `EmailOutbox`、`EmailAuditLog`、`EmailSuppression` 與 `DailyEmailQuota`，不修改或刪除任何既有使用者與題庫資料表。
2. **向前相容性：** 既有後端程式碼在 Migration 套用後，完全不依賴新表即可正常運作。

### 2. 功能切換旗標（Feature Flag Enablement）
- 透過環境變數 `ENABLE_PERSISTENT_EMAIL_QUEUE=true|false` 控制：
  - `false` (預設安全模式)：維持既有 Stage A 記憶體佇列，供回滾與離線備援。
  - `true`：啟用 Stage B PostgreSQL Outbox 持久化路徑與背景輪詢。

### 3. 回滾防護機制（Rollback SOP）
若 Stage B 上線後發生未預期異常：
1. 立即設定 `ENABLE_PERSISTENT_EMAIL_QUEUE=false` 並重啟服務，系統無縫切回 Stage A 記憶體模式。
2. 背景保留 Outbox 資料表，不執行 DROP TABLE，避免已排隊資料遺失，供工程人員事後排查修復。

---

## 十五、未決問題與專案負責人核准清冊（Open Questions & Approval Checklist）

### 1. 待釐清問題（Open Questions）
1. **Render 服務預算決策：** 正式環境後端是否核准購買 Render Starter Web Service ($7/月) 以免除 15 分鐘休眠限制？
2. **寄件供應商偏好：** 專案負責人是否優先同意採納 Resend 作為正式生產供應商？
3. **網域託管與 DNS 時程：** 正式寄件網域（`@codetoknow.edu` 或類似）何時能配合 P19 進行 DNS DKIM/SPF 綁定？

### 2. 啟動 Stage B 實作之必要簽核項目（Sign-off Checklist）
- [ ] **專案負責人正式核准 Stage B 規格藍圖（本文件）**。
- [ ] **專案負責人正式簽發 Stage B 實作工作授權**。
- [ ] **確認 Candidate Wave 4 正式排程批次**。
- [ ] **確認是否在受控環境下允許執行 Prisma Migration**。
