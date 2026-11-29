# CODE TO KNOW｜P10 Stage B 最終架構決策與分階段授權階梯草案
## P10 Stage B — Final Architecture Decision & Phased Authorization Draft

**文件識別：** `docs/quality/P10_EMAIL_STAGE_B_FINAL_DECISION_AND_PHASED_AUTHORIZATION_DRAFT.md`  
**任務代號：** `NEXT-P10-EMAIL-STAGE-B-FINAL-DECISION-AND-PHASED-AUTHORIZATION-DRAFT-14`  
**所屬專案：** 碼上學 (CODE TO KNOW) AI 智慧學習與教育科技平台  
**所屬 Phase：** P10 — 官方電子郵件與通知系統 (Email System)  
**所屬 Stage：** Stage B — Queue Persistence & Delivery Infrastructure  
**專案當前分支：** `develop`  
**HEAD Commit SHA：** `f617b00eea372fd7b2dd77cf05242016e4c79bba`  
**起草日期：** 2026-11-23  
**文件性質：** 最終架構決策建議與分階授權階梯草案（DECISION PROPOSAL DRAFT ONLY：0 Runtime Code Modification、0 Schema Migration、0 Database Operations、0 Package Installation、0 Git Publish）  
**當前決策狀態：** `PROPOSAL ONLY — NOT APPROVED / UNDECIDED`（等待專案負責人獨立裁決）  

---

## 一、執行摘要（Executive Summary）

本文件旨在將 Stage B 前期所完成之架構研究、獨立技術審查、技術宣稱稽核、實作準備度盤點、決策簡報校準與文件對帳成果，收斂轉化為一份**真正具備可執行性、邊界清晰且低決策負擔之最終架構決策草案**。

本草案的核心主張為：
1. **明確推薦架構方案：** 推薦採用「候選方案 A：本機優先持久化郵件架構（Local-First PostgreSQL Transactional Outbox + Local Worker + Mock Provider）」。
2. **最小必要即時決策：** 專案負責人目前僅需對「Gate 0：架構方向確認」做出裁決。所有商業發信商採購、付費主機升級、DNS 網域設定與正式發信均完全延後（Deferred）。
3. **分階段獨立授權階梯：** 嚴格建立 Gate 0 至 Gate 5 六層獨立授權防線，杜絕「架構方向認可被擅自推定為修改資料庫或程式碼實作授權」。
4. **標準任務路線圖：** 嚴格遵循權威定義之 `B-01` 至 `B-14` 任務清冊，不擴充、不遺漏，杜絕幽靈任務 `B-15`。
5. **草案性質保留：** 本文件為提案草案，不預設簽核結果，不對專案負責人施加批准壓力。

---

## 二、當前專案已驗證狀態（Current Verified Project State）

依據前期 Task 01～13 之客觀查證，目前系統狀態如下：

- **Stage A 狀態：** `COMPLETED — PASS`（42 項 Email 專用測試通過，280 項後端回歸測試通過，統一 `EmailService` 門面與模板防護運作正常）。
- **Stage B 狀態：** `PLANNING DOCUMENTED — NOT STARTED`（14 份架構品質與治理文檔完整完備）。
- **B-01 簽核狀態：** `UNDECIDED / NOT APPROVED`（待專案負責人正式簽發）。
- **B-02 模型實施：** `NOT STARTED`（尚未獲得授權，`schema.prisma` 0 異動）。
- **B-03～B-14 實作：** `NOT STARTED`（代碼實施尚未啟動）。
- **B-15 狀態判定：** 確診為會話幽靈引用（`UNVERIFIED REFERENCE`），正式任務僅限 `B-01～B-14`。
- **簽核決策手冊：** 唯一正式實體檔案為 [`docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_SIGNOFF_DECISION_PACKAGE.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_SIGNOFF_DECISION_PACKAGE.md)。
- **專案進度基準：** 法定進度 **`49.166860% — LOCKED`**；P10 官方模組進度 **`8.00%`**；Master Wave 為 `UNKNOWN`；Candidate Wave 4 為 `NOT APPROVED`。

---

## 三、推薦候選架構：候選方案 A（Recommended Candidate Architecture）

### 1. 架構核心定義
**候選方案 A：本機優先持久化郵件架構（Local-First Persistent Email Architecture）**

- **持久化層：** PostgreSQL 17 資料庫，基於 Transactional Outbox Pattern 建立專用資料表（`EmailOutbox`、`DailyEmailQuota`、`EmailAuditLog`、`EmailSuppression`）。
- **背景處理層：** 本機背景輪詢服務（`emailWorker.ts`），採用參數化 Raw SQL 執行 `SELECT ... FOR UPDATE SKIP LOCKED` 與原子租約認領，實現多實例無衝突安全搶單。
- **發送適配層：** `MockEmailProvider` 作為預設發送端點，完整保留現有 Stage A 之統一 `EmailService` 門面。
- **可靠性防禦：**
  - 持久化記錄所有待派發信件（`PENDING` 狀態），服務重啟自動重新掃描。
  - Full Jitter 指數退避重試策略，區分瞬時錯誤與致命錯誤，致命錯誤直入死信佇列（`DEAD_LETTER`）。
  - 三層冪等性架構（應用層業務鍵雜湊、Worker 原子租約鎖、外發 HTTP 冪等標頭預備）。
  - O(1) 原子單表配額防護（`DailyEmailQuota` 原子 Upsert，0 全表掃描）。
  - 個資脫敏審計日誌與 7 天過期清理維護。
  - 特性旗標（`ENABLE_PERSISTENT_EMAIL_QUEUE`）支援受控雙軌切換與緊急降級。
  - 完備之無損回滾 SOP（降級回 Stage A 記憶體佇列模式）。

---

## 四、為何此方案最適配當前專案限制（Why Candidate A Fits Constraints）

1. **$0 額外外部服務費用：** 本地開發與整合驗證完全依賴本機已有之 PostgreSQL 17 與 Node.js，不產生任何雲端月費或 API 調用費。
2. **0 外部帳號與憑證依賴：** 不需要在此刻申請第三方發信商帳號、不需要配置 DNS SPF/DKIM/DMARC 記錄、不需要注入任何真實 API Key。
3. **0 付費主機依賴：** 在開發與整合測試階段，完全不需要升級 Render Starter 或建立雲端背景服務。
4. **業務交易高度解耦與安全整合：** 可於本機完整模擬 `auth.service.ts` 之 `register()` 與 `forgotPassword()` 與 Outbox 於同一 `prisma.$transaction` 內提交，達成「資料庫寫入成功即保證發信任務不丟失，資料庫回滾即完全不發信」之強一致性保障。
5. **保護既有成果：** 對外呼叫介面與 Stage A 100% 相容，既有 42 項測試與 280 項回歸測試完全不受破壞。

---

## 五、架構客觀局限與技術風險揭露（Architecture Limitations & Risks）

為防範任何過度樂觀假設，明確揭露以下固有技術邊界：

1. **本機實作仍具備固有技術風險：** 雖然免除外部服務費用，但代碼邏輯錯誤、交易超時、並發死鎖、連線池耗盡與狀態機極端情況仍客觀存在，必須依賴嚴格之單元與壓測檢驗。
2. **MockProvider 絕不等於真實投遞成功：** `MockEmailProvider` 僅能驗證狀態流轉與排程邏輯，無法證明郵件能穿越公網防火牆或成功進入真實收件匣。
3. **至少一次（At-Least-Once）投遞之重複風險：** 在網路抖動或 Worker 當機復原邊界下，可能發生任務重試發送。僅在外部 Provider 支援且啟用 `Idempotency-Key` 標頭時方能達成外發防重。
4. **`ACCEPTED` 不等於 `DELIVERED`：** 本機 Outbox 的終態 `ACCEPTED` 僅代表發送商已接收請求，不代表收件匣已成功遞送。
5. **背景 Worker 恢復機制需實測驗證：** 服務重啟或喚醒時之「重新掃描 PENDING 任務」與「5 分鐘租約超時釋放」屬於架構設計機制，其可靠性必須在 B-12 端到端測試中實證，不可假設天然成立。
6. **若部署於 Render Free 存在客觀延遲：** Render Free 實例休眠期間無法執行背景排程，非同步郵件需待下一筆外部 HTTP 請求喚醒服務後方能補發，客觀存在分鐘級投遞延遲。
7. **Schema 修改需獨立授權：** 任何資料表的新增均需獨立核准與備份演練，不可擅自執行。

---

## 六、目前專案負責人唯一需要裁決的最小決策（The Smallest Decision Required Now）

為降低決策複雜度，將專案負責人當前決策範圍極小化為以下 3 個核心問題：

1. **核心架構方向：** 是否確認以「Local-First PostgreSQL Transactional Outbox + Local Worker + Mock Provider」作為 Stage B 的技術候選方向？
2. **外部依賴延後：** 是否同意將真實商業發信商採購（Resend/SendGrid）與雲端託管升級（Render Starter）完全延後至未來部署前再行評估？
3. **分階授權體系：** 是否同意後續工程推進必須嚴格依循 Gate 0 至 Gate 5 獨立授權階梯逐層簽核，禁止越權推定？

> [!NOTE]
> 專案負責人在此刻**不需要**決定購買哪一家郵件商、**不需要**批准任何預算、**不需要**授權修改資料庫，亦**不需要**授權開始編寫業務代碼。

---

## 七、獨立授權階梯規範：Gate 0 至 Gate 5（Authorization Ladder）

任何前級 Gate 的通過，**絕對不自動包含或推定後續 Gate 的授權**。各階梯之權限劃分如下：

```mermaid
flowchart TD
    G0["Gate 0: Architecture Direction<br/>(架構方向確認，0 代碼 / 0 資料庫)"]
    --> G1["Gate 1: Schema Design & Migration Prep<br/>(Prisma 模型審查與本機隔離遷移驗證)"]
    --> G2["Gate 2: Local Runtime Implementation<br/>(B-03～B-12 本地完全離線開發與測試)"]
    --> G3["Gate 3: External Email Provider<br/>(供應商採購、DNS 網域設定與 API Key)"]
    --> G4["Gate 4: Hosting & Production Rollout<br/>(主機預算、環境變數、生產部署)"]
    
    G0 -. 獨立授權 .-> G5["Gate 5: Git Publication<br/>(Commit / Push / Merge / Release)"]
    G1 -. 獨立授權 .-> G5
    G2 -. 獨立授權 .-> G5
```

### Gate 0 — 架構技術方向確認（Architecture Direction）
- **範疇 (In-Scope)：** 確認候選方案 A 為 Stage B 正式架構藍圖；確認採本地離線優先模式；確認外部服務全面延後。
- **嚴禁行為 (Does NOT Authorize)：** 嚴禁修改 `schema.prisma`、嚴禁執行 migration、嚴禁撰寫 runtime 程式碼、嚴禁啟用外部服務、嚴禁 Git 提交發布、嚴禁生產部署。

### Gate 1 — B-02 Schema 設計與遷移準備（Schema Design & Migration Preparation）
- **範疇 (In-Scope)：** 審查 Prisma 模型設計（Outbox、Quota、Audit、Suppression）、索引策略（`@@index([status, lockedAt])`）、本地受控隔離環境遷移腳本審核。
- **三權分立約束：**
  1. *Schema 結構設計審查* $\neq$ 2. *Migration 檔案生成* $\neq$ 3. *Migration 正式執行*。三者必須具備獨立檢核點。

### Gate 2 — 本地離線程式實作（Local Runtime Implementation）
- **範疇 (In-Scope)：** 依序推進 B-03 至 B-12（Outbox 核心、交易包裝、Worker 輪詢、退避重試、三層冪等、原子配額、審計日誌、健康檢查、安全防禦、E2E 整合測試）。
- **邊界約束：** 100% 於本機受控離線環境執行，100% 使用 `MockEmailProvider`，0 外部網路呼叫。

### Gate 3 — 外部 Email 供應商正式整合（External Email Provider）
- **範疇 (In-Scope)：** 正式商用發信商選型、帳號申請、寄件網域認證（SPF / DKIM / DMARC）、API Key 取得與環境變數安全注入、真實網路發信驗證。
- **邊界約束：** 需獨立評估預算與資安合規。

### Gate 4 — 雲端託管與正式上線（Hosting & Production Rollout）
- **範疇 (In-Scope)：** 決定主機託管方案（Render Starter 付費持續 Worker vs Render Free 容災降級模式）、後端 Web Service 建立、生產環境變數注入、特性旗標灰度放量、無損回滾預案。
- **邊界約束：** 需獨立簽發正式生產上線授權令。

### Gate 5 — Git 版本提交與發布（Git Publication）
- **範疇 (In-Scope)：** 依據專案治理規則，執行 `git commit`、`git push`、`git merge`、分支切換或 Release Tag 打標。
- **邊界約束：** 各階段程式碼完成驗收前，禁止擅自 Commit 或 Push。

---

## 八、B-01 至 B-14 正式任務實施路線圖（Implementation Roadmap）

嚴格映射官方定義之 14 項候選任務清冊，不增加、不遺漏、不重編：

| 任務 ID | 任務名稱與工程目標 | 所屬 Gate | 本機 Mock 支援 | 需要 Schema | 需要外部 Provider | 預期交付產物與驗收標準 (DoD) |
|---|---|:---:|:---:|:---:|:---:|---|
| **B-01** | **Architecture Formal Sign-off**<br>架構審查與專案負責人簽核 | Gate 0 | 是 | 否 | 否 | `P10_STAGE_B_APPROVAL_RECORD.md`，負責人明確簽署 Gate 0 |
| **B-02** | **Data Model & Schema Migration**<br>Prisma 四表模型與受控遷移設計 | Gate 1 | 是 | **是** | 否 | `schema.prisma` 更新、本機隔離測試庫遷移成功、生成型別無誤 |
| **B-03** | **Persistent Outbox Core Service**<br>Outbox 核心 CRUD 與 SKIP LOCKED 認領 | Gate 2 | 是 | 是 | 否 | `emailOutboxService.ts`，參數化 Raw SQL 認領，單元測試通過 |
| **B-04** | **Transactional Enqueue Integration**<br>AuthService 註冊重設密碼交易原子接軌 | Gate 2 | 是 | 是 | 否 | `auth.service.ts` 重構，同交易 Commit/Rollback 驗證 100% |
| **B-05** | **Outbox Worker Daemon & Lifecycle**<br>背景輪詢排程器與 SIGTERM 優雅停機 | Gate 2 | 是 | 是 | 否 | `emailWorker.ts`，優雅關閉結算中任務，租約超時釋放 |
| **B-06** | **Exponential Backoff & Retry Logic**<br>Full Jitter 指數退避與死信佇列處理 | Gate 2 | 是 | 是 | 否 | `emailRetryPolicy.ts`，重試 3 次失敗轉移 DEAD_LETTER 驗證 |
| **B-07** | **Idempotency Key & Deduplication**<br>三層冪等性架構與防重複發送機制 | Gate 2 | 是 | 是 | 否 | 應用層雜湊約束、Worker 租約鎖，1 秒並發 5 次僅落盤 1 筆 |
| **B-08** | **Distributed Quota & Anti-Abuse**<br>專用資料庫原子配額單表 (0 全表掃描) | Gate 2 | 是 | 是 | 否 | `emailQuotaService.ts`，原子 Upsert，1,000/日上限熔斷 |
| **B-09** | **Audit Log Persistence & Retention**<br>個資脫敏長期審計日誌與 7 天清理維護 | Gate 2 | 是 | 是 | 否 | 審計異步隔離，信箱強制脫敏，過期 Payload 清理腳本 |
| **B-10** | **Queue Observability & Health Metrics**<br>佇列深度監控、死信警報與健康檢查擴充 | Gate 2 | 是 | 是 | 否 | `/api/health` 擴充回傳佇列指標，堆積超標自動回傳 degraded |
| **B-11** | **Security & Injection Protection Suite**<br>TM-01～TM-06 威脅模型防禦回歸測試 | Gate 2 | 是 | 是 | 否 | `email-security-hardening.test.ts`，URL/Header/SQL 注入攔截 |
| **B-12** | **End-to-End Integration Tests**<br>本機 PG17 多並發搶單與災難復原壓測 | Gate 2 | 是 | 是 | 否 | `email-outbox-integration.test.ts`，100 筆併發 0 丟失 0 死鎖 |
| **B-13** | **Deployment Readiness & Feature Flag**<br>`ENABLE_PERSISTENT_EMAIL_QUEUE` 旗標 | Gate 2/4 | 是 | 是 | 否 | `env.ts` 旗標雙軌切換測試，關閉時無縫降級回 Stage A 記憶體 |
| **B-14** | **Rollback & Disaster Recovery SOP**<br>無損回滾實兵演練手冊與正式結案報告 | Gate 2/4 | 是 | 是 | 否 | `P10_EMAIL_STAGE_B_CLOSURE_REPORT.md`，演練通過正式結案 |

---

## 九、明確延後決策清單（Explicitly Deferred Decisions）

以下項目在當前階段**明確延後裁定**，嚴禁在 Gate 0 階段提前做出未經授權之承諾或採購：

1. **商業發信商選型（Deferred to Gate 3）：** 延後決定採納 Resend、SendGrid、AWS SES 或 Postmark。
2. **寄件專用網域與 DNS 憑證配置（Deferred to Gate 3）：** 延後配置生產網域之 SPF、DKIM 與 DMARC 紀錄。
3. **雲端託管伺服器方案裁定（Deferred to Gate 4）：** 延後裁定採用「Render Starter $7/月（歷史研究估計，非當前報價）」或「Render Free 零預算容災降級模式」。
4. **雲端生產後端 Web Service 建立（Deferred to Gate 4）：** 延後於 Render 後台建立後端服務。
5. **正式財務預算支付承諾（Deferred to Gate 3/4）：** 延後任何需要信用卡綁定或款項支付之決定。

---

## 十、負責人決策授權宣告範本（Explicit Approval Statement Template）

以下提供標準授權語句範本，供專案負責人於裁決時**直接複製使用**（本文件僅提供範本，不預填、不自動推定核准）：

> ### 【專案負責人 Gate 0 授權宣告範本】
> 
> 「我確認採用 **Local-first PostgreSQL Transactional Outbox + Local Worker + Mock Provider** 作為 P10 Stage B 的架構方向。  
> 此確認僅為 **Gate 0 Architecture Direction**，不代表批准 Schema 修改、Migration 執行、Runtime 程式碼實作、外部服務採購、API Key 取得、付費託管、Git 發布或生產部署。  
> 後續各階段工作必須嚴格依據 Gate 1 至 Gate 5 獨立授權邊界分別提報審查。」

---

## 十一、簽核後的具體下一步行動（Next Action After Approval）

若專案負責人依上述範本簽署並發布 Gate 0 授權，專案團隊將依序執行以下受控動作：

1. **產出 B-01 結案簽核記錄：** 建立正式結案治理文件 `docs/quality/P10_STAGE_B_APPROVAL_RECORD.md`，記錄負責人之正式指令。
2. **起草 Gate 1 提報案（B-02 準備）：** 針對 `backend/prisma/schema.prisma` 準備獨立的四表 Schema 設計提案（包含字段定義、索引設計與本機 isolated 測試庫驗證計畫），出具審查手冊。
3. **嚴守邊界不偷跑：** 在 Gate 1 正式獲得批准前，**絕不**修改 `schema.prisma`，**絕不**執行 `prisma migrate`，亦**絕不**撰寫任何服務層程式碼。
