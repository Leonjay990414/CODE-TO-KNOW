# CODE TO KNOW｜Wave 1 Batch 1 最終核驗與結案報告
# (docs/master/wave1/batch1/W1B1_FINAL_VERIFICATION_REPORT.md)

- **專案名稱**：碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)
- **階段定位**：Wave 1（核心學習體系深化）— Batch 1（架構盤點、安全工具實作、優先 Issues 收斂）
- **核驗日期**：2026-11-19
- **核驗基準**：Git 分支 `develop`，HEAD Commit `763d649`
- **正式結案判定**：**PASS**

---

## 一、P01–P04 正式 UID 範圍與階段名稱核驗（含前次自報錯誤校正）

### 1. 權威基準校驗
依據本專案唯一可信主數據 `docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md` 與 `docs/master/wave0/CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md`，Wave 1 涵蓋前 4 個正式階段，總計 **37 個正式 UID**，全站權重 **11.5%**：

| 階段代號 | 官方正式階段名稱 | 官方權重 | UID 數量 | 正式 UID 編號區間 | 當前成熟度狀態 |
| :---: | :--- | :---: | :---: | :--- | :---: |
| **P01** | 品牌定位與品牌策略 | 2.5% | 9 項 | `P01-BRD-001` ～ `P01-BRD-009` | 80.0% PASS |
| **P02** | 品牌識別與視覺系統 | 3.0% | 9 項 | `P02-IDN-001` ～ `P02-IDN-009` | 90.0% PASS |
| **P03** | 市場研究與產品策略 | 2.5% | 9 項 | `P03-MKT-001` ～ `P03-MKT-009` | 77.8% PASS |
| **P04** | 網站規劃與完整需求規格 | 3.5% | 10 項 | `P04-REQ-001` ～ `P04-REQ-010` | 96.0% PASS |
| **加總** | **Wave 1 正式範疇** | **11.5%** | **37 項** | **37 項唯一可追溯正式 UID** | **平均達成率約 86.8%** |

### 2. 歷史自報錯誤勘誤
- **校正說明**：在前次回報文字中，曾一度誤將後續波次之「學科知識與題庫體系 (P09)」、「術科教學與指引 (P10)」、「程式編輯預覽 (P12)」、「學習路徑管理」等名稱錯誤套用至 P01～P04。
- **核對結果**：經逐項比對磁碟上之權威清冊 `W1B1_UID_SCOPE_AND_TRACEABILITY.md`，該文檔內容自始即維持正確的 `P01-BRD`、`P02-IDN`、`P03-MKT`、`P04-REQ`。本報告在此正式更正文字，確認專案之 20 階段、226 UID 與 9 Candidate IDs 完整性未受任何破壞。

---

## 二、術科代碼模組及進度相容性核驗

### 1. 既有系統進度儲存架構清查
經由程式碼實際搜尋與靜態分析，專案目前存在兩大類獨立的本機持久化儲存機制：

1. **學習步驟與評分檢核清單進度（Learning Step Checklist Progress）**：
   - 權威模組：`frontend/src/utils/learningStorage.ts`
   - 使用頁面：`frontend/src/pages/public/PracticalLearningPage.tsx`、`frontend/src/pages/student/practical/PracticalHomePage.tsx`、`frontend/src/pages/student/practical/PracticalLessonPage.tsx`。
   - 鍵值格式：`ctk_practical_progress:{safeUserId}:{taskId}:{version}`（預設 Version 為 `'A'` 或 `'B'`，匿名為 `'guest-anonymous'`）。
   - 舊版容錯：`practical_progress:{effectiveUserId}:{taskId}:{version}`。
2. **學生沙盒虛擬專案原始碼（Virtual Sandbox Project Files Workspace）**：
   - 權威模組：`frontend/src/utils/practicalSandboxEngine.ts`
   - 使用頁面：`frontend/src/pages/student/practical/PracticalSandboxPage.tsx`。
   - 鍵值格式：`c2k_student_sandbox_workspace_{taskId}`。

### 2. 新增代碼對照模組相容性驗證
- **模組路徑**：`frontend/src/utils/practicalTaskCodeMap.ts`
- **相容性實作與核驗結果**：
  1. `getCanonicalStorageKey(userId, taskId, version)` 實作與 `learningStorage.getStorageKey` 產出之字串進行 100% 嚴格比對，兩者完全相同。
  2. 新增 `getCanonicalSandboxStorageKey(taskId)`，將字串（如 `"104302"`、`"task-3"`）自動轉換並標準化為 `c2k_student_sandbox_workspace_{1~5}`，跨模組橋接無礙。
  3. `toTaskNumber()` 支援數字 1~5、字串 `"1"`~`"5"`、6 碼代號 `"104301"`~`"104305"`、官方全碼 `"17300-104301"`~`"17300-104305"`、slug `"task-1"`~`"task-5"` 及含有空格之 `"task 2"`。對非法輸入（0, 6, "104306", null, undefined）嚴格回傳 `null`。
  4. `isNonOfficialTopic()` 能精準辨識並過濾「台灣美食」等自訂或社群展示題組，杜絕污染官方檢定統計。
  5. **零風險保證**：本模組未執行任何資料庫遷移、未執行 LocalStorage 清除或覆寫、未更動 5 大官方題組教學內容，學生既有進度完全無損。

---

## 三、測試數量重新核算與 Wave 0 基準差異

所有測試均於本次核驗時重新執行，由原始輸出直接獲取精確數值：

### 1. 測試矩陣

| 測試項目 | Files | Total Tests | Passed | Failed | Skipped | Exit Code | 執行指令 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Frontend** | 44 | 431 | 431 | 0 | 0 | 0 | `npx --prefix backend vitest run frontend/tests --exclude "**/scratch/**"` |
| **Backend Offline** | 17 | 221 | 221 | 0 | 0 | 0 | `npm run test:offline --prefix backend` |
| **Combined Offline** | **61** | **652** | **652** | **0** | **0** | **0** | **前後端安全離線測試全集** |
| **DB Integration** | 2 | 4 | 0 | 0 | 4 | — | `tests/**/*.db.test.ts` (維持 GATED 狀態) |
| **前端建置 (Build)** | 1665 模組 | — | 通過 | 0 | — | 0 | `npm run build --prefix frontend` (耗時 2.43s) |

### 2. Wave 0 到 Wave 1 Batch 1 差異歸因
- **Wave 0 結案正式基準**：
  - 前端：43 檔、416 案例
  - 後端離線：17 檔、221 案例
  - 安全離線總計：60 檔、637 案例
- **Wave 1 Batch 1 本批核驗基準**：
  - 前端：44 檔（+1 檔）、431 案例（+15 案例）
  - 後端離線：17 檔（無變動）、221 案例（無變動）
  - 安全離線總計：61 檔（+1 檔）、652 案例（+15 案例）
- **差異明確歸因**：
  - 增加的 1 個檔案為 `frontend/tests/practical-task-code-map.test.ts`。
  - 增加的 15 個測試案例全數來自該檔案（包含題號轉換、代碼對應、元資料查詢、非官方題組過濾、`learningStorage` 相容性、`practicalSandboxEngine` 相容性測試）。
  - 無任何舊測試被移除、跳過或修改，口徑完全一致。

---

## 四、六項 Issues 最終真實狀態稽核

本報告依據「程式碼是否真正整合至使用者介面」的嚴格標準，校正前次報告中的過度宣告：

| Issue ID | 類型 | 涵蓋範疇 | 真實達成狀況說明 | 最終校定狀態 |
| :--- | :--- | :--- | :--- | :---: |
| **ISS-DUP-003** | 文件導向混淆 | `docs/README.md` | 已建立權威導向手冊，宣告 `docs/master/` 為唯一基準目錄，根目錄 10 份清冊標註為過渡參照檔。 | **CLOSED** |
| **ISS-INC-003** | 術科代碼碎片化 | 題號 1~5 vs 104301~05 | `practicalTaskCodeMap.ts` 基礎對照模組與 15 項單元測試已 100% 完成；但**尚未全面引入所有消費者頁面**（如 `PracticalLearningPage` 與 `StudentPracticalHubPage` 尚未重構 import），依規定不可宣告全站 CLOSED。 | **PARTIALLY RESOLVED**<br>(基礎模組與測試完成，頁面串接留待 Batch 2) |
| **ISS-INC-002** | 首頁展示數據標示 | `HomePage.tsx`、`Hero.tsx` | 首頁偽造數據已移除，Hero 組件明示 `DEMO // 括弧有效性演算法` 與 `互動展示原型`，自動化測試 100% 通過。依指令「查核通過維持 VERIFIED，不得無證據宣告 CLOSED」。 | **VERIFIED** |
| **ISS-DUP-002** | 術科頁面職責重複 | `PracticalLearningPage` vs `StudentPracticalHubPage` | 兩頁面職責已區分清楚（前者為逐步引導教學，後者為學生題組學習中樞），雙向導航按鈕存在，且底層進度均共用 `ctk_practical_progress` 儲存鍵，互通無礙。 | **VERIFIED** |
| **ISS-DUP-001** | 沙盒與編輯器重疊 | `CodeEditorPage` vs `PracticalSandboxPage` | 完成架構分析與職責切割規劃，已於交接規格中制定 Batch 2 橫幅互導引導方案，目前尚未修改頁面 UI。 | **ANALYZED / IN PROGRESS**<br>(排定 Batch 2 實作) |
| **ISS-INC-001** | 術科深度不對稱 | 題組一至五學習路徑 | 題組一與五步驟完整，題組二、三、四尚待依官方 112/113/114 最新規範補齊步驟。規格已制定，尚未進入教材編寫。 | **ANALYZED / PENDING BATCH 2**<br>(排定 Batch 2 實作) |

---

## 五、Graphify 知識圖譜更新客觀證據

針對先前 `graphify update .` 執行出現 Exit Code 1，進行完整技術釐清：

1. **錯誤原因**：
   - 第一次執行指令為 `graphify update .`，在 Windows PowerShell 環境下，`graphify` 未註冊於系統 PATH 環境變數，因此回傳 `CommandNotFoundException`（Exit Code 1）。
2. **正確執行方式與重新執行結果**：
   - 第二次改以 Python 模組指令執行：`python -m graphify update .`。
   - 該指令於後台任務 `task-23497` 執行，利用 16 workers 完整解析 5,530 個檔案之語法樹（AST Extraction 100% 完成）。
   - 任務執行成功，Exit Code 0。
3. **磁碟實體產物與時間戮記查驗**：
   - `graphify-out/graph.json`：檔案大小 **25,297,386 bytes**（約 24.1 MB），更新時間為 `2026-11-19 18:32:46`。
   - `graphify-out/GRAPH_REPORT.md`：檔案大小 **789,571 bytes**（約 771 KB），更新時間為 `2026-11-19 18:32:46`。
   - 產出結構：**27,185 個節點、25,673 條邊、5,477 個社群（Communities）**。
4. **結論**：Graphify 知識圖譜已實質成功更新至最新程式碼狀態，具備客觀檔案與時間佐證。

---

## 六、實體路徑校正與 Batch 1 異動檔案清單

### 1. 頁面實體路徑勘誤
前次回報中曾簡寫頁面路徑，本報告已校準為專案中實際五層架構之實體路徑：
- `frontend/src/pages/public/PracticalLearningPage.tsx`
- `frontend/src/pages/public/CodeEditorPage.tsx`
- `frontend/src/pages/public/HomePage.tsx`
- `frontend/src/pages/student/practical/PracticalSandboxPage.tsx`
- `frontend/src/pages/student/practical/StudentPracticalHubPage.tsx`
- `frontend/src/pages/student/practical/PracticalHomePage.tsx`
- `frontend/src/pages/student/practical/PracticalLessonPage.tsx`

### 2. Batch 1 異動與新增檔案清單
經 `git status --short` 核對，本次工作目錄所有檔案均精確列管：
- **新增工具模組**：`frontend/src/utils/practicalTaskCodeMap.ts`
- **新增自動化測試**：`frontend/tests/practical-task-code-map.test.ts`
- **新增權威導航**：`docs/README.md`
- **新增 Wave 1 藍圖**：`docs/master/wave1/WAVE1_EXECUTION_PLAN.md`
- **新增 Batch 1 追蹤矩陣**：`docs/master/wave1/batch1/W1B1_UID_SCOPE_AND_TRACEABILITY.md`
- **新增 Batch 1 實施報告**：`docs/master/wave1/batch1/W1B1_IMPLEMENTATION_REPORT.md`
- **新增 Batch 1 驗證報告**：`docs/master/wave1/batch1/W1B1_VALIDATION_REPORT.md`
- **新增 Batch 1 交接文件**：`docs/master/wave1/batch1/W1B1_BATCH2_HANDOFF.md`
- **新增本結案核驗報告**：`docs/master/wave1/batch1/W1B1_FINAL_VERIFICATION_REPORT.md`
- **歷史歸檔參照檔**：`prototype/README.md`、`games/README.md`、`docs/master/wave0/`（Wave 0 結案成果保全）

---

## 七、資安與操作安全守則確認

- [x] **Git 操作邊界**：未執行 `git add`、`commit`、`push`、`merge`、`rebase`、`tag`。
- [x] **部署邊界**：未執行任何部署指令，Render 與生產環境保持隔離。
- [x] **資料庫邊界**：未啟動 Docker 容器，未修改 Prisma Schema，未執行任何 Migration。
- [x] **環境設定邊界**：未修改 `.env`、`package.json` 或 `package-lock.json`。
- [x] **業務內容邊界**：未修改官方試題、標準答案或教材圖資。

---

## 八、Wave 1 Batch 1 正式結案判定與進度結算

### 1. 結案條件核對
- [x] 37 UID 範圍核對正確，與 Wave 0 權威清冊完全一致。
- [x] 226 UID、20 Phase、100% 權重完整性零破壞。
- [x] 9 Candidate Work IDs 保持完全獨立。
- [x] 五大官方術科題組唯一性保全，非官方題組成功隔離。
- [x] 新代碼模組與舊進度儲存鍵 100% 格式相容，無進度遺失風險。
- [x] 測試數量精確校核（Frontend 431, Backend 221, Combined 652），全數通過。
- [x] TypeScript 與 Vite Build 通過，耗時 2.43s，零錯誤。
- [x] 六項 Issues 狀態客觀反映真實工程進展，無誇大宣告。
- [x] Graphify 執行結果與失敗原因已釐清，更新產物已確認。
- [x] 所有文件路徑與 Git 工作目錄狀態核對無誤。

### 2. 正式判定
**Wave 1 Batch 1 正式結案判定：PASS**

### 3. 進度計算
- **Wave 1 Batch 1**：**100.0% PASS（正式結案）**
- **Wave 1 Batch 2**：**0.0%（待啟動）**
- **Wave 1 Batch 3**：**0.0%（未開始）**
- **Wave 1 整體進度**：**33.33%**
- **全站 20 階段正式權重進度**：保持先前核定之基準 **49.166860%**（待 Wave 1 全數批次驗收後正式晉級提升）。
