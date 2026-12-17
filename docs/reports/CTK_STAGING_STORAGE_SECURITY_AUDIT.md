# CODE TO KNOW 2.0｜第二階段：Staging Storage 安全審查報告

- **審查日期**：2026-12-17T19:22+08:00
- **審查模式**：唯讀安全審查（未修改任何程式碼、未執行 SQL 寫入、未建立/變更 Bucket、未上傳/刪除 Storage 物件、未變更 Render 環境變數、未推送/部署）
- **目標 Staging 環境**：Supabase Project Ref `jgtmtlrckujfkcyoheqy` / Render `code-to-know-staging-api`
- **已驗證前置條件**：Staging PostgreSQL 備份已完成（`732,578` bytes、`1,106` TOC items、SHA-256 `500E4BEBBA27A7D5EB09AC76E4093A79D8DC500774FB656B2C18D6CB99A50191`）。

---

## 總體審查結論（依狀態分類）

| 狀態分類 | 項目摘要 |
| --- | --- |
| **PASS** | 1. Bucket SQL (`supabase_staging_resource_storage_bucket.sql`) 設計為 Private (`public = false`)、100 MB (`104857600` B) 上限、完整 MIME 白名單、移除公開/登入者直讀寫 RLS Policies、無 `DROP TABLE`/`DELETE`/`TRUNCATE` 破壞性指令。<br>2. 上傳程式 (`upload-staging-storage.ts`) 硬封鎖 Production Ref (`ypibmyfxfhsyfdwxprpi`)、強制驗證 Staging Ref (`jgtmtlrckujfkcyoheqy`)、預設 `--dry-run`、不印出機密、URL Path 逐段 `encodeURIComponent`。<br>3. 本機 `tmp/ctk-storage-bundle/` 全數 **119 檔 / `264,635,747` bytes (`252.38 MB`)** 完整存在、已計算 SHA-256、且 **100% (119/119)** 對應 `ctk-resource-manifest.json` 內定義之 Storage Object Key。<br>4. 後端 `env.ts` 已具 Production Ref 防護與 HTTPS 強制檢核。 |
| **FAIL** | 1. **上傳腳本 (`upload-staging-storage.ts`) 缺失關鍵防呆與稽核機制**（詳見第二節）：<br>   - 無上傳前遠端物件存在性查詢，無條件送出 `x-upsert: true` 覆寫同名物件；<br>   - 無上傳前後 SHA-256 比對（未將遠端物件內容／雜湊與 Manifest 核對，亦無失敗重試機制）；<br>   - 未輸出結構化成功清單與失敗清單（僅印出計數與單行 `[FAIL]`）；<br>   - 對 `86.87 MiB` 的 `archives/173003B13-official.7z` 僅列印提示未提供 `--skip-over-50mb` 保護旗標，且採 `fs.readFileSync()` 全量讀入記憶體再 POST（非串流／TUS 分片上傳）。<br>2. **`backend/.env.example` 設定範例與預設 Bucket 名稱不一致**：第 60 行範例為 `# LEARNING_RESOURCES_BUCKET="ctk-learning-resources"`，但 `env.ts`、Bucket SQL 與上傳腳本實際皆使用 `learning-resources`。 |
| **BLOCKED** | 1. 無法連線 Supabase Staging (`jgtmtlrckujfkcyoheqy`) 查詢目前雲端 `storage.buckets`、`storage.objects` 現況或是否已套用 Bucket SQL（無 `SUPABASE_ACCESS_TOKEN` / `SUPABASE_STORAGE_SERVICE_KEY` / DB 密碼）。<br>2. 無法讀取 Render `code-to-know-staging-api` Dashboard 實際環境變數值（無 `RENDER_API_KEY`；僅透過 `2282e03` 行為反證目前未生效）。<br>3. 本機 PostgreSQL (`code_to_know`) `LearningResourceAsset`、`ResourceAudioPairing`、`PdfResource` 與 Staging 資料庫即時列數之跨環境比對（Staging DB 唯讀連線未授權）。 |
| **NEEDS USER ACTION** | 1. 確認是否先補強 `upload-staging-storage.ts`（存在性檢查／跳過同 SHA、重試、輸出 JSON 清單、可選排除 >50 MiB `.7z` 旗標）與修正 `.env.example` 範例名稱。<br>2. 確認 Supabase Staging 方案單檔上限是否支援 `86.87 MiB`（`104,857,600` bytes 桶上限需專案方案配合），以及 Bucket 總容量配額是否足夠容納 `252.38 MB`。<br>3. 由使用者決定並授權後續階段：於 Supabase Staging 套用 Bucket SQL、執行同步上傳、及於 Render 設定 Storage 環境變數。 |

---

## 一、Bucket SQL 安全審查 (`scripts/database/supabase_staging_resource_storage_bucket.sql`)

| 審查項目 | 狀態 | 詳細審查結果 |
| --- | :---: | --- |
| 1. Bucket 是否為 Private | **PASS** | `INSERT ... VALUES ('learning-resources', 'learning-resources', false, ...)` 及 `ON CONFLICT (id) DO UPDATE SET public = false`，嚴格維持私有桶，所有串流與下載僅經 Express 後端產生短期 Signed URL。 |
| 2. 是否設定合理的 MIME 類型限制 | **PASS** | `allowed_mime_types` 明確限定 14 種 MIME：`application/pdf`、`audio/mpeg`、`audio/mp4`、`audio/wav`、`application/zip`、`application/x-7z-compressed`、`application/octet-stream`、`text/html`、`text/css`、`application/javascript`、`text/plain`、`image/jpeg`、`image/png`、`image/gif`、`image/webp`。涵蓋 119 檔全部 9 種副檔名（`.7z`, `.mp3`, `.pdf`, `.zip`, `.jpg`, `.txt`, `.png`, `.js`, `.gif`）。 |
| 3. 是否設定檔案大小限制 | **PASS（需注意方案上限）** | `file_size_limit = 104857600`（100 MiB），邏輯上可容納 `86.87 MiB` 的 `.7z` 檔；但 Supabase Free 方案全域單檔硬上限通常為 `50 MiB`，實際執行前須於 Staging Dashboard 確認方案上限。 |
| 4. RLS Policies 是否完整 | **PASS** | `DROP POLICY IF EXISTS` 移除 `learning_resources_public_read`、`learning_resources_anon_access`、`learning_resources_authenticated_read`、`learning_resources_authenticated_write` 共 4 條潛在直讀寫策略；不對 `anon` / `authenticated` 建立任何 `SELECT`/`INSERT`/`UPDATE`/`DELETE` policy，僅後端 `service_role` 可存取。 |
| 5. 是否影響其他既有 Bucket 或資料 | **PASS** | `INSERT ... ON CONFLICT (id)` 僅針對 `id = 'learning-resources'`；`DROP POLICY` 僅針對上述 4 個具名 `learning_resources_*` policy，不影響 `teacher-verification-docs`、`user-avatars` 等其他 Bucket。 |
| 6. 是否存在破壞性操作 (`DROP`/`DELETE`/`TRUNCATE`) | **PASS** | 僅含針對舊 `learning_resources_*` policy 的 `DROP POLICY IF EXISTS`（安全冪等清理），**無** `DROP TABLE`、`DELETE`、`TRUNCATE`，並以 `BEGIN; ... COMMIT;` 交易包覆。 |

---

## 二、資產上傳程式安全審查 (`scripts/resources/upload-staging-storage.ts`)

| 審查項目 | 狀態 | 詳細審查結果 |
| --- | :---: | --- |
| 1. 是否只允許 Staging Project Ref | **PASS** | 第 23、102–104 行強制檢查 `storageUrl.includes('jgtmtlrckujfkcyoheqy')`，否則立即拋出 `[SECURITY BLOCK]` 中止。 |
| 2. 是否可能誤連 Production | **PASS** | 第 22、99–101 行顯式阻斷 `ypibmyfxfhsyfdwxprpi`；且預設為 `--dry-run`，必須明確帶入 `--execute` 才會送出 HTTP 請求。 |
| 3. 是否有上傳前物件存在性檢查 | **FAIL** | **未實作**：目前迴圈直接對每個本地檔案發出 `POST /storage/v1/object/...`，未先呼叫 Storage List / Metadata API 檢查物件是否已存在。 |
| 4. 是否有 SHA-256 比對 | **FAIL** | **未實作**：腳本未計算本地檔案 SHA-256，亦未比對遠端/Manifest SHA-256 以略過未變更物件或驗證上傳完整性。 |
| 5. 是否會無條件覆寫既有物件 | **FAIL** | 第 122 行固定帶入 `'x-upsert': 'true'`，只要 `--execute` 就會無條件覆寫同 Key 既有物件，不符合非破壞性最小變更原則。 |
| 6. 是否支援大檔案及失敗重試 | **FAIL** | **無重試機制**，單次 `fetch` 失敗即累計 `failed++`；且第 115 行使用 `fs.readFileSync(item.abs)` 將整檔載入 Node 記憶體再一次 POST（對 `86.87 MiB` 檔案缺乏串流／分片／超時控制）。 |
| 7. 是否能產生完整上傳清單及失敗清單 | **FAIL** | 僅在終端機印出 `uploaded=<n>, failed=<n>` 與單行 `[FAIL] <key>: HTTP <status>`，未產生可留存稽核的 JSON／CSV 上傳、略過與失敗明細清單。 |
| 8. 是否安全處理 `86.87 MiB` 的 `.7z` 檔案 | **FAIL** | 第 79–85 行僅於 `--dry-run` / `--execute` 開頭印出警告訊息，並**未提供略過大檔（如 `--skip-over-50mb`）安全選項**，執行時仍會直接嘗試上傳而可能在 Free 方案下失敗中斷（回傳 exit code 1）。 |
| 9. 是否能避免重複上傳及資料損毀 | **FAIL** | 因缺乏「遠端存在檢查 + SHA-256 比對」，每次執行都會全量重複上傳；另未對 `non-ASCII` Key（`starter-kits/unpacked/17300-104305/範例0508.gif`）先做 Staging S3 Key 相容性單檔試傳確認（雖已使用 `encodeURIComponent(seg)`）。 |

---

## 三、119 個資產盤點、SHA-256 與資料模型對照

### 1. 本機 `tmp/ctk-storage-bundle/` 實測盤點
- **總檔案數**：**119 檔**（`unmapped: 0`，100% 對應 `ctk-resource-manifest.json` 之 Storage Object Key）
- **總容量**：**`264,635,747` bytes（`252.38 MB`）**
- **單檔超過 50 MiB**：僅 **1 檔** — `archives/173003B13-official.7z`（`91,092,137` bytes ≈ **`86.87 MiB`**，SHA-256 `58F08362370DE663029E6173A1046046104E1835A40BA999ED37F401FE6A10B2`）。其餘 **118 檔** 合計 `173,543,610` bytes（`165.50 MiB`），單檔皆低於 `29 MiB`。
- **含非 ASCII 檔名之 Storage Key**：`starter-kits/unpacked/17300-104305/範例0508.gif`（上傳與簽章程式皆已以 `encodeURIComponent` 處理，建議上傳實測時單獨確認 HTTP 200）。

| 目錄分類 | Storage Object Key 前綴 | 檔案數 | 合計 Bytes | Manifest / SHA-256 對照狀態 |
| --- | --- | --: | --: | --- |
| 學科有聲書 MP3 | `audio/theory/*-web.mp3` | 4 | 95,385,308 | 4/4 與 `audioPairings[].publishedSha256` 完全一致（註：`files[]` 存原始 WAV 之 `sha256`，兩者分工正確） |
| 術科轉碼 MP3 | `audio/practical/*-web.mp3` | 3 | 11,671,206 | 3/3 與 `audioPairings[].publishedSha256` 完全一致 |
| 術科講義 PDF | `pdfs/handouts/task-*-part-*.pdf` | 11 | 7,749,390 | 11/11 與 `files[].sha256` 一致 |
| 官方題庫 PDF | `pdfs/theory/*.pdf`、`pdfs/practical-official/*.pdf` | 10 | 11,790,269 | 10/10 與 `files[].sha256` 一致 |
| 術科題組 ZIP | `starter-kits/task-*.zip` | 5 | 23,354,366 | 5/5 與 `taskGroups[].starterZipSha256` / `starterArchives[].sha256` 一致 |
| 術科展開素材 | `starter-kits/unpacked/*` | 85 | 23,593,071 | 85/85 與 `files[].sha256` 一致（註：內含 `park.mp3`/`0401.mp3`/`0501.mp3` 為原始 517KB/474KB M4A） |
| 官方檢定全包 `.7z` | `archives/173003B13-official.7z` | 1 | 91,092,137 | 1/1 與 `starterArchives[].sha256` 一致（**唯一 >50 MiB**） |

### 2. Prisma 資料模型對照 (`backend/prisma/schema.prisma`)
- **`LearningResourceAsset`**（第 1142–1172 行）：具 `assetKey` (`@unique`)、`fileSizeBytes`、`sha256`、`storageBucket`、`storageKey`、`verificationStatus`；與後端 `resource.service.ts` 執行期優先組裝之 `storageKey` 完全對應。
- **`ResourceAudioPairing`**（第 1174–1202 行）：具 `pairingKey` (`@unique`)、`pdfFile`、`audioFile`、`publishedAudioRel`（對應 `audio/theory/*-web.mp3` 與 `audio/practical/*-web.mp3`）、`sourceSha256`、`publishedSha256`、`status`。
- **`PdfResource`**（第 1560–1597 行）：具 `resourceKey` (`@unique`)、`fileSizeBytes`、`sha256`、`storageType`（支援 `BUNDLE` / `UPLOAD_LOCAL` / `SUPABASE_PRIVATE`）、`storageKey`、`visibility`。
- **資料庫實況狀態（`BLOCKED` for Staging）**：目前後端 Catalog 主要由 `backend/data/ctk-resource-manifest.json` 驅動（本機 PG17 上述三表皆為 0 筆）；Staging PostgreSQL 內此三張表是否已有資料列因本階段嚴格唯讀不連線雲端 DB，列為 **BLOCKED**。

---

## 四、Render Staging API 環境變數需求審查

已檢查 `backend/src/config/env.ts`（第 159–176、416–426 行）與 `backend/.env.example`（第 57–60 行），確認不存在 `render.yaml`：

| 變數名稱 | 審查狀態 | 程式端要求與安全性確認 |
| --- | :---: | --- |
| `SUPABASE_STORAGE_URL` | **PASS（需於 Render 設定）** | 須設為 `https://jgtmtlrckujfkcyoheqy.supabase.co`；`env.ts` 強制要求 Production/Staging HTTPS 且阻斷 `ypibmyfxfhsyfdwxprpi`。 |
| `SUPABASE_STORAGE_SERVICE_KEY` | **PASS（需於 Render 設定，機密）** | 僅後端使用之 Staging `service_role` key，不進前端建置與 Git。 |
| `LEARNING_RESOURCES_BUCKET` | **FAIL（`.env.example` 不一致）** | `env.ts` 預設為 `learning-resources`（與 SQL / 上傳腳本一致），但 `backend/.env.example:60` 註解誤寫為 `ctk-learning-resources`，建議修訂範本並於 Render 明設為 `learning-resources`。 |
| `RESOURCE_LOCAL_FALLBACK` | **PASS（需於 Render 設定）** | `env.ts` 預設 `true`；建議 Render Staging 設為 `false`，確保任何未入桶資產立即誠實回報 `404 RESOURCE_STORAGE_OBJECT_MISSING`，不靜默退回 `517KB` M4A。 |

---

## 五、問題清單與建議下一步（等待使用者確認）

1. **[建議先修／中風險] 補強 `scripts/resources/upload-staging-storage.ts`**：加入遠端物件存在性查詢 + SHA-256 比對（僅上傳缺失或雜湊不同者，避免無條件 `x-upsert`）、失敗重試、`--skip-over-50mb` 保護旗標、以及產出 JSON 結果清單；並同步修正 `backend/.env.example:60` 的 `LEARNING_RESOURCES_BUCKET` 範例名稱。
2. **[雲端前置確認] 確認 Supabase Staging (`jgtmtlrckujfkcyoheqy`) 配額**：確認 Storage 方案單檔上限（`50 MiB` vs `100 MiB`）與可用總容量（全量 `252.38 MB` vs 先傳 118 檔 `165.50 MiB`）。
3. **[授權後再執行]** 若您確認下一步進入修復上傳腳本或執行 Staging Bucket 建立與同步，請指示要執行的項目。
