# CODE TO KNOW 2.0｜Phase 3：Staging Storage 本機安全補強報告

- **執行日期**：2026-12-17T19:33+08:00
- **專案目錄**：`C:\Users\user\Documents\CODE-TO-KNOW`
- **Git 分支**：`develop`（HEAD `c057aa3`；本階段僅執行本機修復與驗證，未 commit、未 push）
- **目標 Staging Ref**：`jgtmtlrckujfkcyoheqy`（嚴格阻斷 Production `ypibmyfxfhsyfdwxprpi`）

---

## 一、修改與新增檔案清單

1. **[scripts/resources/upload-staging-storage.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/resources/upload-staging-storage.ts)**（重構與安全補強）
2. **[scripts/database/supabase_staging_resource_storage_bucket.sql](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_resource_storage_bucket.sql)**（調整桶單檔上限為 Free 方案 `50 MiB`）
3. **[backend/.env.example](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/.env.example)**（修正 `LEARNING_RESOURCES_BUCKET` 範例名稱並補齊 `RESOURCE_LOCAL_FALLBACK`）
4. **[backend/tests/ctk-staging-storage-uploader.test.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-staging-storage-uploader.test.ts)**（新增 13 項測試涵蓋 15 個指定安全與重試情境）
5. **[CTK_STAGING_STORAGE_SECURITY_AUDIT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_STAGING_STORAGE_SECURITY_AUDIT.md)** / **本報告**（未變更任何其他現有程式碼或 Skills）

---

## 二、每項修改原因與原始問題修復對照

| 原始問題 | 風險等級 | 修復方式 |
| --- | :---: | --- |
| `upload-staging-storage.ts` 固定送出 `'x-upsert': 'true'` 且無存在性查詢，會無條件覆寫既有物件 | 高 | 改為上傳前以 `HEAD`（含 400 `not_found` 判別）探查遠端存在性；上傳統一使用 `'x-upsert': 'false'`（包含 TUS creation）。 |
| 未驗證遠端／本機 SHA-256，可能重複上傳、損毀或把 `ETag` 誤認成 SHA-256 | 高 | 本機以串流計算 SHA-256 並對照 `ctk-resource-manifest.json`（4 支學科 MP3 正確讀取 `audioPairings[].audioMeta.publishedSha256`）；遠端存在時下載實測位元組計算 SHA-256，一致則 `SKIPPED_IDENTICAL`，不同則標記 `CONFLICT` 拒絕覆寫，無法確認則標記 `BLOCKED`。 |
| 超過 `50 MiB` 的 `archives/173003B13-official.7z` (`91,092,137` B) 無安全略過保護且未評估 `>6 MB` 分片上傳 | 中 | 預設強制執行 `50 MiB` (`52,428,800` B) Free 上限（支援明確 `--skip-over-50mb` 旗標、無繞過參數），單檔超限標記 `SKIPPED_OVER_LIMIT` 不中斷批次；`> 6 MiB` 檔案改用 Supabase TUS v1.0.0 Resumable Upload（`/storage/v1/upload/resumable` `POST` + 6 MiB `PATCH` 分片）。 |
| 無失敗重試機制與結構化 JSON 報告 | 中 | 新增指數退避重試，僅重試網路失敗、HTTP `429`（支援 `Retry-After`）與 `5xx`，嚴禁重試 `401`/`403`；Dry Run 與 Execute 均產出無任何機密之 JSON 報告。 |
| `supabase_staging_resource_storage_bucket.sql` 設 `104857600` (100 MiB) 與 Free 方案不符 | 中 | 調整 `file_size_limit = 52428800` (50 MiB)，維持 `public = false`、14 種 MIME 白名單，並明確備註僅移除舊 `learning_resources_*` 4 條 policy，不影響 `teacher-verification-docs` 與 `user-avatars`。 |
| `backend/.env.example:60` 範例為 `ctk-learning-resources` 與全站預設不一致 | 低 | 統一修正為 `LEARNING_RESOURCES_BUCKET="learning-resources"` 並補上 `# RESOURCE_LOCAL_FALLBACK=true`。 |

---

## 三、本機 119 檔 SHA-256 驗證與 Dry Run 結果

- **驗證指令**：`npx tsx scripts/resources/upload-staging-storage.ts --skip-over-50mb --report tmp/storage-dryrun-hardened.json`
- **網路安全**：Dry Run 模式 **0 次** 實際網路上傳呼叫，僅驗證本機 119 檔與 Manifest 一致性。
- **資產總計**：**119 檔**、**`264,635,747` bytes（`252.38 MB`）**
- **SHA-256 驗證**：**119 / 119** 對應 Manifest Object Key 且 SHA-256 **100% 吻合**（含 4 支學科 MP3 正確對應 `audioPairings[].audioMeta.publishedSha256`、`0 blocked`、`0 conflicts`、`0 failed`）：
  - **`DRY_RUN_READY`**：**118 檔**（合計 `173,543,610` bytes / `165.50 MB`）
    - `STANDARD_POST` (`<= 6 MiB`)：**112 檔**
    - `TUS_RESUMABLE` (`> 6 MiB`)：**6 檔**（`900060A19-web.mp3`、`900070A18-web.mp3`、`900080A15-web.mp3`、`900090A12-web.mp3`、`task-2-17300-104302.zip`、`0202A.png`）
  - **`SKIPPED_OVER_LIMIT` (`> 50 MiB`)**：**1 檔** — `archives/173003B13-official.7z`（`91,092,137` bytes ≈ `86.87 MiB`，`errorCode: OVER_50MB_FREE_LIMIT`）

---

## 四、測試與建置結果

| 檢查項目 | 指令 | 結果 | 實際數量／細節 |
| --- | --- | :---: | --- |
| 上傳腳本嚴格 TypeScript 檢查 | `tsc --noEmit --strict --typeRoots ./backend/node_modules/@types scripts/resources/upload-staging-storage.ts` | **PASS** | 0 錯誤 |
| 後端 TypeScript 建置 | `npm --prefix backend run build` | **PASS** | 0 錯誤 |
| Storage 上傳安全單元測試 | `npx --prefix backend vitest run tests/ctk-staging-storage-uploader.test.ts` | **PASS** | **1 檔 / 13 項測試（涵蓋全數 15 個指定情境）全數通過**（Mock Fetch，無真實連線） |
| 後端完整離線單元／整合測試 | `npm --prefix backend run test:offline` | **PASS** | **82 測試檔 / 785 項測試全數通過** |
| 機密掃描 | `node scripts/security/scan-secrets.mjs` | **PASS** | 掃描 **8,197** 追蹤檔，**0 secret findings** |
| 前端 Typecheck / Build | （本階段未異動前端共用程式） | **NOT RUN（無變更）** | 未變動 `frontend/` 目錄 |

---

## 五、尚未解決問題與雲端階段使用者操作

1. **尚未於雲端執行部分（待下一階段授權）**：
   - Staging Supabase (`jgtmtlrckujfkcyoheqy`) 尚未套用更新後之 `supabase_staging_resource_storage_bucket.sql`（50 MiB 私有桶）。
   - 118 檔教材尚未上傳至 Staging `learning-resources`；`archives/173003B13-official.7z` (`86.87 MiB`) 若需於雲端提供下載，須確認方案升級至 Pro（或改以分段／外部物件儲存提供）。
   - Render `code-to-know-staging-api` 尚未設定 `SUPABASE_STORAGE_URL`、`SUPABASE_STORAGE_SERVICE_KEY`、`LEARNING_RESOURCES_BUCKET=learning-resources`、`RESOURCE_LOCAL_FALLBACK=false`。
2. **本階段授權與操作聲明**：
   - **未操作** Supabase 雲端、**未操作** Render 環境變數或部署、**未操作** Production (`ypibmyfxfhsyfdwxprpi`) 或 `main` 分支、**未執行** `git commit` 或 `git push`；工作目錄內既有 55 項外部 Skills / 工具異動已完整保留。
