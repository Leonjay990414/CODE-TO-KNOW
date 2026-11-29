# CODE TO KNOW｜P10 Stage B 實作準備度與授權邊界評估手冊
## P10 Stage B Implementation Readiness & Authorization Boundary Review

**文件識別：** `docs/quality/P10_EMAIL_STAGE_B_IMPLEMENTATION_READINESS_BOUNDARY_REVIEW.md`  
**任務代號：** `NEXT-P10-EMAIL-STAGE-B-IMPLEMENTATION-READINESS-BOUNDARY-REVIEW-10`  
**所屬專案：** 碼上學 (CODE TO KNOW) AI 智慧學習與教育科技平台  
**所屬 Phase：** P10 — 官方電子郵件與通知系統 (Email System)  
**所屬 Stage：** Stage B — Queue Persistence & Delivery Infrastructure  
**專案當前分支：** `develop`  
**HEAD Commit SHA：** `f617b00eea372fd7b2dd77cf05242016e4c79bba`  
**評估日期：** 2026-11-23  
**任務性質：** 實作前置依賴穿透盤點、外部服務與帳號需求分析、授權邊界查核（READ-ONLY & DOCUMENTATION ONLY：0 Runtime Code Modification、0 Schema Migration、0 Database Operations、0 Git Publish）  
**當前治理狀態：**  
- **Stage A 狀態：** `COMPLETED — PASS`（Email Core Service 獨立驗收完成）  
- **Stage B 狀態：** `PLANNING DOCUMENTED — NOT STARTED`（架構資料完備，實作尚未啟動）  
- **B-01 架構簽核：** `UNDECIDED — AWAITING LEAD DECISION`（尚未簽核批准）  
- **B-02 模型實施：** `NOT STARTED`（尚未授權執行）  
- **法定專案進度：** `49.166860% — LOCKED`（嚴格維持凍結）  
- **P10 官方進度：** `8.00%`（維持不變）  

---

## 1. Executive Summary（執行摘要）

P10 Stage B（Queue Persistence & Delivery Infrastructure）已依序完成了「架構研究」、「獨立審查」、「架構修訂」、「一致性門禁」、「簽核決策包」以及「技術宣稱稽核」等 6 輪嚴密的前置技術準備。

本手冊作為正式實作前的最後一輪「**實作準備度與授權邊界評估（Implementation Readiness & Authorization Boundary Review）**」。其目的不是重複進行架構論證，亦非批准架構，而是精確盤點：**未來一旦獲得專案負責人授權啟動實作時，各項任務真正需要的先決條件、外部依賴、帳號設定、測試環境支援與嚴格的防禦邊界**。

### 準備度評級標準（Readiness Classification Policy）
本手冊嚴格禁止使用「90% Ready」等無定義之主觀百分比，所有前置條件與任務均歸類為以下 5 種具體狀態之一：
- **`READY`（已就緒）：** 已具備充分技術與環境證據，可隨時依序執行。
- **`READY WITH CONDITIONS`（具條件就緒）：** 設計與技術方案已完備，但需等待其直接前置依賴任務完成後方可啟動。
- **`BLOCKED`（受阻／未授權）：** 缺少必要之前置決策、外部資源或未取得授權令，當前嚴禁啟動。
- **`UNDECIDED`（待決策）：** 屬於專案負責人專有裁決權限事項，尚未形成正式指令。
- **`NOT APPLICABLE`（不適用）：** 在目前階段無須配置或評估。

---

## 2. Environment Snapshot（執行環境現況查核）

本評估於 `develop` 分支進行了純讀取環境檢測，現況數據如下：

- **Git 分支與提交：** 分支 `develop`，HEAD Commit `f617b00eea372fd7b2dd77cf05242016e4c79bba`。
- **Stage B 品質文檔庫存：** 10 份專用架構、審查與稽核文件全數存在於 `docs/quality/`，文檔準備度 100%。
- **Stage A 核心執行碼現況：**
  - `backend/src/services/email.service.ts` (19.4 KB)：統一入口門面，封裝 Mock/Disabled/Console Provider。
  - `backend/src/services/email.templates.ts` (16.2 KB)：6 款響應式模板，具備 HTML/URL/Header 跳脫防護。
  - `backend/src/services/emailQueueService.ts` (10.1 KB)：記憶體佇列實作，具備重試、退避、退訂攔截。
  - `backend/src/modules/auth/auth.service.ts` (17.1 KB)：已整合呼叫 `EmailService` 進行註冊與重設密碼發信。
- **Prisma 資料模型現況：** `backend/prisma/schema.prisma` 現有 36 個模型，**完全不包含**任何 Stage B 規劃之 Outbox/Audit/Suppression/Quota 資料表（維持 0 修改）。
- **資料庫連接池設定：** `backend/src/config/database.ts` 使用 `@prisma/adapter-pg`，連線池上限設定為 `max: 10`。
- **測試基礎設施：** 既有 4 組 Email 專用測試檔案（`email-mock-transport.test.ts`、`email-queue.test.ts`、`email-service.test.ts`、`email-templates.test.ts`）全數就緒。
- **部署配置現況：** 目前 Render 正式環境僅存在靜態前端網站 (`code-to-know-web`)，後端 Web Service 尚未建立，根目錄無 `render.yaml`。

---

## 3. B-01 Architecture Sign-off Readiness（架構簽核決策準備度）

評估專案負責人進行 B-01 簽核時，各項決策資訊的完備程度：

| 決策項目 (Decision) | 當前狀態 (Current Status) | 決策依據文件 (Evidence) | 尚缺之資訊 (Missing Info) | 專案負責人必要行動 (Owner Action) |
|---|:---:|---|---|---|
| **1. Transactional Outbox 選型** | `UNDECIDED` | `DECISION_MATRIX.md` (評分 4.62) | 無，技術資料完備 | 正式裁定批准採納 Option A |
| **2. Worker 託管部署策略** | `UNDECIDED` | `DECISION_PACKAGE.md` §5 | 專案預算上限 | 裁定採「Starter $7/月 持久化」或「Free 零預算容災」 |
| **3. 零預算延遲限制接受度** | `UNDECIDED` | `SPECIFICATION.md` §8.3 | 業務端對延遲之容忍度 | 若採零預算，確認接受休眠期分鐘級延遲 |
| **4. 付費託管預算確認** | `UNDECIDED` | `DECISION_PACKAGE.md` §5 | 信用卡／支付授權 | 若採持久化，核准 Render Starter 預算 |
| **5. 郵件發送商 (Provider) 選型** | `UNDECIDED` | `SPECIFICATION.md` §11 | 專案採購偏好 | 確認以 Resend 為正式生產第一優先商 |
| **6. 供應商冪等標頭支援確認** | `UNDECIDED` | `DECISION_PACKAGE.md` §7.2 | 官方 API 最新規格 | 確認外發傳遞 `Idempotency-Key` 政策 |
| **7. 重試與死信政策** | `UNDECIDED` | `BREAKDOWN.md` B-06 | 無，技術規格完備 | 確認 3 次 Full Jitter 退避後轉入死信 |
| **8. 每日發信配額政策** | `UNDECIDED` | `SPECIFICATION.md` §10 | 預期初期註冊量 | 確認台灣時區 1,000 封/日作為安全熔斷線 |
| **9. 資安防禦機制** | `UNDECIDED` | `DECISION_PACKAGE.md` §8 | 無，TM-01～07 完備 | 核准參數化 Raw SQL、信箱脫敏防護機制 |
| **10. 監控度量指標閾值** | `UNDECIDED` | `BREAKDOWN.md` B-10 | 運維通知通道 | 確認佇列積壓 >100 封觸發 `degraded` 狀態 |
| **11. 回滾預案與特性旗標** | `UNDECIDED` | `SPECIFICATION.md` §14 | 無，SOP 完備 | 核准 `ENABLE_PERSISTENT_EMAIL_QUEUE` 開關機制 |
| **12. 四表 Schema 提案核准** | `UNDECIDED` | `SPECIFICATION.md` §5 | 本機遷移驗證結果 | 核准新增 Outbox、Quota、Audit、Suppression |
| **13. B-02～B-14 實施順序** | `UNDECIDED` | `IMPLEMENTATION_BREAKDOWN.md` | Candidate Wave 4 排程 | 核准工程實施依賴路徑 |
| **14. 實作授權令發布** | `BLOCKED` | 待上述 1～13 審查確認 | 負責人正式指令 | 正式簽署 B-01 簽核令以解鎖 B-02 |

**評估結論：** B-01 所需之技術論證、成本預估、風險揭露已 100% 準備就緒。目前處於**等待專案負責人審閱與裁決（Awaiting Decision）**狀態。

---

## 4. B-02 Schema Readiness（資料模型遷移實施準備度）

在 B-01 獲得核准後，B-02（資料模型與受控遷移設計）之準備狀況如下：

- **模型定義完備性：**
  - `EmailOutbox`：主鍵 UUID、唯一冪等鍵 `idempotencyKey`、狀態 Enum（8 種）、重試欄位、`lockedAt`/`lockedBy` 租約欄位、優先級。
  - `DailyEmailQuota`：主鍵 `date`（`Asia/Taipei` YYYY-MM-DD）、`sentCount`、`limit`、`updatedAt`。
  - `EmailAuditLog`：主鍵 UUID、脫敏收件者 `recipientMasked`、外發狀態、關聯外鍵。
  - `EmailSuppression`：主鍵 UUID、正規化信箱唯一索引、原因、建立時間。
- **索引策略（Indexing Strategy）：**
  - 佇列待發索引：`@@index([status, nextAttemptAt, priority])`。
  - 租約逾時巡檢索引：`@@index([status, lockedAt])`。
  - 原生部分索引優化建議：已準備 Migration SQL 原生腳本（`WHERE "status" = 'PROCESSING'`）。
- **既有資料相容性與保護（Zero Impact on Existing Data）：**
  - 僅新增 4 張獨立資料表，**完全不修改、不刪除現有 36 個模型**（特別是 104301～104305 題庫、使用者、班級資料表）。
  - 無向後相容破壞（Zero Backward Incompatibility），舊後端版本可並存運行。
- **遷移前置防禦要求：**
  - 嚴格限制僅於本地 PostgreSQL 17 執行 `prisma migrate dev` 驗證。
  - 嚴禁連線雲端生產資料庫執行 Migration。
  - 需驗證 `prisma generate` 產生型別正確無誤。

**評估結論：** **`READY WITH CONDITIONS`**（條件：需先取得 B-01 正式簽核授權）。

---

## 5. Runtime Implementation Dependencies（B-03～B-14 實作依賴矩陣）

| 任務 ID | 任務名稱 | 直接前置依賴 | 必要輸入條件 (Required Inputs) | 產出標準與驗收出口 (Exit Criteria) | 阻塞條件 (Blocking Conditions) | 準備度 (Readiness) |
|---|---|---|---|---|---|:---:|
| **B-03** | Persistent Outbox Core | B-02 | Prisma Client 型別、參數化 SQL 規範 | 實作 `claimBatch` (SKIP LOCKED)、狀態轉移，單元測試通過 | B-02 未完成 | `READY WITH CONDITIONS` |
| **B-04** | Transactional Enqueue | B-03 | `auth.service.ts` 原始碼 | 註冊與忘記密碼交易包裝完成，回滾測試通過 | B-03 未完成 | `READY WITH CONDITIONS` |
| **B-05** | Worker Daemon & Lifecycle | B-03 | 部署策略決策 (Starter vs Free) | 輪詢機制、租約巡檢、`SIGTERM` 優雅關閉實裝 | B-03 未完成、託管未裁決 | `READY WITH CONDITIONS` |
| **B-06** | Exponential Backoff & Retry | B-05 | 錯誤分類策略、退避參數 | Full Jitter 抖動退避實裝，3 次失敗轉死信測試通過 | B-05 未完成 | `READY WITH CONDITIONS` |
| **B-07** | Idempotency & Deduplication | B-04 | 冪等鍵演算法規格 | 應用層唯一鍵防重、Provider 標頭傳遞模組完成 | B-04 未完成 | `READY WITH CONDITIONS` |
| **B-08** | Distributed Quota Service | B-02, B-03 | 台灣時區日期標準 | 專用單表原子 Upsert 實裝，1,000 封熔斷測試通過 | B-02, B-03 未完成 | `READY WITH CONDITIONS` |
| **B-09** | Audit Log & Retention | B-05 | 信箱脫敏規範 (`maskEmail`) | 審計異步寫入、7 天過期清理維護腳本完成 | B-05 未完成 | `READY WITH CONDITIONS` |
| **B-10** | Queue Observability | B-05 | `/api/health` 既有端點 | 擴充佇列深度、最舊任務、死信指標，健康檢查通過 | B-05 未完成 | `READY WITH CONDITIONS` |
| **B-11** | Security Hardening Suite | B-04, B-07 | TM-01～TM-07 威脅模型 | SQL 注入、XSS、CRLF 滲透測試全數防禦通過 | B-04, B-07 未完成 | `READY WITH CONDITIONS` |
| **B-12** | End-to-End Integration Tests | B-01～B-11 | 本地 PG17 測試環境 | 模擬 100 筆併發搶單、當機中斷全鏈路測試通過 | B-01～B-11 未完成 | `READY WITH CONDITIONS` |
| **B-13** | Deployment Readiness & Flag | B-12 | `env.ts` 環境變數架構 | 實裝 `ENABLE_PERSISTENT_EMAIL_QUEUE`，雙軌切換通過 | B-12 未完成 | `READY WITH CONDITIONS` |
| **B-14** | Rollback & Disaster Recovery | B-13 | 災難復原手冊草案 | 模擬生產回滾演練通過，出具結案驗收報告 | B-13 未完成 | `READY WITH CONDITIONS` |

---

## 6. External Services & Account Requirements（外部服務與帳號需求盤點）

評估未來實作與上線期間，各項外部服務對專案負責人介入的需求度：

| 外部服務與設定項目 | 當前是否需要？ | 具體在哪個 Task 需要？ | 是否可使用 Mock / 本地替代？ | 是否需負責人介入？ | 是否涉及費用？ | 是否涉及外部帳號？ | 免費替代方案 | 是否存在不可逆或高風險？ |
|---|:---:|:---:|:---:|:---:|:---:|:---:|---|:---:|
| **1. Render Starter 託管** | 否 | B-05 / B-13 部署前 | 是（本地 Node.js 守護進程） | 是（需授權） | 是 (~$7/月) | 是 (Render) | 方案二：維持 Render Free 方案 | 否 (隨時可取消) |
| **2. Render 帳務支付** | 否 | 決定採納方案一時 | 是（初期維持 $0） | 是（需付款） | 是 | 是 | 不付費，維持免費方案 | 否 |
| **3. Email Provider (Resend)**| 否 | B-06 外聯測試或生產發布 | 是（目前完全使用 MockProvider） | 是（需註冊） | 否 (有免費額度) | 是 (Resend) | `MockEmailProvider` (全離線) | 否 |
| **4. 官方寄件網域** | 否 | P19 網域託管階段 | 是（目前使用測試假網域） | 是（需持有） | 依網域名稱 | 是 (DNS Registrar) | 初期使用測試網域或沙盒 | 否 |
| **5. DNS 記錄 (SPF/DKIM)** | 否 | P19 網域綁定時 | 是（本地開發不需 DNS） | 是（需配置） | 否 | 是 (DNS 託管商) | 本地完全不配置 DNS | 低 (配置錯誤可修改) |
| **6. API 憑證 (API Key)** | 否 | 正式發布生產時 | 是（`DisabledEmailProvider`） | 是（需保管） | 否 | 是 | 留空，系統自動回退 Disabled | 中 (需防洩漏) |
| **7. 環境變數配置** | 否 | B-13 / 部署時 | 是（`.env.example`） | 是（Render 後台）| 否 | 是 (Render) | 本機 `.env` 檔案 | 低 |
| **8. 監控通報 Webhook** | 否 | B-10 生產告警時 | 是（目前記錄 Console/Log） | 否（可選） | 否 | 否 (Slack/Discord) | 日誌警報 (Log Warning) | 否 |
| **9. 下游投遞 Webhooks** | 否 | **Stage E**（本階段不需） | 是（Stage B 終態為 ACCEPTED） | 否 | 否 | 否 | 本階段嚴禁假裝支援 | 否 |
| **10. 資料庫異地備份** | 否 | B-02 生產遷移前 | 是（本地 PG17 pg_dump） | 否（本地自動） | 視方案 | 否 | 本地 SQL 導出檔 | 高 (生產遷移前必須備份) |

> [!IMPORTANT]
> **外部帳號安全宣告：**  
> 目前 Stage B 本地開發與驗證**100% 可在完全離線環境下使用 `MockEmailProvider` 與本地 PG17 順利推進**。專案負責人目前**完全不需要註冊任何外部帳號、不需要支付任何款項、亦不需要提供任何 API Key 或機密憑證**。

---

## 7. Stage A Compatibility & Protection Review（Stage A 相容性與保護矩陣）

為確保 Stage B 的引入絕對不破壞 Stage A 已通過獨立驗收之 Email Core Service，建立以下相容性矩陣：

| 評估項目 | 相容性現況與潛在衝擊 | Stage B 防護措施與保護規範 | 驗收防護標準 (DoD) |
|---|---|---|---|
| **EmailService Facade 門面** | 業務模組呼叫 `emailService.sendVerificationEmail()` | 維持對外公開方法名稱與簽名不變，僅在內部根據開關路由至 Outbox 或記憶體佇列。 | 既有業務模組呼叫零修改。 |
| **Mock / Disabled Provider** | 既有離線測試與安全防護核心 | 完整保留於 `EmailService` 底層，Outbox Worker 派發時無縫調用既有 Provider 適配器。 | 離線測試完全不外發真信。 |
| **AuthService 整合點** | `auth.service.ts` 的 `register` 與 `forgotPassword` | B-04 擴充傳入 `tx` 參數；若旗標關閉，維持 Stage A 非同步呼叫行為。 | 既有 Auth 單元測試 Exit Code 0。 |
| **Email Templates** | 6 款已驗證之 HTML/文字模板 | 模板引擎完全不動，Outbox 僅負責儲存渲染後或編碼後之 Payload。 | 模板 XSS/URL 防護 100% 繼承。 |
| **既有記憶體佇列** | `emailQueueService.ts` | 完整保留程式碼；當 `ENABLE_PERSISTENT_EMAIL_QUEUE=false` 時自動作為備援執行路徑。 | 回滾時可 1 秒無縫接管。 |
| **既有測試套件** | 42 項 Email 專用測試 + 280 項後端回歸測試 | B-02～B-14 實施期間，每一次變更必須回歸執行全量既有測試，禁止修改既有測試斷言以求通過。 | 既有測試 100% 通過（0 Regression）。 |
| **狀態語意邊界** | 既有派發狀態判定 | 沿用 Stage A 定義之終態標準，嚴禁未接 Webhook 前宣稱 Delivered。 | 狀態機轉換嚴格相容。 |
| **退訂攔截 (Suppression)** | 既有記憶體退訂名單 | B-08/B-09 將退訂名單持久化落盤，查詢介面完全向前相容。 | 退訂地址 100% 攔截。 |

---

## 8. Testing Readiness（測試基礎設施與能力盤點）

盤點未來 B-02～B-14 實施時所需的 13 種測試能力與就緒狀態：

| 測試類型 | 測試目標與場景 | 現有測試設施狀態 | 未來測試需求等級 | 準備度 |
|---|---|---|---|:---:|
| **1. 單元測試 (Unit Tests)** | 狀態機合法轉換、退避算式、雜湊生成 | 既有 Jest/TS-Jest 基礎設施完備 | Needs new test（編寫 B 系列單元測試） | `READY` |
| **2. 交易原子性測試** | 模擬註冊失敗回滾，驗證 Outbox 0 遺留 | 既有 `auth.service.test.ts` 模式可擴充 | Needs local environment（本機 PG17） | `READY` |
| **3. 併發搶單測試** | 模擬 5 個並發 Worker 搶單無重複 | 既有單元測試無法覆蓋併發鎖 | Needs local environment（需連線本地 PG17） | `READY WITH CONDITIONS` |
| **4. 行級鎖定測試** | 驗證 `SKIP LOCKED` 不會造成鎖阻塞 | 既有測試無連線池爭搶模擬 | Needs local environment（多連線客戶端測試） | `READY WITH CONDITIONS` |
| **5. 指數退避抖動測試** | 驗證 Full Jitter 隨機區間與 3 次上限 | 既有 `email-queue.test.ts` 具備退避測試骨架 | Needs new test（擴充抖動亂數邊界驗證） | `READY` |
| **6. 三層冪等性測試** | 模擬 1 秒內並發呼叫 5 次相同請求 | 既有記憶體 Deduplication 測試可擴充 | Needs local environment（驗證資料庫唯一鍵衝突） | `READY WITH CONDITIONS` |
| **7. 原子配額並發測試** | 模擬並發 1,050 封，驗證嚴格阻絕於 1,000 | 既有記憶體配額測試存在 | Needs local environment（驗證資料庫行級原子鎖） | `READY WITH CONDITIONS` |
| **8. 供應商失敗注入測試** | 模擬 429、500、網路超時與斷線 | `MockEmailProvider` 支援自訂模擬錯誤 | Needs new test（整合至 Outbox Worker） | `READY` |
| **9. Worker 當機重啟測試** | 模擬 Worker 進程遭 `SIGKILL` 中途終止 | 既有環境無進程級測試工具 | Needs local environment（透過子進程派發模擬） | `READY WITH CONDITIONS` |
| **10. 租約過期救援測試** | 模擬 5 分鐘過期租約自動還原 PENDING | 無，需新增時間前進或短租約測試 | Needs new test（以 1 秒短租約進行模擬驗證） | `READY` |
| **11. E2E 全鏈路整合測試** | 100 筆混合信件併發全流程結算 | 無，需新增專用 E2E 整合腳本 | Needs integration environment（本地完整端到端） | `READY WITH CONDITIONS` |
| **12. 資安威脅防護測試** | SQL 注入、XSS、CRLF 攻擊向量滲透 | 既有 `email-templates.test.ts` 具備 XSS 測試 | Needs new test（新增 B-11 專用安全防護測試） | `READY` |
| **13. 回滾平滑切換測試** | 驗證旗標切換為 false 時無縫降級 | 無，需新增環境變數動態切換測試 | Needs new test（驗證雙軌路徑運作正常） | `READY` |

---

## 9. Implementation Risk & Critical Path（關鍵路徑與實施依賴網路拓撲）

未來 Stage B 正式實作之關鍵路徑（Critical Path）由 **B-01 $\rightarrow$ B-02 $\rightarrow$ B-03 $\rightarrow$ B-04 $\rightarrow$ B-12 $\rightarrow$ B-13 $\rightarrow$ B-14** 構成：

```mermaid
flowchart TD
    classDef blocked fill:#f8d7da,stroke:#dc3545,stroke-width:2px,color:#721c24;
    classDef ready fill:#d4edda,stroke:#28a745,stroke-width:2px,color:#155724;
    classDef condition fill:#fff3cd,stroke:#ffc107,stroke-width:2px,color:#856404;

    B01["B-01: Architecture Formal Sign-off<br/>【專案負責人正式簽核令】"]:::blocked
    
    subgraph Phase1["第 1 階段：資料模型與遷移 (Schema Migration)"]
        B02["B-02: Data Model & Schema Migration<br/>(Prisma Outbox/Quota/Audit/Suppression 表設計)"]:::condition
    end

    subgraph Phase2["第 2 階段：核心服務與業務整合 (Core & Enqueue)"]
        B03["B-03: Persistent Outbox Core Service<br/>(參數化 Raw SQL SKIP LOCKED 認領核心)"]:::condition
        B04["B-04: Transactional Enqueue Integration<br/>(auth.service.ts 業務與 Outbox 交易重構)"]:::condition
        B07["B-07: Idempotency Key & Deduplication<br/>(三層冪等聯防與外發 HTTP 標頭傳遞)"]:::condition
        B08["B-08: Distributed Quota & Anti-Abuse<br/>(專用表原子計數與台灣時區配額熔斷)"]:::condition
    end

    subgraph Phase3["第 3 階段：守護進程與生命週期 (Worker & Policies)"]
        B05["B-05: Outbox Worker Daemon & Lifecycle<br/>(背景輪詢、租約復原與 SIGTERM 優雅關閉)"]:::condition
        B06["B-06: Exponential Backoff & Retry Logic<br/>(Full Jitter 退避、429 重試與死信分類)"]:::condition
        B09["B-09: Audit Log Persistence & Retention<br/>(長期審計落盤、信箱脫敏與個資過期清理)"]:::condition
        B10["B-10: Queue Observability & Health Metrics<br/>(/api/health 佇列深度與死信警報度量)"]:::condition
        B11["B-11: Security & Injection Protection Suite<br/>(TM-01～TM-07 資安防禦與惡意注入測試)"]:::condition
    end

    subgraph Phase4["第 4 階段：全鏈路整合與安全交付 (E2E & Delivery)"]
        B12["B-12: End-to-End Integration Tests<br/>(本地 PG17 併發搶單、當機中斷全鏈路壓測)"]:::condition
        B13["B-13: Deployment Readiness & Feature Flag<br/>(ENABLE_PERSISTENT_EMAIL_QUEUE 開關防護)"]:::condition
        B14["B-14: Rollback & Disaster Recovery SOP<br/>(無損回滾實兵演練與結案手冊)"]:::condition
    end

    %% 關鍵路徑依賴關係
    B01 ==> B02
    B02 ==> B03
    B03 ==> B04
    B03 --> B05
    B02 --> B08
    B03 --> B08
    B04 --> B07
    B05 --> B06
    B05 --> B09
    B05 --> B10
    B04 --> B11
    B07 --> B11
    
    B04 ==> B12
    B05 --> B12
    B06 --> B12
    B07 --> B12
    B08 --> B12
    B09 --> B12
    B10 --> B12
    B11 --> B12

    B12 ==> B13
    B13 ==> B14
```

- **重大實施風險點（Risks）：**
  - **DB 鎖與連線風險：** B-03 必須使用參數化 Raw SQL，且需嚴格監控連線池水位。
  - **業務交易破防風險：** B-04 必須將所有使用者建立與 Outbox 入列嚴密包裝在同一交易內，且交易提交前絕對禁止外聯發信。
  - **外部發信重複風險：** B-07 必須確保 Provider 適配器正確帶入 `Idempotency-Key`。
  - **離線相容性風險：** B-12 必須證明所有整合測試在 0 外部網路依賴下 100% 通過。

---

## 10. Authorization Boundary Matrix（操作授權邊界矩陣）

| 敏感操作行為 (Action) | 所需歸屬任務 (Required Task) | 必要核准層級 (Approval Required) | 當前授權狀態 (Current Authorization) | 執行狀態 (Status) |
|---|:---:|---|:---:|:---:|
| **架構正式核准** | B-01 | 專案負責人明確簽核指令 | **Not granted** | 🔴 **BLOCKED** |
| **Prisma Schema 修改** | B-02 | 架構師與負責人共同簽核 | **Not granted** | 🔴 **BLOCKED** |
| **Database Migration 執行** | B-02 | 受控環境核准令 (僅限本地) | **Not granted** | 🔴 **BLOCKED** |
| **Runtime 程式碼實作** | B-03+ | 批次實施授權令 | **Not granted** | 🔴 **BLOCKED** |
| **Email 供應商正式啟用** | 外聯整合任務 | 負責人明確外聯許可 | **Not granted** | 🔴 **BLOCKED** |
| **生產 API Key 配置** | 憑證配置任務 | 資安組與負責人密鑰託管 | **Not granted** | 🔴 **BLOCKED** |
| **Render 付費託管方案升級** | 託管決策任務 | 專案預算負責人採購授權 | **Not granted** | 🔴 **BLOCKED** |
| **Git Commit 提交** | 授權實施任務 | 當前任務為唯讀稽核 | **Not granted** | 🔴 **BLOCKED** |
| **Git Push 遠端發布** | 授權發布任務 | 正式同步指令 | **Not granted** | 🔴 **BLOCKED** |
| **Render 生產網站部署** | Release 任務 | 正式上線驗收發布令 | **Not granted** | 🔴 **BLOCKED** |

> [!CAUTION]
> **授權邊界嚴正聲明：**  
> 上開 10 項操作在目前皆處於 **🔴 BLOCKED（未取得授權）** 狀態。本手冊之編制不構成對上述任何項目的解鎖或批准。

---

## 11. Blockers & Open Decisions Summary（阻塞條件與待決事項總結）

在正式啟動任何程式碼實作前，專案面臨以下 3 大核心前置阻塞：

1. **決策阻塞（Decision Blocker）：**  
   B-01 架構簽核尚未由專案負責人正式簽發，包含「Transactional Outbox 正式採納」、「Render Starter 預算 vs 零預算接受度」與「正式發信商確認」等核心決策維持 `UNDECIDED`。
2. **排程阻塞（Scheduling Blocker）：**  
   Wave 治理體系中，Candidate Wave 4 目前處於 `NOT APPROVED` 狀態，Master Wave 維持 `UNKNOWN`，尚未正式排定 Stage B 的工程實施時程窗口。
3. **環境隔離保護（Environment Guard）：**  
   Prisma Schema 與資料庫遷移必須受到嚴密隔離，未經授權禁止在任何非本地孤立測試環境中執行 Migration。

---

## 12. Recommended Sequence（未來實施推薦步調）

未來一旦專案負責人簽署 B-01 架構簽核令並解鎖 Candidate Wave 4，推薦按照以下「4 階段 6 批次」推進：

- **批次 1 (Batch 1 — 資料模型)：** 執行 B-02，於 `backend/prisma/schema.prisma` 新增 4 表，僅於本地測試庫執行 Migration，驗證 Prisma 型別生成。
- **批次 2 (Batch 2 — 核心服務)：** 執行 B-03，編寫 `emailOutboxService.ts`，以參數化 Raw SQL 實作 `SKIP LOCKED` 認領核心並通過單元測試。
- **批次 3 (Batch 3 — 業務整合)：** 執行 B-04、B-07 與 B-08，重構 `auth.service.ts` 交易包裝，實作三層冪等性與專用配額單表。
- **批次 4 (Batch 4 — 背景守護)：** 執行 B-05、B-06、B-09 與 B-10，實作 Worker 輪詢、Full Jitter 退避、脫敏審計日誌與健康度指標。
- **批次 5 (Batch 5 — 資安與壓測)：** 執行 B-11 與 B-12，完成 TM-01～TM-07 資安滲透防護測試與本地 PG17 端到端併發搶單測試。
- **批次 6 (Batch 6 — 部署準備)：** 執行 B-13 與 B-14，實裝特性旗標灰度開關，完成無損回滾實兵演練並出具結案報告。

---

## 13. Final Readiness Verdict（最終實作準備度判定）

綜合全案技術文檔、執行環境現況、依賴拓撲、相容性保護與資安防禦矩陣，給予本次準備度評估最終判定：

# 🏆 **PASS — READINESS REVIEW COMPLETE**

**判定意義：**  
1. **實作準備度盤點工作正式完成：** 所有工程任務之依賴關係、輸入輸出出口標準、測試需求、外部帳號邊界與 Stage A 相容性保護措施已全數清晰定義，無任何未解之技術模糊地帶。
2. **授權防線完全鎖定：** 系統確認當前所有 Runtime 變更、Schema 異動、資料庫寫入、外部金鑰設定與部署操作均處於 **🔴 BLOCKED** 狀態。
3. **就地停止等待指示：** 本判定**不代表架構已被批准，亦不代表可以開始撰寫任何程式碼**。專案團隊就地停止於實作準備度評估階段，靜候專案負責人正式簽發 B-01 架構簽核令。
