# CODE TO KNOW｜P10 Stage B 前置架構評估與階段依賴分析報告
## Stage B Preliminary Architecture Assessment & Dependency Specification

**文件識別：** `docs/quality/P10_STAGE_B_PRELIMINARY_ARCHITECTURE_ASSESSMENT.md`  
**任務識別：** `NEXT-P10-EMAIL-CORE-CLOSE-03`  
**所屬 Phase：** P10 — 官方電子郵件與通知系統 (Email System)  
**前置階段狀態：** Stage A — Email Core Service (`COMPLETED — PASS`)  
**本階段狀態：** Stage B — Queue Persistence & Delivery Infrastructure (`NOT STARTED — PLANNING ONLY`)  
**專案進度基準：** `49.166860% LOCKED` (維持不變)  
**評估日期：** 2026-11-23  
**授權界線：** 僅供架構研究與規格預備；**嚴禁直接啟動程式碼實作、嚴禁安裝套件、嚴禁採購或連線真實服務**。

---

## 一、階段依賴拓撲（Stage Dependency Map）

依據專案既有架構規格手冊（`docs/quality/P10_EMAIL_SYSTEM_IMPLEMENTATION_READINESS_AND_ARCHITECTURE_SPEC.md`），P10 內部演進路徑與當前進展狀態如下：

```mermaid
flowchart TD
    SA["Stage A: Email Core Service<br/>(統一門面、Provider抽象、模板XSS/CRLF安全、內存佇列、42項Email測試)<br/>【COMPLETED — PASS (2026-11-23)】"]
    --> SB_PLAN["Stage B: Queue Persistence & Delivery Infrastructure<br/>(佇列持久化架構、重試與冪等性、分布式配額、Provider適配器評估)<br/>【NOT STARTED — PLANNING ONLY】"]
    --> SB_IMP["Stage B 實作啟動<br/>(需專案負責人核准與 Wave 規劃授權)<br/>【UNAUTHORIZED / 尚未授權】"]
    --> SC["Stage C: Template Registry & Event Pipeline<br/>【PENDING】"]
    --> SD["Stage D: Auth & Classroom Event Integration<br/>【PENDING】"]
    --> SE["Stage E: Provider Onboarding & Production Readiness<br/>【PENDING】"]
```

| 階段代號 | 階段名稱 | 當前狀態 | 備註與邊界限制 |
|---|---|---|---|
| **Stage A** | **Email Core Service** | **`COMPLETED — PASS`** | 核心外觀與離線 Mock 抽象層驗收完成（驗收任務：`NEXT-P10-EMAIL-CORE-VERIFY-02`）。 |
| **Stage B** | **Queue Persistence & Delivery Infrastructure** | **`NOT STARTED — PLANNING ONLY`** | 本文件僅進行架構前置評估與選型對比，未獲授權不得撰寫代碼或引入外部依賴。 |
| **Stage C** | **Template Registry & Academic Events** | `PENDING` | 待 Stage B 基礎設施架構確立後規劃。 |
| **Stage D** | **Auth & Classroom Event Pipeline** | `PENDING` | 待跨 Phase 業務事件模型確立。 |
| **Stage E** | **Production Provider Onboarding** | `PENDING` | 需正式網域 (P19) 與專案負責人商業簽核。 |

---

## 二、Stage A 現有記憶體架構之工程侷限性深度盤點

Stage A 成功建立純記憶體、零外部依賴、全離線安全之發信核心，但於生產或高可靠性環境面臨以下 10 項結構性限制：

| 編號 | 評估面向 | 現況限制說明 | 潛在風險與衝擊 |
|---|---|---|---|
| **01** | **Process Restart**<br/>(程序重啟) | 佇列 `queue`、死信 `deadLetterQueue` 與 `auditLogs` 皆存於 Node.js 執行程序記憶體。 | 伺服器重啟或部署重啟時，排隊中尚未寄出的郵件會完全遺失。 |
| **02** | **Multiple Instances**<br/>(水平擴展) | Render 或容器環境多實例部署時，各實例擁有獨立記憶體空間。 | 各實例間無法感知彼此佇列，導致排程割裂與狀態不一致。 |
| **03** | **Concurrent Workers**<br/>(並發處理) | 目前無跨行程/跨執行緒之分散式鎖定機制。 | 無法橫向擴展後端 Worker 來平行消化大量批次廣播信件。 |
| **04** | **Queue Persistence**<br/>(佇列持久化) | 尚未實作磁碟、資料庫或 Redis 落盤機制。 | 突發斷電、OOM 當機時無復原（Disaster Recovery）手段。 |
| **05** | **Retry Recovery**<br/>(退避重試恢復) | 指數退避之 `nextRetryTime` 依賴行程定時器與記憶體輪詢。 | 退避期間若遇程序終止，重試狀態將歸零遺失。 |
| **06** | **Quota Consistency**<br/>(配額一致性) | `dailySentCount` (1,000/日) 為單機記憶體計數，重啟即歸零。 | 多實例環境下可能累計超出平台或供應商之免費額度上限。 |
| **07** | **Audit Log Persistence**<br/>(審計日誌落盤) | 脫敏發信審計紀錄 `auditLogs` 僅保留於陣列中。 | 無法支援法規稽核、資安溯源或歷史寄送成功率長期統計。 |
| **08** | **Duplicate Delivery Risk**<br/>(重複發送風險) | 尚未實作全局冪等鍵（Idempotency Key，例如 `jobId` 雜湊比對）。 | 重試時若 Provider 逾時但實際已發送，可能造成同一收件者重複收信。 |
| **09** | **Provider Failure**<br/>(供應商斷線) | 目前僅具備簡易重試與死信隊列，無斷路器 (Circuit Breaker) 或備援降級鏈。 | 當真實供應商發生大規模故障時，所有請求將堆積並阻塞佇列。 |
| **10** | **Worker Crash**<br/>(Worker 當機遺孤) | 任務標記為 `PROCESSING` 後若工作程序當機，該任務無逾時回收機制。 | 任務可能永久卡在處理中狀態（Zombie Job）。 |

---

## 三、Stage B 候選技術方案深度評估矩陣

針對未來持久化發信佇列與後台 Worker，評估三種主流技術架構：

### 1. 候選方案評估對照表

| 評估維度 | 方案一：PostgreSQL Transactional Outbox | 方案二：Redis + BullMQ | 方案三：外部無伺服器佇列 (AWS SQS / Cloud Tasks) |
|---|---|---|---|
| **核心技術** | PostgreSQL + Prisma 資料表 (`EmailOutbox`)，搭配 `FOR UPDATE SKIP LOCKED` | 獨立 Redis 實例 + `bullmq` 套件 | 託管型雲端訊息佇列服務 |
| **外部基礎設施** | **零新增**（複用現有 PostgreSQL 資料庫） | 需新增並維運 Redis 主機或 Upstash 實例 | 需註冊並維運雲端帳號及 IAM 權限 |
| **維運成本** | **最低**（納入現有 DB 備份與監控體系） | 中高（需監控 Redis 記憶體、連線數與當機重啟） | 中（需處理跨雲網路連線與憑證輪換） |
| **財務成本** | **$0**（已含於現有資料庫資源中） | 需額外 Redis 主機費用（Render Redis $7+/月 或 Upstash 免費額度） | 按用量計費（微量下極低，但架構複雜） |
| **部署相容性** | **極佳**（與 Render Web Service 及本機 PG17 完全一致） | 普通（需於 Render 設置 Private Service 或本機 Docker Redis） | 較差（本機離線開發難以完全模擬） |
| **本地離線開發** | **極佳**（本機 PG17 即可完整閉環測試） | 需本地啟動 Redis Server 或 Docker | 需複雜之本機 LocalStack 模擬 |
| **交易一致性** | **最高**（業務操作如註冊與信件寫入 Outbox 可於同一 DB Transaction 完成） | 較低（雙寫一致性問題：DB 提交成功但 Redis 入列失敗） | 較低（需實作 Saga 或分布式補償） |
| **並發吞吐量** | 中等（約 500～2,000 封/秒，對本系統初期極為充裕） | 極高（數萬封/秒，適合超大規模即時推送） | 極高（百萬級別吞吐） |
| **重啟恢復性** | **保證 100% 恢復**（已落盤至 ACID 資料表） | 需依賴 AOF/RDB 持久化配置 | 託管型保證 |

---

## 四、供應商適配器架構規劃（Provider Adapter Architecture）

為確保開發、測試與未來正式生產環境的無縫切換，Stage B 應維持已在 Stage A 確立的 **Provider Adapter Pattern**：

```
                    ┌─────────────────────────┐
                    │      EmailService       │
                    └────────────┬────────────┘
                                 │ implements EmailProvider
        ┌────────────────────────┼────────────────────────┐
        ▼                        ▼                        ▼
┌──────────────────┐   ┌──────────────────┐   ┌──────────────────┐
│ MockEmailProvider│   │DisabledEmailProv.│   │ResendEmailAdapter│
│ (測試/離線驗證)   │   │ (未配置金鑰熔斷)  │   │ (生產候選方案)   │
└──────────────────┘   └──────────────────┘   └──────────────────┘
```

### 候選正式供應商比較：
1. **Resend (首選候選)：**
   - **優點：** 現代化 REST API、提供每月 3,000 封免費額度（非常適合學術專案與初期運作）、支援 React/HTML 模板、DNS 設定清晰（DKIM/SPF 整合指引）。
   - **缺點：** 為第三方專營服務，長期極大用量需付費。
2. **AWS SES (備選候選)：**
   - **優點：** 單價極低（每 10,000 封約 $1 美元）、高穩定性、企業級合規。
   - **缺點：** 初始處於 Sandbox 模式需工單申請轉正、IAM 權限設定繁瑣。
3. **自建 SMTP (不建議)：**
   - **風險：** 伺服器 IP 易遭 Gmail/Yahoo 判定為垃圾郵件，維護 PTR 紀錄與信譽評分成本極高。

---

## 五、建議策略與架構結論（Architecture Recommendation）

### 1. 建議路徑（Primary Recommendation）
> **現階段堅持採用「PostgreSQL Transactional Outbox Pattern」作為 Stage B 核心佇列持久化方案。**

**推薦理由：**
1. **零額外基礎設施負擔：** 專案已有 PostgreSQL 與 Prisma，不需引入 Redis，避免 Render 主機開銷與維運負擔。
2. **保證原子性 (ACID Atomicity)：** 使用者註冊（建立 `User`）與驗證信入列（建立 `EmailOutbox` 記錄）處於同一個資料庫交易中。若註冊失敗，信件絕不會發送；若信件入列失敗，註冊自動回滾，徹底解決邊際不一致。
3. **離線友善：** 保持 100% 離線測試與 CI/CD 相容性，不需在 CI 伺服器上額外架設 Redis 服務。

### 2. 替代擴展方案（Contingency Alternative）
若專案未來日發信量達到數萬封以上，或需要微秒級定時調度，再評估升級為 `BullMQ + Redis`。

---

## 六、尚未核准事項清冊（Pending Approvals）

在正式啟動 Stage B 實作前，必須取得專案負責人對下列事項的正式授權：

- [ ] **核准 Stage B 實作授權**（目前僅完成本前置評估，未獲實作授權）。
- [ ] **確認是否解除或在受控下推進 `AUTH-03`**（資料庫 Outbox 需 Prisma Migration 授權）。
- [ ] **選定正式郵件供應商（Resend 或其他）並取得專屬 API 憑證**。
- [ ] **確認寄件官方網域與 DNS 託管權限（P19 前置項目）**。
- [ ] **確認 Candidate Wave 4 正式排程批次**。
