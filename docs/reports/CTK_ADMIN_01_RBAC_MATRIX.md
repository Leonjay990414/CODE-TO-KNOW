# WAVE CTK-ADMIN-01｜角色權限矩陣與職責分離（RBAC & Separation of Duties）

- **日期**：2026-12-06
- **對應後端中間件**：`backend/src/middleware/authenticate.ts`、`backend/src/middleware/authorize.ts`、`backend/src/modules/admin/admin.routes.ts`、`backend/src/modules/admin/admin.service.ts`
- **對應前端守衛**：`frontend/src/components/ProtectedRoute.tsx`、`frontend/src/components/admin/AdminLayout.tsx`、`frontend/src/pages/public/AdminDashboardPage.tsx`

---

## 1. 五大角色定義與職責邊界

| 角色代碼 | 中文名稱 | 核心職能 | 嚴禁邊界（後端強制 403） |
| :--- | :--- | :--- | :--- |
| `STUDENT` | 一般學員 | 前台學科、模擬考、題組一～題組五術科學習、AI 學習助教、申請成為認證教師 | 嚴禁進入所有 `/api/admin/*` 與 `#admin*` 頁面 |
| `TEACHER` | 認證教師 | 開班、指派作業、檢視自己授課班級之學生與錯題、音訊/PDF 配對複核 | 嚴禁進入 `/api/admin/*` 全域後台，嚴禁跨班偷看他班個資 |
| `ADMIN` | 一般管理員 | 教師資格審核與私有文件檢視（`120s` Signed URL）、使用者停權／復權、學生與班級檢視、題庫／術科／郵件／系統監控 | 禁止自我提權、禁止授予 `SYSTEM_OPERATOR` 與管理職並存 |
| `PLATFORM_ADMIN` | 平台總管理員 | 擁有完整管理後台 15+ 模組權限，含跨帳號角色授權與平台安全參數調整 | 禁止自我提權、禁止撤銷最後一位管理員、不可刪改 Append-Only 日誌 |
| `SYSTEM_OPERATOR` | 系統維運操作員 | 專責系統健康、PostgreSQL / Storage / GAS 探測、`SystemAlert` 確認排除、`SecurityEvent` 監控與 AI 服務狀態檢查 | **職責分離 (SoD)**：嚴禁存取教師審核資料與證件、學生／班級名單、稽核日誌全表、系統設定與角色變更 |

> **註記**：`authorize.ts`（`expandCompatibleRoles`）與 `ProtectedRoute.tsx`（`expandCompatibleFrontendRoles`）採**嚴格單向最小權限繼承**：`PLATFORM_ADMIN` 向下繼承 `ADMIN` 權限，但一般 `ADMIN` **不會**向上取得 `PLATFORM_ADMIN` 專屬權限（角色授權、角色矩陣、平台設定寫入）。且 `SYSTEM_OPERATOR` 與管理職階層永遠嚴格職責分離（SoD）。

---

## 2. 端點級權限矩陣（Endpoint-Level RBAC Matrix）

| 後端 API 路由 | HTTP | 未登入 | STUDENT | TEACHER | SYSTEM_OPERATOR | ADMIN | PLATFORM_ADMIN |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `/api/admin/dashboard` | `GET` | `401` | `403` | `403` | `403` (SoD) | `200` | `200` |
| `/api/admin/users`, `/api/admin/users/:id` | `GET` | `401` | `403` | `403` | `403` (SoD) | `200` | `200` |
| `/api/admin/users/:id/status` | `PATCH` | `401` | `403` | `403` | `403` | `200`（不可停權自己） | `200` |
| `/api/admin/users/:id/role` | `PATCH` | `401` | `403` | `403` | `403` | `403` | `200`（禁止自我提權與 SoD 衝突） |
| `/api/admin/teacher-applications*` & `/documents/*/view-url` | `GET/POST` | `401` | `403` | `403` | `403` (SoD) | `200`（`404` 無資源時） | `200` |
| `/api/admin/students`, `/api/admin/classes*`, `/api/admin/learning-analytics` | `GET` | `401` | `403` | `403` | `403` (SoD) | `200` | `200` |
| `/api/admin/questions*`, `/api/admin/practicals*` | `GET/POST/PATCH` | `401` | `403` | `403` | `403` (SoD) | `200` | `200` |
| `/api/admin/emails*`, `/api/admin/announcements*`, `/api/admin/game-configs*`, `/api/admin/standards*` | `GET/POST/PATCH` | `401` | `403` | `403` | `403` (SoD) | `200` | `200` |
| `/api/admin/audit-logs` | `GET` | `401` | `403` | `403` | `403` (SoD) | `200` | `200` |
| `/api/admin/settings` | `GET` | `401` | `403` | `403` | `403` (SoD) | `200` | `200` |
| `/api/admin/roles`, `/api/admin/settings/:key` | `GET/PATCH` | `401` | `403` | `403` | `403` (SoD) | `403` | `200` |
| `/api/admin/ai-status` | `GET` | `401` | `403` | `403` | **`200`** | `200` | `200` |
| `/api/admin/system/health` | `GET` | `401` | `403` | `403` | **`200`** | `200` | `200` |
| `/api/admin/system/alerts`, `/api/admin/system/alerts/:id` | `GET/PATCH` | `401` | `403` | `403` | **`200`** | `200` | `200` |
| `/api/admin/security-events` | `GET` | `401` | `403` | `403` | **`200`** | `200` | `200` |
| `/api/admin/system/probe-gas`, `/api/admin/security-retention/purge` | `POST` | `401` | `403` | `403` | **`200`** | `200` | `200` |

---

## 3. 反提權與職責分離互斥規則（程式層強制阻斷）

實作位置：`backend/src/modules/admin/admin.service.ts`（`updateUserRole`）：
1. **禁止自我提權（`SELF_PRIVILEGE_ESCALATION_FORBIDDEN`）**：任何管理員不得呼叫 `PATCH /api/admin/users/:id/role` 為自身帳號新增（`grant`）特權角色。
2. **職責分離衝突檢查（`SOD_ROLE_CONFLICT`）**：
   - 當對象已擁有 `SYSTEM_OPERATOR` 且試圖授予 `ADMIN` 或 `PLATFORM_ADMIN` 時，後端直接拋出 `BadRequestError(..., 'SOD_ROLE_CONFLICT')`。
   - 當對象已擁有 `ADMIN` 或 `PLATFORM_ADMIN` 且試圖授予 `SYSTEM_OPERATOR` 時，後端亦直接阻斷。
3. **保護最後一位平台管理員**：不可自我撤銷管理員或讓系統陷入零管理員狀態。
4. **每次權限異動必須同步寫入不可變稽核與資安事件**：包含操作者、目標對象、角色變更前後、理由與請求追蹤 ID。
