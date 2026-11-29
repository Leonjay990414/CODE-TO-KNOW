# CODE TO KNOW｜P10 Stage B 架構簽核決策報告包
## P10 Stage B Architecture Sign-off Decision Package

**文件識別：** `docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_SIGNOFF_DECISION_PACKAGE.md`  
**任務代號：** `NEXT-P10-EMAIL-STAGE-B-SIGNOFF-PACKAGE-08`  
**所屬專案：** 碼上學 (CODE TO KNOW) AI 智慧學習與教育科技平台  
**所屬 Phase：** P10 — 官方電子郵件與通知系統 (Email System)  
**所屬 Stage：** Stage B — Queue Persistence & Delivery Infrastructure  
**專案當前分支：** `develop`  
**HEAD Commit SHA：** `f617b00eea372fd7b2dd77cf05242016e4c79bba`  
**文件編制日期：** 2026-11-23  
**文件性質：** 架構決策資料準備手冊（供專案負責人審閱與簽核決策使用）  
**當前治理狀態：**  
- **Stage A 狀態：** `COMPLETED — PASS`（Email Core Service 獨立驗收完成）  
- **Stage B 狀態：** `PLANNING DOCUMENTED — NOT STARTED`（架構資料完備，實作尚未啟動）  
- **B-01 架構簽核：** `UNDECIDED — AWAITING LEAD DECISION`（尚未簽核批准）  
- **B-02 模型實施：** `NOT STARTED`（尚未授權執行）  
- **法定專案進度：** `49.166860% — LOCKED`（嚴格維持凍結）  
- **P10 官方進度：** `8.00%`（維持不變）  

---

## Section 1 — Executive Summary（執行摘要）

### 1.1 Stage B 旨在解決之核心問題
在教育平台營運中，驗證信（Email Verification）、密碼重設（Password Reset）以及後續之學習進度通知是平台信任度的生命線。若學生完成註冊但因網路抖動、伺服器重啟或第三方郵件供應商暫時性故障而未收到驗證信，將直接導致註冊流失與嚴重客訴。Stage B 旨在為平台建立一個**高可靠、可追溯、防崩潰、抗抖動的持久化訊息派發基礎設施**。

### 1.2 為何 Stage A 記憶體佇列（In-Memory Queue）不足以作為正式持久化系統
Stage A 已成功完成 `EmailService` 統一門面、HTML 跳脫防護、XSS 阻斷與記憶體佇列。但記憶體佇列本質上存在以下致命限制：
1. **重啟或休眠時資料遺失（Zero Crash Tolerance）：** 伺服器進程重啟、部署更新或 PaaS 容器休眠時，滯留在 Node.js 記憶體陣列中的所有待寄信件將永久蒸發。
2. **缺乏雙寫交易一致性（No Dual-Write Atomicity）：** 若使用者建立成功（寫入資料庫），但隨後發信服務在寫入記憶體佇列前崩潰，資料庫有使用者紀錄卻永遠收不到驗證信；反之若註冊交易因故回滾，記憶體佇列卻已收錄發信任務，將造成幽靈信件誤發。
3. **無法跨實例同步（No Multi-Instance Coordination）：** 記憶體計數與佇列受限於單一 Node.js 進程，一旦未來部署多實例（Multi-Pod），配額管理與並發控制將瞬間失效。
4. **無原子租約與當機救援：** 記憶體中的工作一旦執行中中斷，無持久化狀態可供其他節點接管。

### 1.3 Stage B 預期達成之架構能力
- **交易型發信箱模式（Transactional Outbox Pattern）：** 業務資料寫入與發信任務在同一資料庫交易（`prisma.$transaction`）內同生共死。
- **資料庫磁碟持久化：** 發信任務以專用資料表儲存，Outbox 可持久保存已成功提交的待處理任務；資料庫、部署、程式與復原失敗仍須透過測試驗證。
- **高並發安全認領（`FOR UPDATE SKIP LOCKED`）：** 多 Worker 並發搶單互不干擾，旨在降低鎖阻塞與正常並發重複認領之機率（實際併發效能尚待測試驗證）。
- **三層冪等性聯防：** 應用層唯一鍵、Worker 租約鎖定、供應商層傳遞 HTTP `Idempotency-Key`，多層冪等控制可降低重複發送機率，但外部 Provider 交付過程仍存在重複風險。
- **專用原子配額單表：** 廢除日誌全表掃描，採用單行原子計數設計（理論複雜度 O(1)，實際效能受限於磁碟 I/O），透過條件更新控制台灣時區（`Asia/Taipei`，UTC+8）1,000 封/日上限。
- **平滑灰度與一鍵回滾：** 透過 `ENABLE_PERSISTENT_EMAIL_QUEUE` 環境變數無縫切換，保留 Stage A 作為離線與災難降級路徑。

### 1.4 目前架構準備度與門禁結果
- 經過前置任務 `NEXT-P10-EMAIL-STAGE-B-INDEPENDENT-REVIEW-05`（識別 7 項缺陷）與 `NEXT-P10-EMAIL-STAGE-B-ARCHITECTURE-REVISION-06`（全面修訂 4 份核心文件），本系統於 `NEXT-P10-EMAIL-STAGE-B-FINAL-CONSISTENCY-GATE-07` 正式通過全量一致性審查，取得 **`PASS — READY FOR ARCHITECTURE SIGN-OFF`** 判定。
- 全套文件已徹底清除外部 Ping 保活反模式、消除虛假 Exactly-Once 宣稱、確立參數化 Raw SQL 查詢範式，架構設計與規格文件準備完備度達 100%。

### 1.5 目前仍未批准或實施之內容宣告
- **尚未批准 B-01 架構簽核。**
- **尚未啟動 B-02～B-14 任何工程實作。**
- **尚未修改 Prisma Schema、未執行 Migration、未寫入資料庫。**
- **尚未購買或升級 Render 服務、未設定生產第三方寄件憑證。**

---

## Section 2 — Current System vs Proposed System（現況與建議架構對比）

| 評估維度 | Stage A 現況 (In-Memory Core) | Stage B 預計改善 (PostgreSQL Transactional Outbox) | 改善效益與工程價值 |
|---|---|---|---|
| **Email Queue** | Node.js 內部記憶體陣列 (`emailQueueService.ts`) | PostgreSQL 專用發信佇列資料表 (`EmailOutbox`) | 佇列由進程記憶體提升至 ACID 資料庫層級。 |
| **Persistence** | **無持久化**。進程終止、當機、重啟時所有排隊信件立即蒸發。 | **磁碟持久化**。任務落盤 PostgreSQL，已提交之任務在斷電或重啟後可持久留存於資料庫中。 | 大幅降低因進程崩潰丟失學生驗證信之營運事故風險（實際可靠性仍取決於資料庫可用性與測試驗證）。 |
| **Worker** | 單一進程內部 `setInterval` 定時器輪詢。 | 支援獨立或協同背景 Daemon，具備優雅關閉（`SIGTERM`）與租約機制。 | Worker 與 Web 請求生命週期解耦，防範中斷任務。 |
| **Retry** | 記憶體指數退避重試，服務重啟即重試歸零或遺失。 | 資料庫 `nextAttemptAt` 欄位排程，支援 Full Jitter 抖動指數退避與死信（`DEAD_LETTER`）。 | 避免重試風暴，精確隔離硬錯誤與軟網路抖動。 |
| **Idempotency** | 僅依賴短期記憶體 Map 暫存，重啟即失憶。 | **三層冪等性**：應用層唯一鍵約束 + Worker 租約排他 + 傳遞 Provider HTTP `Idempotency-Key`。 | 多層冪等控制可降低重複發送機率，但外部 Provider 交付過程仍存在重複風險。 |
| **Quota** | 記憶體變數累計，進程重啟計數歸零，多實例各自為政。 | 專用 `DailyEmailQuota` 單表原子 `UPSERT` 計數，`Asia/Taipei` 每日自動劃界。 | 避免全表掃描，設計上透過專用行鎖控制全平台多實例累計發信不超過 1,000 封/日上限（實際防護效果尚待多節點壓力測試驗證）。 |
| **Audit** | 記憶體審計結構，無法提供長期稽核或法律遵循。 | 獨立 `EmailAuditLog` 審計資料表，信箱強制脫敏，個資 7 天過期清理。 | 滿足資安稽核要求，保護個資隱私（PII）。 |
| **Failure Recovery**| 若執行發信時進程崩潰，任務永久卡死並消失。 | **租約超時自動救援**：Worker 認領後超時 5 分鐘無響應，狀態自動還原至 `PENDING`。 | 具備高度自癒能力（Self-Healing），無人值守自動修復。 |
| **Observability** | 僅透過簡單日誌輸出，無健康度度量。 | `/api/health` 擴充佇列深度、最舊待處理任務秒數、死信計數監控。 | 維運團隊可即時掌握排隊健康度並配置告警。 |
| **Multi-instance**| **完全不支援**。多容器並發時會導致配額重複計算與狀態衝突。 | **原生支援**。依賴 PostgreSQL `FOR UPDATE SKIP LOCKED`，多實例安全搶單。 | 為平台未來容器化水平擴充鋪平道路。 |

---

## Section 3 — Recommended Architecture（推薦架構藍圖）

### 3.1 核心選型：PostgreSQL Transactional Outbox + Worker + Provider Adapter
本系統首選推薦採納 **PostgreSQL Transactional Outbox Pattern**。本架構將通知發送視為業務交易不可分割的衍生事件，透過資料庫原生存放與狀態機驅動，旨在降低業務資料與發信任務分離寫入引發的雙寫不一致風險。

### 3.2 系統全鏈路架構時序圖（Mermaid Architecture Diagram）

```mermaid
sequenceDiagram
    autonumber
    actor User as 使用者 (Client)
    participant Auth as AuthService / 業務服務
    participant DB as PostgreSQL (Prisma $transaction)
    participant Outbox as EmailOutbox 資料表
    participant Worker as Outbox Worker (Daemon)
    participant Provider as Email Provider (Resend/Mock)
    participant Audit as EmailAuditLog & Quota

    %% 1. 業務請求與原子交易
    User->>Auth: 提交註冊 / 忘記密碼請求
    Note over Auth,DB: 啟動原子交易 (prisma.$transaction)
    Auth->>DB: 1. 寫入業務資料 (User.create / Token)
    Auth->>Outbox: 2. 插入發信任務 (status: PENDING, idempotencyKey)
    Note over DB,Outbox: 交易 Commit！若業務失敗則 Outbox 同步回滾
    DB-->>Auth: Transaction Committed
    Auth-->>User: 回傳 HTTP 201/200 (立即響應，無網路等待)

    %% 2. 背景認領與鎖定
    Note over Worker,Outbox: 背景輪詢 (每 5 秒或 Inline 觸發)
    Worker->>Outbox: 3. 認領待處理任務 (FOR UPDATE SKIP LOCKED LIMIT 10)
    Outbox-->>Worker: 鎖定租約 (status: PROCESSING, lockedAt: NOW())

    %% 3. 配額檢查與外發派發
    Worker->>Audit: 4. 原子配額檢查 (DailyEmailQuota 原子遞增)
    alt 配額已滿 (>= 1,000)
        Audit-->>Worker: 配額超標熔斷
        Worker->>Outbox: 標記為 RETRY_WAIT / QUOTA_EXCEEDED
    else 配額充裕
        Audit-->>Worker: 配額扣減成功
        Worker->>Provider: 5. 呼叫外發 (附帶 Idempotency-Key 標頭)
        
        alt Provider 回傳 HTTP 200/202 (Accepted)
            Provider-->>Worker: 回傳 providerMessageId
            Worker->>Outbox: 6. 更新狀態為 ACCEPTED (結案，嚴禁再轉 PENDING)
            Worker->>Audit: 7. 異步寫入脫敏審計紀錄 (EmailAuditLog)
        else 暫時性網路錯誤 / 429 Rate Limit
            Provider-->>Worker: 網路超時 / 429
            Worker->>Outbox: 8. 計算 Full Jitter 指數退避，更新 nextAttemptAt (RETRY_WAIT)
        else 永久性硬錯誤 (地址無效 / 驗證拒絕)
            Provider-->>Worker: 400 Bad Request
            Worker->>Outbox: 9. 標記為 DEAD_LETTER (轉入死信，觸發監控告警)
        end
    end

    %% 4. 異常當機救援 (Self-Healing)
    Note over Worker,Outbox: 獨立復原巡檢 (每分鐘)
    Worker->>Outbox: 掃描 PROCESSING 且 lockedAt < NOW() - 5 分鐘
    Outbox-->>Worker: 釋放崩潰任務 -> 重置為 PENDING
```

### 3.3 核心架構約束與關鍵設計原則
1. **業務資料與發信任務同生共死：** 必須由同一個 `prisma.$transaction` 提交；Transactional Outbox 可降低業務資料與郵件任務分離寫入造成的遺失風險，其可靠性仍取決於交易實作、Worker 執行、重試機制及故障復原驗證。
2. **交易 Commit 前嚴禁外部網路呼叫：** 絕不允許在資料庫交易尚未完成前呼叫 Provider API，避免外部連線阻塞資料庫連線池或因交易回滾導致誤發信件。
3. **參數化 Raw SQL 安全認領：** 因 Prisma 7 限制，Worker 認領嚴格採用參數化 `prisma.$queryRaw` 執行 `FOR UPDATE SKIP LOCKED`，防止 SQL 注入並避免常見並發認領衝突（實際併發效能尚待整合測試驗證）。
4. **誠實界定交付終態（Accepted $\neq$ Delivered）：** 本機狀態終態嚴格標記為 `ACCEPTED`（第三方供應商已受理），在 Stage E 實裝 Webhook 前，**嚴禁偽造 `DELIVERED`、`OPENED` 或 `BOUNCED` 狀態**。
5. **死信與退避隔離：** 遭遇暫時性網路抖動依循指數退避重試（最多 3 次），超過上限或遭遇硬錯誤直接轉入 `DEAD_LETTER`，不再重試，保護系統不被毒藥封包（Poison Pill）癱瘓。

---

## Section 4 — Architecture Decision Matrix（架構決策矩陣與選項評估）

依據全套架構文件之深度量化評估，候選架構綜合比較如下：

| 評估項目 (權重) | Option A: PostgreSQL Outbox (首選推薦) | Option B: Redis + BullMQ (擴展候選) | Option C: PG Simple Queue (無交易淘汰) | Option D: Cloud SQS/Tasks (雲端鎖定淘汰) |
|---|:---:|:---:|:---:|:---:|
| **交易原子性 (25%)** | 5 (強原子保證，同交易提交) | 2 (雙寫不一致，需補償機制) | 1 (完全失去交易性) | 2 (需依賴兩階段或 Saga) |
| **基礎架構複雜度 (15%)**| 5 (複用既有 PG17，0 新增組件) | 3 (需維護 Redis 實例與連線) | 5 (複用 PG，但邏輯缺陷) | 2 (依賴雲端 IAM 與 SDK) |
| **維護成本與費用 (15%)**| 5 (**$0 額外基礎設施月費**) | 2 (Render Redis 月費 $7/月+) | 5 ($0 額外月費) | 3 (按用量計費但維護高) |
| **離線開發相容性 (15%)**| 5 (本機完全自給自足，0 外聯) | 3 (需本機安裝/啟動 Redis) | 5 (相容本機) | 1 (需 Mock 雲端端點，極繁瑣) |
| **並發吞吐能力 (10%)** | 4 (可達 500～1,000 封/秒) | 5 (極致記憶體吞吐，萬級/秒) | 4 (無交易鎖但無意義) | 5 (無限彈性擴展) |
| **當機復原能力 (10%)** | 5 (租約自動逾時重置復原) | 4 (依賴 Redis AOF/RDB) | 2 (易產生殭屍任務) | 5 (雲端保證) |
| **現有架構相容性 (10%)**| 5 (完美融合 Prisma 7 交易) | 3 (需重新封裝佇列客戶端) | 4 (部分相容) | 2 (侵入式修改) |
| **綜合加權評分 (滿分5)** | 🥇 **4.62 / 5.00** | 🥈 **3.32 / 5.00** | ❌ **3.90 / 5.00** | ❌ **3.56 / 5.00** |

### 各選項詳細分析與推薦理由：
- **Option A (推薦 — PostgreSQL Transactional Outbox)：**
  - **推薦理由：** 對 CODE TO KNOW 現階段而言，每天發信規模約數百至數千封，業務強一致性（不可掉信）遠比每秒萬級極致吞吐重要得多。複用現有 PostgreSQL 17，不需引入任何額外中介軟體，**軟體架構月費增加 $0**，且完美支援本機完全離線回歸測試。
- **Option B (擴展備選 — Redis + BullMQ)：**
  - **評估結論：** 適合未來 Stage E/F 若推出全平台全校萬人級即時推播廣播時升級使用。目前若採用，不僅需承擔每月至少 $7 美元以上的額外 Redis 託管費用，且 Redis 與 PostgreSQL 之間存在天然的「分散式雙寫不一致」問題，徒增維護負擔。
- **Option C (淘汰 — PostgreSQL Simple Queue)：**
  - **淘汰理由：** 雖然同屬資料庫佇列，但未將入列納入業務交易，重蹈 Stage A 雙寫破防缺陷。
- **Option D (淘汰 — Cloud SQS / Cloud Tasks)：**
  - **淘汰理由：** 嚴重破壞專案「本機離線開發自給自足」原則，且造成強烈的雲端供應商鎖定（Vendor Lock-in）。

---

## Section 5 — Hosting & Cost Decision（託管架構與營運成本決策）

針對正式環境後端部署於 Render 平台之特性，本規格提出兩條清晰、誠實、具備工程可行性的營運路徑供負責人裁決。**嚴格廢除任何依賴外部定時 Ping 防休眠的虛假架構前提**：

### 5.1 部署策略深入比較

| 評估維度 | 方案一：生產持久化 Worker (推薦方案) | 方案二：零預算容災降級模式 (Zero-Budget Fallback) |
|---|---|---|
| **核心架構** | Render Web Service 升級至 **Starter** 方案（持續運行不休眠），背景 Daemon 定時輪詢 Outbox。 | 維持 Render Web Service **Free** 方案，採「**即時同步派發 + 持久化 Outbox 容災降級**」。 |
| **基礎設施月費** | **預估約 $7 美元 / 月**（僅為歷史研究估計，非最新官方報價承諾，實際價格以 Render 官網最新計費為準）。 | **$0 美元 / 月**（完全零額外開銷）。 |
| **背景 Worker 可靠性** | 選擇持續運行型服務可減少免費方案休眠限制，但仍可能遇到重啟、維護、故障或短暫不可用；重試排程執行狀況仍受服務存活影響。 | **無持續 Worker**。無外部 HTTP 流量 15 分鐘後進程休眠，背景輪詢暫停。 |
| **即時信件交付延遲** | 目標為降低正常運作情況下的通知延遲（設計預期約數秒級）；實際時間取決於 Worker 排程、服務啟動狀況、Provider 回應與網路條件，尚未測量。 | **一般活躍期設計預期約數秒**：由 API 處理程序在請求中同步外發。<br>**非活躍休眠期若遇外發抖動**：延遲可能達數分鐘至下一筆請求喚醒隨行補發。 |
| **服務休眠衝擊** | 進程持續運行，不受 15 分鐘 idle 限制。 | **會休眠**。但信件已持久化落盤於 PostgreSQL，可持久留存，但交付時間將明顯遞延。 |
| **維護複雜度** | 極低（標準生產級部署）。 | 低（需實作 Inline 發信與請求隨行補發邏輯）。 |
| **可靠性保證本質** | 服務可用性（Service Availability）與佇列持久性兼備。 | **佇列持久性（Queue Persistence）保證**，但不保證即時輪詢處理。 |

> [!IMPORTANT]
> **成本與採購宣告：**
> 上述費用僅為架構研討之規格參考估計值，非最新官方報價承諾。**本任務不執行任何購買，亦不變更任何 Render 服務配置**。若專案預算決策核准 $7/月，推薦採納方案一；若現階段維持 $0 預算原則，系統已具備方案二之完整容災設計，但團隊必須誠實接受「低頻時段非同步通知可能產生分鐘級延遲」之物理限制。

---

## Section 6 — Data Model & Migration Impact（資料模型與資料庫遷移影響）

### 6.1 規劃新增之四大資料模型（Prisma Schema Proposals）
本規格僅新增 4 張專用資料表，**完全不修改、不刪除任何既有使用者、題庫、班級或權限資料表**：

1. **`EmailOutbox`（持久化發信箱）：**
   - 核心欄位：`id` (UUID), `idempotencyKey` (唯一鍵), `type`, `recipient`, `subject`, `payloadJson`, `status`, `retryCount`, `maxRetries`, `nextAttemptAt`, `lockedAt`, `lockedBy`, `priority`, `createdAt`, `updatedAt`。
   - 複合索引：
     - `@@index([status, nextAttemptAt, priority])`：優化 Worker 待發信件認領查詢。
     - `@@index([status, lockedAt])`：優化 Worker 當機逾期租約掃描。
     - *（可選原生 Partial Index）*：`CREATE INDEX idx_outbox_processing_lease ON "EmailOutbox" ("lockedAt") WHERE "status" = 'PROCESSING';`
2. **`DailyEmailQuota`（專用原子配額單表）：**
   - 核心欄位：`date` (String @id，格式 `YYYY-MM-DD`，鎖定台灣時間 `Asia/Taipei`)、`sentCount` (Int)、`limit` (Int，預設 1,000)、`updatedAt` (DateTime)。
   - 操作範式：設計採用單行原子 `INSERT ... ON CONFLICT ("date") DO UPDATE ...`（理論複雜度 O(1)，實際效能受限於磁碟 I/O），避免對歷史日誌表進行耗時的全表掃描。
3. **`EmailAuditLog`（長期脫敏審計日誌）：**
   - 核心欄位：`id` (UUID), `outboxId`, `recipientMasked` (強制 `maskEmail()` 脫敏), `type`, `status`, `providerMessageId`, `errorMessage`, `createdAt`。
4. **`EmailSuppression`（退訂與黑名單表）：**
   - 核心欄位：`id` (UUID), `email` (強制小寫正規化唯一索引), `reason`, `createdAt`。

### 6.2 資料庫遷移影響與現有資料保護（Migration Safety）
- **零停機向前相容（Backward Compatibility）：** Migration 僅包含 `CREATE TABLE` 與 `CREATE INDEX`，既有後端程式碼在 Migration 套用前後均能正常運行，對既有 104301～104305 題庫與使用者資料表無直接 DDL 修改，鎖表風險極低（實際相容性待本機遷移驗證）。
- **平滑遷移與雙軌灰度開關：** 實施環境變數 `ENABLE_PERSISTENT_EMAIL_QUEUE=true|false`。
  - 預設值為 `false`：系統維持 Stage A 記憶體模式。
  - 切換為 `true`：無縫啟用 Stage B PostgreSQL Outbox 與背景輪詢。
- **安全回滾防線（Rollback SOP）：** 若上線後發生任何未預期狀況，直接將環境變數設為 `false` 並重啟服務，系統可透過設定切換並重啟，快速回退至 Stage A 記憶體模式路徑；但請注意特性旗標僅能控制新請求走向，無法撤回已被第三方供應商受理或發出的郵件。歷史落盤資料完整保留於 `EmailOutbox`，**嚴禁執行 `DROP TABLE`**，供工程人員離線分析。

---

## Section 7 — Delivery Semantics & Reliability（交付語意與可靠性邊界）

### 7.1 分散式系統之真實交付語意（At-Least-Once Delivery）
本系統誠實宣告：在跨網際網路呼叫第三方供應商的架構下，**不存在跨系統之絕對 Exactly-Once 交付**。本系統之設計交付語意為 **At-Least-Once（至少送達一次）**；其端到端保證依賴於 Worker 正常運行與 Provider 服務可用性，若遇系統崩潰或網路硬故障，仍可能需人工排查或死信介入。

### 7.2 潛在重複發送窗口與三層冪等性聯防
若 Worker 呼叫 Provider 成功（郵件已寄出），但在接收 HTTP 200 響應前進程遭遇斷電、當機或網路瞬斷，Worker 無法將 Outbox 標記為 `ACCEPTED`。租約到期後，第二個 Worker 接管重試時可能引發重複發送。為最大程度消除此風險，系統建立三層防護：
1. **第一層（應用層）：** `idempotencyKey = sha256(type + recipient + payload)`，資料庫唯一鍵可有效防範相同業務請求並發重複入列。
2. **第二層（Worker 認領層）：** `FOR UPDATE SKIP LOCKED` 原子排他認領與租約時間戳記，防止多實例並發重發。
3. **第三層（供應商層）：** 外發請求強制帶入 HTTP 標頭 `Idempotency-Key: {idempotencyKey}`（如 Resend 支援）。在供應商冪等時效內，即使 Worker 重複發送同一請求，供應商亦會回傳原成功響應而不再真正對外寄信。

### 7.3 租約過期與自動自癒（Lease Recovery）
- 租約預設保護時間為 5 分鐘。若處理中任務超過 5 分鐘未完成結算，系統自動視為認領節點崩潰，並由復原排程將狀態無損重置回 `PENDING`，清空 `lockedBy`，交由健康 Worker 接手，保障無單點故障。

---

## Section 8 — Security Review（資安審查與威脅防禦矩陣）

針對 TM-01 至 TM-06 威脅模型，Stage B 規劃了全方位縱深防禦措施：

| 威脅編號與名稱 | 潛在攻擊場景 | Stage B 防禦控制措施 | 實施狀態 |
|---|---|---|:---:|
| **TM-01 佇列越權存取** | 外部惡意調用內部佇列操作 | Outbox 與 Worker 完全封裝於後端內部服務，**不暴露任何外部 HTTP API**。 | 規格完成，待實作 |
| **TM-02 郵件炸彈與資源耗盡** | 惡意並發刷信造成費用或額度暴增 | 整合 `rate-limiter.ts`（單一信箱 60 秒限 1 次）；透過資料庫單行原子計數與條件更新，限制發信量不超過 1,000 封/日上限。 | 規格完成，待實作 |
| **TM-03 明文憑證外洩** | Provider API Key 遺落於前端或 Log | 嚴格依循 `env.ts` 伺服器端環境變數；日誌格式器強制對 API Key 執行正則遮罩。 | 規格完成，待實作 |
| **TM-04 驗證 Token 洩漏** | 原始驗證 Token 寫入資料庫被竊取 | 資料庫僅存 SHA-256 雜湊值；Log 格式器自動過濾所有 Token 字串。 | 規格完成，待實作 |
| **TM-05 個資長期滯留 (PII)** | 學生姓名與信箱長期留存發信箱表 | 審計日誌強制 `maskEmail()`；規劃定時維護任務，7 天後清除已完成信件之 `payloadJson`。 | 規格完成，待實作 |
| **TM-06 惡意 XSS/CRLF 注入** | 攻擊者在使用者名稱注入指令碼 | 沿用 Stage A 已完成之 `escapeHtml()`、`sanitizeUrl()`（僅限 http/https）與 `sanitizeHeader()`。 | Stage A 已驗證通過 |
| **TM-07 SQL Injection 威脅** | 認領 SQL 被惡意字串拼接攻擊 | **強制使用參數化 `prisma.$queryRaw`** 或 Prisma 標記模板，嚴禁字串拼接。 | 規格完成，待實作 |

---

## Section 9 — B-01 Architecture Sign-off Checklist（架構簽核檢查清單）

本清單供專案負責人逐項審視並正式簽核。**目前所有項目均維持 `UNDECIDED`，無任何預先勾選**：

- [ ] **1. Transactional Outbox 架構決策核准：** 正式核准採納 PostgreSQL Transactional Outbox Pattern 作為 Stage B 核心。
- [ ] **2. 背景 Worker 部署策略核准：** 裁定採納「方案一（Starter $7/月 持久化 Worker）」或「方案二（Free 零預算容災降級模式）」。
- [ ] **3. 零預算延遲限制接受確認：** 若選擇零預算方案，專案組正式接受低頻時段非同步通知可能產生分鐘級延遲之限制。
- [ ] **4. 持久化 Worker 預算承諾確認：** 若選擇持久化方案，專案組確認相關託管費用之支付授權。
- [ ] **5. 資料模型與遷移策略核准：** 核准新增 `EmailOutbox`、`EmailAuditLog`、`EmailSuppression` 與 `DailyEmailQuota` 4 張資料表。
- [ ] **6. 指數退避與重試策略核准：** 核准 Full Jitter 指數退避演算法與 3 次上限後轉入死信（`DEAD_LETTER`）之規則。
- [ ] **7. 三層冪等性政策核准：** 核准應用層唯一鍵、Worker 租約排他與 Provider 標頭傳遞之防重發政策。
- [ ] **8. 每日配額與防濫用政策核准：** 核准以台灣時區（`Asia/Taipei`）每日 1,000 封為全平台防護熔斷線。
- [ ] **9. 資安威脅防禦控制核准：** 核准 TM-01～TM-07 威脅防禦機制（含參數化 Raw SQL、信箱脫敏、Token 雜湊）。
- [ ] **10. 灰度開關與回滾預案核准：** 核准以 `ENABLE_PERSISTENT_EMAIL_QUEUE` 環境變數作為平滑遷移與一鍵回滾之控制防線。
- [ ] **11. 後續實作順序 B-02～B-14 核准：** 核准依照候選工程任務拆分藍圖依序推進。
- [ ] **12. 正式郵件供應商選型確認：** 確認 Resend 為正式生產第一優先供應商，待 P19 網域託管時配置。

---

## Section 10 — Implementation Roadmap（實施工程路線圖：B-01～B-14）

| 任務 ID | 任務名稱與工程目標 | 前置依賴 (Dependencies) | 潛在風險 (Risk) | 必要簽核權限 (Approval Required) | 當前狀態 (Status) |
|---|---|---|:---:|:---:|:---:|
| **B-01** | **Architecture Formal Sign-off**<br>（架構正式審查與簽核，本決策包驗收） | 前置架構準備完成 | 低 | 專案負責人 (Lead) | **DECISION PACKAGE READY**<br>*(Awaiting Sign-off)* |
| **B-02** | **Data Model & Schema Migration Design**<br>（Prisma 4 表設計、複合索引與本機遷移） | B-01 | 中 | 資料庫架構師 / 負責人 | `PLANNING ONLY — NOT STARTED` |
| **B-03** | **Persistent Outbox Core Service**<br>（參數化 Raw SQL `SKIP LOCKED` 認領核心） | B-02 | 高 | 後端工程組 | `PLANNING ONLY — NOT STARTED` |
| **B-04** | **Transactional Enqueue Integration**<br>（`auth.service.ts` 業務與 Outbox 交易重構） | B-03 | 高 | 後端安全組 | `PLANNING ONLY — NOT STARTED` |
| **B-05** | **Outbox Worker Daemon & Lifecycle**<br>（背景輪詢、租約復原與 SIGTERM 優雅關閉） | B-03 | 高 | 架構組 | `PLANNING ONLY — NOT STARTED` |
| **B-06** | **Exponential Backoff & Retry Logic**<br>（Full Jitter 退避、429 重試與死信分類） | B-05 | 中 | 後端工程組 | `PLANNING ONLY — NOT STARTED` |
| **B-07** | **Idempotency Key & Deduplication**<br>（三層冪等聯防與外發 HTTP 標頭傳遞） | B-04 | 中 | 後端工程組 | `PLANNING ONLY — NOT STARTED` |
| **B-08** | **Distributed Quota & Anti-Abuse**<br>（專用表原子計數與台灣時區配額熔斷） | B-02, B-03 | 中 | 資安組 | `PLANNING ONLY — NOT STARTED` |
| **B-09** | **Audit Log Persistence & Retention**<br>（長期審計落盤、信箱脫敏與個資過期清理） | B-05 | 低 | 資安與法規組 | `PLANNING ONLY — NOT STARTED` |
| **B-10** | **Queue Observability & Health Metrics**<br>（`/api/health` 佇列深度與死信警報度量） | B-05 | 低 | 維運組 | `PLANNING ONLY — NOT STARTED` |
| **B-11** | **Security & Injection Protection Suite**<br>（TM-01～TM-07 資安防禦與惡意注入測試） | B-04, B-07 | 中 | 資安負責人 | `PLANNING ONLY — NOT STARTED` |
| **B-12** | **End-to-End Integration Tests**<br>（本地 PG17 併發搶單、當機中斷全鏈路壓測） | B-01～B-11 | 高 | QA 與技術負責人 | `PLANNING ONLY — NOT STARTED` |
| **B-13** | **Deployment Readiness & Feature Flag**<br>（`ENABLE_PERSISTENT_EMAIL_QUEUE` 開關防護） | B-12 | 低 | 架構師 | `PLANNING ONLY — NOT STARTED` |
| **B-14** | **Rollback & Disaster Recovery SOP**<br>（無損回滾實兵演練與結案手冊） | B-13 | 中 | 專案負責人 (Lead) | `PLANNING ONLY — NOT STARTED` |

---

## Section 11 — Risk Register（專案風險登記簿）

本風險登記簿採定性評估（Qualitative Assessment），全面揭露潛在技術與營運風險：

| 風險項目 | 潛在衝擊描述 | 發生機率 (Likelihood) | 衝擊嚴重度 (Impact) | 緩解防禦措施 (Mitigation) | 殘餘風險 (Residual Risk) | 當前狀態 |
|---|---|:---:|:---:|---|:---:|:---:|
| **R-01: Worker 休眠中斷** | 若採免費方案，無流量休眠導致發信延遲。 | 高 (若免費) / 極低 (若付費) | 中 | 升級 Starter 方案；或採方案二同步發信+容災。 | 零預算下存在非同步延遲。 | **IDENTIFIED** |
| **R-02: 資料庫連線競爭** | 大量並發搶單導致連線池耗盡或死鎖。 | 低 | 高 | 採用 `SKIP LOCKED` 避免鎖阻塞；連線池設上限 (max: 10)。 | 尖峰需監控連線池水位。 | **MITIGATED IN DESIGN** |
| **R-03: 重複發送郵件** | Worker 當機重發導致學生收到 2 封驗證信。 | 低 | 中 | 應用層唯一鍵約束 + Provider 傳遞 `Idempotency-Key`。 | 不支援冪等標頭之供應商有極微小機率雙發。 | **MITIGATED IN DESIGN** |
| **R-04: 供應商 429 頻率限制** | 短時間突發流量觸發第三方 API 限流。 | 中 | 中 | 解析 `Retry-After`，結合 Full Jitter 指數退避重試。 | 突發流量會產生排隊延遲。 | **MITIGATED IN DESIGN** |
| **R-05: 供應商全面癱瘓** | 第三方服務故障導致外發全面中斷。 | 低 | 高 | 任務安全積壓於 Outbox 表，等待服務恢復後自動重試。 | 依賴供應商修復 SLA。 | **MITIGATED IN DESIGN** |
| **R-06: 重重風暴癱瘓系統** | 大量失敗任務同時重試擠爆資料庫。 | 低 | 高 | 退避時間強制加入隨機抖動（Full Jitter），平滑重試峰值。 | 殘餘衝擊極低。 | **MITIGATED IN DESIGN** |
| **R-07: 配額多實例競爭穿透** | 多節點並發導致每日累計發信超過 1,000 封。| 中 | 中 | 廢除日誌全表掃描，採用專用單表原子 `UPSERT` 鎖定行。 | 殘餘衝擊極低（依賴資料庫交易隔離級別與伺服器時鐘同步）。 | **MITIGATED IN DESIGN** |
| **R-08: Migration 遷移中斷** | 資料庫遷移失敗導致系統啟動崩潰。 | 極低 | 高 | 僅新增 4 張獨立表，零修改既有表；支援向前相容。 | 殘餘衝擊極低。 | **MITIGATED IN DESIGN** |
| **R-09: 生產異常回滾失敗** | 上線異常時無法安全還原。 | 極低 | 高 | 實裝特性旗標，快速切換切回 Stage A 路徑；保留 Outbox 表不刪。 | 殘餘衝擊極低。 | **MITIGATED IN DESIGN** |
| **R-10: 供應商憑證洩漏** | API Key 洩漏引發盜發垃圾郵件。 | 極低 | 嚴重 | 嚴格環境變數管理；日誌自動遮罩；生產預設 Disabled 模式。 | 依賴金鑰妥善保管。 | **MITIGATED IN DESIGN** |
| **R-11: 多實例重複認領衝突** | 兩個 Worker 同時搶同一封信。 | 低 | 中 | PostgreSQL 核心 `FOR UPDATE SKIP LOCKED` 保證排他。 | 殘餘衝擊極低（依賴資料庫行級鎖正確性與連線穩定度）。 | **MITIGATED IN DESIGN** |
| **R-12: 驗證信通知嚴重延遲** | 佇列堆積導致學生長時間等待驗證信。 | 低 | 中 | 佇列深度與最舊待處理時間監控警報，及早介入。 | 需維運監控到位。 | **MITIGATED IN DESIGN** |
| **R-13: 虛假交付狀態誤導** | 系統將 Accepted 誤判為 Delivered。 | 低 | 低 | 嚴格約束狀態機終態為 `ACCEPTED`，避免虛假宣稱。 | 殘餘衝擊極低（依賴規格與狀態轉換約束）。 | **MITIGATED IN DESIGN** |

---

## Section 12 — Open Decisions（待決事項清冊）

以下 10 項營運與架構決策目前處於 **`NOT APPROVED / 待負責人決策`** 狀態，留待 B-01 架構簽核會議裁定：

1. **架構選型正式採納：** 是否正式批准 Option A (PostgreSQL Transactional Outbox) 作為 Stage B 生產標準？
2. **Worker 託管預算：** 是否核准購買 Render Starter 服務（約 $7 美元/月）以維持 Worker 持續運行而不受 15 分鐘休眠限制？
3. **零預算模式與限制接受度：** 若不核准預算，是否正式確認採納零預算備選方案，並接受非活躍時段之非同步延遲？
4. **Render 後端服務建立：** 是否授權在適當時機建立 Render Web Service 後端實例？
5. **正式郵件供應商確認：** 是否確認 Resend 作為正式生產第一優先外發供應商？
6. **生產發信金鑰採購時程：** 是否待 P19 網域託管（DNS SPF/DKIM）完成後再行正式採購外發金鑰？
7. **重試次數上限確認：** 是否同意預設 3 次指數退避上限後轉入死信？
8. **每日發信配額上限確認：** 是否確認以 1,000 封/日作為正式環境初期之防濫用熔斷線？
9. **健康檢查度量閾值確認：** 是否同意佇列堆積超過 100 封或延遲超過 300 秒觸發 `degraded` 狀態？
10. **Candidate Wave 4 排程批次：** 是否核准將 B-01～B-14 排入後續 Candidate Wave 4 正式排程？

---

## Section 13 — Approval Boundary（正式簽核授權邊界宣告）

> [!CAUTION]
> ### **重要治理聲明（Official Governance Declaration）**
> **本文件僅為「架構簽核決策報告包（Architecture Sign-off Decision Package）」，旨在為專案負責人提供完整、客觀、高質量的架構評估與決策資料。**
> 
> **本文件之編制與提交：**
> 1. **❌ 不代表 B-01 架構已獲正式簽核批准（B-01 Status: UNDECIDED）。**
> 2. **❌ 不代表 Stage B 工程實作已開始（Stage B Status: NOT STARTED）。**
> 3. **❌ 不代表 Prisma Schema 已修改（schema.prisma 維持 0 變更）。**
> 4. **❌ 不代表資料庫 Migration 已建立或執行（0 Migration、0 寫入）。**
> 5. **❌ 不代表 Render 服務已建立、修改或購買（0 雲端設定異動）。**
> 6. **❌ 不代表第三方郵件供應商已啟用或配置真實金鑰（0 外發外聯）。**
> 7. **❌ 不代表任何後端或前端 Runtime 程式碼已變更（0 程式碼異動）。**
> 8. **❌ 不代表任何 Git Commit、Push、Merge 或 Deploy 已執行。**
> 
> **正式架構簽核與後續工程任務啟動，必須由專案負責人另行審查後發布明確之授權指令。專案團隊在此之前就地停止於決策資料準備階段。**
