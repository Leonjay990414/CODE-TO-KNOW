# CODE TO KNOW｜P10 Stage B 架構規格與技術決策準備總結報告
## P10 Stage B Architecture Specification & Decision Preparation Report

**文件識別：** `docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_SPECIFICATION_REPORT.md`  
**任務代號：** `NEXT-P10-EMAIL-STAGE-B-SPEC-04`  
**所屬 Phase：** P10 — 官方電子郵件與通知系統 (Email System)  
**所屬 Stage：** Stage B — Queue Persistence & Delivery Infrastructure  
**執行分支：** `develop`  
**HEAD Commit SHA：** `f617b00eea372fd7b2dd77cf05242016e4c79bba`  
**完成日期：** 2026-11-23  
**任務類型：** 唯讀架構研究、規格制定、決策矩陣評估與工程任務拆分  
**最終判定：** **PASS — ARCHITECTURE SPECIFICATION COMPLETE**

---

## 一、任務執行背景與目標回顧

Stage A 已正式驗收結案（`NEXT-P10-EMAIL-CORE-CLOSE-03`，PASS）。為確保後續正式授權啟動 Stage B 實作時，工程團隊不需重複進行架構調研、技術選型或邊界爭論，本任務對 CODE TO KNOW 既有真實架構、Express 伺服器、Prisma/PostgreSQL、Render 部署環境及資安邊界進行深度穿透查核，完成全套 Stage B 實施前架構藍圖。

**嚴格遵循 0 實作原則：**
- 0 行執行程式碼修改（Backend / Frontend 0 異動）。
- 0 資料庫變更（Prisma Schema 0 修改、0 Migration、0 寫入）。
- 0 套件安裝（無安裝 Redis、BullMQ 或其他 npm 套件）。
- 0 外部網路外聯（0 SMTP/Resend 實體連線、0 封真實郵件外發）。
- 0 Git 發布（0 Commit、0 Push、0 Merge、0 部署）。

---

## 二、現況真實架構查核發現（Current Architecture Findings）

1. **Email Core 整合就緒：** 統一門面 `EmailService`、XSS/URL 防護之 `email.templates`、離線安全之 `MockEmailProvider` 與 `DisabledEmailProvider` 已就緒。Stage B 僅需置換內部派發層，對外 API 完全不變。
2. **PostgreSQL 與 Prisma 具備交易能力：** 後端已採用 PostgreSQL 17 + Prisma 7.10.1 (`@prisma/adapter-pg`)，具備原生 `prisma.$transaction` 與 `FOR UPDATE SKIP LOCKED` 能力，此為實作 Transactional Outbox 的核心基石。
3. **Render 服務特性與背景任務可靠性：** 查核確認目前 Render 正式站為 Static Site (`code-to-know-web`)。未來後端部署至 Render Web Service 若採免費方案，在無外部流量 15 分鐘後會進入休眠。架構規格明確廢棄「定時外部 Ping 防休眠」之反模式，並提供兩種清晰可行的部署策略：(1) **生產持久化 Worker（推薦）**：採用 Render Starter ($7/月) 不休眠實例，確保背景輪詢與重試不受干擾；(2) **零預算備選（Free Tier）**：採用「即時同步派發 + 持久化 Outbox 容災降級」模式，確保無流量休眠時不產生遺失風險。

---

## 三、技術選型深度比較與決策矩陣（Architecture Decision Matrix）

依據 [P10_EMAIL_STAGE_B_ARCHITECTURE_DECISION_MATRIX.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_DECISION_MATRIX.md)，對 4 種候選架構進行 8 項加權量化評估（總權重 100%）：

| 候選方案 | 核心技術 | 加權評分 (滿分5分) | 結論與判定 |
|---|---|:---:|---|
| **Option A (推薦)** | **PostgreSQL Transactional Outbox** | **4.62** | 🥇 **首選推薦：** 業務與通知強原子性保證，複用現有 PG17，$0 額外費用，離線測試無縫相容。 |
| **Option B (次選)** | **Redis + BullMQ** | **3.32** | 🥈 **擴展備選：** 吞吐量最高但存在雙寫一致性問題且增加 Render Redis 月費 ($7/月+)，保留為未來 Stage E/F 萬級廣播時之升級方案。 |
| **Option C (淘汰)** | **PostgreSQL Simple Queue (無交易)** | **3.90** | ❌ **淘汰：** 失去 Outbox 交易原子性，存在業務成功但掉信的重大缺陷。 |
| **Option D (淘汰)** | **Cloud SQS / Cloud Tasks** | **3.56** | ❌ **淘汰：** 破壞本機離線開發自給自足原則，增加雲端死鎖 (Vendor Lock-in)。 |

---

## 四、資料模型提案與狀態機規格（Data Model & State Machine Proposal）

依據 [P10_EMAIL_STAGE_B_COMPLETE_ARCHITECTURE_SPECIFICATION.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_COMPLETE_ARCHITECTURE_SPECIFICATION.md)：
1. **資料模型提案（僅為規格，未修改 Prisma）：**
   - `EmailOutbox`：持久化發信佇列，含 `idempotencyKey` 唯一索引、`@@index([status, nextAttemptAt, priority])`、`@@index([status, lockedAt])` 租約鎖定索引。
   - `EmailAuditLog`：長期審計資料表，收件信箱強制經過 `maskEmail()` 脫敏儲存。
   - `EmailSuppression`：持久化退訂與反垃圾名單。
   - `DailyEmailQuota`：專用單表每日原子配額計數表，以 `date`（`Asia/Taipei` UTC+8）為 Primary Key，透過 O(1) PostgreSQL `ON CONFLICT DO UPDATE` 防止全表掃描。
2. **查詢與狀態機設計：**
   - 認領機制：明訂因 Prisma 7 限制，必須使用參數化 `prisma.$queryRaw` 執行 `SELECT ... FOR UPDATE SKIP LOCKED`。
   - 狀態包含：`PENDING`, `PROCESSING`, `ACCEPTED`, `RETRY_WAIT`, `FAILED`, `CANCELLED`, `SUPPRESSED`, `DEAD_LETTER`。
   - 明訂禁止轉換規則（如 `ACCEPTED` 絕不可重轉為 `PENDING`，防止重複發送）。
   - 外發語意明確界定為 **At-Least-Once**；要求外發請求強制附帶 HTTP `Idempotency-Key` 標頭至供應商（如 Resend）以防重複。
   - 支援租約逾時（5 分鐘無響應）自動判定 Worker 當機並安全復原至 `PENDING`。

---

## 五、資安威脅防護與隱私邊界（Security Assessment & Threat Model）

- **TM-01 佇列越權防禦：** 佇列僅供內部服務呼叫，不暴露任何公開 API。
- **TM-02 郵件炸彈防禦：** 整合 `rate-limiter.ts`，同一信箱 60 秒限請求 1 次，全域 1,000 封/日專用表原子計數熔斷，零全表掃描。
- **TM-03/04 憑證與 Token 零洩漏：** 嚴禁明文 Token 寫入資料庫或 Log（僅存 SHA-256 雜湊）；Log 格式器自動脫敏。
- **TM-05 個資最小化與清理：** `payloadJson` 僅存必要欄位，並規劃 7 天過期自動清理。
- **TM-06 惡意 XSS/CRLF 注入：** 延續 Stage A 已驗證之 `escapeHtml`、`sanitizeUrl`（阻絕 javascript:/data:）與 `sanitizeHeader`（剔除 CRLF）。

---

## 六、測試策略、平滑遷移與回滾機制（Testing, Migration & Rollback）

1. **四維測試矩陣：** 單元測試、PG17 整合測試（驗證 `SKIP LOCKED` 併發搶單無重複）、故障注入測試（斷線重連、429 退避）、安全性滲透測試。
2. **平滑遷移：** 僅新增資料表，不修改或刪除既有表，確保向前相容。
3. **特性旗標與回滾防護：** 透過 `ENABLE_PERSISTENT_EMAIL_QUEUE=true|false` 控制。若生產異常，切換為 `false` 即可瞬間回退至 Stage A 記憶體模式，且歷史 Outbox 資料表完整保留供排查。

---

## 七、Stage B 工程任務候選拆分（Implementation Breakdown）

依據 [P10_EMAIL_STAGE_B_IMPLEMENTATION_BREAKDOWN.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_IMPLEMENTATION_BREAKDOWN.md)，已拆分為 14 項可獨立驗收之工程任務：
- **B-01：** Architecture Formal Sign-off（架構正式簽核）
- **B-02：** Data Model & Schema Migration Design（模型與受控遷移，含 DailyEmailQuota 與複合索引）
- **B-03：** Persistent Outbox Core Service（參數化 Raw SQL SKIP LOCKED 核心服務）
- **B-04：** Transactional Enqueue Integration（業務交易原子整合，重構 auth.service.ts）
- **B-05：** Outbox Worker Daemon & Lifecycle（生產持久化輪詢 vs 零預算容災，捨棄 Ping 反模式）
- **B-06：** Exponential Backoff & Retry Logic（抖動退避重試）
- **B-07：** Idempotency Key & Deduplication（三層冪等與供應商標頭傳遞）
- **B-08：** Distributed Quota & Anti-Abuse（專用資料庫原子配額防護）
- **B-09：** Audit Log Persistence & Retention（長期審計與清理）
- **B-10：** Queue Observability & Health Metrics（健康檢查指標擴充）
- **B-11：** Security & Injection Protection Suite（威脅模型防護測試）
- **B-12：** End-to-End Integration Tests（全鏈路端到端整合測試）
- **B-13：** Deployment Readiness & Feature Flag（灰度開關與部署準備）
- **B-14：** Rollback & Disaster Recovery SOP（回滾演練與結案手冊）

---

## 八、產出文件清單（Documents Created）

| 序號 | 文件路徑 | 文件屬性與責任範圍 |
|---|---|---|
| 1 | [docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_DECISION_MATRIX.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_DECISION_MATRIX.md) | 現況查核表、4 種佇列架構深度比較、8 維度量化決策矩陣與推薦結論（已完成獨立審查修正）。 |
| 2 | [docs/quality/P10_EMAIL_STAGE_B_COMPLETE_ARCHITECTURE_SPECIFICATION.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_COMPLETE_ARCHITECTURE_SPECIFICATION.md) | 完整技術規格手冊：拓撲圖、生命週期、資料模型、狀態機、重試/三層冪等性、Worker 生命週期、資安與回滾（已完成獨立審查修正）。 |
| 3 | [docs/quality/P10_EMAIL_STAGE_B_IMPLEMENTATION_BREAKDOWN.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_IMPLEMENTATION_BREAKDOWN.md) | 任務依賴拓撲、B-01 至 B-14 候選任務之目標、範疇、預期產物與驗收標準（已完成獨立審查修正）。 |
| 4 | [docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_SPECIFICATION_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_SPECIFICATION_REPORT.md) | 本總結報告，涵蓋現況發現、決策建議、待核准清冊與合規聲明（已同步最新修訂）。 |
| 5 | [docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_REVISION_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_REVISION_REPORT.md) | 獨立審查缺失修正與規格一致性更新專用報告。 |

---

## 九、治理狀態與進度凍結確認（Governance Status & Frozen Progress）

- **Stage A 狀態：** `COMPLETED — PASS`
- **Stage B 狀態：** **`PLANNING DOCUMENTED — NOT STARTED`**（僅完成規格準備與審查修正，未開始實作）
- **法定專案進度基準：** **`49.166860% — LOCKED`**（嚴格維持不變，0 變更）
- **P10 官方進度：** 維持官方核定之 **`8.00%`**
- **Master Wave 狀態：** 維持 **`UNKNOWN`**
- **Candidate Wave 4 狀態：** 維持 **`NOT APPROVED`**
- **題組保護：** 104301～104305 五大術科實作題組與元件完全零異動。

---

## 十、Stage B 實作啟動之必要簽核清冊（Sign-off Checklist）

在正式啟動任何 Stage B 程式碼實作前，必須依序取得專案負責人對以下事項的簽核：
- [ ] **核准 Stage B 推薦架構：** 確認採納「PostgreSQL Transactional Outbox Pattern」。
- [ ] **確認 Render 方案策略：** 確認後端 Web Service 是否升級 Starter 方案 ($7/月) 或採零預算即時派發搭配 Outbox 容災模式。
- [ ] **確認受控環境下之 Migration 授權：** 於 B-02 任務排程執行 Prisma Schema 擴充與本機遷移。
- [ ] **確認正式郵件供應商選型：** 確認 Resend 為第一優先候選商，待 P19 網域託管時採購金鑰。
- [ ] **排定正式實作批次：** 待 Candidate Wave 4 正式排程核准後，按 B-01～B-14 依序推進。

---

## 十一、最終判定

# 🏆 **PASS — ARCHITECTURE SPECIFICATION COMPLETE**
**（架構規格制定完成，技術決策完備，Stage B 維持未啟動狀態，就地停止等待授權）**
