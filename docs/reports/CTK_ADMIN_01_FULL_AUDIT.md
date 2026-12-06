# WAVE CTK-ADMIN-01｜中央管理後台全面系統盤點與缺口稽核報告

- **日期**：2026-12-06
- **專案**：碼上學 AI 智慧學習與教育科技平台（CODE TO KNOW）
- **分支**：`develop`
- **目標環境**：Local + Staging（嚴禁連接或修改 Production Supabase `ypibmyfxfhsyfdwxprpi` 與 Production Render）

---

## 1. 盤點範圍與稽核結論摘要

本次對既有管理後台與權限體系進行深度程式碼盤點後，確認專案於 `CTK-ADMIN-01` 前置狀態具備教師審核、郵件通知（`CTK-EMAIL-01`）與基礎題庫 CRUD，但在**系統化後台路由隔離、營運／資安遙測資料表、RBAC 職責分離（SoD）實作與學習跨班級彙總監控**四方面存在關鍵缺口，均已在本波完整補齊。

| 模組領域 | 盤點前實況（既有） | 發現缺口 | 處置結果 | 目前狀態 |
| :--- | :--- | :--- | :--- | :--- |
| 01. 管理總覽 Dashboard | 無跨表真實 KPI 聚合 API | 缺 `GET /api/admin/dashboard`、真實日區間統計與「資料不足」誠實標示 | 實作 `adminGovernanceService.getDashboardMetrics` 與 `AdminOverviewPanel` | **PASS** |
| 02. 使用者管理 | 僅列表、角色與狀態變更 | 缺詳細抽屜（含申請/開班/選修/最近登入）與自我提權 / SoD 雙向阻斷 | 實作 `getUserDetail`、`lastLoginAt`、自我提權/SoD 檢查與 `AdminUsersAndStudentsPanel` | **PASS** |
| 03. 教師資格審核與私有文件 | 已串接 DB + `teacher-verification-docs` | 確認 SHA-256、5MB 限制、最多 3 份、`<=120s` Signed URL、30 天清理；Render Storage Env 需人工確認 | 保留既有強驗證實作並整合於獨立 `<AdminLayout>` | **PARTIAL（待 Staging Env 確認）** |
| 04. 學生管理 | 無獨立後台學生名單／學習彙總視圖 | 缺學生專屬列表與錯題數、模擬考均分、實作數彙總 | 新增 `GET /api/admin/students` 與 `AdminUsersAndStudentsPanel(mode='students')` | **PASS** |
| 05. 班級與教學管理 | 僅教師側 `/api/classes`，缺後台跨班級稽核視圖 | 缺平台級跨班級、作業指派與班級錯題熱點檢視 | 新增 `GET /api/admin/classes` 與 `GET /api/admin/classes/:id` | **PASS** |
| 06. 題庫與教材管理 | 已有題庫與術科 Task CRUD | 與舊版單體 Dashboard 耦合於前台容器內 | 納入獨立 `<AdminLayout>` `#admin/questions` | **PASS** |
| 07. 學習歷程監控 | 缺全平台學科／模擬考／題組一～題組五卡關分析 | 無跨學員分數分布與術科卡關步驟統計 | 新增 `GET /api/admin/learning-analytics` 與 `AdminClassesAndLearningPanel` | **PASS** |
| 08. AI 服務管理 | 網站採離線規則引擎，無管理介面 | 若顯示雲端 Token／費用將構成虛假監控 | 新增 `GET /api/admin/ai-status`，誠實回傳 `OFFLINE_RULES`／`DISABLED` 與 `null` Token/費用 | **PASS** |
| 09. 郵件與通知管理 | 已有 `AdminEmailManagementPanel` 與 `CTK-EMAIL-01` | Staging Live `--probe-gas` 需人工確認 Secret 與實際發信測試 | 前端面板與後端隊列完備，Staging Live Probe 標記待人工動作 | **PARTIAL（Staging 佈署與 Probe 待驗證）** |
| 10. 系統健康監控 | 僅簡易 `/api/health` | 缺 Storage、GAS、24h 高危資安事件與 `SystemAlert` 追蹤 | 新增 `/api/admin/system/health` 與 `/api/admin/system/alerts*` | **PASS** |
| 11. 資料庫與 Migration 監控 | 僅本機與 CLI 腳本可查 | 缺即時 `_prisma_migrations` 與核心表存在檢查 API | 由 `/api/admin/system/health` 直接查詢 `_prisma_migrations` 與 `pg_tables` | **PASS** |
| 12. 資安監控中心 | 僅寫入 `AuditLog`，缺獨立資安事件表與篩選介面 | 無 `SecurityEvent` 表；登入失敗／CSRF／403 缺集中留存 | 新增 `SecurityEvent` 表（Append-Only）與 `security-events.ts` 掛載 | **PASS** |
| 13. 操作稽核紀錄 | 有 `GET /api/admin/audit-logs`，僅限基礎分頁 | 缺 `action`／日期區間／關鍵字篩選參數與防竄改重構 | `listFilteredAuditLogs` 支援條件篩選與 JSON 解析 | **PASS** |
| 14. 系統設定 | 無結構化非密鑰設定資料表 | 易與環境密鑰混用，風險高 | 新增 `SystemSetting` 白名單表並強制正則攔截密鑰寫入 | **PASS** |
| 15. 角色與權限（RBAC / SoD） | `admin.routes.ts` 全域寫死 `requireRoles(['ADMIN'])` | `SYSTEM_OPERATOR` 無法存取健康監控且未拆分端點授權 | 改為逐路由 RBAC，`SYSTEM_OPERATOR` 僅可存取 Ops 端點；UI 同步雙重防護 | **PASS** |
| Index / Admin 前台隔離 | 共用 `<Navbar>`/`<Footer>`，未做完全殼層隔離 | Admin 與一般教學前台視覺及導覽層級混雜 | `AdminDashboardPage` 抽離至 `<AdminLayout>`，零前台 `<Navbar>`/`<Footer>`；`HomePage` 零後台元素 | **PASS** |

---

## 2. 本次對前台 `Index`（`HomePage`）的隔離稽核證據

1. `frontend/src/pages/public/HomePage.tsx` 已檢查全文：僅包含 `HeroSection`、`TheorySection`、`PracticalSection`、`MockExamSection`、`LearningResourcesSection`、`CTASection`，**零任何管理員／維運 UI、零模擬管理統計**。
2. `frontend/src/components/Navbar.tsx` 僅於使用者已登入且角色屬於 `ADMIN`、`PLATFORM_ADMIN` 或 `SYSTEM_OPERATOR` 時渲染後台入口（`SYSTEM_OPERATOR` 導向 `#admin/system`），一般訪客、`STUDENT` 與 `TEACHER` 頁面與 DOM 中完全不顯示任何管理入口。
3. 透過無頭 Chromium 實際載入 Built Bundle（`VITE_API_URL=/api`）驗證：
   - Guest 於 `#hero` 頁面：`hasNavbar: true`、`hasAdminSidebar: false`、`hasAdminTextInNav: false`、`overflow: false`。
   - `PLATFORM_ADMIN` 於 `#admin`、`#admin/users`、`#admin/ai`、`#admin/roles`、`#admin/settings` 頁面：`hasAdminSidebar: true`（`data-testid="isolated-admin-shell"`）、`hasPublicNav: false`、`hasFooter: false`。

---

## 3. 尚未於雲端 Staging 生效的項目（NEEDS USER ACTION）

- Render `code-to-know-staging-api` 線上版本先前顯示部署 SHA 為 `3ddd7ff`，尚未自動或手動觸發重新部署包含本波 Migration #7 與後端程式的 `develop` 最新版本。
- Supabase Staging 資料庫尚未執行 `npx prisma migrate deploy` 套用 Migration #7（`20261206120000_add_ctk_admin_01_governance_telemetry`）及更新後的 RLS 腳本 `scripts/database/supabase_staging_least_privilege_rls.sql`。
- Render Staging 是否已完整配置 `SUPABASE_STORAGE_URL`、`SUPABASE_STORAGE_SERVICE_KEY`、`TEACHER_DOCS_BUCKET` 供教師資格證明私有檔上傳／預覽／30 天自動清理實測，需於 Render Dashboard 確認。
