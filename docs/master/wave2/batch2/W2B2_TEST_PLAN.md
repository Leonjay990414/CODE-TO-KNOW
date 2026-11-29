# CODE TO KNOW｜Wave 2 Batch 2
# W2B2_TEST_PLAN.md
## Phase P06 MCP 工具鏈與外部服務整合測試計畫書

**版本**：1.0.0  
**日期**：2026-11-19  
**測試範疇**：Phase P06 MCP 工具鏈與外部服務整合（法定權重 3.0000%）  

---

### 一、全專案測試基準現況 (Baseline Status)

全站測試維護雙口徑精確對帳，本批次實施前後必須確保基準無任何衰退：

| 測試分類 | 包含路徑 | 執行指令 | 測試檔案數 | 測試案例數 | 狀態 |
| :--- | :--- | :--- | :---: | :---: | :---: |
| **後端離線測試** | `backend/tests/*.test.ts` (排除 db.test.ts) | `npm --prefix backend run test:offline` | **18 檔** | **241 案例** | **100% PASS** |
| **前端正式測試 (口徑 A)** | 僅 `frontend/tests/` (排除 scratch) | `npx --prefix backend vitest run frontend/tests/ --exclude "scratch/**"` | **44 檔** | **431 案例** | **100% PASS** |
| **前端包含歷史副本 (口徑 B)** | `frontend/tests/` + `scratch/build_test_c44ea79/` | `npx --prefix backend vitest run frontend/tests/` | **64 檔** | **618 案例** | **100% PASS** |

- **正式源碼基準**：**62 個測試檔案，672 個實體測試案例 100% PASS（0 Failed）**。

---

### 二、P06 專屬驗證與測試矩陣 (P06 Verification Matrix)

#### 1. AI 助教安全過濾與降級防護測試 (`phase5-p11-ai-safety-lint.test.ts`)
| 案例編號 | 測試案例目標 | 輸入參數 / 情境 | 預期輸出 / 行為 |
| :--- | :--- | :--- | :--- |
| **TC-MCP-01** | AI 思考鷹架引導驗證 | 學生詢問題目解答 | 系統提供思考引導與線索步驟，絕不直接給出完整標準答案。 |
| **TC-MCP-02** | 敏感詞安全攔截 | 傳入包含系統 Prompt 探測或惡意關鍵字 | `aiSafetyFilter.ts` 即刻攔截並觸發安全警告。 |
| **TC-MCP-03** | 外部 API 斷線模擬與本機兜底 | 模擬外部網路中斷或 API 逾時 | 前端無縫切換至本地 `aiFallbackEngine.ts`，介面不崩潰。 |
| **TC-MCP-04** | 敏感個資脫敏驗證 | 傳入包含真實姓名或身分證號之文本 | 脫敏引擎自動將個資替換為遮罩代碼。 |

#### 2. MCP 工具邊界與離線安全性驗證
- **TC-MCP-05（唯讀保證）**：驗證 `cloud-sql`, `bigquery`, `gcs` 工具只能執行查詢，無法執行 DROP, DELETE, TRUNCATE 操作。
- **TC-MCP-06（付費阻斷）**：驗證 `datacloud_alloydb_remote`, `datacloud_dataproc_remote`, `datacloud_spanner_remote` 處於安全休眠，無任何排程工作呼叫。

---

### 三、驗收合格門檻

1. 執行 `npx --prefix backend vitest run frontend/tests/phase5-p11-ai-safety-lint.test.ts` 取得 100% PASS。
2. 後端離線 18 檔 241 案例全綠。
3. 前端正式 44 檔 431 案例全綠。
4. 前後端 TypeScript 型別檢查 `tsc --noEmit` Exit Code 0。
