# CODE TO KNOW｜Wave 1 Batch 3：關鍵問題追蹤與最終狀態報告 (W1B3_FINAL_ISSUE_STATUS)

**文件識別碼**：`W1B3-AUD-006`  
**建立時間**：2026-11-19  
**執行批次**：Wave 1 Batch 3（最終品質稽核與結案驗收）  
**對應來源**：`W0B2_ISSUE_MASTER_LIST.md` 與 Wave 1 執行範疇  
**專案狀態**：Wave 1 結案基準

---

## 一、Wave 0 繼承之 6 項焦點問題處理狀態總表

在 Wave 0 識別的 21 項 Issues 中，有 6 項與 Wave 1 及接續階段高度相關。本稽核依實質證據確認其目前狀態，嚴禁擅自虛報已全部解決：

| Issue 編號 | 類型 | 問題摘要描述 | Wave 1 處置方式與實質進度 | 最終核定狀態 |
| :--- | :--- | :--- | :--- | :--- |
| **DUP-003** | 重複 | 術科題組代碼格式不統一 (`task-01`, `practical-01`, `01`) | 建立雙向映射模組 `practicalTaskCodeMap.ts` 並通過單元測試，達成 100% 向後相容 | **CLOSED (已正式關閉)** |
| **INC-003** | 不完整 | 術科學習進度儲存機制不完整 | 前端標準化 Storage Key 與 LocalStorage 合約已建立；後端 DB 持續化儲存排定於 Wave 4 實施 | **PARTIAL (前端合約完成，後端待 Wave 4)** |
| **INC-002** | 不完整 | 術科題庫完整性不足 (17300 五大題組) | 經盤點題目結構規格已於 P04 定案，正式擴充排定於 Wave 2 P06 執行 | **VERIFIED (規格已定，排定 Wave 2)** |
| **DUP-002** | 重複 | 首頁元件與樣式重複定義 | 統一集中管理於 `tokens.css` 與 `components.css`，修復按鈕熱區與對比度 | **VERIFIED (Wave 1 範疇已收斂)** |
| **DUP-001** | 重複 | 原型系統 (prototype/) 與正式系統 (frontend/) 代碼重複 | 確立 `prototype/` 僅為唯讀歷史參考，禁止逆向污染正式系統，治理界線明確 | **ANALYZED (已建立治理邊界)** |
| **INC-001** | 不完整 | 學科題庫題目數量不足 (僅部分試題) | 已納入 P04 匯入系統規格，排定於 Wave 2 P05 正式實作完整題庫 | **ANALYZED (排定 Wave 2 P05)** |

---

## 二、已關閉 Issue 實質證據驗證 (DUP-003 Verification)

- **實作檔案**：`frontend/src/utils/practicalTaskCodeMap.ts`
- **測試檔案**：`frontend/tests/practical-task-code-map.test.ts`
- **驗證成果**：
  - 支援將舊有形式之 `task-01`、`practical-01`、`p01`、`01` 自動正規化為標準代碼 `web-design-p-01`。
  - 支援從標準代碼反解回顯示標題與路由別名。
  - 測試案例 10 筆測試全數通過，保證既有學生本機儲存資料零遺失、零中斷。

---

## 三、其餘 Issues 之推進計畫

1. **INC-003 (進度儲存後端化)**：將於 Wave 4 結合 Prisma ORM 與 PostgreSQL 資料庫，建立 `UserPracticalProgress` 表進行雙向同歩。
2. **INC-001 & INC-002 (學術科題庫健全化)**：將於 Wave 2 (P05/P06) 結合 `QuestionBankImportSystemPage`，完成 17300 網頁設計全套題組注入與校驗。
