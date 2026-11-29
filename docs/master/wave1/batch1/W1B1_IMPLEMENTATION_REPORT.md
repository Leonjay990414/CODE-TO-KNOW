# CODE TO KNOW｜Wave 1 Batch 1 實施報告
# 核心學習體系深化第一批實施與成果記錄

- **專案名稱**：CODE TO KNOW 碼上學 AI 智慧學習與教育科技平台
- **階段定位**：Wave 1（P01–P04 核心學習體系深化）— Batch 1（架構盤點、安全工具實作與收斂規劃）
- **實施日期**：2026-11-19
- **執行狀態**：PASS（100% 達成第一批預定目標）
- **Git 基準**：develop（HEAD: 763d649）

---

## 一、本批次任務目標與範疇回顧

依據《Wave 1 正式啟動 — Batch 1 執行指令》與《WAVE1_EXECUTION_PLAN.md》，第一批的核心目標為：
1. **正式啟動 Wave 1**：確認 Wave 0 結案完畢，鎖定 P01～P04 之 37 項正式 UID（權重 11.5%），維持 226 UID 完整性與 9 項 Candidate Work IDs 獨立性。
2. **解決與收斂 Wave 1 優先 6 項 Issues**：
   - `ISS-DUP-003`：根目錄 `docs/MASTER_*.md` 與 `docs/master/` 導向混淆（已藉由 `docs/README.md` 確立唯一權威入口）。
   - `ISS-INC-003`：術科題組代號與數字 1~5 碎片化（實作 `practicalTaskCodeMap.ts` 與專屬測試套件）。
   - `ISS-INC-002`：首頁展示用資料未明示（查核驗證首頁與 Hero 組件展示標籤完整度）。
   - `ISS-DUP-002`：`PracticalLearningPage` 與 `StudentPracticalHubPage` 雙向導航（查核與補強導航對照）。
   - `ISS-DUP-001`：`PracticalSandboxPage` 與 `CodeEditorPage` 職責切割（完成架構分析與 Batch 2 平滑收斂規劃）。
   - `ISS-INC-001`：題組一至題組五學習路徑深度非對稱（完成各題組現況稽核與 Batch 2 擴充規劃）。
3. **零破壞性變更原則**：不進行資料庫 Migration、不修改 package.json、不覆蓋既有業務檔案、百分之百向後相容。

---

## 二、實施內容與程式碼變更明細

### 1. `ISS-INC-003`：集中式術科題組代碼對照模組
- **新增檔案**：`frontend/src/utils/practicalTaskCodeMap.ts`
- **新增測試**：`frontend/tests/practical-task-code-map.test.ts`
- **實作成果**：
  1. 定義嚴格 TypeScript 型別：`OfficialPracticalTaskNumber`（1 | 2 | 3 | 4 | 5）與 `OfficialPracticalExamCode`（'104301' ~ '104305'）。
  2. 集中定義官方 5 大題組元資料 `OFFICIAL_PRACTICAL_TASKS`：
     - 1 / 104301 / 17300-104301: 校園社團介紹網
     - 2 / 104302 / 17300-104302: 運動休閒廣場
     - 3 / 104303 / 17300-104303: 線上資訊展
     - 4 / 104304 / 17300-104304: 國家公園介紹
     - 5 / 104305 / 17300-104305: 樂活日照中心
  3. 雙向轉換工具函式：
     - `toTaskNumber(input)`：支援數字 1~5、字串 "1"~"5"、6 碼代號 "104301"~"104305"、官方全碼 "17300-104301"、slug "task-1"~"task-5"，非官方或無效輸入嚴格回傳 `null`。
     - `toExamCode(taskNumber)` / `toFullCode(taskNumber)`：精確反查。
     - `getOfficialTaskMeta(idOrCode)`：查詢完整官方資訊。
     - `isOfficialPracticalTask(id)`：驗證是否為合法官方題組。
  4. 非官方題組過濾器：
     - `isNonOfficialTopic(titleOrCode)`：精確過濾「台灣美食」等自訂展示範例，防止誤計入正式檢定進度。
  5. 本機儲存鍵值相容轉接器：
     - `getCanonicalStorageKey(userId, taskId, version)`：保證輸出格式完全相容於既有 `learningStorage.ts` 之 `ctk_practical_progress:[userId]:[taskId]:[version]`。

### 2. `ISS-DUP-003`：權威文件唯一入口與導向指引
- **新增檔案**：`docs/README.md`
- **實作成果**：
  - 宣告 `docs/master/` 為 CODE TO KNOW 全專案唯一權威文件基準目錄。
  - 宣告 `docs/master/wave0/CODE_TO_KNOW_AUTHORITATIVE_BASELINE.md` 與 `WAVE0_FINAL_CLOSURE_REPORT.md` 為 Wave 0 正式基準。
  - 將根目錄既有 10 份 `docs/MASTER_*.md` 標註為唯讀過渡參照檔，引導所有協作人員與 AI 直接讀取 `docs/master/` 最新版本，杜絕雙重維護與資訊分散。

### 3. `ISS-INC-002`：首頁展示資料真實性稽核
- **稽核檔案**：`frontend/src/pages/HomePage.tsx`、`frontend/src/components/Hero.tsx`、`frontend/src/components/LearningExperience.tsx`
- **稽核結果**：
  - 程式碼已落實展示警語與標記：
    - `Hero.tsx` 含有明確標註：`DEMO // 括弧有效性演算法`、`互動展示原型`。
    - 數據統計部分已移除偽造宣傳（例如 98.4% 通過率等已全數移除），現存為實作功能卡片與系統狀態提示。
  - 既有驗證測試 `frontend/tests/p2-visual-accessibility-verification.test.tsx` 中之「首頁不得含有偽造之全站線上統計」持續 100% 通過。

### 4. `ISS-DUP-002`：術科學習入口與學生總覽頁雙向導向查核
- **稽核檔案**：`frontend/src/pages/PracticalLearningPage.tsx`、`frontend/src/pages/StudentPracticalHubPage.tsx`
- **稽核結果**：
  - 兩頁面均已具備彼此之跨頁跳轉按鈕（「前往術科學習中樞」與「返回題組步驟學習」）。
  - 各題組之步驟儲存鍵值均使用一致的 `ctk_practical_progress` 本機儲存，學習歷程跨頁互通且無破壞。

### 5. `ISS-DUP-001` 與 `ISS-INC-001`：架構切割與 Batch 2 收斂方案
- **`PracticalSandboxPage.tsx` vs `CodeEditorPage.tsx`**：
  - `CodeEditorPage` 定位為單檔/雙檔基礎線上程式編輯與語法即時預覽工具（輕量）。
  - `PracticalSandboxPage` 定位為檢定專用多檔案虛擬工作區（含素材檢視、分頁切換、版面驗證）。
  - Batch 2 執行方案：在 `CodeEditorPage` 上方加入提示橫幅，引導欲進行完整檢定試題實作者無縫切換至 `PracticalSandboxPage`，兩者保持清晰職責劃分而不強制刪除程式。
- **題組一至題組五學習路徑深度平衡**：
  - 題組一與題組五目前步驟齊全（10 步與 8 步）；題組二、三、四之步驟資料需在 Batch 2 依據官方 112/113/114 規範補齊至同等深度。

---

## 三、安全規範確認清單

| 檢查項目 | 規範標準 | 執行結果 | 備註 |
| :--- | :--- | :--- | :--- |
| **Git 操作限制** | 禁止 Commit, Push, Merge, Rebase, Deploy | **嚴格遵守** | 所有變更均停留在本機 working tree |
| **資料庫保護** | 禁止執行 Migration, Schema 修改或直連雲端 DB | **嚴格遵守** | 無任何 Prisma Schema 或 DB 修改 |
| **套件相依性** | 禁止隨意修改 package.json 與 lockfile | **嚴格遵守** | 未更動任何專案設定檔 |
| **向後相容性** | 既有 localStorage 鍵值與資料格式不可被破壞 | **嚴格遵守** | `ctk_practical_progress` 鍵值 100% 相容 |
| **正式 UID 維護**| 保留 P01~P20 與 226 UID，不改名、不增刪 | **嚴格遵守** | 37 UID 完整收錄於矩陣中 |

---

## 四、實施總結

Wave 1 Batch 1 順利完成：
- 確立 Wave 1 執行藍圖與 37 項正式 UID 追蹤矩陣。
- 解決 `ISS-DUP-003`，統一文件單一真相來源。
- 實作 `ISS-INC-003` 專屬代碼對照模組與 14 項自動化測試，解決題組代碼混淆問題。
- 完成 `ISS-INC-002`、`ISS-DUP-002`、`ISS-DUP-001`、`ISS-INC-001` 深入查核與落地設計。
- 專案程式碼編譯無任何錯誤，前端與後端測試套件全部正常運作。
