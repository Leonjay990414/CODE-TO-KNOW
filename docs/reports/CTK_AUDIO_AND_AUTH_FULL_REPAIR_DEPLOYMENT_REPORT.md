# CODE TO KNOW 2.0｜音檔與會員系統完整修復、測試及 Staging 部署報告

- **報告時間**：2026-12-17T20:39+08:00
- **專案目錄**：`C:\Users\user\Documents\CODE-TO-KNOW`
- **GitHub Repository**：`Leonjay990414/CODE-TO-KNOW`
- **目標分支**：`develop`（`main` 與 Production `ypibmyfxfhsyfdwxprpi` 全程零異動）

---

## 一、原始問題與根本原因（1–2）

### 1. 音檔與 Storage 同步 (`verified: 0`, `failed: 118` HTTP `400`, 線上 MP3 `404`)
- **先前上傳報告實測**：[storage-sync-execute-2026-12-17T12-20-46-669Z.json](file:///c:/Users/user/Documents/CODE-TO-KNOW/tmp/storage-sync-execute-2026-12-17T12-20-46-669Z.json) 顯示 118 檔失敗全數為 HTTP `400`（`UPLOAD_HTTP_400`: `112`、`TUS_CREATE_HTTP_400`: `6`），1 檔超限跳過（`OVER_50MB_FREE_LIMIT`: `1`）。
- **根本原因 A（Supabase 新式 `sb_secret_...` 認證誤用 JWT Bearer Header）**：依據 Supabase 官方文件，`sb_secret_...` 屬於不透明 API Key、**不是 JWT**，只能透過 `apikey` Header 傳送；先前 `upload-staging-storage.ts`、`resource.service.ts`、`admin-governance.service.ts`、`avatar.service.ts` 與 `teacher-document-storage.service.ts` 一律同時送出 `Authorization: Bearer <key>`，導致使用 `sb_secret_...` 時在 Supabase JWT 驗證層失敗。
- **根本原因 B（Staging Storage Bucket 與 Render 環境變數尚未就緒）**：使用者確認 `learning-resources` Bucket 尚未建立於 Staging (`jgtmtlrckujfkcyoheqy`)；且 `code-to-know-staging-api` 尚未設定 `SUPABASE_STORAGE_URL` / `SUPABASE_STORAGE_SERVICE_KEY`（線上 `park-web.mp3` 仍回 `517,645` B `audio/mp4` 而非 `RESOURCE_STORAGE_OBJECT_MISSING`）。

### 2. Staging 線上登入與註冊（`POST /api/auth/login` 回傳 HTTP `503`）
- **實測結果**：對 `https://code-to-know-staging-api.onrender.com/api/auth/login` 攜帶合法 `XSRF-TOKEN` Cookie 與 `x-csrf-token` Header 實測，後端回傳 **`HTTP 503 DB_SCHEMA_MIGRATION_PENDING`**（「資料庫結構尚未與目前程式版本同步，請系統管理員完成資料庫 Migration 後再試」）。
- **其他端點正常**：`GET /api/auth/csrf-token` (`200`, `SameSite=None; Secure`)、`GET /api/auth/me` 未登入 (`401`)、`GET /api/admin/users` 未登入 (`401`)、缺 CSRF `POST /api/auth/login` (`403 CSRF_VALIDATION_FAILED`)、弱密碼/格式錯誤 `POST /api/auth/register` (`400 VALIDATION_ERROR`) 皆正常。

---

## 二、修改檔案、修正內容與新增測試（3–5）

### 1. 修改／新增檔案
- **新增共用認證工具**：[backend/src/utils/supabase-storage-auth.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/utils/supabase-storage-auth.ts) — `buildSupabaseStorageAuthHeaders()`：對 `sb_secret_...` 僅送 `apikey` Header，對舊式 JWT (`eyJ...`) 同時送 `Authorization: Bearer` 與 `apikey`。
- **更新所有 Storage 呼叫點**：
  - [backend/src/modules/resources/resource.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource.service.ts)（`signRemoteStorageObject`）
  - [backend/src/modules/admin/admin-governance.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/admin/admin-governance.service.ts)（Bucket 檢查）
  - [backend/src/modules/students/avatar.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/students/avatar.service.ts)（`putObject` / `getObject` / `deleteObject`）
  - [backend/src/services/teacher-document-storage.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/services/teacher-document-storage.service.ts)（`uploadObject` / `createSignedUrl` / `deleteObject`）
  - [scripts/resources/upload-staging-storage.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/resources/upload-staging-storage.ts)（`inspectRemoteObject`、`verifyUploadedObject`、`uploadStandardPost`、`uploadTusResumable` `HEAD`/`POST`/`PATCH`）
- **新增測試**：[backend/tests/ctk-staging-storage-uploader.test.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-staging-storage-uploader.test.ts) 新增第 `29` 項測試，實證 `sb_secret_...` 不送出 `Authorization: Bearer` 而僅送 `apikey`，且舊式 JWT 兩者皆送。

---

## 三、完整測試與線上驗收明細（6–15）

| 項目 | 狀態 | 實測證據與數據 |
| --- | :---: | --- |
| 音檔前端（本機閉環 + Staging UI 防護） | **PASS** | Frontend Vitest `56` 檔 / `524` 項 PASS；Vite Build `5.65s` PASS；Chrome 桌機 (`1440×900`) & 手機 (`390×844`) 播放器載入、404 提示與下載防跳轉 PASS |
| 音檔後端（離線串流 / Range / Storage 邏輯） | **PASS** | Backend strict `tsc` 0 錯；`ctk-audio-streaming-storage.test.ts` `5/5` PASS；`ctk-staging-storage-uploader.test.ts` `20/20` PASS |
| Backend 完整離線測試 | **PASS** | `npm --prefix backend run test:offline`：**`82` 測試檔 / `792` 項測試全數通過** (`20.45s`) |
| Frontend Typecheck / Vitest / Build | **PASS** | Typecheck 0 錯；Vitest **`56` 檔 / `524` 項通過** (`6.43s`)；Vite Build `5.65s` PASS |
| 119 檔本機 Manifest & Dry Run | **PASS** | `119` 檔 (`252.38 MB`)、`118` `DRY_RUN_READY`、`1` `SKIPPED_OVER_LIMIT` (`.7z`, `91,092,137` B)、`0 blocked/conflicts/failed` |
| 機密掃描 (`scan-secrets.mjs`) | **PASS** | 掃描 `8,202` 追蹤檔、`0 findings` |
| GitHub `develop` Commit & Push | **PASS** | Commit `71270d37f6f746c8a727ba466ca0d2264dcdc49d`（含後續本報告 Commit）已推送至 `origin/develop` |
| Production 安全隔離（16. 未修改證據） | **PASS** | `origin/main` 維持 `857ebc8770b1dcce06ba9b6c550531642ce02918`；Staging DB 與 Storage 程式皆硬封鎖 `ypibmyfxfhsyfdwxprpi` |
| Staging Storage Bucket & 118 檔雲端同步 | **BLOCKED** | 本機環境無 `SUPABASE_ACCESS_TOKEN` / `SUPABASE_STORAGE_SERVICE_KEY` / Staging DB 密碼 |
| Render `code-to-know-staging-api` Storage 環境設定 | **BLOCKED** | 本機環境無 `RENDER_API_KEY`；亦無權限直接存取 Render Dashboard 環境變數 |
| Render API / Web 部署最新 Commit (`71270d3`) 確認 | **BLOCKED / NOT VERIFIED** | 無 `RENDER_API_KEY` 查詢 Render Deployment ID；Web `/version.json` 為 `2282e03`（`frontend/` 無變更），API `/api/health` 200 (`connected`, `101ms`) |
| 線上 Staging 音檔實播 & 11 講義 PDF | **FAIL** | 線上 4 學科 MP3 與 11 講義 PDF 仍回 `404 RESOURCE_BINARY_UNAVAILABLE`，3 術科仍退回 `517KB`/`474KB` `audio/mp4`（待 Bucket 建立、118 檔上傳與 Render 環境設定完成） |
| 線上 Staging 註冊 / 登入 / 管理員登入 | **BLOCKED** | Live `POST /api/auth/login` 回傳 **`503 DB_SCHEMA_MIGRATION_PENDING`**，須待 Staging Supabase (`jgtmtlrckujfkcyoheqy`) 完成 Prisma Migration 部署 |
| 線上 Staging Email 真實寄信驗收 | **BLOCKED / NOT VERIFIED** | 受 Staging DB Migration (`503`) 與無 GAS/Email 雲端憑證檢查權限阻斷；本機 Email 安全／模板測試均已納入 Backend 82 檔通過 |

---

## 四、總表（已完成／已修正／已測試／已部署／尚未完成／需要人工處理）

| 分類 | 具體項目 |
| --- | --- |
| **已完成** | 119 檔盤點與 Dry Run、前次 `execute` HTTP 400 報告分析、前後端全量回歸測試、Secret Scan、GitHub `develop` 推送 (`71270d3`) |
| **已修正** | 全系統 `sb_secret_...` vs JWT Storage Header 相容問題（`supabase-storage-auth.ts` + 5 處呼叫端）、Upload 遠端 SHA-256 複驗、TUS 跨程序續傳、Hostname 嚴格檢查、離線測試 DB 握手超時 |
| **已測試** | Backend `82/82` 檔 (`792` 項)、Frontend `56/56` 檔 (`524` 項)、Live Staging Health/Catalog/CSRF/401/403/Chrome 頁面 |
| **已部署（目前線上版）** | `code-to-know-staging-web` (`2282e03`)、`code-to-know-staging-api` (`200` healthy, DB `101ms`) |
| **尚未完成 / BLOCKED** | Staging Supabase Prisma Migration（解除 `503 DB_SCHEMA_MIGRATION_PENDING`）、建立 `learning-resources` Bucket、執行 118 檔同步 (`--execute`)、設定 Render Staging API Storage 環境變數、之後複驗線上音檔／註冊／登入／寄信 |
| **需要人工處理** | 1. 於安全終端對 Staging DB (`jgtmtlrckujfkcyoheqy`) 完成 Prisma Migration 部署。<br>2. 於 Supabase Staging SQL Editor 套用 [supabase_staging_resource_storage_bucket.sql](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_resource_storage_bucket.sql)。<br>3. 使用 `sb_secret_...` 或 `service_role` Key 執行 `npx tsx .\scripts\resources\upload-staging-storage.ts --execute --skip-over-50mb`。<br>4. 於 Render `code-to-know-staging-api` 設定 `SUPABASE_STORAGE_URL`、`SUPABASE_STORAGE_SERVICE_KEY`、`LEARNING_RESOURCES_BUCKET=learning-resources`、`RESOURCE_LOCAL_FALLBACK=false`。 |
