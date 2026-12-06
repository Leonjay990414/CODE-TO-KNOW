# WAVE CTK-ADMIN-01｜上線前最終人工檢查與 Staging 操作清單

- **日期**：2026-12-06
- **狀態分類**：下列步驟因涉及 Render Cloud Console、Supabase Staging SQL／Storage 憑證及安全密鑰權限，依法定規範不得由 Agent 擅自連線 Production 或推斷部署完成，須由專案管理員於 Staging 依序完成並驗收。

---

## 一、Render & GitHub Staging 部署動作（NEEDS USER ACTION）

1. **確認 `code-to-know-staging-api` 與前端 Static Site 部署版本**
   - 確認 Render Staging Service 已拉取最新 `origin/develop`（本波 `CTK-ADMIN-01` Commit SHA，取代舊版 `3ddd7ff`）。
   - 於 Render Build / Pre-Deploy Command 確認已包含（或手動於 Staging Shell 執行）：
     ```bash
     npx prisma migrate deploy
     ```
     以套用 Migration #7：`20261206120000_add_ctk_admin_01_governance_telemetry`。
2. **確認 Supabase Staging RLS 同步生效**
   - 若 Migration #7 執行前 Staging DB 尚未建立 `apply_ctk_staging_rls_policies()`，請以 Migration 管理員身分於 Staging SQL Editor 執行最新 `scripts/database/supabase_staging_least_privilege_rls.sql`，確認 `SecurityEvent`、`SystemAlert`、`SystemSetting` 皆啟用 RLS 且 `SecurityEvent` 對 `app_runtime` 僅具 `SELECT / INSERT`。

---

## 二、教師資格認證私有 Storage 與郵件環境檢查（Staging Only）

1. **Supabase Staging Storage**
   - 登入 Staging Supabase Dashboard（**嚴禁**使用 Production `ypibmyfxfhsyfdwxprpi`）確認存在兩個 **Private (`public: false`)** Bucket：
     - `teacher-verification-docs`
     - `learning-resources`
   - 確認 Render Staging 環境變數已正確設定：
     - `SUPABASE_STORAGE_URL`
     - `SUPABASE_STORAGE_SERVICE_KEY`
     - `TEACHER_DOCS_BUCKET=teacher-verification-docs`
     - `LEARNING_RESOURCES_BUCKET=learning-resources`
2. **CTK-EMAIL-01 Staging Live Probe**
   - 確認 Render Staging 環境變數設定完整：`EMAIL_PROVIDER=gas`、`GAS_ENVIRONMENT=staging`、`GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`、`EMAIL_TEST_RECIPIENT_ALLOWLIST`。
   - 執行唯讀健康探測：
     ```bash
     npm --prefix backend run verify:email:predeploy -- --skip-tests --probe-gas
     ```

---

## 三、部署後人工實測檢查清單

- [ ] 以一般訪客瀏覽 Staging 首頁，確認上方導覽列與 `Index` 頁面**完全沒有**管理後台入口或系統監控畫面。
- [ ] 以 `STUDENT` 與 `TEACHER` 帳號登入後手動前往 `/#admin`，確認顯示「權限不足」且 API 回傳 `403`。
- [ ] 以 `SYSTEM_OPERATOR` 帳號登入，點擊導覽列系統維運入口進入 `#admin/system`：
  - [ ] 確認未載入前台 `<Navbar>` 與 `<Footer>`，僅顯示維運可視菜單（AI 狀態、系統健康、資料庫監控、資安監控中心）。
  - [ ] 確認 `#admin/system` 顯示正確的 `RENDER_GIT_COMMIT`、PostgreSQL 延遲、Migration #7 已套用、`teacher-verification-docs` Private Bucket 狀態與 GAS Probe 狀態。
  - [ ] 手動輸入網址 `#admin/teachers`，確認畫面呈現職責分離 (SoD) 阻斷訊息。
- [ ] 以 `PLATFORM_ADMIN` 帳號登入 `#admin`：
  - [ ] 確認管理總覽顯示真實 DB 統計與「資料不足」標示（無假數字）。
  - [ ] 測試使用者管理詳情檢視、審核一篇教師申請（檢查 120 秒內有效的 Signed URL 證明檔案檢視）、前往 `#admin/audit-logs` 與 `#admin/security` 確認所有操作皆留下不可變紀錄。
  - [ ] 測試於 `#admin/settings` 更新 `maintenance_notice`，並確認無法寫入含密鑰名稱的設定。
