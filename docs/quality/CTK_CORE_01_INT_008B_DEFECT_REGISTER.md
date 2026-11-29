# CTK-CORE-01｜INT-008-B 缺陷與觀察登錄簿
## Defect Register for INT-008-B Independent Audit

- **任務代號：** `CTK-CORE-01-INT-008-B-AUDIT`
- **稽核對象：** INT-008-B 模考歷史與考科成長分析後端實作
- **基準分支：** `develop`
- **基準 HEAD：** `d89511b95d84094ff6b9c6b82c8ca35f0a716d66`

---

## 一、缺陷統計總表 (Defect Summary)

| 嚴重等級 | 數量 | 是否阻擋 PASS |
|---|:---:|:---:|
| **BLOCKER**（阻斷驗收） | **0** | 是 |
| **CRITICAL**（重大資料或資安風險） | **0** | 是 |
| **MAJOR**（核心功能或運算錯誤） | **0** | 是 |
| **MINOR**（非核心輕微問題） | **0** | 否 |
| **OBSERVATION**（已知架構限制與建議） | **2** | 否 |

---

## 二、觀察項目清單 (Observations)

### 觀察項目 1：`OBS-008B-01`
- **嚴重等級：** `OBSERVATION`
- **相關檔案：** `backend/src/modules/students/examHistory.service.ts` L246–L250
- **現象描述：**
  - 本次任務依 PO 裁示採行 **Option A — 零 Schema 變更** 策略。
  - 歷史成長趨勢以「四大考科答對率推移」作為客觀衡量標準；當前弱點雷達圖展示最新水位，並在 API 回傳元數據 (`algorithmMeta.note`) 明確標記「目前弱點狀態引用最新診斷快照，非歷史弱點時間序列」。
- **預期結果：** 符合 Option A 決策預期，不虛構歷史雷達圖快照。
- **實際結果：** 程式碼與文件皆誠實揭露，API 正常運作。
- **是否阻擋 PASS：** **否（NO）**。

---

### 觀察項目 2：`OBS-008B-02`
- **嚴重等級：** `OBSERVATION`
- **相關檔案：** `backend/src/modules/students/examHistory.service.ts` L113–L123
- **現象描述：**
  - 作答快照的考科分類依賴 `snap.question.subject` 關聯。若題目被物理刪除（外鍵觸發 `SetNull` 解耦），系統標記 `hasMissingData: true` 並排除於分子與分母外。
  - 目前官方 605 題學科題庫為系統受保護之基礎種子資料，實體庫中不存在已刪除題目。
- **預期結果：** 即使題庫有缺失題，系統仍需具備容錯能力且不拋出 500 錯誤。
- **實際結果：** TC-08 測試已驗證系統於題目關聯缺失時正常運作，無異常拋出。
- **是否阻擋 PASS：** **否（NO）**。

---
**登錄簿簽核：** DEFECT AUDIT COMPLETE / NO BLOCKING DEFECTS  
**建檔日期：** 2026-11-27  
**記錄者：** Antigravity Engine (CTK-CORE-01)
