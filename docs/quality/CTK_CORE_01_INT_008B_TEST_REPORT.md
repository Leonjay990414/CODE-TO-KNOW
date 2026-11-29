# CTK-CORE-01｜INT-008-B 測試執行報告
## Backend Test Execution Report for Mock Exam History & Growth Analytics

- **任務代號：** `CTK-CORE-01-INT-008-B`
- **測試類型：** 單元測試、整合測試、安全性測試與邊界測試
- **測試框架：** Vitest v2.1.9
- **測試命令：** `npm --prefix backend run test:offline`
- **執行時間：** 2026-11-27T20:28:33 (Duration: 4.21s)
- **整體測試結果：**
  - **測試檔案：** **30 passed (30 / 30, 100%)**
  - **測試項目：** **391 passed (391 / 391, 100%)**
  - **失敗項目：** **0 failed**
  - **跳過項目：** **0 skipped**
  - **既有回歸破壞：** **0 項（原 29 套件 379 項測試全數綠燈保持）**

---

## 一、新增測試套件執行明細 (`backend/tests/exam-history-and-growth.test.ts`)

新增之 12 項測試全數通過（Duration: 69ms）：

| 測試編號 | 測試場景與描述 | 涵蓋範疇 | 執行結果 | 耗時 |
|:---:|---|:---:|:---:|:---:|
| **TC-SEC-01** | 未攜帶有效 Session 請求回傳 401 Unauthorized | 身分驗證 | **PASS** | 4ms |
| **TC-SEC-02** | 阻斷跨學生 IDOR：傳入惡意 `userId` 參數強制被伺服器忽略 | 越權防禦 | **PASS** | 5ms |
| **TC-SEC-03** | 傳入無效分頁參數 (`page=0&pageSize=100`) 回傳 400 Bad Request | 參數校驗 | **PASS** | 3ms |
| **TC-01A** | 無模考紀錄空狀態：`records: []`，分頁 totalRecords=0，KPI 正常為 null/0 | 空資料處理 | **PASS** | 4ms |
| **TC-01B** | 無模考紀錄之成長分析：回傳 `sampleCount=0`, `hasSufficientData=false`, `overallTrend='NO_DATA'` | 趨勢空狀態 | **PASS** | 3ms |
| **TC-02A** | 單次模考基準：`scoreDelta` 判定為 null（無前次基準），正常拆解 4 科 | 基準建立 | **PASS** | 6ms |
| **TC-02B** | 單次模考成長分析：標記 `INSUFFICIENT_DATA`，提示至少需 2 次啟用趨勢 | 防早熟判定 | **PASS** | 4ms |
| **TC-03A** | 多次模考增量比對：兩次模考 60 → 75，精確核算 `scoreDelta = +15.0` | 增量比對 | **PASS** | 6ms |
| **TC-03B** | 考科消長狀態機：工作項目 01 大幅進步 (IMPROVED)、02 持平高標 (IMPROVED)、03 退步 (REGRESSED) | 狀態機判定 | **PASS** | 5ms |
| **TC-04A** | 進行中與放棄模考隔離：未交卷 `score` 嚴格為 null，不轉化為 0 分 | 資料可信度 | **PASS** | 4ms |
| **TC-04B** | 成長分析資料庫查詢條件強制加上 `status: 'SUBMITTED'` 排除進行中紀錄 | 資料過濾 | **PASS** | 3ms |
| **TC-08** | 題目關聯失效 (SetNull)：已廢除題目正常被標記 `hasMissingData: true`，不計入有效答題率分子分母 | 解耦容錯 | **PASS** | 5ms |

---

## 二、全後端離線測試套件回歸盤點 (Regression Audit)

| 測試套件名稱 | 測試數量 | 結果 |
|---|:---:|:---:|
| `tests/exam-history-and-growth.test.ts` (本次新增) | 12 | **PASS** |
| `tests/weakness-frontend-integration.test.ts` (INT-007-C) | 14 | **PASS** |
| `tests/weakness-diagnosis.test.ts` (INT-007-B) | 21 | **PASS** |
| `tests/int006-student-analytics-and-wrong-questions.test.ts` (INT-006) | 8 | **PASS** |
| `tests/int004-student-teacher-admin.test.ts` (INT-004) | 14 | **PASS** |
| `tests/exams-and-scoring.test.ts` (INT-002) | 8 | **PASS** |
| `tests/seed-theory-questions.test.ts` (INT-001) | 5 | **PASS** |
| `tests/practical-tasks.test.ts` (INT-003) | 6 | **PASS** |
| `tests/db-config-safety.test.ts` | 69 | **PASS** |
| `tests/safe-error-logger.test.ts` | 25 | **PASS** |
| `tests/user-profile-and-password.test.ts` | 15 | **PASS** |
| `tests/csrf-protection.test.ts` | 14 | **PASS** |
| `tests/admin-hardening.test.ts` | 10 | **PASS** |
| `tests/classroom-routes.test.ts` | 11 | **PASS** |
| `tests/email-service.test.ts` | 21 | **PASS** |
| `tests/email-templates.test.ts` | 11 | **PASS** |
| `tests/email-queue.test.ts` | 6 | **PASS** |
| `tests/auth-lifecycle.test.ts` | 6 | **PASS** |
| `tests/validation.test.ts` | 12 | **PASS** |
| `tests/audit-redaction.test.ts` | 10 | **PASS** |
| `tests/rbac-workflow.test.ts` | 17 | **PASS** |
| `tests/idor-ownership.test.ts` | 7 | **PASS** |
| `tests/questions-api.test.ts` | 6 | **PASS** |
| `tests/db-backup-restore.test.ts` | 12 | **PASS** |
| `tests/api.test.ts` | 5 | **PASS** |
| **總計 (30 個測試檔案)** | **391** | **全數通過 (100%)** |

---
**測試判定：** **ALL TESTS PASS (391/391)**  
**建檔日期：** 2026-11-27  
**記錄者：** Antigravity Engine (CTK-CORE-01)
