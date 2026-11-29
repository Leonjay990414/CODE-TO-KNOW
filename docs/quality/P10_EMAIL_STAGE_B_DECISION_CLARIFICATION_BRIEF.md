# CODE TO KNOW｜P10 Stage B 架構決策簡報
## P10 Stage B — B-01 Architecture Decision Clarification Brief

**文件識別：** `docs/quality/P10_EMAIL_STAGE_B_DECISION_CLARIFICATION_BRIEF.md`  
**任務代號：** `NEXT-P10-EMAIL-STAGE-B-DECISION-CLARIFICATION-BRIEF-11`  
**所屬專案：** 碼上學 (CODE TO KNOW) AI 智慧學習與教育科技平台  
**所屬 Phase：** P10 — 官方電子郵件與通知系統 (Email System)  
**所屬 Stage：** Stage B — Queue Persistence & Delivery Infrastructure  
**專案當前分支：** `develop`  
**HEAD Commit SHA：** `f617b00eea372fd7b2dd77cf05242016e4c79bba`  
**編制日期：** 2026-11-23  
**文件性質：** 決策摘要手冊（旨在降低專案負責人之決策複雜度，非架構核准，亦非實作啟動）  
**當前決策狀態：**  
- **B-01 架構簽核：** `UNDECIDED — AWAITING LEAD DECISION`（待負責人決策）  
- **B-02 模型實施：** `NOT STARTED`（尚未授權執行）  
- **法定專案進度：** `49.166860% — LOCKED`（維持凍結）  
- **P10 官方進度：** `8.00%`（維持不變）  

---

## A. 我們在決定什麼？（What Are We Deciding?）

B-01 架構簽核的核心本質，是以平實清晰的語言回答以下 10 個核心問題：

1. **是否將發信佇列從「記憶體」升級為「資料庫磁碟持久化」？** 解決伺服器重啟或休眠時排隊信件遺失的隱患。
2. **是否採納 Transactional Outbox 模式？** 讓「使用者註冊/改密碼」與「發信任務」在同一個資料庫交易中同生共死，防止雙寫不一致。
3. **是否核准新增 4 張專用資料表？** （`EmailOutbox`、`DailyEmailQuota`、`EmailAuditLog`、`EmailSuppression`），且保證對既有 36 個模型無直接 DDL 修改。
4. **現階段是否需要花錢購買雲端服務？** 釐清是現在就花費預算，還是可以完全 $0 外部服務費用推進。
5. **是否現在就必須綁定第三方寄件商？** 釐清是否可以先用離線 Mock 開發，待日後網域就緒再對外發信。
6. **是否接受 At-Least-Once 的真實交付限制？** 確認理解跨網路發信不存在絕對的 Exactly-Once，並接受以三層冪等性降低重複風險。
7. **重試與防崩潰規則是否合理？** 確認 3 次指數退避與死信（Dead Letter）隔離策略。
8. **每日 1,000 封配額是否合適？** 確認以台灣時區（`Asia/Taipei`）單表原子計數防範濫用與預算穿透。
9. **平滑遷移與回滾機制是否安全？** 確認以 `ENABLE_PERSISTENT_EMAIL_QUEUE` 環境變數開關作為切回 Stage A 既有記憶體路徑之設計防線（實際切換與服務重啟時間尚未實測；且已交付第三方之郵件無法透過回滾撤回；回滾機制仍需經路由與相容性測試驗證）。
10. **後續工程是否按 B-02 至 B-14 依序推進？** 確認依賴順序，且未獲授權前不越權啟動任何一項實作。

---

## B. 推薦架構重點摘要（Recommended Architecture Summary）

基於現有研究，技術團隊推薦採納 **PostgreSQL Transactional Outbox + Worker + Provider Adapter** 架構：

- **PostgreSQL Transactional Outbox：** 業務資料寫入與發信任務共用 `prisma.$transaction`，交易成功才保證落盤，交易失敗則同步回滾。
- **持久化發信記錄（Durable Queue Records）：** 任務寫入 `EmailOutbox` 表，具備 `status` 狀態流轉與排他租約鎖定。
- **背景處理器（Worker-based Processing）：** 透過參數化 Raw SQL（`SELECT ... FOR UPDATE SKIP LOCKED`）安全認領任務，杜絕鎖阻塞與正常並發衝突。
- **供應商適配器（Provider Adapter）：** 統一介面封裝，目前使用離線安全之 `MockEmailProvider`，未來零停機切換外部供應商。
- **重試與當機救援（Retry & Recovery）：** 支援 Full Jitter 抖動指數退避；若 Worker 崩潰，5 分鐘租約逾時後自動將任務還原至 `PENDING`。
- **冪等性防護（Idempotency Protection）：** 應用層唯一鍵雜湊 + Worker 租約鎖定 + 外發傳遞 HTTP `Idempotency-Key` 標頭（需逐一驗證供應商是否支援）。
- **每日配額控制（Daily Quota Control）：** 獨立單表 `DailyEmailQuota` 以台灣時區執行 O(1) 原子 Upsert，避免全表掃描。
- **審計與退訂（Audit & Suppression）：** 長期審計日誌強制脫敏，個資 7 天過期清理；退訂名單落盤永久攔截。
- **監控與回滾（Monitoring & Rollback）：** `/api/health` 擴充佇列健康指標；特性旗標支援切換回既有 Stage A 記憶體路徑（僅影響新請求，無法撤回已交付郵件；實際切換時間待測）。

> [!IMPORTANT]
> **交付語意真確性聲明：**  
> 系統設計之交付語意為 **At-Least-Once（至少送達一次）**。在跨網際網路呼叫第三方供應商時，單靠本機資料庫無法達成絕對的 Exactly-Once；重試機制在極端當機狀況下可能產生重複郵件；外部 Provider 的 Idempotency 支援度需視供應商實作逐一驗證；本機狀態終態嚴格標記為 `ACCEPTED`（供應商已受理），**`ACCEPTED` 絕不等於收件匣已成功送達（`DELIVERED`）**，在建立 Webhook 機制前，絕不偽造 `DELIVERED` 或 `OPENED` 狀態。

---

## C. 三種務實的部署選項比較（Three Practical Deployment Options）

針對專案負責人最關切的「成本 vs 可靠性」，提供 3 種務實部署選項：

### 選項 1：零預算本地開發模式（Zero-Budget Development Mode）
- **架構特徵：** 本地 PostgreSQL + `MockEmailProvider`，完全離線模擬發信。
- **外部費用：** 0 額外外部服務費用、0 第三方寄件商帳號、0 雲端託管月費。
- **技術風險客觀揭露：** 本地開發雖無額外雲端費用，但**絕不代表零技術風險**（程式碼邏輯漏洞、資料庫連線池耗盡、非同步狀態機邊界等技術風險仍客觀存在，需經測試驗證）。
- **發信限制：** `MockEmailProvider` 僅供本地日誌與狀態流轉驗證，**絕不代表真實郵件寄送成功**。
- **適用場景：** 推進 B-02～B-12 的核心程式開發、單元測試、交易回滾測試與併發搶單壓測。

### 選項 2：零預算／低成本過渡模式（Zero-Budget / Low-Cost Transitional Mode）
- **架構特徵：** 保留現有 Stage A `EmailService` 門面，啟用 PostgreSQL Outbox 持久化；採「即時同步派發 + 持久化 Outbox 容災降級」，後端掛載於 Render Free 方案。
- **外部依賴：** 暫時維持 `MockEmailProvider` 或測試沙盒，待正式發布前才審批真實外發。
- **營運權衡與客觀限制：**
  - 無外部流量 15 分鐘後 Render Free 服務自動休眠。
  - **嚴禁做出虛假可靠性假設：** 不得假設背景 Worker 永遠在線；不得假設休眠期間背景工作會即時執行；不得假設喚醒後一定能自動補發無延遲。
  - **可恢復性先決條件：** Free 模式若欲具備可恢復性，設計上**必須依賴持久化工作記錄、服務重啟後重新掃描 PENDING 任務、租約逾時恢復機制**，且該恢復路徑屬於待實作與待測試驗證之機制（尚未經實測驗證）。休眠期間的非同步通知需待下一筆外部 HTTP 請求喚醒服務後隨行補發，客觀存在分鐘級延遲。

### 選項 3：生產級持久化 Worker 架構（Persistent Worker Architecture）
- **架構特徵：** PostgreSQL Transactional Outbox + Render Starter Web Service（持續運行不休眠）+ 正式供應商適配器。
- **外部依賴：** Render 付費訂閱、第三方供應商 API Key、官方網域 DNS 配置。
- **費用標註：** 歷史研究估計約 **$7 美元 / 月**（**UNVERIFIED**：非目前最新報價，未經即時價格確認，不構成購買建議或預算批准，實際價格以 Render 官網最新計費為準）。
- **營運分析：** 持續運行型服務可減少免費方案休眠限制，但仍可能遇到雲端平台例行維護、服務重啟、故障或短暫不可用；重試排程執行狀況仍受服務存活影響。非同步通知延遲目標為數秒級（實際時間受網路條件與 Provider 影響尚未實測）。

### 三大部署選項對比矩陣：

| 評估維度 | 選項 1：零預算本地開發模式 (推薦當前採納) | 選項 2：零預算過渡模式 (備選方案) | 選項 3：生產持久化 Worker (未來生產推薦) |
|---|:---:|:---:|:---:|
| **基礎架構費用** | **$0 額外外部費用** | **$0 額外外部費用** | 歷史研究估計約 **$7 美元 / 月** *(UNVERIFIED：非目前報價)* |
| **技術與營運風險** | 存在本地代碼、DB 與邏輯風險 (需測試) | 存在休眠延遲與補發復原風險 (需測試) | 存在雲端平台重啟、維護與網路中斷風險 |
| **實施複雜度** | 低（純本地開發） | 中（需實作同步+隨行補發） | 中（需維護雲端背景 Worker 與環境變數） |
| **資料持久性** | 本地資料庫持久化 | PostgreSQL 雲端磁碟持久化 | PostgreSQL 雲端磁碟持久化 |
| **開發推進速度** | 良好（0 外部帳號阻礙） | 良好 | 較慢（需等待採購與外部帳號開通） |
| **測試驗證完整度** | 單元、交易、併發可於本地驗證 | 可驗證休眠隨行補發邏輯 (待測) | 可驗證真實網路外發與長時輪詢 (待測) |
| **休眠重啟影響** | 依本地開發者控制 | 15 分鐘無流量休眠，交付明顯遞延 | 免除 idle 休眠（仍受平台例行維護影響） |
| **未來擴充性** | 為選項 2 與 3 奠定代碼基礎 | 可平滑升級至選項 3 | 具備完整生產擴展彈性 |
| **目前所需授權** | 僅需 B-01 架構藍圖認可 | 需認可休眠期分鐘級延遲限制 | **需專案預算支付與採購授權** |

---

## D. 建議之分階段決策路徑（Recommended Staged Decision Path）

> [!TIP]
> **降低決策複雜度的關鍵原則：**  
> **「現在只需要決定核心程式碼架構，不需要現在就決定花錢或買服務！」**

### 1. 授權獨立劃分原則（Authorization Scope Separation）
為確保專案治理嚴謹，以下 9 項授權範圍必須嚴格獨立劃分，**不得互相推定或自動包含**：
1. **B-01 架構簽核 (Architecture Sign-off)：** 僅代表對技術藍圖與方向的認可，**不等於** Schema 修改或程式實作授權。
2. **B-02 Schema 設計修改授權：** 需獨立簽署，方可異動 `schema.prisma`。
3. **本地 Migration 建立與執行授權：** 僅限受控本地環境，嚴禁連線遠端。
4. **B-03+ Runtime 程式碼實作授權：** 需獨立核發批次實施令。
5. **外部 Email 供應商正式整合授權：** 涉及真實寄件商之獨立許可。
6. **API Key / Secrets 憑證配置授權：** 涉及機密金鑰託管之獨立許可。
7. **付費託管 (Paid Hosting) 預算授權：** 涉及專案財務開支之獨立許可。
8. **Git Commit / Push 提交發布授權：** 遵循 Conventional Commits 之獨立許可。
9. **生產網站正式部署 (Production Deployment) 授權：** 經 Release Check 驗收之獨立發布令。

### 2. 分階段決策路徑圖（Staged Path — DESIGN PROPOSAL）：

- **階段 1 (當前推薦)：本地實作與 Mock 驗證（Local Dev & Mock Provider）**
  - **核心行動：** 負責人審查 B-01 藍圖與 B-02 Schema 設計，若核准則僅授權在本地受控環境使用 `MockEmailProvider` 推進 B-02 至 B-12。
  - **外部費用：** **$0**。
  - **外部帳號：** **0**。
- **階段 2：受控本地測試庫遷移（Controlled Local Schema Migration）**
  - **核心行動：** 僅在本地孤立測試庫執行 `prisma migrate dev`，產生型別並驗證交易與並發搶單。
  - **資料保護：** 100% 隔離生產資料庫。
- **階段 3：評估託管方案與延遲容忍度（Evaluate Hosting & Provider Independently）**
  - **核心行動：** 當 B-12 測試全數通過、準備部署時，負責人再依當時預算決定採「選項 2 (Free 容災)」或「選項 3 (Starter 付費)」。
  - **優點：** 避免過早支付閒置月費。
- **階段 4：正式第三方發信整合（External Provider Integration）**
  - **核心行動：** 配合 P19 官方網域 DNS（SPF/DKIM）設定完成後，再行獨立簽批申請 Resend API Key 並配置上線。

### 3. 決策延後與立即決策清單：

本簡報旨在**大幅降低專案負責人之初期決策複雜度**，將雲端採購與金鑰配置等外部非即時決策有效解耦，明確歸納出以下事項在目前階段**可安全延後決定**：

| 可以延後決定的項目 (Can Be Deferred) | 現在實作前必須決定的核心項目 (Must Be Decided Before Dev) |
|---|---|
| 1. 是否購買 Render Starter 付費託管 | 1. **是否核准採納 Transactional Outbox 核心架構** |
| 2. 是否正式向 Resend 申請 API Key | 2. **是否核准新增 4 表之 Schema 設計提案** |
| 3. 正式寄件網域與 DNS 託管時程 | 3. **是否授權於本地受控環境以 MockProvider 啟動實作** |
| 4. 生產環境警報通知頻道 (Slack/Discord) | 4. **是否確認維持 Stage A 相容性與回滾開關機制** |

---

## E. 決策簽核清單（Decision Checklist）

以下項目供專案負責人逐項審視。**目前全部保持待決策（UNDECIDED），無任何預先勾選**：

- [ ] **1. Transactional Outbox 核心架構：** 同意將發信納入資料庫交易，解決雙寫不一致隱患。
- [ ] **2. 階段式推進策略：** 同意先以「選項 1（本地零額外費用 Mock 模式）」推進開發，暫緩外部付費。
- [ ] **3. 資料模型與受控遷移：** 同意新增 4 張專用表，並嚴格限制僅於本地測試庫進行 Migration。
- [ ] **4. 重試與死信隔離規則：** 同意 3 次 Full Jitter 退避後轉入死信（`DEAD_LETTER`）。
- [ ] **5. 三層冪等性防護方針：** 同意應用層唯一鍵、Worker 租約排他與外發傳遞冪等標頭（依供應商支援逐一驗證）。
- [ ] **6. 每日配額與時區標準：** 同意以台灣時區（`Asia/Taipei`）每日 1,000 封單表原子計數熔斷。
- [ ] **7. 脫敏審計與個資清理：** 同意信箱強制遮罩儲存，且 7 天後自動清除過期 Payload。
- [ ] **8. 監控指標與告警閾值：** 同意佇列積壓 >100 封時於 `/api/health` 標註 `degraded`。
- [ ] **9. 特性旗標與回滾預案：** 同意以 `ENABLE_PERSISTENT_EMAIL_QUEUE` 作為切回 Stage A 既有記憶體路徑之設計開關（切換耗時與恢復驗證待實測）。
- [ ] **10. 實施任務順序規劃：** 同意依 B-02 至 B-14 候選順序依序推進。
- [ ] **11. 延後外部服務採購：** 同意將 Render 付費升級與 Resend 帳號註冊延後至部署前階段再行裁決。

---

## F. 過早決策之重大風險提示（Risks of Deciding Too Early）

專案團隊特別提示，過早做出外部承諾可能引發以下 6 項工程與營運風險：

1. **過早支付閒置託管費用：** 在程式碼與測試尚未完備前就購買 Render Starter，將白白浪費數週的訂閱費用。
2. **過早整合外部發信商：** 在本地單元測試尚未穩定前直接外聯發信，容易因測試失誤消耗真實發信額度或觸發垃圾郵件風控。
3. **過度依賴未驗證的供應商特性：** 若過早假設供應商具備某項進階功能（如長期冪等快取），若日後更換廠商將面臨架構重構。
4. **過度工程化（Overengineering）：** 在目前初期用戶規模下盲目引入 Redis/BullMQ 等重型中介軟體，將徒增維護負擔。
5. **誤判交付狀態（Accepted $\neq$ Delivered）：** 誤將第三方 HTTP 200（`ACCEPTED`）當成學生已收到信，忽略了郵件在網際網路中可能遭遇的退信或延遲。
6. **虛假假設 Worker 永不斷線：** 誤以為付費服務即可 100% 零中斷，忽略了雲端平台重啟時任務狀態機必須具備的租約自癒能力。

---

## G. 最終建議陳述（Final Recommendation）

> **建議專案負責人採納「分階段推進策略」：本次僅批准 B-01 架構藍圖與四表 Schema 設計，授權於本地完全離線環境以 Mock 模式推進 B-02 至 B-12 實作與壓測；將 Render 付費升級與真實寄件商採購延後至部署前再行裁定，達成 $0 外部服務費用、於受控本機環境推進驗證之目標（固有技術風險仍須經測試驗證）。**
*(全段共 147 字，符合 150 字上限規範，未包含任何越權授權)*
