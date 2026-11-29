# CODE TO KNOW｜Wave 1 Batch 1 至 Batch 2 交接文件
# 核心學習體系深化第二批啟動依據與實施規格

- **交付日期**：2026-11-19
- **第一批狀態**：**PASS（100% 達成第一批所有查核與實作項目）**
- **承接階段**：Wave 1 Batch 2（P01–P04 核心學習內容深化與頁面職責收斂）
- **Git 基準**：develop（HEAD: 763d649）

---

## 一、第一批（Batch 1）交付資產清單

Batch 1 已建立並驗收以下高標準交付資產，作為 Batch 2 開發的單一可信依據：

### 1. 核心程式碼與測試工具
1. `frontend/src/utils/practicalTaskCodeMap.ts`
   - 解決 `ISS-INC-003`，提供官方 1~5 題號、104301~104305 檢定代碼、全碼、元資料集中映射、非官方主題過濾與 LocalStorage 相容鍵值產生器。
2. `frontend/tests/practical-task-code-map.test.ts`
   - 14 項自動化驗收測試案例，100% 通過。

### 2. 規範與權威文件
1. `docs/README.md`：解決 `ISS-DUP-003`，確立 `docs/master/` 為唯一權威基準目錄。
2. `docs/master/wave1/WAVE1_EXECUTION_PLAN.md`：Wave 1 三批次執行計畫與架構里程碑。
3. `docs/master/wave1/batch1/W1B1_UID_SCOPE_AND_TRACEABILITY.md`：P01~P04 37 項正式 UID 與 Issues 完整對照追蹤矩陣。
4. `docs/master/wave1/batch1/W1B1_IMPLEMENTATION_REPORT.md`：第一批實施明細與安全確認清單。
5. `docs/master/wave1/batch1/W1B1_VALIDATION_REPORT.md`：第一批 61 檔案、651 案例 100% 通過之測試日誌與打包驗證紀錄。

---

## 二、第二批（Batch 2）目標範疇與核心任務

Batch 2 將進入核心學習內容的具體深化，權重占 Wave 1 之 33.33%。請嚴格依照以下規劃執行：

### 1. 術科題組二、三、四內容深化（對應 P02, ISS-INC-001）
- **現況**：目前題組一與題組五之實作步驟、提示與驗收標準最為完整；題組二、三、四需依據勞動部 112/113/114 最新檢定規範擴充步驟細節。
- **任務**：
  - 在 `frontend/src/data/practicalTasks.ts` 及其相依檔案中，將題組二（運動休閒廣場）、題組三（線上資訊展）、題組四（國家公園介紹）之教學步驟、版面規劃、HTML/CSS 關鍵驗證點補齊至同等完整度。
  - 確保各題組之版面配置（如頁首、選單、內容區、版權宣告）皆與官方規範完全相符。

### 2. 集中式代碼對照模組全面串接（對應 P02, P04, ISS-INC-003）
- **任務**：
  - 將 Batch 1 完成之 `practicalTaskCodeMap.ts` 引入 `PracticalLearningPage.tsx`、`StudentPracticalHubPage.tsx` 及 `PracticalSandboxPage.tsx`。
  - 替換頁面內分散的題號判斷邏輯，統一呼叫 `toTaskNumber`、`toExamCode` 與 `getOfficialTaskMeta`。
  - 確保「台灣美食」等自訂或展示題組透過 `isNonOfficialTopic` 正確標記為自訂展示，不影響正式 5 大題組進度計算。

### 3. 程式編輯器與檢定沙盒介面職責收斂（對應 P03, ISS-DUP-001）
- **任務**：
  - 在 `CodeEditorPage.tsx`（基礎線上輕量程式練習）加入引導橫幅或提示：若學生欲進行丙級術科多檔案檢定試題實作，引導前往 `PracticalSandboxPage.tsx`。
  - 在 `PracticalSandboxPage.tsx`（檢定級虛擬工作區）強化檔案樹結構與版面即時驗證指引。
  - 維持既有兩個頁面的獨立可用性，不進行暴力刪除或造成路徑失效。

### 4. 學科題庫完整性與驗證機制（對應 P01）
- **任務**：
  - 檢視 `official-theory-question-bank.test.ts` 及學科題庫資料來源，確認丙級網頁設計 4 大科目與共同科目題庫資料之完整性。
  - 確保題目分類標籤（工作項目 01~04）清楚明確。

---

## 三、第二批進場安全檢查清單

進入 Batch 2 開發前，必須再次確認：
- [x] Git branch 維持在 `develop`。
- [x] 未提交任何未授權的 commit 或 push。
- [x] 離線測試 61 檔案、651 案例持續保持 100% 通過。
- [x] `npm run build --prefix frontend` 零型別錯誤、零建置失敗。
- [x] 資料庫保持離線防護狀態，不觸動任何 Prisma Migration。

---

## 四、交接簽署

- **交付方**：Wave 1 Batch 1 執行小組
- **接收方**：Wave 1 Batch 2 實施小組
- **判定結果**：具備正式啟動 Batch 2 條件，准予進場。
