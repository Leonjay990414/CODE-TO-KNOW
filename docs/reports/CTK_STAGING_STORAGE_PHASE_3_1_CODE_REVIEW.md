# CODE TO KNOW 2.0｜Phase 3.1：Staging Storage 唯讀 Code Review 報告

- **審查日期**：2026-12-17T19:46+08:00
- **審查模式**：嚴格唯讀 Code Review（未修改任何程式碼、未 Commit、未 Push、未部署、未連接真實 Supabase Storage）
- **Git 狀態**：Branch `develop`、HEAD `c057aa3`（與 Phase 3 前一致）

---

## 一、Git 狀態檢查 — **PASS**

| 檢查項目 | 結果 | 實測明細 |
| --- | :---: | --- |
| 所在分支 | **PASS** | `develop` |
| HEAD Commit | **PASS** | `c057aa3` (`docs(reports): finalize audio 404 root-cause, Staging 2282e03 verification, and sync steps`) |
| Phase 3 修改檔案 | **PASS** | `M backend/.env.example` (+2/-1)、`M scripts/database/supabase_staging_resource_storage_bucket.sql` (+8/-4)、`M scripts/resources/upload-staging-storage.ts` (+730/-67)、`?? backend/tests/ctk-staging-storage-uploader.test.ts`、`?? docs/reports/CTK_STAGING_STORAGE_LOCAL_SECURITY_HARDENING_REPORT.md` |
| 既有 55 項 Skills / Agent 設定 | **PASS** | 全數完整保留於工作目錄，無任何 `git add` / `reset` / `clean` |
| 其他未提交檔案 | **PASS** | 僅既有唯讀報告與 `.codex/`、`geo-seo-claude/`、`.gitignore` 排除之 `tmp/` 報告，無誤改其他程式碼 |

---

## 二、逐行審查 `scripts/resources/upload-staging-storage.ts`（15 項檢查點）

| # | 審查項目 | 狀態 | 程式碼位置與審查結論 |
| :-: | --- | :---: | --- |
| 1 | Production Project Ref 是否無法繞過 | **PASS** | `L26` 定義 `PROD_REF = 'ypibmyfxfhsyfdwxprpi'`；`L137–139` 於 `assertStagingStorageUrl()` 強制封鎖且 CLI 無任何可覆寫 ref 之參數。 |
| 2 | Staging URL 驗證是否嚴格 | **PASS（附建議）** | `L132–153` 強制 `https:` 且 `parsed.hostname.toLowerCase().includes(EXPECTED_STAGING_REF)`。**建議改善（低風險）**：`L149` 採 `.includes(EXPECTED_STAGING_REF)`，可進一步收緊為比對完整主機名稱（`jgtmtlrckujfkcyoheqy.supabase.co` 或 `.storage.supabase.co`）。 |
| 3 | `HEAD` 不支援時的替代檢查是否安全 | **PASS** | `L337–362` 當 `HEAD` 回 `400` 時安全改以 `GET` 探查（不直接當作缺失）；若為其他非 `404`/`401`/`403` 錯誤則回傳 `CHECK_FAILED`（上層標記 `BLOCKED`）。 |
| 4 | HTTP `400` 是否可能被誤判為物件不存在 | **PASS** | `L343–348` 僅在 `GET` probe 回傳 `400` 且 body 明確包含 `not_found` / `not found` 時才視為 `NOT_FOUND`，其餘 `400` 一律回傳 `CHECK_FAILED`。 |
| 5 | 遠端 SHA-256 是否確實由實際下載內容計算 | **PASS** | `L352, L365–377` 完全忽略 `ETag`，固定以 `GET` 下載遠端位元組並經由 `computeStreamSha256()` 計算 SHA-256。 |
| 6 | 不同內容是否確實禁止覆寫 | **PASS** | `L353–355, L375–377` 回傳 `EXISTS_DIFFERENT`，`L660–672` 標記 `CONFLICT` 並 `continue` 跳過上傳。 |
| 7 | `x-upsert` 是否固定為 `false` | **PASS** | 標準 POST (`L408`) 與 TUS creation (`L455`) 皆寫死 `'x-upsert': 'false'`，全檔無任何 `'x-upsert': 'true'`。 |
| 8 | TUS POST/PATCH 是否符合 Supabase 官方協定 | **PASS** | `L434–507` 呼叫 `/storage/v1/upload/resumable`，帶 `Tus-Resumable: 1.0.0`、`Upload-Length`、Base64 `Upload-Metadata` (`bucketName`, `objectName`, `contentType`, `cacheControl`)，並依 `Location` header 以 `Content-Type: application/offset+octet-stream` 分片 `PATCH`（6 MiB）。 |
| 9 | TUS Offset 是否正確追蹤 | **PASS** | `L474–502` 以 `offset = 0` 遞增讀取 `fs.readSync`，送出 `Upload-Offset: String(offset)` 並優先採納回應 `upload-offset` header 更新進度。 |
| 10 | 網路中斷後是否能安全續傳 | **FAIL（僅限單次執行內重試）** | **問題位置：`L443–510`**。單次執行期間若個別 `PATCH` 分片發生瞬斷，`fetchWithRetry` (`L255–290`) 會在同一個 `locationUrl` 重試並安全續傳；**但若超過 `maxRetries` 中斷或程序重啟，腳本未持久化 `locationUrl` 且下次執行未對未完成 TUS 上傳發送 `HEAD` 續傳**，而是重新檢查物件並從 offset 0 重傳（或於伺服端殘留部分狀態時觸發 409）。 |
| 11 | `429`、`5xx` 是否正確退避重試 | **PASS** | `L247–290` `isRetryableStatus` 鎖定 `429` 與 `500–599`，支援 `Retry-After` 與 `baseRetryDelayMs * 2^attempt` 指數退避，並重試網路拋錯。 |
| 12 | `401`、`403` 是否不重試 | **PASS** | `L251–267` `isPermanentAuthStatus` 命中 `401`/`403` 立即 `return resp`，`inspectRemoteObject` 回傳 `REMOTE_AUTH_401`/`403` 標記 `BLOCKED`。 |
| 13 | 上傳成功後是否再次驗證 SHA-256 | **FAIL（未實作上傳後遠端複驗）** | **問題位置：`L703–713`**。當 `uploadStandardPost` 或 `uploadTusResumable` 回傳 `result.ok = true` 時，直接將報告欄位 `remoteSha256` 設為 `localSha256` (`L709`)，**尚未再呼叫 `GET` 下載剛上傳之遠端物件計算 SHA-256 複驗**。 |
| 14 | JSON 報告是否不含任何 Secret | **PASS** | `L739–757` 輸出欄位僅含 `projectRef`, `bucket`, `objectKey`, `localSize`, `localSha256`, `remoteSha256`, `status`, `errorCode`, `uploadMethod`，無 `serviceKey`、Header 或 Signed URL。 |
| 15 | Dry Run 是否完全不呼叫寫入 API | **PASS** | `L621–633` 當 `!execute` 時直接記錄 `DRY_RUN_READY` 並 `continue`，不進入 `inspectRemoteObject` 或任何 `upload*` 函式。 |

---

## 三、15 個測試情境對照表 (`backend/tests/ctk-staging-storage-uploader.test.ts`) — **PASS**

| # | 指定測試情境 | 對應測試名稱 (`it(...)`) | 測試結果 |
| :-: | --- | --- | :---: |
| 1 | Production Ref 拒絕 | `1. rejects Production Supabase project ref` | **PASS** |
| 2 | 非 Staging Ref 拒絕 | `2. rejects non-Staging Supabase project ref and HTTP URLs` | **PASS** |
| 3 | 遠端物件不存在 | `3 & 14. uploads when remote is NOT_FOUND and never sends x-upsert: true` | **PASS** |
| 4 | 遠端 SHA-256 相同 | `4. skips upload when remote exists and SHA-256 matches (EXISTS_IDENTICAL)` | **PASS** |
| 5 | 遠端 SHA-256 不同 | `5. marks CONFLICT and forbids overwrite when remote exists with different SHA-256` | **PASS** |
| 6 | 遠端狀態無法確認 | `6. marks BLOCKED when remote check fails and refuses upload` | **PASS** |
| 7 | Manifest SHA-256 不一致 | `7. blocks upload when local SHA-256 mismatches manifest` | **PASS** |
| 8 | 超過 50 MiB 跳過 | `8. skips > 50 MiB file by default without aborting remaining files` | **PASS** |
| 9 | HTTP 429 重試 | `9. retries on HTTP 429 with backoff and succeeds` | **PASS** |
| 10 | HTTP 5xx 重試 | `10. retries on HTTP 5xx and succeeds` | **PASS** |
| 11 | `401`/`403` 不重試 | `11. does NOT retry permanent 401/403 auth errors` | **PASS** |
| 12 | JSON 報告 | `12 & 15. writes structured JSON report without secrets and Dry Run makes zero network calls` | **PASS** |
| 13 | 非 ASCII Object Key | `13. encodes non-ASCII object keys properly and uses TUS resumable for > 6 MiB files` | **PASS** |
| 14 | 不覆寫既有物件 | `3 & 14` (`x-upsert: false`) + `5` (`CONFLICT` 不呼叫 POST) | **PASS** |
| 15 | Dry Run 不呼叫上傳 API | `12 & 15. ... and Dry Run makes zero network calls` (`fetchMock` 0 calls) | **PASS** |

---

## 四、Bucket SQL 審查 (`scripts/database/supabase_staging_resource_storage_bucket.sql`) — **PASS**

- **Private Bucket**：`L23, L44` 皆明確設 `public = false`。
- **50 MiB 上限**：`L24, L45` 設為 `52428800` bytes（符合 Supabase Free 方案全域單檔上限）。
- **MIME 白名單**：`L25–40, L46–62` 明確限定 14 種 MIME（涵蓋 119 檔全部副檔名）。
- **RLS Policy 範圍／不影響其他 Bucket**：`L66–69` 僅 `DROP POLICY IF EXISTS` 4 條 `learning_resources_*` 舊策略，不開放 `anon`/`authenticated` 策略，不觸及其他 Bucket (`teacher-verification-docs`, `user-avatars`)。
- **重複執行安全與無破壞性操作**：`ON CONFLICT (id) DO UPDATE` 冪等更新 + `BEGIN; ... COMMIT;`，無 `DROP TABLE`、`DELETE`、`TRUNCATE`。

---

## 五、本機重跑驗證結果（未修改任何原始碼）

| 驗證項目 | 結果 | 實際輸出數據 |
| --- | :---: | --- |
| Storage 專項測試 (`vitest run tests/ctk-staging-storage-uploader.test.ts`) | **PASS** | **1 檔 / 13 項測試全數通過**（404ms） |
| 上傳腳本嚴格 Typecheck (`tsc --noEmit --strict`) | **PASS** | 0 錯誤 |
| Backend Build (`npm --prefix backend run build`) | **PASS** | 0 錯誤 |
| 119 檔 Manifest SHA-256 Audit + Dry Run (`--skip-over-50mb`) | **PASS** | **119 檔 / `252.38 MB`**、`118` 就緒、`1` 超限跳過、`0 blocked`、`0 conflicts`、`0 failed` |
| Backend Offline Tests (`npm --prefix backend run test:offline`) | **FAIL（平行負載 5000ms 超時 3 項）** | 平行全跑為 **79 檔通過 / 3 檔逾時（`782/785`）**：`ctk-audio-streaming-storage.test.ts`、`ctk-pdf-audio-question-link-01.test.ts`、`ctk-resource-01.test.ts` 各有 1 項測試於平行 I/O 競爭下達 5000ms 超時；**單獨合併執行該 3 檔（`vitest run`）則 `3/3` 檔、`17/17` 項測試於 `4.70s` 全數通過**。 |
| 機密掃描 (`node scripts/security/scan-secrets.mjs`) | **PASS** | **8,197** 追蹤檔、**0 secret findings** |
| 雲端 Storage 實測 | **NOT VERIFIED** | 依本階段唯讀規範未連線真實 Supabase Storage |

---

## 六、審查發現問題清單（僅列問題、檔案與行號，本階段未修復）

1. **[中風險 / FAIL] 缺少上傳成功後之遠端 SHA-256 實測複驗**
   - 檔案：`scripts/resources/upload-staging-storage.ts`（`L703–713`）
   - 說明：`result.ok` 成功後直接把 `remoteSha256` 寫為 `localSha256`，未於上傳完成後再對遠端物件做一次 `GET` + `computeStreamSha256` 驗證。
2. **[低–中風險 / FAIL] TUS 續傳僅支援單次執行內重試，未支援跨程序斷點續傳**
   - 檔案：`scripts/resources/upload-staging-storage.ts`（`L443–510`）
   - 說明：執行期間分片重試正常，但若超過 `maxRetries` 中止或程式退出，未持久化 `locationUrl` 供下次執行 `HEAD` 續傳。
3. **[低風險 / 建議] Staging Hostname 檢查採子字串比對**
   - 檔案：`scripts/resources/upload-staging-storage.ts`（`L149`）
   - 說明：`parsed.hostname.toLowerCase().includes(EXPECTED_STAGING_REF)` 建議收緊為精確比對 `jgtmtlrckujfkcyoheqy.supabase.co`（或 `.storage.supabase.co`）。
4. **[測試環境穩定性] 3 個資源測試檔於 82 檔平行執行下觸發 Vitest 預設 5000ms 超時**
   - 檔案：`backend/tests/ctk-audio-streaming-storage.test.ts`、`backend/tests/ctk-pdf-audio-question-link-01.test.ts`、`backend/tests/ctk-resource-01.test.ts`
   - 說明：單獨合併執行 17/17 PASS（4.70s），但與其餘 79 檔同時平行執行時易受 Windows 磁碟 I/O 影響超時（未設定較高單測 timeout 或 `--no-file-parallelism`）。
