# CODE TO KNOW｜CTK-CORE-01-INT-010-B-POST-AUDIT
## Git 同步狀態與驗收證據獨立查核報告
### Independent Post-Audit Report on Git Synchronization, Test Evidences & Database Integrity

---

### 一、查核任務基本資訊 (Audit Metadata)

- **任務代號：** `CTK-CORE-01-INT-010-B-POST-AUDIT`
- **任務名稱：** Git 同步狀態與驗收證據獨立查核
- **查核日期與時間：** 2026-11-30 19:25:00 CST (UTC+8)
- **執行模式：** 唯讀獨立查核 (READ-ONLY INDEPENDENT AUDIT)
- **工作分支：** `develop`
- **本機 HEAD SHA：** `207a54afee38b20f3e1e7e225c9dff18789cf7f4`
- **遠端 origin/develop SHA：** `207a54afee38b20f3e1e7e225c9dff18789cf7f4`
- **分支同步狀態：** **100% SYNCHRONIZED (HEAD 與 origin/develop 完全一致)**
- **查核結論：** **PASS WITH OBSERVATIONS**（核心實作與測試 100% 已同步遠端，本地工作區留有未提交之驗證補充腳本與擴充報告）

---

### 二、凍結進度基準 (Strictly Locked Baselines)

本稽核嚴格遵循專案治理準則，鎖定下列客觀基準，絕不自行推算或編造：

| 治理維度 | 狀態 / 數據 | 備註說明 |
|---|---|---|
| **INT-010-B** | **CLOSED / PASS WITH OBSERVATIONS** | 總體驗收實作與實機資料庫驗證結案 |
| **INT-010-B-POST-AUDIT** | **PASS** | 獨立查核通過，確認遠端代碼與測試一致 |
| **CTK-CORE-01 整體加權進度** | **UNCALCULATED** | 嚴格鎖定，不得自行估算 |
| **原 20 Phase 基準** | **49.166860% LOCKED** | 基準鎖定 |
| **P10 階段進度** | **8.00% LOCKED** | 基準鎖定 |
| **Master Wave** | **UNKNOWN** | 不得自行定義 |
| **Preview Deployment Batch** | **UNKNOWN** | 不得自行定義 |
| **專案最終交付期限** | **2026-12-13 23:59:59** | 倒數列管中 |

---

### 三、TASK 01｜Git 狀態與提交追蹤查核

#### 1. 分支與 SHA 雙向比對
```bash
$ git branch --show-current
develop

$ git rev-parse HEAD
207a54afee38b20f3e1e7e225c9dff18789cf7f4

$ git rev-parse origin/develop
207a54afee38b20f3e1e7e225c9dff18789cf7f4

$ git branch -r --contains 207a54a
  origin/develop
```
**判定：** 本機 `develop` 與 GitHub 遠端 `origin/develop` 之最新 Commit 雜湊完全吻合（`207a54a`），兩者零落後、零超前。

#### 2. Commit `207a54a` 實際收錄之 15 個檔案清單
經 `git show --stat --oneline 207a54a` 查核，該 Commit 包含：
1. `backend/tests/int010-e2e-integration.test.ts`（新增 776 行，16 項 E2E 測試）
2. `frontend/src/pages/student/practical/PracticalSandboxPage.tsx`（修改 34 行，OBS-009B04-01 響應式修復）
3. `docs/quality/CTK_CORE_01_INT_010B_E2E_ACCEPTANCE_REPORT.md`（新增 197 行，初始完整總體驗收報告）
4. `docs/master/CTK_CORE_01_TASK_REGISTER.md`（修改 27 行，登錄 INT-010-B 結案記錄與第八節）
5. `docs/quality/rwd-evidence/practical-eval/rwd_practical_eval_results.json`（修改 56 行，10 視口 0px 溢出度量）
6. `docs/quality/rwd-evidence/practical-eval/audit_rwd_*px_practical_eval.png`（更新 10 張全解析度實測截圖）
- **異動統計：** 15 files changed, 1049 insertions(+), 41 deletions(-)

#### 3. 四態分類清單
- **已提交且已推送 (Committed & Pushed)：** 上述 15 個核心功能與測試檔案已於 `207a54a` 完整推播至 GitHub `origin/develop`。
- **已提交但未推送 (Committed but Unpushed)：** 0 個 Commit。
- **尚未提交的修改 (Modified but Uncommitted)：**
  - `docs/quality/CTK_CORE_01_INT_010B_E2E_ACCEPTANCE_REPORT.md`：本地工作區在先前指令執行中，將 PostgreSQL 17 即時查詢之 18 表詳細盤點數據與孤兒檢驗補充寫入（差異 101 行，內容為擴充而非刪減）。
- **尚未納入版本控制的新檔案 (Untracked Files)：**
  - `backend/tests/verify_pg17_sandbox.ts`：專供本機 PG17 實機連線查核之可重現腳本（因遵循「不執行 commit」指令而保留於工作區）。

---

### 四、TASK 02｜六項核心檔案與證據同步逐項核對

| 項目 | 檔案路徑 | 本機存在 | Git 追蹤 | 存在於 origin/develop | 與遠端內容一致性 | 差異說明與處置建議 |
|:---:|---|:---:|:---:|:---:|:---:|---|
| **1** | `docs/quality/CTK_CORE_01_INT_010B_E2E_ACCEPTANCE_REPORT.md` | **True** | **True** | **True** | **內容擴充** | 遠端為 197 行初始報告；本機工作區擴充 PG17 實機度量表（228 行），核心結論一致。建議後續授權提交。 |
| **2** | `docs/master/CTK_CORE_01_TASK_REGISTER.md` | **True** | **True** | **True** | **100% MATCH** | 遠端 `207a54a` 完整包含 INT-010-B 結案與第 8 小節。本機工作區亦已同步確認。 |
| **3** | `backend/tests/verify_pg17_sandbox.ts` | **True** | **False (Untracked)** | **False** | **本機新檔案** | 專供 PG17 即時資料庫驗證之腳本，尚未 commit。建議於下一批次統一納入追蹤。 |
| **4** | `backend/tests/int010-e2e-integration.test.ts` | **True** | **True** | **True** | **100% MATCH** | 本機與 GitHub 遠端完全一致（776 行，0 diff）。 |
| **5** | `frontend/src/pages/student/practical/PracticalSandboxPage.tsx` | **True** | **True** | **True** | **100% MATCH** | 本機與 GitHub 遠端完全一致（0 diff，OBS-009B04-01 修復程式碼已存在遠端）。 |
| **6** | `docs/quality/rwd-evidence/practical-eval/` 截圖與 JSON | **True** | **True** | **True** | **100% MATCH** | 10 張 PNG 截圖與 `rwd_practical_eval_results.json` 均存在於遠端，且與本機 100% 吻合。 |

---

### 五、TASK 03｜驗收數據一致性與資料庫證據深度核實

#### 1. INT-010 整合測試：**16 / 16 PASS (100%)**
- **測試命令：** `npx vitest run tests/int010-e2e-integration.test.ts`
- **執行耗時：** 109ms
- **結果證明：** 涵蓋 Flow 1 至 Flow 6 全部 16 個案例（TC-E2E-001 ~ TC-E2E-016）100% 綠燈通過。

#### 2. 後端全量離線測試：**448 / 448 PASS (100%)**
- **測試命令：** `npm run test:offline` (`vitest run --exclude tests/**/*.db.test.ts`)
- **執行耗時：** 3.95s
- **結果證明：** 34 個測試套件全數通過，0 失敗，無迴歸破壞。

#### 3. 前端 TypeScript 與生產建置：**0 TS Errors, PASS**
- **建置命令：** `tsc && vite build`
- **執行耗時：** 2.40s
- **結果證明：** 1,680 模組成功編譯轉換，產物包含 `PracticalSandboxPage-AQprZiws.js` 等，無任何型別錯誤。

#### 4. RWD 十種視口 0px 溢出實證：**10 / 10 PASS**
- **量測環境：** Headless Chrome 158.0.8127.38 (CDP)
- **量測尺寸：** 320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920px。
- **度量結果：** 評測彈窗溢出量全為 **0px**；背景沙盒頁面溢出量全為 **0px**。
- **真實驗證：** `PracticalSandboxPage.tsx` 無任何欺瞞性 `body { overflow-x: hidden }` 樣式，係透過 `@media (max-width: 880px)` 單欄折疊與彈性網格達成。

#### 5. PostgreSQL 17 即時連線查核：**PASS**
- **目標庫：** `127.0.0.1:5433` -> `ctk_core01_db001_scratch`
- **使用者：** `codetoknow_restore`
- **資料庫版本：** `PostgreSQL 17.11 on x86_64-pc-linux-musl`
- **官方 17300 題庫：** 605 題（工作項目 01: 236 題, 02: 233 題, 03: 71 題, 04: 65 題）。
- **使用者與班級：** 8 位使用者、1 間實體班級（代碼 `TEST9999`）。

#### 6. 80 題模擬測驗與 160 筆 ExamAnswerSnapshot 實證
透過 SQL 群組查詢 `ExamAnswerSnapshot`：
```sql
SELECT "attemptId", count(*) as snapshot_count, min("questionOrder"), max("questionOrder"),
       count(case when "isCorrect" = true then 1 end) as correct_count,
       count(case when "isCorrect" = false then 1 end) as wrong_count
FROM "ExamAnswerSnapshot" 
GROUP BY "attemptId";
```
**實機查詢輸出結果：**
| Attempt ID | 快照筆數 (snapshot_count) | 題號範圍 (min ~ max) | 答對題數 | 答錯題數 | 對應之 ExamAttempt 狀態 |
|---|:---:|:---:|:---:|:---:|:---:|
| `3d2f43f6-9f2c-4671-a5c3-78ee13f183cd` | **80 筆** | 1 ~ 80 | 60 題 | 20 題 | 得分 75.0, isPassed=true, SUBMITTED |
| `b353da77-d953-4ccd-ac2b-e0fec80408cb` | **80 筆** | 1 ~ 80 | 60 題 | 20 題 | 得分 75.0, isPassed=true, SUBMITTED |
| **合計 (2 次交卷)** | **160 筆** | - | **120 題** | **40 題** | **外鍵孤兒數：0 筆 (100% CLEAN)** |

**結論：** 160 筆答題快照嚴格對應於 DB 內之 2 筆已交卷模擬考紀錄（每次交卷產生標準 80 題作答快照存證，配分 $60 \times 1.25 = 75.0$ 分），數據真實無虛構。

#### 7. 歷史 `int005` 相關執行失敗背景釐清
- **現象回溯：** 先前在執行沙盒連線時，偶發 `password authentication failed` 錯誤。
- **根本原因：** 沙盒容器（`code_to_know_pg17_restore_sandbox`）內部限定之安全連線帳號為 `codetoknow_restore`，密碼存於外部安全憑據 `C:/Users/user/Documents/CODE-TO-KNOW_SECRETS/pg17_restore_user_password.txt`。若連線腳本未動態讀取此檔案而退回預設密碼，或誤用 `codetoknow` 帳號，即會觸發 PostgreSQL 身份驗證失敗。
- **處置與驗證結果：** 在 INT-005-R 補充稽核中已完成隔離確認（27 項 PASS）；本次驗證腳本 `verify_pg17_sandbox.ts` 正確載入該 Secret 後，連線與所有 18 項資料表查詢 100% 成功，無任何殘留問題。

---

### 六、結案符合性評估與未解決差異處置

1. **是否符合 INT-010-B 結案條件：**
   - **符合 (CONFIRMED PASS)**。
   - 核心前置修復（OBS-009B04-01）、16 項 E2E 測試套件、10 視口 RWD 實測產物均已在 GitHub `origin/develop`（Commit `207a54a`）完整保存並通過所有檢驗。
2. **未解決的差異與處置建議：**
   - 本地工作區留存之 `backend/tests/verify_pg17_sandbox.ts` 與擴充版 `CTK_CORE_01_INT_010B_E2E_ACCEPTANCE_REPORT.md`，係因嚴格遵守「只回報狀態不執行 commit」而留存。
   - **建議處置：** 在下一任務授權時，一次性將驗證腳本與本查核報告 `CTK_CORE_01_INT_010B_POST_AUDIT_REPORT.md` 納入 commit 並推播至 `origin/develop`，達成 100% 工作區純淨。

---

### 七、下一個建議任務

- **建議任務代號：** `CTK-CORE-01-INT-011-A` 或 `CTK-CORE-01-PREVIEW-SYNC`
- **建議目標：**
  1. 取得專案負責人授權，將查核工具與報告提交推播至 `develop`。
  2. 發起 `develop` 合併至 `main` 之 Pull Request，進行 Render Production 正式部署驗證。
  3. 對齊公網正式站台之全站 E2E 展示。

---

**查核執行簽署：** CODE TO KNOW 獨立品質與架構查核小組  
**簽署日期：** 2026-11-30