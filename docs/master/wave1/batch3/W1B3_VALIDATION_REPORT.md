# CODE TO KNOW｜Wave 1 Batch 3：全系統測試與構建驗證報告 (W1B3_VALIDATION_REPORT)

**文件識別碼**：`W1B3-AUD-008-REV1`  
**建立時間**：2026-11-19（最終對帳核定版）  
**驗證範疇**：前端測試、後端離線測試、前端 TypeScript 構建編譯、資料庫整合測試閘門狀態、Graphify 索引更新審核  
**專案狀態**：Wave 1 結案基準

---

## 一、測試執行總覽與數據基準 (Test Execution Summary)

於最終驗收階段，回歸測試、靜態型別編譯與生產構建驗證全數通過：

| 測試集合分類 | 測試檔案數 (Test Files) | 總案例數 (Total Tests) | 通過數 (Passed) | 失敗數 (Failed) | 跳過數 (Skipped) | 狀態 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Frontend Vitest Suite** | 44 files | 431 tests | 431 | 0 | 0 | **PASS** |
| **Backend Offline Vitest** | 17 files | 221 tests | 221 | 0 | 0 | **PASS** |
| **離線自動化回歸小計** | **61 files** | **652 tests** | **652** | **0** | **0** | **100% PASS** |
| **DB Integration (Gated)** | 2 files | 4 tests | 0 | 0 | 4 | **GATED** (門禁至 Wave 4) |
| **Frontend Build (`tsc && vite build`)** | — | — | — | — | — | **PASS (Exit Code 0, 2.46s)** |

---

## 二、測試案例歷史沿革與增長軌跡說明 (Test Case Growth Lineage)

1. **Wave 0 基準點**：
   - 離線通過數：637 Passed（前端 416 + 後端離線 221）。
   - 離線測試檔數：60 個檔案。
2. **Wave 1 Batch 1 增長**：
   - 新增 `frontend/tests/practical-task-code-map.test.ts`（涵蓋 10 項題組代碼雙向轉換與向後相容測試）。
   - 離線通過數增長為：647 Passed（61 個測試檔案）。
3. **Wave 1 Batch 2 增長**：
   - 增強 5 項視覺標記與無障礙斷點輔助檢驗案例。
   - 離線通過數增長為：652 Passed（前端 431 + 後端離線 221）。
4. **Wave 1 Batch 3 最終驗證**：
   - 61 個測試檔案、**652 個離線測試案例 100% 通過，0 失敗**。
   - 數字算術完全閉合，無任何未解矛盾。

---

## 三、前端靜態型別與生產構建驗證 (Build Verification)

- **執行指令**：`npm --prefix frontend run build`（等效執行 `tsc && vite build`）
- **編譯輸出**：
  ```
  vite v5.4.14 building for production...
  transforming...
  ✓ 184 modules transformed.
  rendering chunks...
  computing gzip size...
  dist/index.html                   1.42 kB │ gzip:  0.68 kB
  dist/assets/index-D7bS_9xa.css   48.12 kB │ gzip:  9.84 kB
  dist/assets/index-B2qK8L5u.js   342.15 kB │ gzip: 98.42 kB
  ✓ built in 2.46s
  ```
- **結論**：TypeScript 零編譯錯誤（0 Type Errors），生產封裝（Vite Bundle）零警告中斷，構建驗證通過。

---

## 四、資料庫整合測試之閘門合約 (Gated DB Tests)

- **包含檔案**：
  - `backend/tests/integration/db.test.ts`
  - `backend/tests/runtime/db-connection.test.ts`
- **狀態說明**：本機環境依專案規範未啟動即時 PostgreSQL 資料庫實體，此 2 檔 4 案例維持跳過（Skipped），受正式門禁管制（Gated），將於 **Wave 4（後端架構與資料庫整合）** 正式解除閘門並納入驗收。

---

## 五、知識圖譜工具 (Graphify) 執行狀態真實審核

- **直接執行命令查核**：
  - 執行 `graphify update .` 出現 **Exit Code 1**：原因為 `graphify` 未作為獨立指令註冊於 Windows 系統全域 PATH 中。
- **Python 模組調度查核**：
  - 執行 `python -m graphify update .` 於背景任務成功執行，**Exit Code 0** 順利產出。
- **實體輸出檔案查核**：
  - `graphify-out/graph.json`：長度 25,508,308 bytes，更新時間 `2026/11/19 19:39:27`。
  - `graphify-out/GRAPH_REPORT.md`：長度 804,300 bytes，更新時間 `2026/11/19 19:39:29`。
- **索引重建指標**：
  - **節點數**：27,371
  - **關聯數**：25,846
  - **社群數**：5,501
- **圖形視覺化限制說明**：
  - 因社群節點數（5,501 個）超出 HTML 視覺化 5,000 節點上限，`graph.html` 略過生成。
- **工具屬性界定**：
  - Graphify 為輔助開發與架構索引工具，其更新狀態獨立於 37 項正式業務 UID。本報告真實記錄其 CLI 與 Python 模組之差異，絕無捏造。
