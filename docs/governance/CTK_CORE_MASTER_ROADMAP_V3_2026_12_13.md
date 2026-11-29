# CTK-CORE MASTER ROADMAP V3 (2026-12-13 FINAL DELIVERY CONTROL)
## 核心平台最終交付控制計畫書：排程容量、依賴防護與驗收基線

**文檔版本：** 3.0.0 (Schedule Feasibility & Evidence Calibrated)  
**生效日期：** 2026-11-26  
**計畫負責：** CODE TO KNOW 專案治理委員會  
**治理狀態：** ROADMAP V3 AUDITED — CONDITIONAL PASS (PROPOSED)  
**基準 Git 分支：** `develop` (HEAD: `6191c652715a4ac225dacb61525fd4a80b706ef1`)  
**最終交付期限：** `2026-12-13 23:59:59` (Hard Deadline)  
**成果報告開始：** `2026-12-14`

---

## 一、專案目標與排程基準邊界 (Project Objectives & Time Boundaries)

本計畫書為 2026-12-13 CODE TO KNOW 核心平台交付之最高治理排程基準。

### 1.1 時間邊界與單位嚴格區分（排程基準日：2026-11-26）
- **總日曆天數（Calendar Days）：** 17 天（2026-11-27 至 2026-12-13）。
- **工程開發時段（Engineering Window）：** 2026-11-27 至 2026-12-10（共 14 個日曆天）。
  - **標準工作天（Standard Working Days）：** **10 個工作天**（排除 11/29-30 及 12/6-7 週末；週一至週五）。
  - **週末日曆天（Weekend Days）：** 4 天（僅在加班授權下轉化為工程時間）。
- **彩排與成果封裝時段（Rehearsal Window）：** 2026-12-11 至 2026-12-13（共 3 個日曆天，含 2 個標準工作天與 1 個週六）。
- **每日可用工時（Daily Available Hours）：** **`UNKNOWN`**（未經專案章程登錄，嚴格標記為未定，不得假設為每日 8 小時或 24 小時連續）。
- **可用人天容量（Available Person-Days）：** **`UNKNOWN`**（無專案團隊人數/FTE 官方登錄證據，嚴禁將 14 個日曆天直接等同於 14 個人天）。
- **需求人天（Required Person-Days）：** P0 關鍵路徑需 **9.0 人天**；P1 需 **1.5 人天**；P0 + P1 合計 **10.5 人天**。

### 1.2 進度基準保護（維持絕對鎖定）
- **CODE TO KNOW 原始整體架構進度：** `49.166860% LOCKED`
- **原始 P10 後端進度：** `8.00%`
- **CTK-CORE-01 加權完成率：** `UNCALCULATED`
- **Master Wave 進度：** `UNKNOWN`
- **Preview Batch 進度：** `UNKNOWN`

---

## 二、全專案三套獨立編號對照系統 (Three Independent Mapping Systems)

本計畫確立三套獨立維護之對照系統，不可混淆代換：

### 系統 A：全平台 20 個正式架構階段 (Formal Architecture Phases P01～P20)
*依據最高治理憲法 `docs/governance/PROJECT_20_PHASE_KNOWLEDGE_BASE.md`*

| Phase | 代號 | 正式 Phase 名稱 | 權重 | 基準進度 | 實際狀態 | 核心成果與邊界 |
| :---: | :---: | :--- | :---: | :---: | :---: | :--- |
| **P01** | `P01-CHA` | 專案發起與章程制定 | 3.0% | 100.0% | COMPLETED | 章程、團隊角色與品牌願景確立 |
| **P02** | `P02-RES` | 使用者需求與學習路徑調研 | 3.0% | 100.0% | COMPLETED | 17300 考科調研、三端使用者痛點確認 |
| **P03** | `P03-PED` | 學習科學與教育理論建構 | 4.0% | 100.0% | COMPLETED | 鷹架學習理論、錯題複習機制教育模型確立 |
| **P04** | `P04-FUN` | 系統規格與功能藍圖設計 | 5.0% | 100.0% | COMPLETED | 85 項任務需求藍圖、OpenAPI 規格初稿 |
| **P05** | `P05-VIS` | 品牌識別與設計規範 | 4.0% | 100.0% | COMPLETED | 象牙白暖色系、Noto Sans TC / Inter 字型與 Token |
| **P06** | `P06-PRO` | UI/UX 原型與使用者體驗設計 | 6.0% | 100.0% | COMPLETED | 280px～1920px 全斷點 RWD 原型驗收通過 |
| **P07** | `P07-FED` | 前端設計工程與互動實作 | 7.0% | 85.0% | IN PROGRESS | React 18 SPA 頁面實作、動畫調校 |
| **P08** | `P08-ARC` | 技術選型與系統架構設計 | 6.0% | 100.0% | COMPLETED | Express+Prisma 7+PG 17 定案，ADR 仲裁生效 |
| **P09** | `P09-DAT` | 資料庫架構設計與模型建置 | 6.0% | 80.0% | IN PROGRESS | 18 張實體表結構、索引與關聯就緒 |
| **P10** | `P10-API` | API 設計與後端架構工程 | 7.0% | **8.00%** | IN PROGRESS | Express REST API、JWT 認證、CSRF 基礎 |
| **P11** | `P11-THE` | 學術理論模組與知識圖譜 | 5.0% | 20.0% | IN PROGRESS | 605 題學科題庫資料庫化，章節分類樹就緒 |
| **P12** | `P12-PRA` | 實戰演練與程式碼執行環境 | 6.0% | 30.0% | IN PROGRESS | 104301~05 五大術科 71 步驟種子與沙盒快照存儲 |
| **P13** | `P13-EXA` | 智慧題庫與模擬測驗系統 | 7.0% | 75.0% | IN PROGRESS | 80 題分層抽題、伺服器核分快照、防作弊脫敏 |
| **P14** | `P14-AIC` | AI 智慧助教與個人化輔導 | 6.0% | 40.0% | IN PROGRESS | 智慧助教對話面板打通，弱點推薦待實作 |
| **P15** | `P15-CLS` | 班級管理與教學支援 | 4.0% | 10.0% | PENDING | Classroom 模型存在，業務邏輯待串接 |
| **P16** | `P16-TEA` | 教師工作台與出題審查 | 5.0% | 10.0% | PENDING | 教師儀表板初版就緒，出題審查待串接 |
| **P17** | `P17-ANA` | 學習歷程與數據分析中心 | 5.0% | 80.0% | IN PROGRESS | 研讀時長心跳追蹤、掌握度雷達、錯題狀態機 |
| **P18** | `P18-ADM` | 營運管理與後台管理系統 | 4.0% | 15.0% | PENDING | 管理員帳號治理、自停權防護與審計日誌基礎 |
| **P19** | `P19-INT` | 系統整合、資安審計與品質保證 | 4.0% | 35.0% | IN PROGRESS | IDOR 防禦、越權阻擋、備份還原演練通過 |
| **P20** | `P20-DEP` | 平台部署、上線與維運監控 | 3.0% | 30.0% | IN PROGRESS | Render 前端部署就緒，本機 PG17 雙軌運行 |

---

### 系統 B：CTK-CORE-01 核心轉型步驟 (Core Steps 1～10)
*依據 `docs/master/CTK_CORE_01_CORE_FIRST_TRANSITION_PLAN.md` 第五節*

| Core Step | 步驟名稱 | 原始範疇 | 關聯任務 ID | 驗收結果 | 剩餘工作 |
| :---: | :--- | :--- | :--- | :---: | :--- |
| **Step 1** | Database Foundation | 資料庫基礎、連線池、自動備份還原 | `DB-001`, `DB-003` | **PASS** | PITR 評估暫緩，基礎備份還原通過 |
| **Step 2** | Identity & Permissions | 使用者、角色、權限與 RBAC 隔離 | `SEC-001`, `W2B3` | **PASS** | RBAC 隔離與 IDOR 防護通過 |
| **Step 3** | Certification & Question Bank | 證照分類、605 題學科題庫入庫與查詢 API | `DB-002`, `BE-001` | **PASS** | 4 大工作項目 605 題入庫與篩選通過 |
| **Step 4** | Exam & Answer | 80 題分層抽題出卷、伺服器核分與快照 | `BE-002`, `BE-003` | **PASS** | 分層抽題與防篡改答案快照通過 |
| **Step 5** | Student Progress & Wrong Questions | 研讀時長、四大工作項目進度、錯題狀態機 | `BE-004`, `BE-005` | **PASS** | 防溢位計時、動態進度、2 連對攻克通過 |
| **Step 6** | Practical Progress | 五大官方術科（104301~05）進度與代碼存儲 | `DB-004`, `BE-006` | **PASS** | 71 步驟種子、雙版本隔離、代碼快照通過 |
| **Step 7** | Teacher & Class Enhancement | 教師班級學生成績列表、平均分、錯題排行 | `BE-007`, `FE-006` | **PASS** | 教師端穿透查詢模擬考與術科成績通過 |
| **Step 8** | Core Frontend Integration | 核心頁面 API 串接，保留 Demo 模式降級 | `FE-002`, `FE-003` | **PASS** | 測驗、練習、數據中心已完成轉接 |
| **Step 9** | Security, Reliability & DR | 端對端整合測試、IDOR 模擬、災難還原演練 | `SEC-003`, `TEST-003` | **PASS** | 27/27 項全系統 E2E 綠燈，獨立庫還原吻合 |
| **Step 10** | Core Platform Acceptance | 核心平台全流程正式驗收、比賽報告封裝 | `INT-005`, `INT-006` | **PARTIAL** | 基礎核心已 PASS；待 INT-007～010 終審 |

---

### 系統 C：垂直整合發布批次 (Vertical Slices INT-001～INT-010)
*依據 `CTK_CORE_01_TASK_REGISTER.md` 第八節與各驗收報告核對*

| INT 代號 | 正式任務名稱 | 關聯 Step / Phase | 實際交付內容 | 前置依賴 | PO 核准狀態 | 驗收類型與結果 |
| :---: | :--- | :---: | :--- | :--- | :---: | :---: |
| **INT-001** | Batch 1: 官方學科題庫端對端練習系統 | Step 3, 8 / P09, P10 | 605 題 Seed 入庫、4 大工作項目、`/api/questions`、`TheoryPracticePage` 真實 API 串接 | 無 | **APPROVED** | **PASS**<br>(Unit + Integration) |
| **INT-002** | Batch 2: 80 題分層抽題模擬考與錯題本 | Step 4, 5 / P10, P13 | `/api/exams/generate`（31+31+9+9）、伺服器核分快照、錯題狀態機、`MockExamPage` 串接 | INT-001 | **APPROVED** | **PASS**<br>(Integration + E2E) |
| **INT-003** | Batch 3: 五大官方術科題組沙盒代碼保存 | Step 6, 8 / P09, P12 | 104301~05 五大題組 71 步驟種子、雙版本隔離、`/api/practical-progress` 代碼保存 | INT-001 | **APPROVED** | **PASS**<br>(Integration) |
| **INT-004** | Batch 4: 學生歷程與教師班級展示流程 | Step 7, 8 / P15, P16 | 學習成效 API、教師班級成效儀表板、三端儀表板串接、RBAC/IDOR 防護驗證 | INT-002, 003 | **APPROVED** | **PASS**<br>(Integration + Security) |
| **INT-005** | Batch 5: 比賽展示總體驗收與災備還原 | Step 9, 10 / P19, P20 | 全流程 27 項 E2E 驗收 (26 PASS + 1 BLOCKED 雲端隔離)、`INT-005-R` 獨立庫災備還原 | INT-001~004 | **APPROVED** | **PASS**<br>(E2E + DR Audit) |
| **INT-006** | Batch 6: 學習數據中心、時長追蹤與錯題閉環 | Step 5, 8 / P10, P17 | `POST/GET /api/student/study-time` 防溢位計時、605 題掌握度雷達、`LearningProgressPage` 重構 | INT-001~005 | **APPROVED** | **PASS**<br>(Unit + Integration) |
| **INT-007-A** | 弱點診斷與推薦規格設計 | Step 5, 8 / P14, P17 | V2.2 規格設計完成（複合水位標記、雙軌新鮮度判定、平滑加權公式設計） | INT-006 | **APPROVED<br>(DESIGN ONLY)** | **PROPOSED**<br>(Document Review PASS) |
| **INT-007-B** | 弱點診斷核心運算與快照服務實作 | Step 5 / P10, P17 | `weaknessDiagnosisService.ts`、複合水位標記查詢、未攻克錯題加權弱點指數 (WI) | INT-007-A | **PENDING PO<br>APPROVAL** | **NOT STARTED** |
| **INT-007-C** | 個人化學習推薦與前端閉環整合 | Step 8 / P14, P17 | 實作推薦卡片、一鍵跳轉刷題/模考複習閉環、Demo 模式降級相容 | INT-007-B | **PENDING** | **NOT STARTED** |
| **INT-008** | 測驗作答全流程深化與成果報告結算 | Step 4, 8 / P10, P13 | 試卷交卷客觀題深度診斷標籤回寫、交卷後即時加入錯題本與成績單排版 | INT-002, 006 | **PROPOSED /<br>CANDIDATE** | **NOT STARTED** |
| **INT-009** | 實戰沙盒程式碼多測資自動評測閉環 | Step 6, 8 / P10, P12 | 術科沙盒 HTML/CSS 關鍵檢核點在線正則與 DOM 自動檢驗、評分反饋機制 | INT-003 | **PROPOSED /<br>CANDIDATE** | **NOT STARTED** |
| **INT-010** | 學生端全站導覽與跨模組 E2E 總驗收 | Step 10 / P19, P20 | 學生端全站 100% 真實數據穿透終審、展示數據庫準備與端對端回歸確認 | INT-001~009 | **PROPOSED /<br>CANDIDATE** | **NOT STARTED** |

---

## 三、P0 / P1 / P2 範疇定義與技術邊界 (Prioritization & Constraints)

### 3.1 交付邊界詳細規格
| 分級 | 任務代號 | 交付成果 | 最低驗收條件 | 測試方式 | 失敗降級方案 | 資料庫/環境操作 | PO 授權狀態 |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **P0** | **INT-007-B** | `weaknessDiagnosisService.ts` | 弱點指數 (WI) 運算精確、複合水位標記判定正確、60s 快照快取生效 | Vitest 單元測試 (5 邊界情境) | 降級使用最近一次靜態分析快照 | 本機 Scratch DB 唯讀查詢，0 Schema/Migration 變更 | **待核准** (PENDING) |
| **P0** | **INT-007-C** | 弱點推薦卡片與跳轉按鈕 | 數據中心呈現 Top 3 弱點工作項目，點擊一鍵導引至刷題或模考 | 前端組件測試 + Vite Build | 降級展示靜態推薦項目，不報白屏 | 前端純組件修改，0 後端寫入 | **未授權** (PENDING) |
| **P0** | **INT-008** | 測驗結算與診斷標籤 | 交卷後產出結構化成績單，錯題自動收錄至 PostgreSQL 錯題本 | 整合測試 + API 驗證 | 降級維持 INT-002 基本算分畫面 | 本機 Scratch DB 寫入 Attempt/Snapshot，0 Schema 變更 | **規劃草案** (PROPOSED) |
| **P0** | **INT-010** | 全站導覽與跨模組 E2E | 學生端從首頁登入、刷題、模考、數據中心至推薦全流程無死角跑通 | 自動化 E2E 腳本 (綠燈率 100%) | 降級引導至各模組獨立展示入口 | 本機 PG17 容器環境，0 雲端寫入 | **規劃草案** (PROPOSED) |
| **P0** | **Final Rehearsal** | 完整展示錄影、投影片、還原演練 | 產出 3~5 分鐘流暢展示影片與標準答辯簡報 | 實際演練巡檢 | 啟用 Render 靜態展示作為備用示範 | 本機環境操作，0 正式庫寫入 | **計畫預留** |
| **P1** | **INT-009** | 術科沙盒自動評測 | 術科沙盒提供 5 大題組關鍵步驟 DOM 檢核提示 | 正則與 DOM 測試案例 | 維持純代碼保存與人工手動檢核點 | 前端與後端進度存取，0 Schema 變更 | **規劃草案** (PROPOSED) |
| **P2** | **ADV-CLS / ADV-TEA** | 全班批次雷達、出題審查流程 | 延後至 12/14 後實施，不納入 12/13 驗收門檻 | N/A | 維持現有靜態儀表板原型 | 凍結，嚴禁於 12/13 前變更 | **延後實施** |

---

## 四、工程量可信度與排程可行性核算 (Workload & Feasibility Audit)

### 4.1 工程量逐項可信度評級
| 任務 | 原始估算 | 估算依據 | 尚未計入之工作 | 測試及修正成本 | 依賴關係 | 估算信心等級 |
| :--- | :---: | :--- | :--- | :--- | :--- | :---: |
| **INT-007-B** | 1.5 人天 | INT-007-A V2.2 演算法與查詢規格已定案 | API 路由掛載與快取穿透邊界處理 | 單元測試編寫 (~0.5 天) | 依賴 INT-007-A (PO 核准) | **MEDIUM** |
| **INT-007-C** | 1.5 人天 | 參考 INT-006-D 頁面重構實作工期 | 空狀態引導、推薦點擊埋點、Demo 降級適配 | 組件整合測試 (~0.5 天) | 依賴 INT-007-B | **MEDIUM** |
| **INT-008** | 2.0 人天 | 未經驗證的規劃估算 (參考 INT-002 算分深化) | 成績單版面設計、客觀題題型分類回寫 | 伺服器端核分整合測試 (~0.5 天) | 依賴 INT-002, 006 | **LOW** (未經驗證) |
| **INT-010** | 2.0 人天 | 未經驗證的規劃估算 (參考 INT-005 腳本編寫) | 跨模組狀態不一致防禦、新舊資料相容處理 | 自動化 E2E 腳本編寫 (~1.0 天) | 依賴 INT-001~009 | **LOW** (未經驗證) |
| **Final Rehearsal** | 2.0 人天 | 參考 INT-005 成果展示錄影與報告編寫 | 投影片美化、展示演練口播腳本打磨 | 預演失敗時的重錄與熱修復 (~0.5 天) | 依賴 INT-010 | **MEDIUM** |
| **INT-009 (P1)** | 1.5 人天 | 未經驗證的規劃估算 (參考 INT-003 代碼保存) | 5 大題組 DOM 檢驗正規式設計、防偽檢驗 | 評測偽陽性調優 (~0.5 天) | 依賴 INT-003 | **LOW** (未經驗證) |

### 4.2 排程容量與可行性評估
- **P0 需求人天：** 9.0 人天。
- **純工程開發可用時間：** 10 個標準工作天（14 個日曆天）。
- **可用人天狀態：** **`UNKNOWN`**。
  - **若人力配置為 1 名全職工程師（1.0 FTE，每日投入 8 小時）：** 10 個工作天提供 10.0 人天容量，大於 P0 需求的 9.0 人天，工程緩衝裕度為 **1.0 人天（10.0% 緩衝）**。排程具備邊際可行性，但不可承受額外重大缺陷返工。
  - **若人力配置未達全職（< 1.0 FTE）：** 時間容量將嚴重不足，排程將落入高風險區。
- **可行性評定結論：`CONDITIONAL PASS`（有條件通過）**
  - **前提條件：** 必須由專案負責人（PO）即刻核准 `INT-007-B` 實作授權，並確保至少具備 1.0 FTE 全職工程量投入，嚴格凍結 P2 範疇，方能在 12/10 前完成 P0 代碼實作。

---

## 五、12/11～12/13 彩排時段結構化安排 (Rehearsal Window Breakdown)

2026-12-11 至 2026-12-13 共 3 個日曆天（2 個工作天 + 1 個週六），其結構化作業分配如下：

```
2026-12-11 (Thu) 全日:
  [09:00 - 12:00] 1. 代碼與功能絕對凍結 (Feature Freeze)，建立 release-candidate Git 標籤。
  [13:00 - 18:00] 2. 全面回歸測試 (Full Regression)：運行 343+ 項離線測試與自動化 E2E 驗收腳本。

2026-12-12 (Fri) 全日:
  [09:00 - 13:00] 3. 本機 Docker PG17 展示流程演練 (605題刷題 -> 80題模考 -> 數據中心 -> 推薦)。
  [14:00 - 18:00] 4. Render 前端 Demo Fallback 展示流程演練 (離線降級示範、無白屏驗證)。
  [19:00 - 22:00] 5. 成果展示錄影 (錄製 3~5 分鐘無卡頓示範影片) 與簡報封裝。

2026-12-13 (Sat) 交付衝線日:
  [09:00 - 14:00] 6. 最終缺陷修正與熱修復緩衝 (Final Defect Hotfix Buffer)。
  [14:00 - 18:00] 7. 備援與災難還原演練 (Disaster Recovery Verification Drill)。
  [18:00 - 23:59] 8. 專案交付封裝、SHA-256 校驗碼簽署、專案負責人最終終審驗收簽核。
```
*說明：Final Rehearsal 表列之 2.0 人天工程量用於實際演練、錄影與腳本調試；剩餘日曆時間作為系統轉檔、簡報美化與突發缺陷之操作緩衝，絕不視為額外人天。*

---

## 六、環境能力與展示限制精確對照 (Environment Capabilities & Limitations)

| 環境維度 | 已驗證能力 | 未驗證能力 | 不支援能力 | 展示限制與邊界 | 備援機制 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **本機 Docker PG17** | 本地連線池、18 張表結構、605 題題庫、71 步驟術科、伺服器核分快照、時長累加、災備還原 | 高並發連線壓測 (>100 同時在線)、長天期連線池洩漏 | 公網直接存取、多地區容災 | 僅能於開發主機本機操作展示或本機錄影 | 自動還原腳本 `scripts/db-restore.sh` / 備份 dump |
| **Render Demo Fallback** | Vite 靜態構建、無後端或異常時自動降級 LocalStorage 運作、Demo 提示標籤 | 離線大資料量 (>5MB) 瀏覽器配額上限 | 跨裝置資料漫遊、真實伺服器算分防篡改、HttpOnly Cookie | 僅為展示模擬，非真實持久化 | 降級至預設題庫與展示假資料 |
| **Supabase 正式庫** | 無 (依據 `AUTH-03` 策略嚴格隔離鎖定，未進行實體連線) | 正式雲端連線延遲、連線池配置、正式 Migration 執行 | 目前治理狀態禁止未經核准連線與寫入 | 12/13 前若未獲 PO 明確授權連線，不作展示依據 | 本機 Docker PG17 容器與 Render Fallback 雙軌備援 |
| **正式網站 Production** | Render 靜態前端託管、HTTPS 憑證 | 雲端後端容器與雲端資料庫公網連通 | 尚未串接正式雲端後端 | 目前運行純前端，依賴 Fallback Engine 運作 | 本機錄影成果展示 |
| **預覽網站 Preview** | 早期 PR 預覽部署記錄 | 最新 INT-006 數據中心預覽構建 | 狀態標記為 `UNKNOWN` | 不作正式驗收展示依據 | 以 `develop` 分支最新建置為準 |

---

## 七、專案核准與控制宣告

本計畫書經 `CTK-CORE-MASTER-ROADMAP-003` 審查核定為 V3 最終交付控制基準。

**治理結論：** `ROADMAP V3 AUDITED — CONDITIONAL PASS`  
**建檔路徑：** `docs/governance/CTK_CORE_MASTER_ROADMAP_V3_2026_12_13.md`