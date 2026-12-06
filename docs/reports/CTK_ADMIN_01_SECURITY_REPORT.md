# WAVE CTK-ADMIN-01｜資安治理、隱私遮罩與前後台隔離檢核報告

- **日期**：2026-12-06
- **檢核對象**：`backend`、`frontend`、`scripts/database/supabase_staging_least_privilege_rls.sql`

---

## 1. 核心資安控制實作現況

| 防護面向 | 實作位置與機制 | 驗證結果 |
| :--- | :--- | :---: |
| **HttpOnly Session 與同站防護** | `backend/src/middleware/authenticate.ts` 使用 HttpOnly Cookie `code_to_know_session` + SHA-256 雜湊比對 | **PASS** |
| **寫入類請求 CSRF 防護** | `backend/src/middleware/csrf.ts`（`requireCsrf`）驗證 `x-csrf-token`；失敗自動記錄 `SecurityEvent` (`CSRF_FAILED`) | **PASS** |
| **端點級 RBAC 與 SoD 阻斷** | `backend/src/modules/admin/admin.routes.ts` 逐路由配置 `requireRoles`；禁止 `SYSTEM_OPERATOR` 存取學生／教師證件／稽核／角色API | **PASS** |
| **反自我提權與 SoD 互斥檢查** | `admin.service.ts` (`updateUserRole`) 檢查 `SELF_PRIVILEGE_ESCALATION_FORBIDDEN` 與 `SOD_ROLE_CONFLICT` | **PASS** |
| **教師證明私有化存取 (`teacher-verification-docs`)** | `teacher-document-storage.service.ts`：Magic Bytes + 5MB 上限 + 單件上限 3 份 + SHA-256 校驗 + `<=120s` 短效 Signed URL + 結案後 30 天自動清理 | **PASS（程式碼層）；PARTIAL（Staging Bucket Env 待確認）** |
| **不可變稽核與資安事件遮罩** | `AuditLog` 與 `SecurityEvent` 於 Staging RLS 強制 `REVOKE UPDATE, DELETE, TRUNCATE`；`security-events.ts` 進行 `maskEmailSafely` 與 `sanitizeAuditValue` | **PASS** |
| **SystemSetting 零密鑰政策** | `admin-governance.service.ts` 以白名單鍵值 + `/(secret\|password\|token\|service_key\|hmac\|credential\|private_key)/i` 正則拒收任何密鑰字串 | **PASS** |
| **Production 防誤連安全鎖** | `env.ts` 與 `admin-governance.service.ts` 顯式拒絕 Production Supabase Ref `ypibmyfxfhsyfdwxprpi` | **PASS** |
| **AI 透明與反造假原則** | `getAiServiceGovernance` 誠實回傳 `providerMode: 'OFFLINE_RULES' \| 'DISABLED'`、`tokenUsage: null`、`estimatedCostUsd: null` | **PASS** |
| **Index 與 Admin 介面隔離** | `HomePage.tsx` 與 `AdminDashboardPage.tsx` 殼層徹底分離；一般訪客與學生、教師端完全不顯示也不載入後台模組 | **PASS** |

---

## 2. 資安測試覆蓋摘要

在 `backend/tests/ctk-admin-01.test.ts` 與既有的 `admin-hardening.test.ts`、`rbac-workflow.test.ts`、`idor-ownership.test.ts` 中，已覆蓋：
1. 未認證（401）與低權限角色（`STUDENT` / `TEACHER` 403）全數拒絕。
2. `SYSTEM_OPERATOR` 職責分離矩陣：存取 `/api/admin/dashboard`、`/teacher-applications`、`/users`、`/students`、`/classes`、`/audit-logs`、`/roles`、`/settings` 皆回傳 `403`，僅能存取維運監控端點。
3. 管理員自行授予特權角色回傳 `400 SELF_PRIVILEGE_ESCALATION_FORBIDDEN`；混授 `SYSTEM_OPERATOR` 與 `ADMIN` 回傳 `400 SOD_ROLE_CONFLICT`。
4. 寫入 `SystemSetting` 夾帶 `api_secret_key` 等敏感鍵名直接回傳 `400`。
