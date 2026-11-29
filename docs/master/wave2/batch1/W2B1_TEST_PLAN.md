# CODE TO KNOW｜Wave 2 Batch 1：P05 資安測試與品質驗證計畫 (W2B1_TEST_PLAN)

**文件識別碼**：`W2B1-SEC-005-TEST`  
**建立時間**：2026-11-19（正式實作驗收結案版）  
**執行批次**：Wave 2 Batch 1（P05 正式實作完成驗收）  
**驗證結果**：全系統 18 個後端離線測試檔案、241 個測試案例 100% PASS；前端 618 個測試案例 100% PASS；前後端 Build 0 錯誤

---

## 一、P05 九項 UID 專屬測試規格與最終驗收記錄

| UID | 測試項目代碼 | 測試檔案名稱 | 測試案例目標與斷言 (Expectation) | 最終驗收結果 |
| :---: | :--- | :--- | :--- | :---: |
| `P05-SEC-001` | `TEST-SEC-01` | `backend/tests/auth-lifecycle.test.ts` | 偽造無效 Token 請求受保護端點，回傳 401 `INVALID_SESSION` | **PASS** |
| `P05-SEC-001` | `TEST-SEC-02` | `backend/tests/auth-lifecycle.test.ts` | 登出後再次使用原 Token 請求，回傳 401 `SESSION_REVOKED` | **PASS** |
| `P05-SEC-002` | `TEST-SEC-03` | `backend/tests/rbac-workflow.test.ts` | `STUDENT` 存取管理端點，回傳 403 `INSUFFICIENT_PERMISSIONS` | **PASS** |
| `P05-SEC-002` | `TEST-SEC-04` | `backend/tests/rbac-workflow.test.ts` | `SYSTEM_OPERATOR` 試圖存取業務資料，被嚴格隔離阻擋 | **PASS** |
| `P05-SEC-003` | `TEST-SEC-05` | `backend/tests/csrf-protection.test.ts` | 突變請求（POST）未帶 `x-csrf-token`，回傳 403 `CSRF_VALIDATION_FAILED` | **PASS** |
| `P05-SEC-003` | `TEST-SEC-06` | `backend/tests/csrf-protection.test.ts` | 安全方法（GET/HEAD/OPTIONS）或相符 Token，正常放行 | **PASS** |
| `P05-SEC-003` | `TEST-SEC-07` | `backend/tests/csrf-protection.test.ts` | Production 環境下 `x-skip-csrf` 標頭絕對無法繞過，回傳 403 | **PASS** |
| `P05-SEC-003` | `TEST-SEC-08` | `backend/tests/csrf-protection.test.ts` | CSRF 失敗時保證底層業務邏輯未被執行 | **PASS** |
| `P05-SEC-004` | `TEST-SEC-09` | `backend/tests/safe-error-logger.test.ts` | 非預期例外輸出時，Response 絕不包含 `stack` 資訊或內部系統路徑 | **PASS** |
| `P05-SEC-004` | `TEST-SEC-10` | `backend/tests/safe-error-logger.test.ts` | Prisma P2002 衝突回傳 409 `CONFLICT`，且不洩漏資料表名稱與 SQL | **PASS** |
| `P05-SEC-004` | `TEST-SEC-11` | `backend/tests/safe-error-logger.test.ts` | Prisma P2025 記錄不存在回傳 404 `NOT_FOUND`，不洩漏內部資料庫資訊 | **PASS** |
| `P05-SEC-004` | `TEST-SEC-12` | `backend/tests/safe-error-logger.test.ts` | 未知 Prisma 錯誤維持 500；偽造 P2002 代碼之一般錯誤維持 500 | **PASS** |
| `P05-SEC-005` | `TEST-SEC-13` | `backend/tests/security.test.ts` | 敏感端點高頻呼叫，觸發限流回傳 429 `TOO_MANY_REQUESTS` | **PASS** |
| `P05-SEC-006` | `TEST-SEC-14` | `backend/tests/validation.test.ts` | 非法格式 Email 或超長欄位，回傳 400 `VALIDATION_ERROR` | **PASS** |
| `P05-SEC-007` | `TEST-SEC-15` | `backend/tests/idor-ownership.test.ts` | 使用者 A 嘗試修改使用者 B 的資源 ID，回傳 403/404 越權拒絕 | **PASS** |
| `P05-SEC-008` | `TEST-SEC-16` | `backend/tests/security.test.ts` | 密碼雜湊字串符合 bcrypt 標準格式（`$2...`），常數時間比對正確 | **PASS** |
| `P05-SEC-009` | `TEST-SEC-17` | `backend/tests/audit-redaction.test.ts` | AuditLog Payload 中的 `password` 與 `token` 欄位被遮蔽為 `[REDACTED]` | **PASS** |

---

## 二、實際執行驗證命令與紀錄

### 1. 後端全量離線測試
```bash
npm --prefix backend run test:offline
```
- **執行結果**：Exit Code 0
- **測試檔案**：18 Passed / 18 Total
- **測試案例**：241 Passed / 241 Total
- **失敗與取消**：0 Failed, 0 Cancelled

### 2. 前端全量測試
```bash
npx vitest run frontend/tests
```
- **執行結果**：Exit Code 0
- **測試檔案**：64 Passed / 64 Total
- **測試案例**：618 Passed / 618 Total
- **失敗與取消**：0 Failed, 0 Cancelled

### 3. 後端 TypeScript 建置
```bash
npm --prefix backend run build
```
- **執行結果**：Exit Code 0，0 TS 編譯錯誤

### 4. 前端 TypeScript 建置
```bash
npm --prefix frontend run build
```
- **執行結果**：Exit Code 0，0 TS 編譯錯誤，Vite 生產資源包產出成功

### 5. 資料庫閘門維持規範
- `integration.db.test.ts` 與 `app-runtime.db.test.ts` 依約定維持 **GATED（跳過）**，嚴格遵守未授權不得啟動資料庫服務之安全邊界。
