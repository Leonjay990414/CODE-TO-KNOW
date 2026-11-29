# CODE TO KNOW｜P10 Stage B Queue Architecture 決策矩陣與現況查核報告
## Queue Architecture Technical Decision Matrix & Reality Audit

**文件識別：** `docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_DECISION_MATRIX.md`  
**任務代號：** `NEXT-P10-EMAIL-STAGE-B-SPEC-04`  
**所屬 Phase：** P10 — 官方電子郵件與通知系統 (Email System)  
**所屬 Stage：** Stage B — Queue Persistence & Delivery Infrastructure  
**前置狀態：** Stage A (`COMPLETED — PASS`)  
**當前狀態：** Stage B (`PLANNING ONLY — NOT STARTED`)  
**法定進度基準：** `49.166860% LOCKED` (維持不變)  
**分析日期：** 2026-11-23  
**任務性質：** 唯讀架構研究、量化權衡分析與決策準備（**嚴禁實作程式碼、嚴禁安裝套件、嚴禁資料庫異動**）

---

## 一、現況架構真實性查核表（Architecture Reality Table）

本查核不沿用未驗證之假設，全數以專案實體檔案與配置為依據：

| 評估項目 | CODE TO KNOW 目前真實現況 | 程式碼 / 配置依據 | 對 Stage B 的具體影響與限制 |
|---|---|---|---|
| **Email Core** | 統一門面 `EmailService` 已就緒，封裝驗證信、密碼重設、登入警報與自訂信發送。支援雙格式模板與安全轉義。 | `backend/src/services/email.service.ts`<br/>`backend/src/services/email.templates.ts` | **直接整合：** Stage B 僅需將 `EmailService` 內部派發由現有內存佇列切換為持久化佇列，對外業務呼叫介面完全保持不變。 |
| **Email Queue** | 純記憶體佇列 `EmailQueueService`，支援指數退避、DLQ、退訂過濾 (`suppressionList`)、收件者遮蔽 (`maskEmail`)。 | `backend/src/services/emailQueueService.ts` | **缺乏落盤持久性：** 伺服器重啟或當機時，排隊中之 `EmailJob` 100% 遺失；多實例水平擴展時無法共享佇列狀態。 |
| **Provider** | 具備 `MockEmailProvider` (記憶體模擬)、`DisabledEmailProvider` (生產安全熔斷)、`ConsoleEmailProvider` (終端印出)。 | `backend/src/services/email.provider.ts` | **零外部依賴：** 目前無任何第三方 SDK（如 `@sendgrid/mail`、`resend`），無真實連線，維持最高安全與離線隔離。 |
| **Database** | PostgreSQL 17 + Prisma 7.10.1 (`@prisma/adapter-pg`)，已規劃 9 個核心身份安全模型及業務模型。 | `backend/prisma/schema.prisma`<br/>`backend/src/config/database.ts` | **交易整合基礎：** 現有資料庫具備 ACID 交易能力，支援以資料庫 Outbox 資料表實現高可靠持久化。 |
| **Cloud DB 鎖定** | `AUTH-03` 雲端資料庫隔離鎖持續生效中，目前禁止直連遠端 Supabase/PostgreSQL。 | `docs/quality/CANDIDATE_WAVE4_P09_P10_READINESS_AUDIT.md` | **開發環境限制：** 本機開發與單元測試必須使用 Local PostgreSQL 或 Mock 離線驗證，不可依賴外部雲端資料庫。 |
| **Backend 運行環境** | Express 4.21.1 + TypeScript (ESM) 單一行程服務，監聽單一 Port。具備 `SIGTERM` / `SIGINT` 優雅關閉處理。 | `backend/src/server.ts`<br/>`backend/src/app.ts` | **無獨立背景處理器：** 目前無 Celery、Bull 等專用背景 Worker 程序，若要在同服務執行需妥善管理生命週期與逾時。 |
| **Render 部署現況** | 目前 Render 正式站 `code-to-know-web` 為 **Static Site**（僅部署 `frontend`），由 GitHub `main` 觸發。 | `docs/quality/RECOVERY_GITHUB_RENDER_SYNC_REPORT.md` | **後端尚未部署至 Render：** 後續部署後端時為 Render Web Service，需特別注意免費/低階方案之休眠與連線數限制。 |
| **Render 方案特性** | Render Web Service（免費方案）在無外部 HTTP 流量 15 分鐘後自動休眠 (Sleep on idle)。 | Render 官方規格 (`VERIFY REQUIRED`) | **致命限制與反模式警示：** 嚴禁將外部定時 Ping 當成背景任務保活手段。免費休眠方案無法保證背景 Worker 持續執行，將導致郵件排程與重試嚴重延遲。生產環境需分流評估：常駐 Starter 方案 ($7/月) 或零預算 Inline Fallback 策略。 |
| **Quota 防護** | 記憶體變數計數 `dailySentCount` (上限 1,000 封/日)，達 80% 觸發警報，超額阻絕。 | `backend/src/services/emailQueueService.ts` | **無分散式一致性：** 伺服器重啟即歸零，多實例各自計算。Stage B 需以專用原子計數表取代大表掃描，維持跨實例一致。 |
| **Audit 日誌** | 記憶體陣列 `auditLogs`，收件信箱經過 `maskEmail()` 脫敏。 | `backend/src/services/emailQueueService.ts` | **審計無法溯源：** 行程退出後歷史紀錄消失，無法提供長期資安稽核與發信統計報表。 |

---

## 二、Queue Architecture 候選方案深度對比

針對 Stage B 佇列持久化需求，評估以下四種架構路徑：

### 1. Option A: PostgreSQL Transactional Outbox Pattern（交易型發信箱模式）

- **架構原理：**
  業務資料異動（如 `auth.service.ts` 註冊建立 `User`）與待發郵件（寫入 `EmailOutbox` 資料表）處於同一個 Prisma / PostgreSQL 資料庫交易（`prisma.$transaction`）內完成。背景 Worker 透過 `SELECT ... FOR UPDATE SKIP LOCKED` 批次擷取任務、分派至 Provider、更新狀態或寫入重試排程。
- **核心機制：**
  - **原子入列：** 業務資料更新與待發信件必須在同一個 Prisma 交易（`prisma.$transaction`）內提交。業務成功則 Outbox 成功落盤；業務回滾則 Outbox 同步撤銷，杜絕幽靈信件。需注意：`auth.service.ts` 既有語法未包裹交易，必須在整合任務 (B-04) 中重構業務呼叫端。
  - **Row Claiming 與並發控制：** 利用 PostgreSQL 原生 `FOR UPDATE SKIP LOCKED`，多個 Worker 或單 Worker 多並發時互不阻塞、不重複領取。需注意：Prisma 7 無原生高階 API，必須透過參數化 `prisma.$queryRaw` 安全封裝。
  - **Lease 逾時與當機復原：** 透過 `lockedAt` 與 `lockedBy` 欄位建立複合索引，若 Worker 當機，逾期任務自動回滾為待處理。
  - **死信與清理：** 超過最大重試次數直接標記為 `DEAD_LETTER`，歷史完成任務保留或透過定時批次封存。
- **優點：** 零新增基礎設施（複用既有 PG17）、零額外費用、100% 保證業務資料與發信任務的強一致性、離線測試相容性極佳。
- **缺點：** 資料庫輪詢 (Polling) 會消耗極少量 DB 連線與 CPU；大量信件時需依賴索引維護；吞吐量上限受限於資料庫 I/O（約 1,000～3,000 封/秒，但對本平台初期需求已綽綽有餘）。

### 2. Option B: Redis + BullMQ（專業記憶體訊息佇列）

- **架構原理：**
  引入獨立 Redis 實例與 `bullmq` 套件，Producer 將郵件 Job 壓入 Redis List/Stream，由專用 BullMQ Worker 監聽並執行。
- **核心機制：**
  - 延遲任務 (Delayed Jobs)、指數退避與優先權佇列天然支援。
  - 提供專用 Dashboard (Bull-Board) 供管理員即時檢視佇列深度。
- **優點：** 吞吐量極高（可達數萬封/秒）、記憶體排隊延遲極低、進階重試與優先權功能完整。
- **缺點：**
  1. **雙寫一致性痛點 (Dual-Write Problem)：** DB 交易已提交但 Redis 寫入失敗，或相反，需額外實作補償機制。
  2. **財務與維運成本高：** 需額外維護 Redis 伺服器（Render 託管 Redis 最低方案為每月 $7 美元，本機開發需常駐 Redis 或 Docker）。
  3. **過度工程化：** CODE TO KNOW 目前處於初期學術平台階段，日發信量遠未達 Redis 必要門檻。

### 3. Option C: PostgreSQL Simple Queue Table（簡易型資料庫佇列，無嚴格 Outbox）

- **架構原理：**
  於資料庫建立單純的 `EmailQueue` 資料表，業務程式碼以非同步呼叫單獨寫入該表，不與業務邏輯包在同一個資料庫交易中。
- **優點：** 實作稍微簡化，不綁定業務交易。
- **缺點：** 失去 Transactional Outbox 最關鍵的原子性保證（例如：註冊寫入成功但郵件入列發生網路異常，導致使用者成功建立帳號卻永遠收不到驗證信），本質上是殘缺的 Option A，工程價值不高。

### 4. Option D: Cloud Managed Queue (AWS SQS / Google Cloud Tasks)

- **架構原理：**
  將發信任務推送到雲端託管之佇列服務，透過 Webhook 喚醒或背景輪詢。
- **優點：** 完全雲端託管、無伺服器架構。
- **缺點：** 本地離線測試完全受阻（需依賴 LocalStack 模擬）；增加專案對特定雲端供應商的死鎖 (Vendor Lock-in)；違反目前 0 外聯與本機自給自足原則。

---

## 三、技術決策矩陣（Architecture Decision Matrix）

依據專案目標，設定 8 項評估維度（總權重 100%），採 1～5 分量化評分（5 分為最佳）：

| 評估維度 | 權重 | Option A<br/>PostgreSQL Outbox | Option B<br/>Redis + BullMQ | Option C<br/>PG Simple Queue | Option D<br/>Cloud SQS/Tasks | 權重評分依據與理由 |
|---|:---:|:---:|:---:|:---:|:---:|---|
| **Reliability**<br/>(系統可靠度) | **20%** | **4.5**<br/>(0.90) | **4.2**<br/>(0.84) | **3.5**<br/>(0.70) | **4.5**<br/>(0.90) | Option A 落盤於 ACID 資料表，當機重啟可 100% 復原且無雙寫中斷風險。 |
| **Data Consistency**<br/>(資料一致性) | **15%** | **5.0**<br/>(0.75) | **3.0**<br/>(0.45) | **3.2**<br/>(0.48) | **3.0**<br/>(0.45) | Option A 唯一具備業務寫入與郵件入列的強原子性交易保證。 |
| **Duplicate Prevention**<br/>(防重複發送能力) | **15%** | **4.5**<br/>(0.675) | **4.0**<br/>(0.60) | **3.5**<br/>(0.525) | **4.0**<br/>(0.60) | Option A 可直接於資料表建立 `idempotencyKey` 唯一索引阻絕重複。 |
| **Operational Simplicity**<br/>(維運簡易度) | **15%** | **4.8**<br/>(0.72) | **2.5**<br/>(0.375) | **4.5**<br/>(0.675) | **2.2**<br/>(0.33) | Option A 複用現有 PG17 與 Prisma 工具鏈，無新套件、無新伺服器進程。 |
| **Cost**<br/>(軟硬體與雲端成本) | **10%** | **5.0**<br/>(0.50) | **2.0**<br/>(0.20) | **5.0**<br/>(0.50) | **3.8**<br/>(0.38) | Option A 額外成本為 $0；Option B 需額外付費購買 Render Redis 實例 ($7/月+)。 |
| **Render Compatibility**<br/>(Render 部署相容性) | **10%** | **4.2**<br/>(0.42) | **2.5**<br/>(0.25) | **4.2**<br/>(0.42) | **2.0**<br/>(0.20) | Option A 僅依賴資料庫連線；但需注意 Render 休眠與 Worker 併入 Web 服務之排程。 |
| **Disaster Recovery**<br/>(災難復原能力) | **10%** | **4.8**<br/>(0.48) | **3.5**<br/>(0.35) | **4.2**<br/>(0.42) | **4.5**<br/>(0.45) | Option A 納入現有 PostgreSQL 備份與 PITR 還原流程，資料永久落盤。 |
| **Scalability**<br/>(吞吐擴展潛力) | **5%** | **3.5**<br/>(0.175) | **5.0**<br/>(0.25) | **3.5**<br/>(0.175) | **5.0**<br/>(0.25) | Option B 吞吐量天花板最高；但本系統日均預估發信量 < 1,000 封，擴展性權重調降。 |
| **加權總分 (100%)** | **100%** | **4.62** | **3.315** | **3.895** | **3.56** | **Option A 明顯領先** |

---

## 四、評分假設、未知項目與可變條件說明

### 1. 評分假設（Assumptions）
1. **業務吞吐量假設：** 初期階段平台主要為學生註冊驗證、忘記密碼、班級重要公告與考試通知，日發送量預估在數百至數千封範圍，未達萬級或秒級百萬廣播規模。
2. **本機離線優先假設：** 專案目前嚴格恪守離線開發與測試原則，任何引入外部網路連線或專案外依賴的技術（如 SQS、外部 Redis）均被視為高摩擦阻力。
3. **成本效益假設：** 作為教育科技平台，應以極簡、自給自足、高可靠為第一優先，杜絕不必要的雲端月租開銷。

### 2. 未知與待核對項目（Known Unknowns / Verify Required）
- ⚠️ `[VERIFY REQUIRED]` **Render 後端主機方案之休眠行為與部署選型：**  
  - 嚴格禁止依賴外部 Ping 做為背景任務保活手段。
  - **部署分流決策：**
    1. **Production Persistent Worker（生產推薦）：** 若具備預算，升級為 Render Starter Web Service ($7/月，常駐不休眠)，Worker 以 In-Process 常駐執行，保證秒級佇列輪詢與及時重試。
    2. **Zero-Budget Strategy（零預算約束）：** 若嚴格限制 $0 預算，不得採純背景輪詢，必須採用「Inline Dispatch 搭配 Durable Outbox Fallback」，由使用者請求當下即時觸發發信，Outbox 僅作為重試與日誌儲備。此模式下必須向專案負責人揭露其局限性：無人存取休眠期間，重試任務將產生不可預期的交付延遲。
- ⚠️ `[VERIFY REQUIRED]` **正式 SMTP / 寄件供應商之簽約時程與 Idempotency 支援：** 正式 API Key 與網域驗證需待專案負責人授權，且需查核特定供應商（如 Resend、AWS SES）之 `Idempotency-Key` 標頭規範，在 Stage B 實施前仍應維持 Mock/Disabled 隔離。

### 3. 評分可能改變之條件（Conditions That Could Alter Recommendation）
若未來出現以下任一情況，本決策應重新召開審查並調整架構：
1. **即時廣播需求暴增：** 平台規模擴張至全台數十所高中職聯考，瞬間需於 30 秒內推送超過 50,000 封推播郵件，PostgreSQL I/O 成為瓶頸時，應平滑升級為 **Option B (Redis + BullMQ)**。
2. **採用全面 Serverless 架構：** 若後端從 Express 容器化遷移至 AWS Lambda / Cloud Run 全無伺服器架構，則應評估 **Option D (Cloud Tasks / SQS)**。

---

## 五、架構決策結論（Final Architecture Decision）

### 推薦架構（Recommended Architecture）
> 🥇 **首選推薦：Option A — PostgreSQL Transactional Outbox Pattern**

- **入選理由：**
  1. 完美契合現有 Prisma + PostgreSQL 架構，開發與維護阻力最小。
  2. 達成業務與通知的強一致性，徹底解決「註冊成功卻收不到信」或「註冊失敗卻發出幽靈驗證信」的重大缺陷。
  3. 財務成本為 $0，零新增基礎設施負擔，且具備最優良的本地離線測試與 CI/CD 支援。

### 次選方案（Second Choice）
> 🥈 **次選：Option B — Redis + BullMQ**
- 作為長期高並發情境之平滑升級備案，保留為 Stage E/F 之架構擴展候選。

### 淘汰方案（Rejected Options）
- ❌ **Option C (PG Simple Queue)：** 放棄交易原子性卻無實質效益，屬於殘缺設計，予以淘汰。
- ❌ **Option D (Cloud SQS/Tasks)：** 破壞離線開發自給自足原則且增加 Vendor Lock-in，予以淘汰。
