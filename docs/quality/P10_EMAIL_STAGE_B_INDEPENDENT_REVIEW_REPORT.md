# CODE TO KNOW｜P10 Stage B 獨立架構審查與正式決策準備報告
## P10 Stage B Architecture Independent Review & Decision Preparation Report

**文件識別：** `docs/quality/P10_EMAIL_STAGE_B_INDEPENDENT_REVIEW_REPORT.md`  
**任務代號：** `NEXT-P10-EMAIL-STAGE-B-INDEPENDENT-REVIEW-05`  
**所屬 Phase：** P10 — 官方電子郵件與通知系統 (Email System)  
**所屬 Stage：** Stage B — Queue Persistence & Delivery Infrastructure  
**前置任務：**
- `NEXT-P10-EMAIL-CORE-01` (Stage A Implementation — PASS)
- `NEXT-P10-EMAIL-CORE-VERIFY-02` (Stage A Verification — PASS)
- `NEXT-P10-EMAIL-CORE-CLOSE-03` (Stage A Formal Closure — PASS)
- `NEXT-P10-EMAIL-STAGE-B-SPEC-04` (Stage B Architecture Specification — COMPLETE)

**審查基準分支：** `develop` (HEAD: `f617b00eea372fd7b2dd77cf05242016e4c79bba`)  
**審查日期：** 2026-11-23  
**審查性質：** 獨立第三方架構審查、技術邊界穿透檢驗與決策準備（**0 程式碼變更、0 資料庫連線、0 實作**）  
**審查最終判定：** **`READY WITH CONDITIONS`**（具備進入 B-01 簽核條件，但須滿足前置修正限制）

---

## 一、審查範圍與實際查核依據

本審查不盲從既有規格文件結論，而是深入專案實體程式碼、資料庫配置、部署環境及四份已產出之 Stage B 規格文件進行嚴格交叉比對：

### 1. 審查標的文件（Specification Artifacts）
1. `docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_DECISION_MATRIX.md`
2. `docs/quality/P10_EMAIL_STAGE_B_COMPLETE_ARCHITECTURE_SPECIFICATION.md`
3. `docs/quality/P10_EMAIL_STAGE_B_IMPLEMENTATION_BREAKDOWN.md`
4. `docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_SPECIFICATION_REPORT.md`

### 2. 實體代碼與配置基準（Codebase & Config Baseline）
1. **Email Core：** `backend/src/services/email.service.ts`、`email.provider.ts`、`emailQueueService.ts`、`email.templates.ts`。
2. **業務呼叫端：** `backend/src/modules/auth/auth.service.ts`（註冊與密碼重設實際呼叫路徑）。
3. **資料庫與 ORM：** `backend/prisma/schema.prisma`、`backend/src/config/database.ts`（Prisma 7.10.1 + `@prisma/adapter-pg` + `pg.Pool` 連線池配置）。
4. **伺服器生命週期：** `backend/src/server.ts`（`SIGTERM` / `SIGINT` 優雅關閉處理）、`backend/src/app.ts`（Express 中介軟體與 `/api/health` 端點）。
5. **部署設定與歷史紀錄：** `docs/quality/RECOVERY_GITHUB_RENDER_SYNC_REPORT.md`（Render Production 靜態站現況）。

---

## 二、必須完成的五大維度獨立審查

### Review 01 — 架構決策合理性（Architecture Rationality）
**【審查結論：`PASS WITH CONDITIONS`】**

1. **PostgreSQL Transactional Outbox 選型評估：**
   - **優點核實：** 專案已重度依賴 PostgreSQL 17，資料庫基礎設施現成且成熟。將發信請求與業務資料操作綁定於同一個資料庫交易（ACID），能從根源杜絕「使用者註冊成功卻未發送驗證信」或「註冊出錯卻外發幽靈驗證信」的一致性斷裂。
   - **Prisma 原生能力限制（關鍵發現）：** Prisma Client 7.10.1 至今仍**無高階 API** 直接支援 `SELECT ... FOR UPDATE SKIP LOCKED`。這意味著在實作 `EmailOutboxService.claimBatch()` 時，**必須使用 `prisma.$queryRaw` 或直接調用底層 `pg.Pool` 執行原生 SQL**。規格文件中雖提及該語法，但未明確指出 Prisma 高階查詢 API 的限制，需在實作 B-03 時明確規範 Raw SQL 封裝防護。
   - **連線池爭用評估：** `backend/src/config/database.ts` 中 `pg.Pool` 預設連線數為 10。Worker 每隔 3～5 秒輪詢一次資料庫，單次查詢耗時約 2～5ms，對連線池的佔用率 < 0.2%，在當前流量下不會對 HTTP API 造成連線飢餓。
2. **決策矩陣權重與評分覆核：**
   - 決策矩陣設定 8 項指標（加權總分 100%）。Option A (4.62) 大幅領先 Option B (3.315)。
   - **權重複核意見：** 權重分配（可靠度 20%、一致性 15%、防重複 15%、維運簡潔度 15%、成本 10%）符合教育科技平台初期自給自足、低維運摩擦之目標。雖然「維運簡潔度」與「成本」在某種程度上對外部依賴有同向懲罰，但即便將兩者權重各降 5% 轉移至「擴展性」，Option A 依然以超過 4.3 分穩居首位。
3. **Redis 必要性排除：**
   - 當前平台每日預估發信量 < 1,000 封。引入 Redis + BullMQ 每月將增加至少 $7 美元（Render Managed Redis）主機開銷，並增加本機離線測試的環境門檻（需啟動 Redis 容器），確屬過度設計。維持排除 Redis 之決策正確無誤。

---

### Review 02 — Email Delivery Reliability（可靠度與語意邊界）
**【審查結論：`PASS WITH CONDITIONS`】**

1. **交付語意真確性（Accepted vs Delivered）：**
   - 審查確認原規格嚴格禁止回傳 `DELIVERED`，將終態定為 `ACCEPTED`、`FAILED`、`DEAD_LETTER`。
   - **深度發現：** 第三方發信商（如 Resend / AWS SES）的 REST API 回傳 HTTP 200/202 僅代表「供應商閘道已受理並排入其內部傳輸佇列」，收件者郵件伺服器是否拒收（Hard/Soft Bounce）或丟入垃圾匣，無法從即時 API 回應得知。規格應明確標註：**若要獲取最終投遞結果或退信狀態，必須於未來 Stage E 規劃 Webhook 機制，不可在 Stage B 承諾超出 API 能力之狀態**。
2. **冪等性邊界（Idempotency Boundary Analysis）：**
   - 規格提出之 `idempotencyKey`（格式：`eventType:recipient:hash(payload)`）能**有效防護**：
     - 前端使用者快速連擊或表單重複送出。
     - 網路超時導致客戶端重發請求時的重放入列。
     - 多個並發 Worker 競爭同一任務時的重複認領。
   - ⚠️ **`idempotencyKey` 無法防護的邊界（關鍵缺陷揭露）：**
     - **情境：** Worker 呼叫第三方 Provider 成功，Provider 已將信件寄出，但在 Worker 接收 HTTP 200 響應前，伺服器突然重啟、網路中斷，或在執行 `UPDATE "EmailOutbox" SET status = 'ACCEPTED'` 前崩潰。
     - **結果：** 任務狀態仍為 `PROCESSING`，5 分鐘後租約過期重置為 `PENDING`，第二個 Worker 接管後將會**再次向 Provider 發送同一封郵件**！
     - **防護修正條件：** 規格必須強制要求：**Provider Adapter 在呼叫外部 API 時，必須將 Outbox 的 `idempotencyKey` 作為 HTTP Header（例如 Resend 之 `Idempotency-Key` 標頭）透傳至傳輸商**，由傳輸商閘道端防範重複寄送！
3. **重試與退避參數合理性：**
   - 最大嘗試 3 次、基礎延遲 5 秒、指數退避上限 300 秒（帶 Full Jitter），參數設定穩健。
   - 錯誤分類將 4xx 格式錯誤與硬退信列為「不可重試」，429 與 5xx 列為「可重試」，符合 RFC 與 API 標準實踐。

---

### Review 03 — Worker 與 Render 部署風險（Worker & Render Risks）
**【審查結論：`NEEDS REVISION`】**

本維度為本次審查最重大之技術修正點：

1. **重新評估「定時 Ping 保活機制」（重大反模式修正）：**
   - **原規格瑕疵：** 原規格在第八節提出「透過前端或外部健康檢查定期 Ping `/api/health` 防止 Render 休眠」。
   - **獨立審查判定：** **嚴厲否定此作法**。
     1. 把「外部定時 Ping」當成維持後台核心業務運行的基礎保障，是極度脆弱的架構反模式。
     2. 外部 Ping 服務（如 UptimeRobot、Cron-job）本身具備不可控的故障率與網路延遲，且 Render 平台持續強化對偽裝流量與非真實存取之檢測機制，定時 Ping 隨時可能失效。
     3. 若依賴 Ping，當網站無外部流量進入休眠後，學生註冊驗證信或忘記密碼信將被卡在資料庫中長達 15 分鐘甚至數小時，直到下一筆 HTTP 請求喚醒服務，將造成嚴重的產品體驗與客訴危機。
2. **真實部署選項與成本核定：**
   - 審查確認：**不得假設免費方案適合正式持續執行背景發信任務**。
   - **生產環境架構方案分流：**
     - **【方案 A：生產推薦標準】Render Starter Web Service ($7/月，不休眠)：**
       - 若專案具備每月 $7 美元營運預算，將 Express Web 服務升級為 Starter 方案（永久常駐、不休眠）。Worker 直接以 In-Process 方式運行於 Web 服務內部，生命週期與 Web 服務綁定，兼具低複雜度與絕對可靠性。
     - **【方案 B：零預算嚴格限制對策】Inline Fallback 模式（若必須維持 $0 免費方案）：**
       - 若專案負責人明確裁定**預算為 $0、嚴禁產生任何月租費用**，則架構**不得採用「純非同步背景輪詢」**！
       - 必須改採 **「交易式寫入 Outbox ＋ 即時同步發送（Inline Dispatch with Durable Outbox Fallback）」**：
         - 業務交易完成後，API 執行緒立即嘗試呼叫 Provider 發送信件。
         - 若發送成功，直接在該請求內標記 Outbox 為 `ACCEPTED`。
         - 若發送超時或失敗，才將狀態留為 `RETRY_WAIT`，等待下次服務處於活躍狀態時由背景輪詢補發。
         - **此修正能確保在免費休眠環境下，由使用者操作直接觸發發信，不依賴背景常駐輪詢！**

---

### Review 04 — 資料庫模型與資安邊界（Database & Security）
**【審查結論：`PASS WITH CONDITIONS`】**

1. **資料模型欄位合理性檢視：**
   - `EmailOutbox` 欄位設計完備。
   - ⚠️ **索引效能優化修正（修正事項）：**
     - 原規格提案之索引包含 `@@index([lockedAt])`。在實際運作中，99% 的資料列 `lockedAt` 皆為 `NULL`，僅有處理中的任務具有時間戳記。對其建立單一索引選擇性極差。
     - **修正建議：** 應改為複合索引 `@@index([status, lockedAt])`，以便復原程序能以 `WHERE status = 'PROCESSING' AND lockedAt < $cutoff` 進行快速範圍掃描。
2. **分散式 Quota 查詢效能隱患：**
   - 原規格提出透過 `SELECT COUNT(1) FROM "EmailAuditLog" WHERE createdAt >= CURRENT_DATE` 核算當日配額。
   - **潛在效能破口：** 隨著系統營運數月，`EmailAuditLog` 資料量將達數萬至數十萬筆。每次使用者發信入列都對該表執行一次大範圍 COUNT，將造成資料庫磁碟 I/O 暴增並拖慢註冊 API。
   - **修正建議：** 規劃專用計數實體（例如 `DailyEmailQuota` 資料表），以 `(date, sentCount)` 單列儲存，透過 `UPDATE ... SET sentCount = sentCount + 1 WHERE date = CURRENT_DATE AND sentCount < 1000` 實現 O(1) 原子計數，徹底避免掃描大表。
3. **個資脫敏與 PII 清理：**
   - 規格明訂 `payloadJson` 不存密碼與 Raw Token，信件成功後 7 天清理 Payload，信箱全面透過 `maskEmail()` 脫敏後存入 AuditLog，資安防護嚴密，合規無虞。

---

### Review 05 — 14 項工程任務拆分審查（Task Breakdown）
**【審查結論：`PASS WITH CONDITIONS`】**

對 `B-01` 至 `B-14` 進行結構性審查：

1. **漏項審查（關鍵業務串接缺漏補齊）：**
   - **重大發現：** 查核 `backend/src/modules/auth/auth.service.ts` 原始碼發現，現有的 `register()` 與 `forgotPassword()` 函式內部，`prisma.user.create()` 與 `emailService.sendVerificationEmail()` 是**各自獨立的語句，並未包在 `prisma.$transaction` 內**！
   - 原規格在 B-04 僅簡述「交易型入列業務接軌」，未明確指出必須**重構 `auth.service.ts` 之呼叫語法**。
   - **修正要求：** Task `B-04` 必須明確將「重構 `auth.service.ts` 使其使用 `prisma.$transaction(async (tx) => ...)` 並將 `tx` 傳遞給 `emailService`」列為核心驗收指標。
2. **任務合併與簡化建議：**
   - `B-06` (Exponential Backoff) 與 `B-07` (Idempotency Key) 兩者皆為 Outbox Core 引擎的內部邏輯，過度拆分為獨立任務會增加 Context 切換成本與測試夾具重複建構。
   - **建議：** 可將 `B-06` 與 `B-07` 合併至 `B-03` / `B-05` 一併交付，或維持子任務形式但在同一實施批次執行。
3. **任務依賴順序合理性：**
   - `B-01` (簽核) $\rightarrow$ `B-02` (模型) $\rightarrow$ `B-03` (核心) $\rightarrow$ `B-04` (業務交易) 依賴拓撲清晰，無循環相依問題。

---

## 三、技術風險與問題清單（Findings Matrix）

| 編號 | 審查項目 | 風險與問題描述 | 嚴重等級 | 審查結論 | 處置要求 |
|:---:|---|---|:---:|:---:|---|
| **F-01** | **Worker 部署** | 原規格提出以外部定時 Ping 保活 Render 免費服務，此為高風險反模式，在無人存取時發信將嚴重延遲。 | **HIGH** | `NEEDS REVISION` | **必須修正規格：** 明確宣告免費方案不保證持續執行；正式環境要求 Render Starter ($7/月) 或改採 Inline Fallback 模式。 |
| **F-02** | **業務交易接軌** | `auth.service.ts` 既有實作未使用 `prisma.$transaction`，若不重構業務層，Outbox 將退化為非交易型隊列。 | **HIGH** | `PASS WITH CONDITIONS` | **必須列入 B-04 驗收：** 重構 `auth.service.ts`，確保業務更新與 Outbox 寫入於同一 DB 交易執行。 |
| **F-03** | **重試重複發送** | Worker 在 Provider 派發成功後、更新 DB 前當機，租約重置後會導致二次寄送。 | **MEDIUM** | `PASS WITH CONDITIONS` | **必須強化規格：** 要求 Provider Adapter 將 Outbox `idempotencyKey` 作為 HTTP Header 透傳給 Resend/SES。 |
| **F-04** | **Prisma 語法限制** | Prisma 7.10.1 無高階 `SKIP LOCKED` API，必須撰寫 `prisma.$queryRaw`。 | **MEDIUM** | `PASS WITH CONDITIONS` | **納入實作準則：** B-03 必須使用經過嚴格型別校驗之 Raw SQL，並在測試中涵蓋並發驗證。 |
| **F-05** | **Quota 查詢效能** | 採用 `SELECT COUNT(1) FROM "EmailAuditLog"` 隨時間推移將造成嚴重掃表延遲。 | **LOW** | `PASS WITH CONDITIONS` | **優化設計：** 建議改用專用單列日計數表 `DailyEmailQuota` 或原子更新機制。 |
| **F-06** | **索引設計精確度** | `EmailOutbox` 之 `lockedAt` 單一索引無效，因絕大多數值為 NULL。 | **LOW** | `PASS WITH CONDITIONS` | **調整 Schema 提案：** 改為複合索引 `@@index([status, lockedAt])`。 |

---

## 四、必須修正事項清單（Mandatory Pre-implementation Conditions）

在正式啟動 `B-01` 架構簽核前，必須於會議紀錄或規格增補中確立以下五項共識：

1. **【修正 1：廢除定時 Ping 保活假設】**  
   刪除「以定時 Ping 防止 Render 休眠作為背景佇列保障」之不切實際方案。明訂生產環境需配置為不休眠實例（Render Starter），或在 $0 預算下實施「Inline Dispatch with Durable Fallback」。
2. **【修正 2：確立業務層交易重構範疇】**  
   在 Task B-04 明確規範：必須重構 `auth.service.ts` 內 `register()` 與 `forgotPassword()`，使用 `prisma.$transaction` 達成真原子性。
3. **【修正 3：透傳 Idempotency Key 至供應商】**  
   Provider Adapter 必須支援傳入 `idempotencyKey` 並映射至傳輸商之 API 標頭（如 Resend `Idempotency-Key`），防範 Worker 當機重發之重送風險。
4. **【修正 4：優化租約索引與配額計數】**  
   將 Outbox 索引修正為 `@@index([status, lockedAt])`；配額改採專用計數列避免掃描龐大審計表。
5. **【修正 5：明定 Raw SQL 封裝規範】**  
   確認 B-03 實作以 `prisma.$queryRaw` 封裝 `SELECT ... FOR UPDATE SKIP LOCKED`，並具備完整之 SQL Injection 防護與單元測試。

---

## 五、可延後審查與實作事項（Postponable Items to Stage C/E）

以下項目在 Stage B 核心佇列驗證完成前，不阻礙架構簽核，可安全延後：
1. **正式網域 DNS SPF/DKIM 配置：** 屬 P19 正式上線與 Stage E 範疇，Stage B 維持 Mock/Disabled 驗證。
2. **Webhook 退信接收處理器（Bounce Handler）：** 屬 Stage E 實體傳輸商對接範疇，Stage B 僅需預留狀態機 `FAILED` 介面。
3. **管理後台視覺化發信儀表板：** 屬 P16 Admin 後台整合範疇，Stage B 僅需提供 `/api/health` 基礎指標。
4. **BullMQ / Redis 擴展重構：** 待未來日發信量達數萬封時再行重啟評估。

---

## 六、架構決策最終建議（Architecture Recommendation）

本獨立審查全面確認：  
**「PostgreSQL Transactional Outbox Pattern」在架構哲學、一致性保證、技術堆疊適配性與成本效益上，均為 CODE TO KNOW 現階段最優秀之解法。**

其核心優勢無可取代：
- 完美契合已通過嚴格驗證之 PG17 + Prisma 7 環境。
- 達成 $0 額外基礎設施月租，杜絕過度工程化。
- 100% 支援本機離線閉環測試，符合專案各項嚴格開發規範。

只要在實施前落實上述「五項必須修正事項」（特別是排除 Ping 保活反模式與確立業務交易重構），本架構具備極高的工程成熟度與落地可靠性。

---

## 七、治理狀態與環境安全確認

- **Stage A 狀態：** `COMPLETED — PASS`
- **Stage B 狀態：** **`PLANNING DOCUMENTED — NOT STARTED`**
- **B-01 簽核狀態：** 尚未正式核准（等待專案負責人審閱本審查報告）
- **B-02 資料庫設計：** 尚未開始
- **P10 官方進度：** 嚴格維持官方核定之 **`8.00%`**
- **法定專案進度基準：** 嚴格鎖定於 **`49.166860% — LOCKED`**（0 變更）
- **Master Wave / Candidate Wave 4 狀態：** 維持 **`UNKNOWN`** / **`NOT APPROVED`**
- **操作安全確認：**
  - 0 行執行代碼修改。
  - 0 資料庫連線或寫入操作。
  - 0 Prisma Schema 修改或 Migration 生成。
  - 0 封真實郵件外發。
  - 0 Git Commit / Push / Merge / Deploy。
  - 五大官方術科題組 104301～104305 完整無缺，0 異動。

---

## 八、最終審查判定

# 📋 **READY WITH CONDITIONS**
**（架構規格具備高度可行性，技術選型正確；惟必須將「廢除定時 Ping 假設、確立業務交易重構、透傳 Idempotency Key 至供應商」列為進入 B-01 簽核與實作之前置條件）**
