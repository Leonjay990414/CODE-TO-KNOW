# CODE TO KNOW｜P10 Stage B 決策包技術承諾與證據等級稽核報告
## P10 Stage B Decision Package Technical Claims & Evidence Audit Report

**文件識別：** `docs/quality/P10_EMAIL_STAGE_B_DECISION_PACKAGE_CLAIMS_AUDIT_REPORT.md`  
**任務代號：** `NEXT-P10-EMAIL-STAGE-B-DECISION-PACKAGE-CLAIMS-AUDIT-09`  
**所屬專案：** 碼上學 (CODE TO KNOW) AI 智慧學習與教育科技平台  
**所屬 Phase：** P10 — 官方電子郵件與通知系統 (Email System)  
**所屬 Stage：** Stage B — Queue Persistence & Delivery Infrastructure  
**專案當前分支：** `develop`  
**HEAD Commit SHA：** `f617b00eea372fd7b2dd77cf05242016e4c79bba`  
**稽核日期：** 2026-11-23  
**稽核性質：** 文件技術宣稱獨立稽核、承諾邊界校準（DOCUMENTATION AUDIT ONLY：0 Runtime Code Modification、0 Schema Migration、0 Database Operations、0 Git Publish）  
**前置任務結論：** `NEXT-P10-EMAIL-STAGE-B-SIGNOFF-PACKAGE-08`（`PASS — DECISION PACKAGE READY`）  
**本次稽核最終判定：** **🏆 PASS — CLAIMS VERIFIED AND CALIBRATED**

---

## 一、稽核範疇與目的（Audit Scope & Objective）

在 P10 Stage B Architecture Sign-off Decision Package 編制完成後，為確保專案負責人在進行 B-01 架構決策時不受任何過度樂觀、未經測量或誇大技術承諾之影響，本任務對主決策文件實施了深度的「技術宣稱與證據等級獨立稽核（Claims & Evidence Audit）」。

**稽核核心準則：**
1. **嚴格區分「架構設計預期」與「已驗證能力」：** Stage B 尚未進入 Runtime 程式碼實作，所有架構設計與機制在現階段本質上均屬於文件級設計規格（Evidence Level E1），不得包裝為已實測之工程保證。
2. **清除絕對化與過度承諾字詞：** 對「徹底根除」、「杜絕」、「0 遺失」、「1 秒回退」、「24/7 保證」等用詞進行語意校準，降級為符合工程真實極限的保守表述。
3. **查證成本與數值來源：** 查證 Render 費用、延遲秒數、連線池上限與配額等數據，明確標註其屬性為「歷史估計」、「設計目標」或「代碼檢視」，禁止將未即時查詢之雲端價格宣稱為最新官方報價。

---

## 二、實際讀取與比對文件清單（Documents Read & Verified）

本稽核全量實體檢閱了以下 9 份核心文件：

| 序號 | 文件路徑 | 文件角色 | 查核狀態 |
|---|---|---|:---:|
| **主審文件** | [`docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_SIGNOFF_DECISION_PACKAGE.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_SIGNOFF_DECISION_PACKAGE.md) | 主簽核決策手冊（經本次稽核校準） | **AUDITED & CALIBRATED** |
| 1 | [`docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_DECISION_MATRIX.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_DECISION_MATRIX.md) | 架構決策矩陣與評估表 | **READ & VERIFIED** |
| 2 | [`docs/quality/P10_EMAIL_STAGE_B_COMPLETE_ARCHITECTURE_SPECIFICATION.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_COMPLETE_ARCHITECTURE_SPECIFICATION.md) | 完整技術架構手冊 | **READ & VERIFIED** |
| 3 | [`docs/quality/P10_EMAIL_STAGE_B_IMPLEMENTATION_BREAKDOWN.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_IMPLEMENTATION_BREAKDOWN.md) | 實施任務拆分清冊 (B-01～B-14) | **READ & VERIFIED** |
| 4 | [`docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_SPECIFICATION_REPORT.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_SPECIFICATION_REPORT.md) | 規格總結報告 | **READ & VERIFIED** |
| 5 | [`docs/quality/P10_EMAIL_STAGE_B_INDEPENDENT_REVIEW_REPORT.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_INDEPENDENT_REVIEW_REPORT.md) | 獨立架構審查報告 | **READ & VERIFIED** |
| 6 | [`docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_REVISION_REPORT.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_REVISION_REPORT.md) | 缺失修訂總結報告 | **READ & VERIFIED** |
| 7 | [`docs/quality/P10_EMAIL_STAGE_B_FINAL_CONSISTENCY_GATE_REPORT.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_FINAL_CONSISTENCY_GATE_REPORT.md) | 最終一致性門禁報告 | **READ & VERIFIED** |
| 8 | [`docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_SIGNOFF_DECISION_PACKAGE_REPORT.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_SIGNOFF_DECISION_PACKAGE_REPORT.md) | 決策包初版驗收報告 | **READ & VERIFIED** |

---

## 三、技術承諾與證據等級矩陣（Claim Inventory & Evidence Level Matrix）

依據證據等級定義：
- **E0：** 無證據支持（Unsupported）
- **E1：** 僅有文件規格／設計藍圖支持（Documentation only）
- **E2：** 原始碼檢視支持（Code inspection）
- **E3：** 自動化測試證據支持（Automated test evidence）
- **E4：** 實體環境／整合測試驗證支持（Environment / integration validation）
- **E5：** 生產環境維運證據支持（Production operational evidence）

### 技術承諾盤點與證據分析表：

| Claim ID | 原始宣稱內容 | Claim Type | 證據來源 | 證據等級 | 風險評估 | 稽核處置與校準建議 |
|---|---|:---:|---|:---:|:---:|---|
| **CLM-01** | Transactional Outbox 解決業務與入列雙寫問題 | Architecture | `SPECIFICATION.md` §4 | **E1** (設計層) | 過度承諾為「徹底根除」忽略 Worker 崩潰 | **降低強度**：改為「可降低分離寫入引發的遺失風險，可靠性仍取決於交易與復原驗證」。 |
| **CLM-02** | PostgreSQL 磁碟持久化任務保存 | Reliability | `SPECIFICATION.md` §5 | **E1** (設計層) | 誤寫為「斷電 0 遺失」忽略磁碟或 DB 崩潰 | **降低強度**：改為「可持久保存已提交任務，極端損毀仍須備份與測試驗證」。 |
| **CLM-03** | `FOR UPDATE SKIP LOCKED` 高並發認領 | Performance | `BREAKDOWN.md` B-03 | **E1** (設計層) | 宣稱「0 鎖阻塞、0 重複認領」未經實測 | **降低強度**：標明為「設計目標，旨在降低鎖阻塞與正常並發衝突，實測待 B-12」。 |
| **CLM-04** | 三層冪等性聯防機制 | Reliability | `SPECIFICATION.md` §7 | **E1** (設計層) | 宣稱「杜絕雙發」忽視外部 Provider 當機 | **降低強度**：改為「多層控制降低機率，外部 Provider 交付仍存在重複發送風險」。 |
| **CLM-05** | `DailyEmailQuota` O(1) 原子單表計數 | Performance | `SPECIFICATION.md` §10 | **E1** (設計層) | 將演算法理論複雜度包裝為絕對 DB 效能 | **明確限定**：標明「理論複雜度 O(1)，實際受限於磁碟 I/O 與並發行鎖」。 |
| **CLM-06** | Render Starter 方案背景 Worker 運行 | Operational | `DECISION_MATRIX.md` | **E1** (規格層) | 宣稱「24/7 持續在線」忽視平台重啟維護 | **降低強度**：改為「持續運行型服務可免除休眠，但仍可能遇平台重啟、維護或短暫中斷」。 |
| **CLM-07** | 非同步通知交付延遲秒數 | Delivery | `SPECIFICATION.md` §8 | **E1** (目標層) | 承諾「低於 5 秒」未經實體網路測量 | **降低強度**：改為「目標為降低正常延遲（預期約數秒級），實際時間受網路條件影響尚未測量」。 |
| **CLM-08** | 零預算容災降級模式 | Reliability | `SPECIFICATION.md` §8 | **E1** (設計層) | 宣稱「絕對不遺失」可能掩蓋嚴重延遲 | **明確限定**：保留持久化但坦誠「休眠期非同步通知將產生分鐘級明顯延遲」。 |
| **CLM-09** | 特性旗標一鍵回滾機制 | Operational | `SPECIFICATION.md` §14 | **E1** (設計層) | 宣稱「1 秒回退」未揭露外發無法撤回 | **明確限定**：改為「快速切換路徑，但無法撤回已交付第三方之信件」。 |
| **CLM-10** | 資料庫連線池上限 10 | Architecture | `backend/src/config/database.ts` | **E2** (代碼層) | 既有代碼 pool max: 10，屬真實設定 | **保留事實**：符合 E2 程式碼檢視依據。 |

---

## 四、過度承諾詞彙稽核與校準分類（Overclaim Findings）

針對 18 項敏感詞彙及其變形進行深度語意檢驗與分類：

- **類別 A（有足夠技術證據支持）：**
  - `PostgreSQL 核心 FOR UPDATE SKIP LOCKED` 排他特性（PostgreSQL 17 原生語意，E1/E2）。
  - `Asia/Taipei` 時區重置邊界（伺服器標準，E1）。
- **類別 B（合理的設計目標，但尚未實測）：**
  - Worker 認領非同步延遲（目標數秒級）。
  - 專用表計數原子遞增（PostgreSQL `ON CONFLICT` 設計）。
- **類別 C（需要降低承諾強度，已全數校準）：**
  - ❌ `徹底根除「使用者註冊成功但發信入列失敗」之雙寫破防漏洞` $\rightarrow$ ✅ 改為客觀描述：「Transactional Outbox 可降低分離寫入引發的遺失風險，其可靠性仍取決於交易實作與復原驗證」。
  - ❌ `斷電、重啟、休眠 0 遺失` $\rightarrow$ ✅ 改為：「已提交之任務在斷電或重啟後可持久留存於資料庫中，實際可靠性仍取決於資料庫可用性」。
  - ❌ `杜絕重複發信 / 杜絕雙發` $\rightarrow$ ✅ 改為：「多層冪等控制可降低重複發送機率，但外部 Provider 交付過程仍存在重複風險」。
  - ❌ `低於 5 秒` $\rightarrow$ ✅ 改為：「目標為降低正常運作情況下的通知延遲（設計預期約數秒級），實際時間取決於各節點狀況尚未測量」。
  - ❌ `24/7 持續在線` $\rightarrow$ ✅ 改為：「選擇持續運行型服務可減少休眠限制，但仍可能遇到重啟、維護或短暫不可用」。
  - ❌ `原子鎖死 1,000 封/日上限` $\rightarrow$ ✅ 改為：「透過資料庫單行原子計數與條件更新，限制發信量不超過 1,000 封/日上限」。
  - ❌ `1 秒內回退` $\rightarrow$ ✅ 改為：「快速切換特性旗標切回 Stage A 路徑，但無法撤回已被第三方供應商受理或發出的郵件」。
  - ❌ `殘餘衝擊為零` $\rightarrow$ ✅ 改為：「殘餘衝擊極低（依賴行級鎖正確性與時鐘同步）」。
- **類別 D（技術上不正確或可能誤導）：**
  - 原文件中已於前幾輪 Gate 排除（如 Ping 保活、Exactly-Once、日誌表 COUNT(1)），本次未發現殘留。
- **類別 E（引用歷史問題時保留原文）：**
  - 描述 Stage A 記憶體佇列在當機時「永久蒸發」、任務「永久卡死」等，屬對現有缺陷的真實定性，予以保留。

---

## 五、成本與數值驗證表（Cost / Numeric Verification）

| 數值項目 | 原始數值 | 資訊來源 | 目前是否驗證最新？ | 分類判定 | 處置與應對說明 |
|---|---|---|:---:|:---:|---|
| **Render Starter 費用** | ~$7 / month | 2026-11 架構研究筆記 | **否 (未重新連網即時查詢)** | **Historical Estimate / Provider-dependent** | **強制標註**：「預估約 $7 美元/月（僅為歷史研究估計，非最新官方報價承諾，實際價格以 Render 官網最新計費為準）」。 |
| **信件通知延遲** | < 5 秒 / < 3 秒 | 架構設計目標 | **否 (尚未實測)** | **Implementation Target** | **強制限定**：標明「目標為降低延遲（預期約數秒級），實際時間受網路條件與 Provider 影響尚未測量」。 |
| **免費服務休眠門檻** | 15 分鐘 | Render 官方免費規格 | **是** | **Verified Current / Provider-dependent** | 依既有文件事實保留，標記為平台規則。 |
| **每日全域配額** | 1,000 封/日 | 專案規範與決策提議 | **是 (專案規定)** | **Architecture Proposal** | 標記為初期防濫用防禦設定。 |
| **資料庫連線池上限** | max: 10 | `backend/src/config/database.ts` | **是 (代碼檢視)** | **Verified Current (Code Inspection E2)** | 既有代碼現況，完全符合。 |
| **切換回滾時間** | 1 秒 | 架構操作預期 | **否 (受重啟時間影響)** | **Implementation Target** | 修正為「快速切換配置並重啟」，並提示無法撤回已外發郵件。 |
| **指數退避最大次數** | 3 次 | 架構規格政策 | **是 (專案提議)** | **Architecture Proposal** | 標記為待 B-01 簽核之政策建議。 |
| **租約逾時時間** | 5 分鐘 (300秒) | 架構規格政策 | **是 (專案提議)** | **Architecture Proposal** | 標記為待 B-01 簽核之參數。 |
| **Worker 輪詢間隔** | 5 秒 (輪詢) / 1 分 (巡檢) | 架構規格政策 | **是 (專案提議)** | **Architecture Proposal** | 標記為待實作排程參數。 |

---

## 六、來源文件交叉對照（Source-to-Claim Crosswalk）

| 決策包章節與主題 | 主文件章節 | 來源文件依據 | 一致性與限制保留度 | 交叉驗證結論 |
|---|---|---|:---:|:---:|
| **架構選型 Option A** | Section 3, 4 | `DECISION_MATRIX.md` 表 3.1、`SPECIFICATION.md` §4 | **100% 保留**（維持首選推薦，未宣稱已批准） | **MATCH** |
| **三層冪等性架構** | Section 7.2 | `SPECIFICATION.md` §7.3、`BREAKDOWN.md` B-07 | **100% 保留**（明確 At-Least-Once，無 Exactly-Once） | **MATCH** |
| **專用原子配額表** | Section 6.1, 8 | `SPECIFICATION.md` §10、`BREAKDOWN.md` B-08 | **100% 保留**（排除日誌全表掃描，時區 Asia/Taipei） | **MATCH** |
| **雙軌部署策略** | Section 5.1 | `SPECIFICATION.md` §8.2, 8.3、`DECISION_MATRIX.md` | **100% 保留**（徹底排除 Ping，坦承休眠延遲） | **MATCH** |
| **候選任務 B-01～B-14**| Section 10 | `IMPLEMENTATION_BREAKDOWN.md` 全文 | **100% 保留**（維持 PLANNING ONLY，無偷跑實作） | **MATCH** |
| **資安防禦矩陣** | Section 8 | `SPECIFICATION.md` §9、`BREAKDOWN.md` B-11 | **100% 保留**（TM-01～TM-07 參數化 Raw SQL 依舊） | **MATCH** |

---

## 七、決策包文件修正紀錄（Corrections Applied）

依據修正政策，僅對 [`docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_SIGNOFF_DECISION_PACKAGE.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_SIGNOFF_DECISION_PACKAGE.md) 執行精準措辭校準：

1. **修正 Section 1.3 & 1.4：**
   - 將「伺服器當機或斷電 0 掉信」修訂為「Outbox 可持久保存已成功提交的待處理任務；資料庫、部署、程式與復原失敗仍須透過測試驗證」。
   - 將「0 鎖阻塞、0 重複認領」修訂為「旨在降低鎖阻塞與正常並發重複認領之機率（實際併發效能尚待測試驗證）」。
   - 將「消除重複派發風險」修訂為「多層冪等控制可降低重複發送機率，但外部 Provider 交付過程仍存在重複風險」。
   - 修正配額描述，標明「理論複雜度 O(1)，實際效能受限於磁碟 I/O」。
   - 修正技術完備度，標明為「架構設計與規格文件準備完備度達 100%」。
2. **修正 Section 2 現況對比表：**
   - 修正 Persistence 欄位，將「根除丟失學生驗證信之營運事故風險」改為「大幅降低因進程崩潰丟失學生驗證信之營運事故風險（實際可靠性仍取決於資料庫可用性與測試驗證）」。
   - 修正 Idempotency 欄位，去除「最大限度杜絕」，改為保守防範表述。
   - 修正 Quota 欄位，去除「保證嚴格不破」，改為「設計上透過專用行鎖控制（實際防護效果尚待多節點壓力測試驗證）」。
3. **修正 Section 3 核心選型與設計原則：**
   - 將「確保極高可靠性與零雙寫不一致」修訂為「旨在降低業務資料與發信任務分離寫入引發的雙寫不一致風險」。
   - 採用建議措辭替換「徹底根除雙寫破防漏洞」，明確指出可靠性仍受交易實作與復原驗證制約。
   - 將「杜絕 SQL 注入與並發搶單」修訂為「防止 SQL 注入並避免常見並發認領衝突（實際併發效能尚待整合測試驗證）」。
4. **修正 Section 5 託管與成本比較表：**
   - 將 $7/月明確標明為「歷史研究估計，非最新官方報價承諾，實際價格以 Render 官網最新計費為準」。
   - 修正背景 Worker 可靠性描述，去除「24/7 持續在線」，採用建議措辭：「選擇持續運行型服務可減少免費方案休眠限制，但仍可能遇到重啟、維護、故障或短暫不可用；重試排程執行狀況仍受服務存活影響」。
   - 修正交付延遲描述，去除「低於 5 秒」之保證，採用建議措辭：「目標為降低正常運作情況下的通知延遲（設計預期約數秒級）；實際時間取決於 Worker 排程、服務啟動狀況、Provider 回應與網路條件，尚未測量」。
   - 修正服務休眠衝擊描述，去除「絕對不遺失」，誠實註記「已提交至 PostgreSQL 的待發信件可持久保存，但交付時間將明顯遞延」。
5. **修正 Section 6 & 7 遷移與交付語意：**
   - 修正「0 衝擊、0 鎖表」，改為「無直接 DDL 修改，鎖表風險極低（實際相容性待本機遷移驗證）」。
   - 修正回滾描述，去除「1 秒內回退」，補充「特性旗標無法撤回已被第三方供應商受理或發出的郵件」。
   - 強化 At-Least-Once 語意描述，揭露「端到端保證依賴於 Worker 正常運行與 Provider 服務可用性，若遇系統崩潰或網路硬故障，仍可能需人工排查或死信介入」。
6. **修正 Section 8、11、12 資安與風險登記簿：**
   - 將「原子鎖死 1,000 封」改為客觀條件更新控制描述。
   - 將 R-07、R-11、R-13 之殘餘風險由「殘餘衝擊為零」校準為「殘餘衝擊極低（依賴行級鎖正確性與時鐘同步）」。
   - 將 Section 12 第 2 項 Open Decision 中之「維持 Worker 24/7 不休眠」修正為「維持 Worker 持續運行而不受 15 分鐘休眠限制」。

---

## 八、尚未解決之技術風險與限制（Unresolved Technical Risks）

本稽核再次向專案負責人明確提示以下尚未解決（待實施驗證）的技術邊界：
1. **外部 Provider 外發重複視窗（Duplicate Window）：**  
   若 Worker 成功外發至 Provider，但在接收 HTTP 200 前伺服器斷電崩潰，重新認領後即使有冪等標頭，若 Provider 不支援或超過冪等窗口，仍存在極微小的雙發可能。
2. **零預算模式之非同步延遲（Free-Tier Delay）：**  
   若負責人裁定不購買 Starter ($7/月)，在無人存取網站 15 分鐘後，系統休眠期間產生的非同步重試將完全停滯，直到下一位訪客喚醒後端。
3. **資料庫連線池峰值（Pool Saturation）：**  
   Prisma 7 搭配 `@prisma/adapter-pg` 設定上限 10 個連線，若多個背景 Worker 同時佔用連線執行批次發信，高流量時可能短暫擠壓前端 API 查詢，需待 B-12 執行併發壓力測量。

---

## 九、專案治理邊界核查（Governance Boundary Audit）

- [x] **未修改其他 7 份來源文件：** 僅校準主決策包文件，其餘 7 份歷史文件維持原貌。
- [x] **未修改 Runtime Code：** `backend/src/` 與 `frontend/src/` 0 程式碼變更。
- [x] **未修改 Prisma Schema：** `schema.prisma` 維持 0 變更。
- [x] **未執行 Migration：** 0 Migration 生成、0 資料庫操作。
- [x] **未變更正式進度：** 專案總體進度嚴格鎖定於 **`49.166860% — LOCKED`**；P10 官方進度維持 **`8.00%`**。
- [x] **未擅自解決 Open Decisions：** 10 項待決決策維持 `NOT APPROVED`。
- [x] **B-01 架構簽核狀態：** 維持 **`UNDECIDED — AWAITING LEAD DECISION`**。
- [x] **B-02 模型實施狀態：** 維持 **`NOT STARTED`**。

---

## 十、Git 分支與工作目錄狀態（Git & Working Tree Status）

```text
## develop...origin/develop
 M docs/quality/P10_EMAIL_STAGE_B_ARCHITECTURE_SIGNOFF_DECISION_PACKAGE.md
?? docs/quality/P10_EMAIL_STAGE_B_DECISION_PACKAGE_CLAIMS_AUDIT_REPORT.md
```
*(其餘檔案為既有未暫存測試與說明文件，本任務無任何代碼改動)*

- **分支：** `develop`（嚴格禁止進入 `main`）。
- **HEAD Commit SHA：** `f617b00eea372fd7b2dd77cf05242016e4c79bba`。
- **Git 發布動作：** **0 Commit、0 Push、0 Merge、0 Deploy**。

---

## 十一、最終稽核判定（Final Classification）

經過全方位技術宣稱、證據等級與數值來源獨立稽核，主決策包中的所有過度承諾詞彙已全數校準為客觀、保守、合乎工程真實極限的表述；所有設計目標與實測能力均已清楚界定，且嚴格遵守治理邊界。

最終判定：

# 🏆 **PASS — CLAIMS VERIFIED AND CALIBRATED**

**判定說明：**  
P10 Stage B 架構簽核決策報告包已完成技術承諾與證據等級校準，內容客觀嚴謹、無誇大宣稱，完全具備提供專案負責人進行客觀、不受偏見影響的 B-01 架構決策條件。系統就地停止於決策資料完備階段，靜候專案負責人正式指示。
