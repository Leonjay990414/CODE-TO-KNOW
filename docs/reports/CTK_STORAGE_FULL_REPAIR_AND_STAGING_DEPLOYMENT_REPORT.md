# CODE TO KNOW 2.0｜Storage 全系統安全修補與 Staging 部署驗收報告

- **報告時間**：2026-12-17T20:07+08:00
- **專案目錄**：`C:\Users\user\Documents\CODE-TO-KNOW`
- **GitHub Repository**：`Leonjay990414/CODE-TO-KNOW`
- **目標分支**：`develop`（`main` 與 Production 全程未異動）

---

## 一、20 項執行與驗收明細總表

| # | 項目 | 狀態 | 實測說明與數據 |
| :-: | --- | :---: | --- |
| 1 | 執行前 Git 狀態 | **PASS** | 起始於 `develop` @ `c057aa3`；既有 55 項 Skills／Agent 設定完整保留；`.gitignore` 第 31 行已排除 `tmp/`。 |
| 2 | 修補檔案清單 | **PASS** | `backend/.env.example`、`backend/src/middleware/maintenance.ts`、`backend/tests/ctk-audio-streaming-storage.test.ts`、`backend/tests/ctk-staging-storage-uploader.test.ts`、`scripts/database/supabase_staging_resource_storage_bucket.sql`、`scripts/resources/upload-staging-storage.ts`，以及本機／審查報告文件。 |
| 3 | SHA-256 遠端複驗修補 | **PASS** | `upload-staging-storage.ts` 新增 `verifyUploadedObject()`：每次上傳後強制重新 `GET` 下載遠端位元組，實測計算 SHA-256、檔案大小與 Object Key，完全吻合才標記 `VERIFIED`，不吻合或下載失敗標記 `VERIFY_FAILED`（絕不計入成功、絕不以 `ETag` 取代）。 |
| 4 | TUS 跨程序續傳修補 | **PASS** | 狀態持久化於 `tmp/tus-resume-state/*.json`（權限 `0600`、`tmp/` 已 gitignore），含 `projectRef`, `bucket`, `objectKey`, `localSha256`, `localSize`, `locationUrl`, `offset`；恢復前重驗本機 SHA/Ref/Key 並以 `TUS HEAD` 取得伺服端 `Upload-Offset`；僅於 `VERIFIED` 後清除狀態；`locationUrl` 永不輸出至日誌或 JSON 報告。 |
| 5 | Hostname 安全嚴格驗證 | **PASS** | `assertStagingStorageUrl()` 僅允許 `https:` 且 hostname 精確等於 `jgtmtlrckujfkcyoheqy.supabase.co` 或 `jgtmtlrckujfkcyoheqy.storage.supabase.co`，封鎖 Production `ypibmyfxfhsyfdwxprpi` 及任何偽造子網域。 |
| 6 | 測試項目與實際數據 | **PASS** | Storage 上傳測試 `19/19` 通過（涵蓋全數 28 個安全／SHA／TUS／Hostname／重試／Dry-Run 情境）；`npm --prefix backend run test:offline` **`82` 測試檔 / `791` 項測試全數通過** (`18.31s`)；Backend strict `tsc` (`upload-staging-storage.ts` + `backend`) 0 錯；Frontend `vite build` 9.46s PASS；`scan-secrets.mjs` **8,201 追蹤檔 / 0 findings**。 |
| 7 | Offline Tests 逾時調查 | **PASS** | 根因已確認：`backend/src/middleware/maintenance.ts` 的 `getPublicMaintenanceStatus()` 在離線測試連線 PG 失敗 `catch` 時未設定 `cachedAt = now`，導致每次 Supertest 請求重複等待失敗的 PG 認證握手；已修補為 `catch` 亦暫存 3 秒回退值，並於 `ctk-audio-streaming-storage.test.ts` `beforeEach` 模擬離線清單查詢後，全套 `82/82` 檔於 `18.31s` 通過（未提高全域 timeout）。 |
| 8 | 119 檔資產清單與 Dry Run | **PASS** | `tmp/ctk-storage-bundle/` 實測 **119 檔 / `264,635,747` bytes (`252.38 MB`)**，**119/119** 吻合 Manifest Object Key 與 SHA-256（含 4 支學科 MP3 對應 `audioPairings[].audioMeta.publishedSha256`）；Dry Run 零寫入呼叫，**118 檔 `DRY_RUN_READY`**（`112` `STANDARD_POST` + `6` `TUS_RESUMABLE`）、**1 檔 `SKIPPED_OVER_LIMIT`**（`archives/173003B13-official.7z`, `91,092,137` bytes）。 |
| 9 | Supabase Staging Storage Bucket 設定 | **BLOCKED** | 缺少 `SUPABASE_ACCESS_TOKEN` / `SUPABASE_STORAGE_SERVICE_KEY` / Staging DB 密碼，無法連線 `jgtmtlrckujfkcyoheqy` 查詢或執行 `supabase_staging_resource_storage_bucket.sql`（本機 SQL 已更新為 Private、`52,428,800` bytes 50 MiB 上限、14 種 MIME）。 |
| 10 | 118 個合格檔案雲端同步 | **BLOCKED** | 缺少 `SUPABASE_STORAGE_SERVICE_KEY`，無法執行 `upload-staging-storage.ts --execute`（本機 Mock 與 119 檔 Dry Run 已驗證就緒）。 |
| 11 | 超過限制的 `.7z` 處理 | **PASS（本機略過保護）／ BLOCKED（雲端方案決策）** | `archives/173003B13-official.7z` (`91,092,137` B) 於本機 Dry Run 正確標記 `SKIPPED_OVER_LIMIT` (`OVER_50MB_FREE_LIMIT`)，未繞過限制亦未冒充原檔。 |
| 12 | Render Staging API 環境設定 | **BLOCKED** | 缺少 `RENDER_API_KEY`，無法檢查或寫入 `SUPABASE_STORAGE_URL` / `SUPABASE_STORAGE_SERVICE_KEY` / `LEARNING_RESOURCES_BUCKET` / `RESOURCE_LOCAL_FALLBACK`；且依 Live Staging `park-web.mp3` 仍回 `517,645` B `audio/mp4` 反證目前尚未配置。 |
| 13 | Git Commit Hash | **PASS** | 程式碼修補與審查 Commit：`0678b576eb5383a3e5aff15330025f6e11f5f940`（`develop`；後續將提交本最終報告之純文件 Commit）。 |
| 14 | GitHub Push 結果 | **PASS** | 已推送至 `origin/develop`（`c057aa3..0678b57`）；`origin/main` 維持 `857ebc8770b1dcce06ba9b6c550531642ce02918` 未異動。 |
| 15 | Render API Deployment ID | **BLOCKED** | 無 `RENDER_API_KEY` 無法讀取 Render Deployment ID；端點 `/api/health` HTTP `200` (`database: connected`, `101ms`) 與 `Range: bytes=- -> 416` 實測可達。 |
| 16 | Render Web Deployment ID | **BLOCKED** | 無 `RENDER_API_KEY` 無法讀取 Render Deployment ID；`/version.json` 回傳 `sha: "2282e03"`, `builtAt: "2026-12-17T11:01:50.871Z"`（註：`frontend/` 原始碼於 `2282e03` 後未異動）。 |
| 17 | 實際部署網址 | **PASS** | Web：`https://code-to-know-staging-web.onrender.com`<br>API：`https://code-to-know-staging-api.onrender.com` |
| 18 | 部署後真實 HTTP 與瀏覽器驗收 | **PARTIAL / FAIL（受雲端 9–12 阻斷）** | - API Health (`200`), DB (`connected 101ms`), Catalog (`200`), CORS/CORP (`cross-origin`), Invalid Range (`416`), 不存在資源 (`404`), 10 支 Git 官方 PDF (`200 application/pdf`)：**PASS**<br>- Chrome 桌機 (`1440×900`) & 手機 (`390×844`) `#resources/theory`、`#resources/practical`、`#ai-coach` 無 `pageErrors`、無水平溢位、下載 404 防護停留在原頁：**PASS**<br>- 4 支學科 MP3 & 11 支講義 PDF：仍回 **HTTP `404 RESOURCE_BINARY_UNAVAILABLE`**（**FAIL**，待第 9、10、12 項完成）<br>- 3 支術科 MP3：仍退回 `517,645` / `474,349` B `audio/mp4`（**FAIL**，待第 9、10、12 項完成） |
| 19 | 55 項 Skills／Agent 設定保護 | **PASS** | 55 項外部 Skills／Agent 設定、`.codex/`、`geo-seo-claude/` 全數完整保留未動。 |
| 20 | 未完成項目與使用者操作 | **BLOCKED** | 僅餘需由使用者填入憑證的雲端 3 步驟：Supabase Bucket SQL 套用、118 檔 `upload-staging-storage.ts --execute`、Render Staging API Storage 環境變數設定及複測。 |

---

## 二、最終完成條件檢查表

- [x] **PASS** Storage 安全修補完成（`0678b57`）
- [x] **PASS** SHA-256 遠端複驗完成（程式碼與 100% Mock 實測；真實雲端上桶待執行）
- [x] **PASS** TUS 跨程序續傳完成（`0600` 狀態檔、`TUS HEAD` 伺服器 offset、SHA/Ref/Key 驗證）
- [x] **PASS** Hostname 嚴格驗證完成
- [x] **PASS** 本機完整測試通過（Backend `82/82` 檔 / `791/791` 項、Strict TS、Frontend Build、Secret Scan `0 findings`）
- [x] **PASS** 119 檔 Manifest Audit 通過（`119/119` 對應、`118` 就緒、`1` 超 50 MiB 安全略過）
- [ ] **BLOCKED** 118 個合格檔案同步完成（缺少 `SUPABASE_STORAGE_SERVICE_KEY`）
- [ ] **BLOCKED** Staging Bucket 設定完成（缺少 `SUPABASE_ACCESS_TOKEN` / DB 密碼）
- [ ] **BLOCKED** Render Staging API 設定完成（缺少 `RENDER_API_KEY` / Staging Service Key）
- [x] **PASS** GitHub `develop` Push 完成（`0678b57`，`main` 未動）
- [ ] **BLOCKED / PARTIAL** Render Staging API 部署確認（無 `RENDER_API_KEY` 查詢 Deployment ID；`2282e03` 含後端串流修補已在線）
- [x] **PASS（`frontend` 無新變更）** Render Staging Web 運行正常（`/version.json` `2282e03`）
- [ ] **FAIL** 音訊真實 HTTP 驗收完成（4 學科 MP3 仍 `404`、3 術科仍降級 M4A，待雲端 Storage 上線）
- [ ] **FAIL** PDF 真實 HTTP 驗收完成（10 支官方 PDF `200`，11 支講義 PDF 仍 `404`，待雲端 Storage 上線）
- [x] **PASS（無阻斷）／ NOT VERIFIED（會員登入後完整後台/註冊流程未重跑）** 前端主要頁面 Chrome 實測無錯誤、無溢位
- [x] **PASS** Secret Scan 通過（`8,201` 檔 `0 findings`）
- [x] **PASS** 55 項 Skills／Agent 設定完整保留

---

## 三、使用者接手之雲端授權步驟（不將任何 Key 貼進對話或 Git）

1. **Supabase Staging (`jgtmtlrckujfkcyoheqy`) SQL Editor**：檢查 `storage.buckets` 是否已有 `learning-resources`，若無或需更新為 50 MiB Private Bucket，執行 [supabase_staging_resource_storage_bucket.sql](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_resource_storage_bucket.sql)。
2. **本機安全執行 118 檔同步（自動跳過 86.87 MiB `.7z`、含 TUS 斷點續傳與上傳後 SHA-256 複驗）**：
```powershell
$env:SUPABASE_STORAGE_URL = "https://jgtmtlrckujfkcyoheqy.supabase.co"
$env:SUPABASE_STORAGE_SERVICE_KEY = Read-Host -Prompt "Paste Staging Service Role Key" -AsSecureString | ForEach-Object { [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($_)) }
npx tsx .\scripts\resources\upload-staging-storage.ts --execute --skip-over-50mb
```
3. **Render Dashboard (`code-to-know-staging-api` → Environment)**：設定
   - `SUPABASE_STORAGE_URL=https://jgtmtlrckujfkcyoheqy.supabase.co`
   - `SUPABASE_STORAGE_SERVICE_KEY=<Staging Service Role Key>`
   - `LEARNING_RESOURCES_BUCKET=learning-resources`
   - `RESOURCE_LOCAL_FALLBACK=false`
   儲存並重新部署後，再驗證 `GET https://code-to-know-staging-api.onrender.com/api/resources/assets/audio-theory-900060a19-web.mp3/content` 回傳 HTTP `200` (`audio/mpeg`, `20,866,031` bytes) 及 `audio-practical-park-web.mp3` 回傳 `4,002,019` bytes (`audio/mpeg`)。
