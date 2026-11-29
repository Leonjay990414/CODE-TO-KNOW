# CTK-CORE-01｜INT-008-B 資安與權限審查報告
## Security & Ownership Boundary Review for Mock Exam History & Growth Analytics

- **任務代號：** `CTK-CORE-01-INT-008-B`
- **審查類型：** SECURITY & PRIVACY BOUNDARY REVIEW
- **審查範圍：**
  - Session 鑑權與身分綁定
  - IDOR（Insecure Direct Object Reference）橫向越權防護
  - 偽造使用者欄位防禦（Anti-Spoofing）
  - 敏感資料去敏化與最小化原則
  - DoS 慢查詢與分頁邊界防護

---

## 一、資安檢驗維度與防護實作

### 1. 學生資料所有權與防橫向 IDOR (Strict Ownership & Anti-IDOR)
- **威脅場景：** 學生 Alice 試圖存取學生 Bob 的模考歷程或成長趨勢。
- **防禦設計：**
  - 控制器 `studentController.getExamHistory` 與 `getExamGrowthAnalytics` 統一提取 `req.user.id`。
  - 前端傳入的 Query 參數若包含 `userId`，在 Zod Schema 驗證層直接被 `strip` 丟棄，**絕不傳遞給資料庫查詢**。
  - 服務層查詢嚴格鎖定 `where: { userId: actor.id }`。
- **自動化測試證明：** `backend/tests/exam-history-and-growth.test.ts` L64–L82 (TC-SEC-02 通過)。

### 2. 未登入請求防護 (Authentication Enforcement)
- **威脅場景：** 匿名未認證使用者刺探學生模考資料。
- **防禦設計：**
  - 路由層強制掛載 `authenticate` 中介軟體（`student.routes.ts` L11），未攜帶有效 Session Cookie 或 Token 者一律在入口處攔截，回傳 `401 Unauthorized`。
- **自動化測試證明：** `backend/tests/exam-history-and-growth.test.ts` L57–L62 (TC-SEC-01 通過)。

### 3. 分頁與查詢 DoS 防護 (Pagination & Boundary Safety)
- **威脅場景：** 惡意使用者傳入 `pageSize=100000` 或 `page=-1`，引發資料庫全表掃描與記憶體溢位 (OOM)。
- **防禦設計：**
  - `examHistoryQuerySchema` 強制使用 Zod 進行型別轉換與邊界檢查：
    - `page`: `min(1)`
    - `pageSize`: `min(1).max(50)`
  - 若傳入非法邊界參數，立即由 `validateQuery` 拋出 `400 Bad Request`，不碰觸資料庫。
- **自動化測試證明：** `backend/tests/exam-history-and-growth.test.ts` L84–L91 (TC-SEC-03 通過)。

### 4. 個資與敏感資訊最小化 (Data Minimization)
- **防禦設計：**
  - 回應中僅回傳 `attemptId`、分數與考科題數統計，**嚴禁回傳使用者的 passwordHash、sessionToken 或內部系統註記**。
  - 當題目被廢止刪除時，系統僅以 `hasMissingData: true` 呈現資料不完整，不洩漏資料庫外鍵錯誤或 SQL 例外字串。

---
**資安審查判定：** **PASS (ZERO IDOR LEAKAGE / STRICT SESSION BOUNDARY)**  
**建檔日期：** 2026-11-27  
**記錄者：** Antigravity Engine (CTK-CORE-01)
