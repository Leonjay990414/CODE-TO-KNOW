# 碼上學｜CODE TO KNOW 全平台角色與權限矩陣（CTK_PLATFORM_ROLE_PERMISSION_MATRIX）

- **日期**：2026-12-06
- **對應真實程式碼基準**：`backend/src/middleware/authenticate.ts`、`backend/src/middleware/authorize.ts`、`backend/src/middleware/csrf.ts`、`backend/src/utils/ownership.ts`、`backend/src/modules/*/*.routes.ts`、`frontend/src/components/ProtectedRoute.tsx`、`frontend/src/components/admin/AdminLayout.tsx`

---

## 一、五大系統角色定義與資料存取作用域（Scope）

| 角色代碼 | 中文名稱 | 所屬主要層級 | 資料存取作用域（Server-Side Scope） | 嚴禁邊界（防線清單） |
| :--- | :--- | :---: | :--- | :--- |
| **`STUDENT`** | 一般學員 | L1 + L2 | 僅能讀寫 `userId === req.user.id` 之模擬考、錯題本、學習時間、弱點分析、通知、教師申請與已加入班級作業 | 嚴禁存取 `/api/admin/*`、他生資料、他班資料、教師端與他人證件 |
| **`TEACHER`** | 認證教師 | L1 + L3 | 僅能管理 `creatorId === req.user.id` 建立之班級、該班成員、班級作業與選課學生進度，以及複核教材音訊配對 | 嚴禁跨班存取其他教師班級／學生個資；嚴禁進入 `/api/admin/*`；不可自審教師申請 |
| **`ADMIN`** | 一般平台管理員 | L4（＋受控 L5 檢視） | 可檢視／處理教師資格申請與私有證明、停權／復權一般帳號、跨班與全體學生學習彙總、題庫／教材／公告／郵件／稽核日誌 | **禁止自我提權**、禁止與 `SYSTEM_OPERATOR` 混授；權限調整受控於 `PLATFORM_ADMIN` |
| **`PLATFORM_ADMIN`** | 平台總管理員 | L4（全域最高業務治理） | 除擁有 `ADMIN` 全權外，專屬控制 `PATCH /api/admin/users/:id/role`、`GET /api/admin/roles`、`PATCH /api/admin/settings/:key` | **禁止自我提權**、禁止撤銷最後一位管理員、不可刪改 Append-Only 稽核／安全日誌 |
| **`SYSTEM_OPERATOR`** | 系統維運操作員 | L5（專屬系統營運） | **僅限**系統健康 (`/api/admin/system/health`)、`SystemAlert` 追蹤、資安事件監控 (`/api/admin/security-events`)、AI 服務狀態 (`/api/admin/ai-status`) | **嚴格職責分離 (SoD)**：後端回傳 **403** 阻斷教師審核證件、使用者名冊、學生個資、班級成績、`AuditLog` 全表與系統設定修改 |

---

## 二、跨層級 API 端點與權限授權實況矩陣

| 模組與端點群組 | HTTP | 未登入 (`GUEST`) | `STUDENT` | `TEACHER` | `SYSTEM_OPERATOR` | `ADMIN` | `PLATFORM_ADMIN` | 資料隔離／安全防線 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| `GET /api/health`, `/api/auth/csrf-token`, `/api/certifications`, `/api/questions*` | `GET` | `200` | `200` | `200` | `200` | `200` | `200` | 只回公開欄位；無個資 |
| `POST /api/auth/register|login|verify-email|forgot-password|reset-password` | `POST` | `200/201` | `200` | `200` | `200` | `200` | `200` | `csrfProtection` + `authRateLimiter` |
| `/api/student/*`, `/api/exams/*`, `/api/wrong-questions/*`, `/api/notifications*` | `GET/POST/PATCH` | `401`* | `200` | `200`** | `200`** | `200`** | `200`** | 嚴格 `userId === req.user.id` + `rejectForgedOwnerFields`；交卷前遮蔽正解 |
| `POST/GET/PATCH /api/teachers/applications*` | `GET/POST/PATCH` | `401` | `200` | `200` | `200` | `200` | `200` | 只看本人申請與私有證明 (`<=120s` Signed URL) |
| `POST/GET/DELETE /api/classrooms*`（教師開班/名冊/作業/分析） | `GET/POST/DELETE` | `401` | `403` (除 `/join` & `/my-enrolled`) | `200` | `403` | `200`*** | `200`*** | `assertClassroomOwnership` 強制檢查 `creatorId === req.user.id` |
| `PATCH /api/resources/pairings/:pairingKey` | `PATCH` | `401` | `403` | `200` | `403` | `200` | `200` | 須含 CSRF + `AuditLog` + `ResourceAccessLog` |
| `POST/PATCH/DELETE /api/announcements*` | `POST/PATCH/DELETE` | `401` | `403` | `403` | `403` | `200` | `200` | 目前教師端無發布權（待補 `ClassAnnouncement`） |
| `/api/admin/teacher-applications*`, `/users`, `/students`, `/classes*`, `/questions*`, `/practicals*`, `/email/*`, `/audit-logs`, `/overview`, `/dashboard` | `GET/POST/PATCH/DELETE` | `401` | `403` | `403` | **`403 (SoD)`** | `200` | `200` | 逐路由 `requireRoles(['ADMIN'])`（透過 `expandCompatibleRoles` 含 `PLATFORM_ADMIN`） |
| `PATCH /api/admin/users/:id/role`, `GET /api/admin/roles`, `PATCH /api/admin/settings/:key` | `GET/PATCH` | `401` | `403` | `403` | **`403 (SoD)`** | `403` / `200`**** | **`200`** | `admin.routes.ts` 標記 `requireRoles(['PLATFORM_ADMIN'])`（見下方不一致警示） |
| `GET /api/admin/ai-status`, `/system/health`, `/system/alerts*`, `/security-events` | `GET/PATCH` | `401` | `403` | `403` | **`200`** | `200` | `200` | 僅限技術遙測、告警與遮罩資安事件，不含教育／個資明文 |

> **實碼觀察附註**：
> `*` `/api/exams/*`, `/api/wrong-questions/*`, `/api/practical-tasks/:id/progress` 於 `NODE_ENV !== 'test'` 時 controller 要求必須登入 (`401`)。
> `**` 一般管理／教師帳號亦保有本人身分基礎 `student` 資料請求權，但均受本人 `userId` 嚴格隔離。
> `***` `classroom.routes.ts` 允許 `['TEACHER', 'ADMIN']` 且同樣檢查 `creatorId`（一般跨班總覽改走 `/api/admin/classes`）。
> `****` **權限實碼重要不一致警示（必看）**：目前 `backend/src/middleware/authorize.ts` 中的 `expandCompatibleRoles()` 會將 `ADMIN` 與 `PLATFORM_ADMIN` **雙向互擴**！這意味著雖然 `admin.routes.ts` 刻意寫了 `requireRoles(['PLATFORM_ADMIN'])`，但擁有純 `ADMIN` 角色的帳號仍可能因 `expandCompatibleRoles` 而通過該守衛；同時前端 `SystemOpsDashboardPage.tsx` (`#ops`) 允許 `SYSTEM_OPERATOR` 進入後卻呼叫 `/api/admin/audit-logs` 導致 403。此兩處必須在下一波明確修正！

---

## 三、敏感操作雙重防線與職責分離 (SoD) 不變量

1. **禁止僅依賴前端隱藏按鈕**：所有權限均由 Express `authenticate` → `requireRoles(...)` → `assertResourceOwnership` / `assertClassroomOwnership` 在伺服器端強制判定，所有不合法訪問皆回傳 `401` 或 `403`，並透過 `recordSecurityEventSafely()` 記錄 `RBAC_FORBIDDEN` 至 `SecurityEvent`。
2. **反自我提權 (`SELF_PRIVILEGE_ESCALATION_FORBIDDEN`)**：`admin.service.ts` 禁止任何管理員對自己帳號新增特權角色，亦禁止讓系統失去最後一位管理員。
3. **SoD 互斥角色衝突 (`SOD_ROLE_CONFLICT`)**：禁止同一帳號同時持有 `SYSTEM_OPERATOR` 與 `ADMIN`/`PLATFORM_ADMIN`。
4. **不可變日誌 Append-Only**：Staging PostgreSQL RLS (`supabase_staging_least_privilege_rls.sql`) 對 `AuditLog`、`SecurityEvent`、`EmailDeliveryLog`、`TeacherApplicationReviewLog`、`ResourceAccessLog` 對 `app_runtime` 強制 `REVOKE UPDATE, DELETE, TRUNCATE`，連管理員帳號亦不得刪改歷史紀錄。
5. **待修正建議**：未來應把 `expandCompatibleRoles()` 改為**單向向下相容**（`PLATFORM_ADMIN` 包含 `ADMIN` 權限，**但 `ADMIN` 不得反向擴展為 `PLATFORM_ADMIN`**），確保只有最高總管理員 `PLATFORM_ADMIN` 才能調整角色矩陣、撤銷教師與變更平台系統設定。
