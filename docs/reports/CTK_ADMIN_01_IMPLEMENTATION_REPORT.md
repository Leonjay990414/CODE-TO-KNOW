# WAVE CTK-ADMIN-01｜中央管理後台全面建置實作報告

- **日期**：2026-12-06
- **執行分支**：`develop`
- **涵蓋範圍**：PostgreSQL Schema / Migration / Staging RLS、Express 後端治理服務與 RBAC、React 隔離版 `<AdminLayout>` 與 15+ 後台模組、自動化測試與瀏覽器隔離驗證

---

## 1. 後端架構與核心異動

### 1.1 資料庫模型與遷移（Migration #7）
- 修改 `backend/prisma/schema.prisma`（總資料模型數由 `47` 擴增至 `50`）：
  - 新增 Enum：`SystemAlertStatus`（`OPEN`, `ACKNOWLEDGED`, `RESOLVED`）、`SystemAlertSeverity`（`INFO`, `WARNING`, `CRITICAL`）。
  - 新增 Model：`SystemAlert`、`SecurityEvent`（Append-Only）、`SystemSetting`。
  - 於 `User` 補齊關聯欄位，並在 `backend/src/utils/ownership.ts` 納入所有新模型之擁有者與系統範圍定義。
- 建立純增補遷移：`backend/prisma/migrations/20261206120000_add_ctk_admin_01_governance_telemetry/migration.sql`（結尾呼叫 `apply_ctk_staging_rls_policies()`）。
- 更新 `scripts/database/supabase_staging_least_privilege_rls.sql`：將 `SecurityEvent` 列入 Append-Only 保護（`REVOKE UPDATE, DELETE, TRUNCATE` 與 `SELECT + INSERT` 限縮 RLS 策略），與 `AuditLog`、`EmailDeliveryLog`、`TeacherApplicationReviewLog`、`ResourceAccessLog` 同等防護。

### 1.2 資安事件遙測管線
- 新增 `backend/src/utils/security-events.ts`：提供 `recordSecurityEventSafely`、`maskEmailSafely`（信箱局部遮罩如 `ab***@domain`）及 `resolveRequestId`。寫入採 Best-Effort 非阻塞設計，並套用 `sanitizeAuditValue` / `redactStringSecrets` 確保絕不寫入明文密碼、Cookie、Session Token 或 HMAC Secret。
- 掛載位置：
  - `backend/src/app.ts`：注入 `x-request-id` 回應與追蹤標頭。
  - `backend/src/modules/auth/auth.service.ts`：紀錄 `LOGIN_SUCCESS`、`LOGIN_FAILED`。
  - `backend/src/middleware/csrf.ts`：紀錄 `CSRF_FAILED`（`WARNING`）。
  - `backend/src/middleware/authorize.ts`：紀錄 `RBAC_FORBIDDEN`（`MEDIUM` / 對應 `SecurityEvent` 紀錄）。

### 1.3 後端治理服務與逐路由 RBAC
- 新增 `backend/src/modules/admin/admin-governance.service.ts`（`AdminGovernanceService`）：
  - `getDashboardMetrics(rangeDays: 7 | 30)`：聚合真實角色人數、教師申請各狀態、今日活躍與新增、學科／模擬考／題組一～題組五事件、即時 DB 延遲、GAS 設定狀態與未結案 `SystemAlert`，並按日計算真實趨勢陣列與 `has*Data` 布林旗標（無資料時誠實回傳空序列與 `false`，前端顯示「資料不足」）。
  - `getUserDetail(targetUserId)`：查詢完整檔案、角色、教師申請紀錄、開班與選修班級、最近 5 筆安全事件／操作日誌。
  - `listStudents(query)`：篩選 `STUDENT` 角色學員並附帶錯題數、模擬考均分與實作進度數。
  - `listClassrooms(query)` / `getClassroomDetail(classId)`：提供跨班級監控與班級成員表現、作業列表、未解決錯題熱點。
  - `getLearningAnalytics()`：聚合各學科題數與正確率、錯題排行榜、模擬考分數區間、以及術科「題組一」～「題組五」開始／完成數與卡關步驟（`bottleneckSteps`）。
  - `getAiServiceGovernance()`：彙整 `AIChatSession`、`AIChatMessage`、`StudentWeaknessAnalysis` 數量；誠實回傳 `providerMode: 'OFFLINE_RULES' | 'DISABLED'`、`externalProviderConnected: false`、`tokenUsage: null`、`estimatedCostUsd: null`。
  - `getSystemHealthAndTelemetry()`：實測 PostgreSQL 延遲、查詢 `_prisma_migrations`（最近 20 筆）、檢驗 9 張核心資料表存在狀態、讀取 `RENDER_GIT_COMMIT`（未處於 Render 環境則誠實標記 `UNAVAILABLE_WITHOUT_RENDER_API`）、探測 Supabase Storage Private Bucket 與 Blocking Guard（拒絕 `ypibmyfxfhsyfdwxprpi`）、以及有條件執行 GAS `checkHealth()`。
  - `listSystemAlerts` / `updateSystemAlertStatus`、`listSecurityEvents`、`listFilteredAuditLogs`、`listRolesMatrix`、`getSystemSettings` / `updateSystemSetting`。
- 更新 `backend/src/modules/admin/admin.service.ts`：
  - `listUsers` 新增 `lastLoginAt`（查最近有效／過往 Session 建立時間）。
  - `updateUserRole` 強制檢查**禁止自我提權**（`SELF_PRIVILEGE_ESCALATION_FORBIDDEN`）與**職責分離互斥**（`SOD_ROLE_CONFLICT`：不得將 `SYSTEM_OPERATOR` 與 `ADMIN`／`PLATFORM_ADMIN` 混授給同一帳號）。
- 更新 `backend/src/modules/admin/admin.schema.ts`、`admin.controller.ts`、`admin.routes.ts`：廢棄單一全域 `ADMIN` 守衛，改為每個端點獨立設定 `requireRoles(...)`。

---

## 2. 前端獨立管理架構與模組實作

### 2.1 Admin 與一般前台（Index）完全隔離
- 更新 `frontend/src/context/NavigationContext.tsx`：支援完整 `#admin` 與 `#admin/<section>`（含 `#admin/users`、`#admin/teachers`、`#admin/students`、`#admin/classes`、`#admin/questions`、`#admin/learning`、`#admin/ai`、`#admin/email`、`#admin/system`、`#admin/database`、`#admin/security`、`#admin/audit-logs`、`#admin/settings`、`#admin/roles`、`#admin/announcements`、`#admin/game-configs`、`#admin/standards`）以及對應 `/admin/...` Path 解析。
- 建立獨立外框 `frontend/src/components/admin/AdminLayout.tsx`：
  - 使用固定側邊欄（Desktop）＋ 抽屜式導覽（Mobile）＋ 專屬 Admin Header + 「返回一般前台 Index」＋「登出管理工作階段」。
  - **零前台 `<Navbar>`、零前台 `<Footer>`**，DOM 節點以 `data-testid="isolated-admin-shell"` 明確隔離。
- 更新 `frontend/src/pages/public/AdminDashboardPage.tsx`：全面套用 `<AdminLayout>` 並加上模組級角色防護（當 `SYSTEM_OPERATOR` 直接開啟 `#admin/teachers` 等僅限行政權限頁籤時，前端顯示 `data-testid="admin-section-forbidden"` 與「職責分離 (SoD)」提示，同時後端 API 維持 HTTP 403）。

### 2.2 前端模組檔案清單
| 檔案 | 職責 |
| :--- | :--- |
| [AdminLayout.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/admin/AdminLayout.tsx) | 獨立管理後台側邊欄、角色可視化選單過濾、RWD 抽屜選單與 Header |
| [AdminOverviewPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/admin/AdminOverviewPanel.tsx) | `01. 管理總覽`（12 張真實 KPI 卡片、基礎設施摘要條、近 7/30 日趨勢或誠實「資料不足」） |
| [AdminUsersAndStudentsPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/admin/AdminUsersAndStudentsPanel.tsx) | `02. 使用者管理` 與 `04. 學生管理`（搜尋／角色／狀態篩選、最後登入、詳情抽屜、雙重確認與 Reason 填寫） |
| [AdminClassesAndLearningPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/admin/AdminClassesAndLearningPanel.tsx) | `05. 班級與教學`（含班級成員、作業、錯題熱點彈窗）與 `07. 學習歷程監控`（學科、模擬考、題組一～題組五卡關分析） |
| [AdminTelemetrySecurityGovernancePanels.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/admin/AdminTelemetrySecurityGovernancePanels.tsx) | `08. AI 服務管理`、`10/11. 系統與資料庫監控＋警示處理`、`12. 資安監控中心`、`13. 篩選式稽核日誌`、`14. 系統設定`、`15. 角色與權限矩陣` |
| [AdminDashboardPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/AdminDashboardPage.tsx) | 統整 18 個子區塊路由與既有教師審核／題庫／術科／郵件／公告／遊戲參數面板 |
| [api.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts) | 擴充 `adminApi` 強型別方法與對應 DTO Interface |

---

## 3. 工具與建置註記

- TypeScript 編譯：`backend` (`tsc`) 與 `frontend` (`tsc && vite build`) 皆以 **0 errors** 通過。
- ESLint 狀態：`frontend/package.json` 與 `backend/package.json` 並未設定 ESLint 腳本或相依套件，目前以嚴格 TypeScript 編譯做為靜態型別與語法檢查機制。
