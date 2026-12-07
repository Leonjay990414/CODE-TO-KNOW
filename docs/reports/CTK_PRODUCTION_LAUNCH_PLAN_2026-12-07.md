# CODE TO KNOW｜Production 上線獨立準備計畫（部署・備份・回復・驗收）

- **制定日期**：2026-12-07
- **適用對象**：未來取得明確授權後將 `develop` 合併進 `main` 並發布至 Production 之標準流程
- **安全狀態**：**僅規劃預檢（Read-Only Preparation）**——未於本次任務修改 `main`、Production Render、Production Supabase (`ypibmyfxfhsyfdwxprpi`) 或 Production Gmail 設定。

---

## 一、Production 部署前置門檻（Pre-Flight Gate）

正式環境切換流量前，**必須全部符合**以下前置條件：
1. **Staging 完整驗收通過**：
   - Staging API 與 Staging Web 同步部署至同一 `develop` 最新 Commit（解除目前 Staging API `3ddd7ff` 落差）。
   - Staging 資料庫已備份並套用 10 個 Prisma Migrations。
   - `/api/resources/catalog`、`/api/admin/system/health`、登入／註冊／教師補件／遊戲 `/api/announcements/game-configs/sessions` 線上實測全綠。
2. **GAS & Email Staging 實測通過**：
   - `codetoknow.notification@gmail.com` 完成最新 `gas/` 部署、`CTK_ENV=staging`、Staging `--probe-gas` 通過，且真實寄出 1 封受控白名單測試信並於 `EmailDeliveryLog` 見到 `SENT`。
3. **Production 基礎建設備妥（需人工建立）**：
   - 於 Render 建立 `code-to-know-api`（Root Directory: `backend`、Branch: `main`）。
   - 依最小權限原則設定 Production Supabase (`ypibmyfxfhsyfdwxprpi`) `app_runtime` 帳號、私有 Storage Buckets (`teacher-verification-docs`、`learning-resources`) 與 RLS 政策。
   - GAS 另建或切出 `CTK_ENV=production` 部署設定並對應 Production Allowed Origin。

---

## 二、Production 部署計畫（Deployment Plan）

1. **分支合併**：於本機驗證無誤後以 `--no-ff`（或經核准 PR）將穩定之 `develop` 合併至 `main`。
2. **Database Migration（於部署新程式前先執行）**：
   - 完成步驟三之全庫備份後，以管理員一時性連線執行 `npx prisma migrate deploy` 確認 10 個 Migrations 全部落地，再驗證只授予最小權限角色 `app_runtime` 執行應用。
3. **Backend 先於 Frontend 上線**：
   - 先發布 `code-to-know-api`（設定所有 Fail-Closed ENV：`NODE_ENV=production`, `DATABASE_URL`, `CORS_ORIGIN`, `FRONTEND_URL`, `EMAIL_PROVIDER`, `GAS_ENVIRONMENT=production`, `EMAIL_FROM=codetoknow.notification@gmail.com` 等）。
   - 確認 `/api/health` 回傳 `200` 且 `database.status === "connected"` 後，設定 `VITE_API_URL` 並發布 `code-to-know-web`。

---

## 三、Production 備份計畫（Backup Plan）

1. **部署前強制全庫邏輯備份**：
   - 以專責備份指令針對 `ypibmyfxfhsyfdwxprpi` 進行邏輯匯出（`.dump` / 壓縮加密離線保存），檢查檔案大小與表計數完整度，切勿將傾印檔放入 Git 倉庫。
2. **設定檔與平台快照留存**：
   - 登錄 Render ENV key manifest（無明文數值）與系統管理員執行 `QUESTION_BANK_SNAPSHOT` / `CURRICULUM_SNAPSHOT` / `CONFIG_SNAPSHOT` 寫入 `BackupRecord` 作為基準雜湊。

---

## 四、Production 回復計畫（Rollback Plan）

若上線 15 分鐘內發生 `5xx` 升高、`P1` 資料庫錯誤或安全異常：
1. **立即降級／流量切換**：於 Render Dashboard 執行 `code-to-know-api` 與 `code-to-know-web` 一鍵退回前一個已驗證之 Healthy Release。
2. **郵件緊急斷路**：若異常源自郵件／GAS 端，立即將 Render API `EMAIL_PROVIDER` 設為 `disabled` 重啟，避免影響登入或註冊主路徑，同時仍寫入資料庫通知記錄。
3. **資料庫回復界線**：所有 10 個既有 Migration 均採增量建表與安全約束，若僅程式碼有問題優先退回程式層；僅當確定發生 Schema 破壞時才以步驟三事前備份進行點對點還原。

---

## 五、Production 上線後驗收清單（Post-Deploy Acceptance Checklist）

- [ ] `GET /api/health` 回傳 HTTP 200 且 `database.status === "connected"`。
- [ ] 首頁 `#hero`、`#user-guide`、`#resources`、`#theory`（專業 605＋共同 519 題）、`#practical`、`#games` 頁面載入無 Console Error。
- [ ] `GET /api/resources/preview/answer/1..5/index.html` 全數 HTTP 200，且管理員 HTML 沙盒維持 `null`-origin CSP。
- [ ] 註冊、登入、登出、教師審核／個人檔案與學生筆記跨帳號隔離驗證通過。
- [ ] 管理員 `#admin` 系統健康指標無假資料，APM 延遲與 `DeploymentLog` 成功留存當次發布版本。
- [ ] Production `--probe-gas` 通過，指定寄件帳號為 `codetoknow.notification@gmail.com`。
