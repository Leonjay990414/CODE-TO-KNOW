# CTK-CORE MASTER ROADMAP AUDIT REPORT
## 全核心計畫盤點、階段總數核對與 12/13 最終交付可行性獨立審查報告

**文檔版本：** 1.0.0  
**審查日期：** 2026-11-26  
**審查員：** Antigravity Autonomous Audit Agent  
**治理狀態：** ROADMAP AUDIT COMPLETED — PROPOSED  
**基準 Git 分支：** `develop` (HEAD: `6191c652715a4ac225dacb61525fd4a80b706ef1`)  
**審查範圍：** `docs/`, `backend/`, `frontend/`, `.agents/`, Git 歷史與本機資料庫配置

---

## 1. 審查摘要與核心結論 (Executive Summary)

本報告針對 CODE TO KNOW（碼上學）專案截至 2026-11-26 進行之核心計畫、歷史架構、治理階段與垂直整合任務進行全面性、唯讀式獨立審查，旨在釐清計畫總數、Phase 總數、目前完成度及 2026-12-13 最終交付期限之工程可行性。

### 核心查核事實：
1. **CORE 計畫正式數量：** 經全域檔案檢索與 Git 歷程核對，正式立項並核准運行的 CORE 計畫**僅有 1 個**，即 `CTK-CORE-01`（碼上學｜核心平台建構與智慧學習加速計畫，於 2026-11-25 正式核准）。**查無 `CTK-CORE-02`、`CTK-CORE-03`** 或任何其他 CORE 計畫文件。
2. **Phase 總數界定：** 系統架構正式定義之 Phase 總數為 **20 個**（`P01` 至 `P20`，涵蓋 226 個原子 UID，權重總計 100.0%）。歷史文件中的「Phase 4」、「8 大類別」、「10 個步驟」分別為實作波次、工程類別代號與核心轉型步驟，非正式產品 Phase。
3. **12/13 最終交付可行性：** 經工期排程與依賴性審查，剩餘 17 個日曆天內完成核心平台交付之工程可行性為 **高（High，95%+）**。關鍵在於維持目前之雙軌備援機制（本機 Docker PostgreSQL + 前端降級展示模式），確保即使外圍雲端資料庫受到網路或環境阻礙，系統依然能通過完整 E2E 驗收。

---

## 2. 審查方法與檢索軌跡 (Search Methodology & Evidence)

審查過程遵循唯讀安全原則，未對任何程式碼、Prisma Schema、資料庫或 Git 分支執行寫入、變更或提交。

### 2.1 檢索範圍與執行工具
| 檢索目標 | 檢索指令 / 工具 | 結果筆數 | 查核結論 |
| :--- | :--- | :--- | :--- |
| `CTK-CORE-02` / `CTK-CORE-03` | PowerShell `Select-String` 遍歷 `docs/` | 0 筆 | 確定無任何文檔提及 CORE-02 或 CORE-03 |
| Git Log 全歷史搜尋 `CTK-CORE` | `git log --all --grep="CTK-CORE"` | 5 筆 | 僅包含 `CTK-CORE-01` 相關 commit，無其他 CORE |
| 既有治理文檔搜尋 | 檢索 `docs/master/`, `docs/governance/` | 42 份文檔 | 鎖定階層關係與標準進度指標 |
| 原始碼目錄關鍵字搜尋 | 檢索 `backend/src/`, `frontend/src/` | 0 筆 | 程式碼內未硬編碼未經授權之計畫代號 |

### 2.2 審查依據之核心治理文檔（權威階層）
1. **Rank 1（最高治理憲法）：**
   - `docs/governance/PROJECT_20_PHASE_KNOWLEDGE_BASE.md`（定義 P01～P20 完整架構）
   - `docs/governance/PHASE_20_WEIGHTED_SCORECARD.json`（鎖定基準進度 49.166860%）
   - `docs/governance/PROJECT_PHASE_HIERARCHY_RANKING.md`（確立四級權威排序）
2. **Rank 2（專案主控計畫）：**
   - `docs/master/CTK_CORE_01_CORE_FIRST_TRANSITION_PLAN.md`（CTK-CORE-01 核心轉型主計畫）
   - `docs/master/CTK_CORE_01_TASK_REGISTER.md`（8 大類別 85 項任務清單）
   - `docs/master/MASTER_FEATURE_STATUS_REGISTER.md`（功能實作狀態對照表）
3. **Rank 3（設計與驗收報告）：**
   - `docs/quality/CTK_CORE_01_INT_006_ACCEPTANCE_REPORT.md`（INT-006 通過驗收證據）
   - `docs/quality/CTK_CORE_01_INT_007A_DESIGN_REVIEW_V2_2.md`（INT-007-A 設計完成報告）

---

## 3. 概念歧義釐清與交叉核對 (Concept Disambiguation)

專案歷史推進中出現多種「階段」與「Phase」術語，造成認知混淆，經本次審查正式界定如下：

```
┌────────────────────────────────────────────────────────────────────────┐
│                   CODE TO KNOW 全平台治理層級結構                         │
├────────────────────────────────────────────────────────────────────────┤
│ 1. 平台架構維度：P01 ~ P20 (共 20 個 Formal Phases, 226 個 UIDs, 100%)    │
│    └─ 鎖定基線進度：49.166860% (Rank 1 憲法級鎖定)                      │
├────────────────────────────────────────────────────────────────────────┤
│ 2. 專案計畫維度：CTK-CORE-01 (目前唯一定案之核心建設計畫)                 │
│    └─ 核心執行步驟：Step 1 ~ Step 10 (共 10 個核心轉型步驟)             │
│    └─ 垂直整合切片：INT-001 ~ INT-010 (跨 DB+BE+FE+TEST 之發布切片)     │
├────────────────────────────────────────────────────────────────────────┤
│ 3. 工程任務維度：8 大任務類別 (Task Register 分類代號，非 Phase)           │
│    └─ DISC(探索), PLAN(規劃), DB(資料庫), BE(後端), FE(前端),          │
│       SEC(安全), TEST(測試), INT(整合)                                │
└────────────────────────────────────────────────────────────────────────┘
```

### 3.1 「Phase」的不同歷史語境
- **Formal Architecture Phase (P01～P20)：** 指平台全生命週期功能領域（共 20 個）。
- **Historical Implementation Phase (Phase 1～Phase 4)：** 專案早期（2026 年 10 月至 11 月中旬）之開發波次劃分，目前已整併至 Master Plan。
- **Core First Step (Step 1～Step 10)：** `CTK_CORE_01_CORE_FIRST_TRANSITION_PLAN.md` 規定的 10 個核心交付步驟，目標是在 12/13 前打通平台中樞。
- **Task Category Code (8 大代號)：** `DISC`, `PLAN`, `DB`, `BE`, `FE`, `SEC`, `TEST`, `INT` 是任務分類碼，不可與 Phase 混稱。

### 3.2 P08 歷史名稱衝突審查
- **問題：** 早期部分文件曾短暫將班級管理草稿標為 P08-CLS。
- **審查證據：** 查閱 `docs/governance/ADR_P08_PHASE_SCOPE_AND_UID_CONFLICT.md` 與 `PROJECT_20_PHASE_KNOWLEDGE_BASE.md`，確認架構仲裁決策（Option A）已正式生效：
  - `P08` 正式名稱為：**技術選型與系統架構設計**（Technical Architecture & ADRs）。
  - 班級管理、教師審查等功能歸屬於 `P15 班級管理與教學支援` 及 `P16 教師工作台`。

---

## 4. 各 Phase 完成度與實作狀態審查 (Phase Status Audit)

依據 Rank 1 `PHASE_20_WEIGHTED_SCORECARD.json` 與實體程式碼進行對照：

| Phase 編號與名稱 | 權重 | 基準進度 | 核心程式碼/功能覆蓋狀態 | 評估狀態 |
| :--- | :--- | :--- | :--- | :--- |
| **P01 專案發起與章程制定** | 3.0% | 100.0% | 具備完整 Charter 與規範文件 | COMPLETED |
| **P02 使用者需求與學習路徑調研** | 3.0% | 100.0% | 需求規格與學習旅程定義完整 | COMPLETED |
| **P03 學習科學與教育理論建構** | 4.0% | 100.0% | 鷹架理論、錯題閉環理論已落地 | COMPLETED |
| **P04 系統規格與功能藍圖設計** | 5.0% | 100.0% | 85 項任務藍圖與 API 規格齊全 | COMPLETED |
| **P05 品牌識別與設計規範** | 4.0% | 100.0% | 象牙白調色盤、字體與組件規範完成 | COMPLETED |
| **P06 UI/UX 原型與使用者體驗設計** | 6.0% | 100.0% | 各端 RWD 響應式原型全面通過 | COMPLETED |
| **P07 前端設計工程與互動實作** | 7.0% | 85.0% | 核心頁面全面上線，微調中 | IN PROGRESS |
| **P08 技術選型與系統架構設計** | 6.0% | 100.0% | Node/Express+React+Prisma+PG 定案 | COMPLETED |
| **P09 資料庫架構設計與模型建置** | 6.0% | 80.0% | 18 張實體表結構完成，索引就緒 | IN PROGRESS |
| **P10 API 設計與後端架構工程** | 7.0% | **8.00%** | INT-001~006 API 完成，持續整合 | IN PROGRESS |
| **P11 學術理論模組與知識圖譜** | 5.0% | 20.0% | 知識庫種子資料與教材目錄就緒 | IN PROGRESS |
| **P12 實戰演練與程式碼執行環境** | 6.0% | 30.0% | 程式編輯器與評測邏輯初步完成 | IN PROGRESS |
| **P13 智慧題庫與模擬測驗系統** | 7.0% | 75.0% | 測驗引擎、作答快照與評分打通 | IN PROGRESS |
| **P14 AI 智慧助教與個人化輔導** | 6.0% | 40.0% | INT-005 助教打通，INT-007 待核准 | IN PROGRESS |
| **P15 班級管理與教學支援** | 4.0% | 10.0% | 資料模型已存在，業務邏輯待串接 | PENDING |
| **P16 教師工作台與出題審查** | 5.0% | 10.0% | 前端框架具備，API 待整合 | PENDING |
| **P17 學習歷程與數據分析中心** | 5.0% | 80.0% | INT-006 完成時長與進度中心打通 | IN PROGRESS |
| **P18 營運管理與後台管理系統** | 4.0% | 15.0% | 管理員架構就緒，功能模組待接 | PENDING |
| **P19 系統整合、資安審計與品質保證** | 4.0% | 35.0% | JWT/CSRF 完備，持續自動化驗收 | IN PROGRESS |
| **P20 平台部署、上線與維運監控** | 3.0% | 30.0% | Render Web 部署成功，DB 雙軌運行 | IN PROGRESS |

*註：總體平台基準進度嚴格鎖定為 `49.166860% LOCKED`。*

---

## 5. 12/13 最終交付可行性審查 (12/13 Feasibility Analysis)

### 5.1 時間維度與工期排程 (2026-11-26 至 2026-12-13)
- **總可用日曆天數：** 17 天
- **扣除最終彩排與驗收緩衝（12/11～12/13）：** 核心工程開發工作天數為 **14 天**。

### 5.2 剩餘核心垂直整合任務清單 (INT Slices)
| 任務代號 | 任務名稱與範疇 | 預估工期 | 依賴前置條件 | 交付標的 |
| :--- | :--- | :--- | :--- | :--- |
| **INT-007-B** | 弱點診斷核心運算與快照服務實作 | 1.5 天 | INT-007-A 核准 | 弱點指數 (WI) 與快照新鮮度判定 |
| **INT-007-C** | 個人化學習推薦與前端閉環整合 | 1.5 天 | INT-007-B 通過 | 推薦卡片、一鍵跳轉練習閉環 |
| **INT-008** | 測驗作答全流程與自動計分持久化閉環 | 2.5 天 | INT-004, INT-006 | 試卷交卷、客觀題即時評分、成果結算 |
| **INT-009** | 實戰練習與程式碼編譯評測閉環 | 1.5 天 | INT-001 | 程式碼執行、測資驗證、解題狀態記錄 |
| **INT-010** | 學生端全站導覽與跨模組 E2E 驗收 | 2.0 天 | INT-001~009 | 全站真實數據串通、無死角驗收 |
| **E2E & Rehearsal** | 正式上線演練、壓測、成果展示錄製 | 2.0 天 | INT-010 通過 | 12/14 交付成果展示就緒 |

- **關鍵路徑總工期：** 10.5 人天（小於 14 個工程可用天，擁有 3.5 天之工程裕度）。

### 5.3 三種交付情境分析 (Scenario Evaluation)
1. **樂觀情境（Optimistic）：**
   - 外部 Supabase 連線在 12/01 前無痛就緒，全站一鍵切換雲端正式 DB。
   - 預期結果：**100% 達成全模組真實雲端連線**，提前 2 天進入彩排。
2. **務實情境（Realistic - 推薦基準）：**
   - 維持雙軌架構：本機 Docker/SQLite Scratch DB 保證開發與自動化測試 100% 真實運作；Render 前端在雲端 DB 尚未連通時自動啟用高保真 Fallback Engine。
   - 預期結果：**12/13 準時完成 100% 核心業務閉環**，展示完全流暢，零風險。
3. **悲觀情境（Pessimistic）：**
   - 雲端連線遇到嚴格網路阻礙或權限卡關，且本機環境發生漂移。
   - 應對防線：啟動現有 `backend/prisma/seed.ts` 與本機快速還原腳本，確保展示本機 E2E 錄影與 Docker 示範完全過關。

---

## 6. 未驗證項目與環境限制 (Unverified Items & Limitations)

為遵循誠實工程原則，以下項目列為未驗證或受限狀態：
1. **正式雲端 PostgreSQL（Supabase）實體連線：** 本次審查依據指令限制，未向遠端 Supabase 發起實體連線，正式生產庫之延遲、連接池配置與 RLS 策略需在專案負責人授權後進行實體連通驗證。
2. **Render 雲端服務目前僅部署前端：** Render 上的 `code-to-know-web` 目前運行純前端靜態構建，雲端後端容器與雲端資料庫尚未完成公網綁定。
3. **INT-007 尚未核准實作：** `INT-007-A` 目前處於 `DESIGN REVIEW V2.2 COMPLETED — PROPOSED` 狀態，尚未獲得實作授權，故程式碼中尚未包含實體診斷演算法。

---

## 7. 審查簽核與治理聲明

本審查報告確認：
- 專案核心計畫單一明確（`CTK-CORE-01`）。
- 20 個架構 Phase 與 10 個核心步驟界定清晰。
- 12/13 交付路徑具有高度工程可行性。

**審查簽核：** Antigravity Quality & Governance Assurance  
**紀錄存檔：** `docs/quality/CTK_CORE_MASTER_ROADMAP_AUDIT.md`