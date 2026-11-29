# CTK-CORE MASTER ROADMAP RECONCILIATION V2 AUDIT REPORT
## 全核心計畫對齊校正、INT 歷史溯源與交付控制獨立審查報告

**文檔版本：** 2.0.0 (Reconciled & Audited)  
**審查日期：** 2026-11-26  
**審查員：** Antigravity Autonomous Audit Agent  
**任務代號：** `CTK-CORE-MASTER-ROADMAP-002`  
**治理狀態：** ROADMAP AUDIT V2 COMPLETED — PROPOSED  
**基準 Git 分支：** `develop` (HEAD: `6191c652715a4ac225dacb61525fd4a80b706ef1`)  
**審查範圍：** `docs/`, `backend/`, `frontend/`, Git 歷史記錄與資料庫設定

---

## 1. 審查背景與校正緣由 (Audit Background & Reconciliation Objectives)

在先前進行之 `CTK-CORE-MASTER-ROADMAP-001` 盤點報告中，成功釐清了 CORE 計畫總數（僅有 CTK-CORE-01，無 CORE-02/03）以及架構 Phase 總數（20 個）。然而，經專案負責人獨立核對，發現該報告第 D 節對垂直整合批次（INT-001～INT-006）的歷史描述，與專案已通過之正式驗收文件存在顯著歧異（將架構模組 Step 2 認證等錯置為 INT-001）。

此外，原報告所估計之「剩餘 10.5 人天」未提供透明的加總明細，且使用了缺乏統計量化模型的「95%、98% 成功機率」。

為落實 CODE TO KNOW 最高治理原則（誠實工程、零幻覺、零未經授權變更），本次 `CTK-CORE-MASTER-ROADMAP-002` 依據專案真實歷史檔案、Prisma 映射與 Git 歷程進行深度校正，重構正確的對照表，並建立嚴格的分級交付控制計畫。

---

## 2. INT-001～INT-006 歷史紀錄獨立溯源與差異校正 (Reconciliation of INT Batches)

### 2.1 權威核實對照表
本表以 `docs/master/CTK_CORE_01_TASK_REGISTER.md` 第八節、Git Commit `5bb4c2a` 以及 `docs/quality/` 下各批次獨立驗收報告為唯一真理基準：

| INT 代號 | 原始註冊任務名稱 | 實際交付內容 | 權威驗收證據 | 正式狀態 |
| :---: | :--- | :--- | :--- | :---: |
| **INT-001** | **Batch 1: 官方學科題庫端對端學習與練習系統** | 605 題官方學科題庫 Seed 入本機 PG17 庫、4 大工作項目分類、`/api/questions`、`TheoryPracticePage` 真實 API 串接與刷題流程 | Git Commit `5bb4c2a`、`backend/prisma/seeds/` | **PASS** |
| **INT-002** | **Batch 2: 80 題分層抽題模擬考與錯題本生命週期** | `/api/exams/generate`（31+31+9+9 抽題）、`/api/exam-attempts/:id/submit`（伺服器唯一算分快照、防作弊脫敏）、錯題本連續 2 次答對解除掌握狀態機、`MockExamPage` 串接 | `docs/quality/CTK_CORE_01_INT_002_MOCK_EXAM_SCORING_REPORT.md` | **PASS** |
| **INT-003** | **Batch 3: 五大官方術科題組學習與沙盒代碼保存** | 勞動部 17300 規範 5 大題組（104301~05）71 步驟種子寫入、Version A (官方素材) 與 Version B (影音串流) 雙版本隔離、`/api/practical-progress` 步驟檢核與 HTML/CSS/JS 代碼快照持久化、`CodeEditorPage` 與 `PracticalLearningPage` 雙向同步 | `docs/quality/CTK_CORE_01_INT_003_PRACTICAL_LEARNING_REPORT.md` | **PASS** |
| **INT-004** | **Batch 4: 學生學習歷程與教師班級管理展示流程** | 學習成效進度 API、教師班級成效儀表板（平均分、錯題排行、術科完成率）、`StudentDashboardPage` & `TeacherDashboardPage` 真實數據串接、RBAC 與 IDOR 越權防護驗證 | `docs/quality/CTK_CORE_01_INT_004_STUDENT_TEACHER_ADMIN_REPORT.md` | **PASS** |
| **INT-005** | **Batch 5: 比賽展示總體驗收、資安回歸與備份還原演練** | 全流程端對端驗收（27/27 項全通）、跨平台/RWD 視覺巡檢、備份完整性查核；含 `INT-005-R` 獨立庫災難還原演練與 `5-R-Audit` 補充稽核（336/336 測試全通） | `docs/quality/CTK_CORE_01_INT_005_FINAL_ACCEPTANCE_REPORT.md` | **PASS** |
| **INT-006** | **Batch 6: 學生學習數據中心、研讀時長追蹤、四大工作項目進度與錯題本閉環整合** | `POST/GET /api/student/study-time`（防溢位原子累加、`useStudyTimer` Hook）、官方 605 題四大工作項目動態進度（`GET /api/student/progress-analytics`）、`POST /api/wrong-questions/record`、`LearningProgressPage.tsx` 全面重構 | `docs/quality/CTK_CORE_01_INT_006_FINAL_ACCEPTANCE_REPORT.md` | **PASS** |

### 2.2 差異記錄與根本原因分析 (Discrepancy Root Cause)
- **差異現象：**
  - Roadmap V1 誤將 `INT-001` 記述為「認證與授權真實化（JWT/Cookie、CSRF、RBAC 權限分離）」。
  - 誤將 `INT-002` 記述為「學術理論教材與進度儲存真實化」。
  - 誤將 `INT-003` 記述為「實戰演練與程式碼執行環境整合」。
  - 誤將 `INT-004` 記述為「智慧題庫與全功能測驗引擎」。
  - 誤將 `INT-005` 記述為「學習進度中心與個人化 AI 助教打通」。
- **根本原因：**
  - 在 Roadmap V1 編輯時，審查員混淆了 `CTK_CORE_01_CORE_FIRST_TRANSITION_PLAN.md` 第五節所列的「10 大架構建置步驟（Step 2: Identity & Permissions, Step 4: Exam & Answer...）」與專案為了 12/13 比賽衝刺所規劃的「五大垂直整合發布批次（Batch 1～Batch 5 + Batch 6）」。
  - 事實上，「認證與授權（Auth/RBAC）」早於 Wave 2 Batch 3 (`W2B3`) 與 Step 2 即已作為底層基礎設施實作就緒，並非 `INT-001`；`INT-001` 是官方學科 605 題題庫與刷題端對端練習系統。
- **糾正措施：**
  - 廢棄 Roadmap V1 第 D 節之錯誤描述。
  - 在 `CTK_CORE_MASTER_ROADMAP_V2_2026_12_13.md` 中以本報告 2.1 節之表格為準，建立三套完全獨立之映射體系。

---

## 3. 三套系統獨立性核對 (Tri-System Separation Audit)

審查確認專案存在三套必須並行、具備不同粒度與用途的進度系統，絕不可相互混淆：

```
┌─────────────────────────────────────────────────────────────────────────┐
│                      全專案三套獨立對照體系                             │
├─────────────────────────────────────────────────────────────────────────┤
│ 體系 A: 全平台架構階段 (P01 ~ P20)                                      │
│ - 粒度：巨觀產品生命週期 (20 Phases, 226 UIDs, 100% 總權重)              │
│ - 用途：衡量全平台架構完整性，鎖定基線進度 49.166860%                    │
├─────────────────────────────────────────────────────────────────────────┤
│ 體系 B: CTK-CORE-01 核心轉型步驟 (Step 1 ~ Step 10)                     │
│ - 粒度：核心平台架構建置順序 (DB基礎 -> 權限 -> 題庫 -> 測驗 -> 驗收)    │
│ - 用途：指引資料庫與後端模組之底層工程相依順序                          │
├─────────────────────────────────────────────────────────────────────────┤
│ 體系 C: 垂直整合發布批次 (INT-001 ~ INT-010)                           │
│ - 粒度：可展示、可測試之端對端切片 (DB + BE + FE + TEST 垂直貫穿)        │
│ - 用途：驅動 2026-12-13 最終交付，直接對應驗收與展示成果                │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 4. 工程量加總與可行性模型校正 (Workload & Feasibility Calibration)

### 4.1 剩餘工作量精確拆解（澄清 10.5 人天之計算來源）
經嚴格重算，先前報告中提及之「10.5 人天」經確認為 **P0 關鍵路徑（9.0 人天）** 加上 **P1 術科沙盒增強（1.5 人天）** 之總和：

1. **P0 核心最低交付範疇（必須在 12/13 前完成）：**
   - `INT-007-B`（弱點運算服務）：1.5 人天
   - `INT-007-C`（推薦卡片與跳轉閉環）：1.5 人天
   - `INT-008`（測驗深化與成果報告）：2.0 人天
   - `INT-010`（全站導覽與跨模組 E2E 總驗收）：2.0 人天
   - `Final Rehearsal`（演練、壓測、成果展示錄製）：2.0 人天
   - **P0 合計：9.0 人天**
2. **P1 建議交付範疇（建議在 12/13 前完成）：**
   - `INT-009`（術科沙盒程式碼自動評測）：1.5 人天
   - **P0 + P1 合計：9.0 + 1.5 = 10.5 人天**
3. **P2 延後範疇（12/14 之後進行，不佔用衝刺資源）：**
   - 教師全班批次弱點雷達、出題審查流程、管理後台進階審計：7.5 人天。

### 4.2 可行性評估方法糾正（由百分比改為等級與證據模型）
原報告中「95%、98%」等數值缺乏機率分佈模型支持，本次校正全面改採國際工程標準之可行性分級（HIGH / MEDIUM / LOW），並附帶客觀判定依據：

- **P0 最低交付可行性評級：HIGH（高）**
  - **判定依據：** 總可用純工程天數為 14 天（扣除彩排 3 天），P0 需求為 9.0 人天，工程緩衝時間高達 **5.0 天（緩衝比率 35.7%）**。前置 INT-001～INT-006 已打通 80% 資料模型與 API，風險極低。
- **P0 + P1 完整核心交付可行性評級：MEDIUM-HIGH（中高）**
  - **判定依據：** 合計工程量為 10.5 人天，緩衝時間為 **3.5 天（緩衝比率 25.0%）**。只要 `INT-007-B` 於 11/27 順利取得 PO 核准並啟動，時間依然充裕。
- **P0 + P1 + P2 全量交付可行性評級：LOW（低 / 嚴格不可行）**
  - **判定依據：** 若納入 P2，總工期膨脹至 18.0 人天，超出可用 14 天上限，必將引發驗收標準妥協或系統品質崩潰。因此 P2 延後是確保 12/13 準時交付之關鍵防線。

---

## 5. 治理狀態與未核准邊界查核 (Governance Boundaries)

本審查逐項核定各候選任務之正式狀態，杜絕未授權執行：

1. **`INT-007-A`：** `DESIGN ACCEPTANCE COMPLETED / PROPOSED`（規格已完成 V2.2 審查，設計通過，但尚未被授權實作）。
2. **`INT-007-B`：** `IMPLEMENTATION PENDING PO APPROVAL`（待專案負責人明確下達指令後始得開始寫代碼）。
3. **`INT-007-C`：** `PENDING`（依賴 INT-007-B）。
4. **`INT-008`～`INT-010`：** `CANDIDATE / PROPOSED`（為控制交付所規劃之候選批次，尚未正式立項）。
5. **程式碼與環境邊界確認：** 本次任務為純唯讀與文檔校正，**未修改**任何功能代碼、Prisma Schema、Migration 腳本，**未連線** Supabase，**未發起** Render 部署，**未執行** Git 提交。

---

## 6. 進度基準保護宣告 (Baseline Integrity)

本審查確認以下進度數值維持絕對凍結：
- **CODE TO KNOW 原始整體進度：** `49.166860% LOCKED`
- **原始 P10 階段進度：** `8.00%`
- **CTK-CORE-01 加權完成率：** `UNCALCULATED`
- **Master Wave 進度：** `UNKNOWN`
- **Preview Batch 進度：** `UNKNOWN`

本校正報告與 V2 控制計畫之發布，屬於治理規格校正，**不代表專案整體架構進度自動遞增**。

---

**審查簽核：** Antigravity Quality & Governance Assurance  
**紀錄存檔：** `docs/quality/CTK_CORE_MASTER_ROADMAP_RECONCILIATION_V2_AUDIT.md`