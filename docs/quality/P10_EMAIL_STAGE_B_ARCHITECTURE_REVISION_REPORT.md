# CODE TO KNOW｜P10 Stage B 獨立審查缺失修正與架構規格修訂總結報告
## P10 Stage B Architecture Revision & Specification Consistency Report

**文件識別：** `docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_REVISION_REPORT.md`  
**任務代號：** `NEXT-P10-EMAIL-STAGE-B-ARCHITECTURE-REVISION-06`  
**所屬 Phase：** P10 — 官方電子郵件與通知系統 (Email System)  
**所屬 Stage：** Stage B — Queue Persistence & Delivery Infrastructure  
**執行分支：** `develop`  
**HEAD Commit SHA：** `f617b00eea372fd7b2dd77cf05242016e4c79bba`  
**完成日期：** 2026-11-23  
**任務類型：** 唯讀架構文件修訂、技術規格一致性驗證、治理紀錄同步  
**前置審查依據：** `docs/quality/P10_EMAIL_STAGE_B_INDEPENDENT_REVIEW_REPORT.md`（判定：`READY WITH CONDITIONS`）  
**修訂後最終判定：** **PASS — REVISION COMPLETE**

---

## 一、修訂背景與任務動機（Revision Background & Context）

在完成 P10 Stage B 架構規格初稿（`NEXT-P10-EMAIL-STAGE-B-SPEC-04`）後，專案組啟動了獨立架構審查（`NEXT-P10-EMAIL-STAGE-B-INDEPENDENT-REVIEW-05`），產出《獨立審查報告》（`P10_EMAIL_STAGE_B_INDEPENDENT_REVIEW_REPORT.md`）。該報告給予 **`READY WITH CONDITIONS`** 結論，指出原規格存在 7 項關鍵技術矛盾與可靠性漏洞。

為消除技術矛盾、消除虛假可靠性假設並確保規格手冊具備 100% 可落地性，本任務（`NEXT-P10-EMAIL-STAGE-B-ARCHITECTURE-REVISION-06`）全面修正了 Stage B 四大架構文件，徹底解決所有條件限制。

---

## 二、原始規格缺失盤點（Summary of Original Flaws）

審查識別之 7 項主要缺失及其工程風險如下：

1. **Render Worker 休眠與 Ping 保活反模式：** 原規格假設外部定時 Ping 可保證免費 Render Web Service 背景 Worker 持續運作。此假設在 Render 平台無效且脆弱，會導致用戶在無流量期間遭遇驗證信延遲或丟失。
2. **`auth.service.ts` 業務交易缺失：** 現有程式碼中 `prisma.user.create()` 與 `emailService` 呼叫為獨立語句，未包裝在同一 `prisma.$transaction` 中。若僅將郵件改為寫入 Outbox 表而不包裝交易，實質僅為一般資料庫佇列，並未達成 Transactional Outbox 保證。
3. **第三方外發缺乏 Provider 級冪等性防護：** 原規格宣稱「本地 Outbox 可實現 Exactly-Once」，但忽視了 Worker 成功外發至 Provider 後、更新資料庫前若當機，重試必將造成收件者收到重複郵件。
4. **Prisma 7 缺少原生 `SKIP LOCKED` 支援：** Prisma 7 Client 查詢構建器無法生成 `FOR UPDATE SKIP LOCKED`，若未指定參數化 Raw SQL，工程實作時將面臨阻塞。
5. **租約復原索引缺失與日誌全表掃描：** 原規格缺乏針對 `lockedAt` 的租約鎖定複合索引；且配額檢查規劃使用 `SELECT COUNT(1) FROM "EmailAuditLog"`，隨著歷史日誌增長將引發嚴重的 Disk I/O 全表掃描與資料庫鎖競爭。
6. **狀態機語意含混：** 原規格試圖在無 Webhook 回調下推導 `DELIVERED`、`OPENED`、`BOUNCED` 狀態，違反系統真實性原則。
7. **B-01 至 B-14 任務拆分不精確：** 任務描述未反映交易重構、參數化 Raw SQL 與專用配額表之具體工程要求。

---

## 三、修訂前後對比矩陣（Before vs After Comparison Matrix）

| 審查缺失維度 | 修訂前規格 (Original Spec) | 修訂後規格 (Revised Spec) | 改善效益與風險消除 |
|---|---|---|---|
| **1. Render 部署策略** | 宣稱可透過定時外部 Ping 防止免費 Render 服務休眠。 | **徹底廢棄外部 Ping 防休眠反模式**。明確區分四維營運可用性，提供 (1) 生產持久化 Worker (Starter $7/月) 與 (2) 零預算即時派發搭配 Outbox 容災降級模式。 | 消除對 PaaS 平台的虛假可靠性假設，提供具備工程可行性的具體路徑。 |
| **2. 業務交易原子性** | 僅規劃 Outbox 表，未規範業務服務交易重構。 | **強制重構 `auth.service.ts`**（`register()` / `forgotPassword()`），將用戶變更與 Outbox 入列封裝於同一個 `prisma.$transaction(async (tx) => ...)`。嚴禁在交易 Commit 前呼叫外發。 | 徹底消除「用戶註冊成功但發信入列失敗」或「註冊回滾但信件已發出」的雙寫一致性漏洞。 |
| **3. 冪等性與外發語意** | 宣稱本機可達 Exactly-Once，未防範外發當機重送。 | **建立三層冪等性架構**（應用層、Worker 層、Provider 層），外發強制傳遞 HTTP `Idempotency-Key` 標頭（如 Resend）。明確外發語意為 **At-Least-Once**。 | 杜絕 Worker 當機重試導致的雙重外發，合乎分散式系統真實理論極限。 |
| **4. 資料庫認領查詢** | 泛泛描述由 Prisma 執行認領。 | **強制規範採用參數化 `prisma.$queryRaw`** 執行 `SELECT ... FOR UPDATE SKIP LOCKED` 與隨後狀態原子變更。 | 避開 Prisma 7 語法限制，提供明確、安全防注入的實作指令碼。 |
| **5. 資料模型與索引** | 缺少租約恢復索引；日誌表 COUNT(1) 統計配額。 | 新增 `@@index([status, lockedAt])`（或 Partial Index）；新增專用單表 `DailyEmailQuota`，以 `Asia/Taipei` 日期鍵執行 O(1) 原子 `UPSERT` 檢查。 | 租約超時恢復提速；杜絕百萬級日誌全表掃描，保障資料庫連線池與 CPU 效能。 |
| **6. 狀態機與語意** | 混雜外發接受與最終投遞狀態。 | 明確本機狀態僅至 `ACCEPTED`（第三方已接受），`DELIVERED` / `OPENED` / `BOUNCED` 需待 Stage E 串接 Webhook 方能標記。 | 確保狀態機定義誠實、精確，避免虛假成功。 |
| **7. 任務拆分藍圖** | 任務邊界模糊。 | 精確調整 B-02 (Schema), B-03 (Raw SQL), B-04 (Tx Refactor), B-05 (Worker), B-07 (Idempotency Header), B-08 (Quota Table) 之規格。 | 工程實作者無需二次推敲，拿來即用。 |

---

## 四、四大架構文件同步狀況（4 Documents Synchronization Status）

本任務已完成對 Stage B 相關文件的全面同步修改，確認內容 100% 吻合無矛盾：

1. **`docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_DECISION_MATRIX.md`**
   - ✅ 更新架構決策表第 8、9 項說明，移除 Ping 保活宣稱。
   - ✅ 更新 Option A (Outbox) 核心架構描述，明列交易綁定與三層冪等性。
   - ✅ 更新 4.2 Known Unknowns，加入 Render Starter vs 零預算容災兩種部署策略。
2. **`docs/quality/P10_EMAIL_STAGE_B_COMPLETE_ARCHITECTURE_SPECIFICATION.md`**
   - ✅ 第四節生命週期：修訂交易入列、參數化 Raw SQL 認領、Provider 標頭傳遞。
   - ✅ 第五節資料模型：加入 `DailyEmailQuota` 模型、`@@index([status, lockedAt])` 複合索引及 PostgreSQL Partial Index 建議。
   - ✅ 第六節狀態機：嚴格界定本機終態為 `ACCEPTED`，註明投遞狀態需 Webhook 支援。
   - ✅ 第七節冪等性：全面重構為「三層冪等架構」，誠實標明 At-Least-Once 外發語意。
   - ✅ 第八節 Worker 生命週期：重構為「Render 部署與背景任務可用性架構」，徹底排除 Ping 反模式。
   - ✅ 第十節配額機制：改為 `DailyEmailQuota` 專用原子計數表，嚴禁全表掃描 `EmailAuditLog`。
   - ✅ 第十四節平滑遷移：加入 `DailyEmailQuota` 表遷移清冊。
3. **`docs/quality/P10_EMAIL_STAGE_B_IMPLEMENTATION_BREAKDOWN.md`**
   - ✅ 更新 B-02：新增 `DailyEmailQuota` 表與租約複合索引。
   - ✅ 更新 B-03：明訂必須使用參數化 `prisma.$queryRaw` 實作 `SKIP LOCKED`。
   - ✅ 更新 B-04：明訂 `auth.service.ts` 重構為 `prisma.$transaction`，交易 Commit 前嚴禁外發。
   - ✅ 更新 B-05：Worker 生命週期適配生產持久化 vs 零預算容災模式。
   - ✅ 更新 B-07：要求外發傳遞 HTTP `Idempotency-Key` 標頭至供應商。
   - ✅ 更新 B-08：以專用 `DailyEmailQuota` 表進行 O(1) 原子檢查與遞增。
4. **`docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_SPECIFICATION_REPORT.md`**
   - ✅ 同步第二節現況查核發現、第四節模型與狀態機、第五節資安模型、第七節 B-01～B-14 任務拆分與第十節簽核清冊。

---

## 五、最終架構技術決策狀態（Architecture Decision Status）

- **架構選型結論：** 堅定維持 **Option A: PostgreSQL Transactional Outbox Pattern**。
- **加權評分：** 4.62 / 5.00（穩居首位）。
- **理由強化：** 經過本輪審查缺失修正，Transactional Outbox 在維持 $0 額外基礎設施費用與完全支援本機離線測試的前提下，補足了交易邊界、Raw SQL 認領、三層冪等性與專用原子配額表，架構堅韌度大幅超越原提案。

---

## 六、待決項目與專案負責人核准清冊（Known Unknowns & Approval Checklist）

Stage B 已完全具備正式簽核（B-01）所需之技術文件條件。待專案負責人拍板之項目如下：

1. **Render 服務預算決策：**
   - [ ] 方案 A（推薦）：核准購買 Render Starter Web Service ($7/月)，享受完全不休眠之背景 Worker。
   - [ ] 方案 B（零預算）：維持 Render Free 方案，採用即時同步派發 + 持久化 Outbox 容災降級模式。
2. **正式郵件供應商確認：**
   - [ ] 確認 Resend 為第一優先外發供應商，待 P19 進行網域 DNS DKIM/SPF 綁定時採購 API Key。
3. **正式實作授權簽核：**
   - [ ] 簽核 B-01 架構藍圖。
   - [ ] 正式核准後續 Candidate Wave 4 排程批次。

---

## 七、最終一致性查核（Final Consistency Verification）

- [x] 四份核心文件與本修訂報告中的技術術語、資料模型欄位、狀態機轉換規則完全一致。
- [x] 外部 Ping 保活反模式已自所有相關文件中完全清除。
- [x] 業務交易邊界已自所有相關文件中嚴格約束於 `prisma.$transaction`。
- [x] `DailyEmailQuota` 專用原子計數表已完全取代歷史日誌全表掃描。
- [x] 所有文件均嚴格遵守「0 程式碼修改、0 資料庫變更、0 套件安裝、0 Git 提交」原則。

---

## 八、Git 狀態與治理規範合規性（Git Status & Compliance）

```text
## develop...origin/develop
 M docs/master/MASTER_FEATURE_STATUS_REGISTER.md
 M docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_DECISION_MATRIX.md
 M docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_SPECIFICATION_REPORT.md
 M docs/quality/P10_EMAIL_STAGE_B_COMPLETE_ARCHITECTURE_SPECIFICATION.md
 M docs/quality/P10_EMAIL_STAGE_B_IMPLEMENTATION_BREAKDOWN.md
?? docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_REVISION_REPORT.md
```
*(其餘既有 Stage A 測試與服務檔案維持原狀，未執行任何 git add、git commit 或 git push)*

- **分支：** `develop`（嚴格禁止進入 `main`）。
- **HEAD Commit SHA：** `f617b00eea372fd7b2dd77cf05242016e4c79bba`。
- **法定專案進度基準：** **`49.166860% — LOCKED`**（嚴格維持不變）。
- **P10 官方進度：** 維持官方核定之 **`8.00%`**。
- **Stage A 狀態：** `COMPLETED — PASS`。
- **Stage B 狀態：** `PLANNING DOCUMENTED — NOT STARTED`。
- **Master Wave：** 維持 `UNKNOWN`。
- **Candidate Wave 4：** 維持 `NOT APPROVED`。
- **核心題組保護：** 104301～104305 題組與元件完全零異動。

---

## 九、最終判定

# 🏆 **PASS — REVISION COMPLETE**
**（P10 Stage B 獨立審查缺失已全數修訂完成，四份核心規格與決策文件完全同步一致，技術矛盾已徹底消除，架構手冊完全就緒，維持 0 實作狀態等待正式簽核授權）**
