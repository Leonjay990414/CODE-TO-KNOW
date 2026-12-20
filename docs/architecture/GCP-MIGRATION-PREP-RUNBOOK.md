# CODE TO KNOW｜Google Cloud 整合前置規劃與遷移執行手冊

> 基準版本：`develop` @ `a154101`（2026-12-20）
> 範圍：僅針對 **Staging 規劃與無費用前置作業**。本文件不包含任何憑證、密碼、JWT、金鑰或 Production 連線資訊。

---

## 一、外掛、CLI、ADC 與 MCP 權限矩陣

| 元件 | 安裝／連線狀態 | 文件查詢權限 | GCP 專案讀取權限 | 資源管理權限 | 實測證據 |
| --- | --- | --- | --- | --- | --- |
| **Google Cloud Developer Plugin** | `PASS`（已安裝） | N/A | N/A | N/A | `antigravity-plugins-official/plugin/google-cloud-developer` 已安裝（含 `google-cloud-recipe-auth`、`finding-google-skills`、`gcloud` 安全規範） |
| **`gcloud` CLI (`586.0.0`)** | `PASS` | N/A | `PASS`（API 清單、IAM、Bucket 清單） | `BLOCKED`（缺 Billing／未授權建立） | `chuang.tommy2684@gmail.com` 具備 `roles/owner`（`code-to-know`, `1085189630368`） |
| **ADC** | `PASS`（檔案存在） | N/A | `PASS`（配合 `gcloud`） | `BLOCKED`（未啟用 Billing） | `%APPDATA%\gcloud\application_default_credentials.json` 存在（未讀取內容） |
| **`dak_dak-gcs` MCP** | `PASS`（已連線） | N/A | `BLOCKED`（需 Billing） | `BLOCKED`（需 Billing） | `list_buckets(projectId="code-to-know")` 回傳：`This API method requires billing to be enabled` |
| **`cloud-sql` MCP** | `BLOCKED` | N/A | `BLOCKED` | `BLOCKED` | `list_instances` 回傳 `Forbidden`（`sqladmin.googleapis.com` `DISABLED` 且無 Billing） |
| **`google-cloud-developer_developer-knowledge` MCP** | `BLOCKED` | `BLOCKED`（`Forbidden`） | N/A | N/A | `search_documents` 回傳 `Forbidden` |
| **`google-developer-knowledge` MCP** | `BLOCKED` | `BLOCKED`（`Forbidden`） | N/A | N/A | `search_documents` 回傳 `Forbidden` |

> **註記**：`code-to-know` 目前僅啟用 `storage.googleapis.com`、`logging.googleapis.com`、`monitoring.googleapis.com`（共 23 項含基礎/BigQuery）；`sqladmin`、`run`、`cloudbuild`、`secretmanager`、`firebase`、`identitytoolkit`、`alloydb`、`firestore`、`aiplatform`、`documentai`、`speech` 均為 `DISABLED`。

---

## 二、Google Cloud Storage（31 項 PDF／MP3 正式遷移規劃）

### 1. 資源盤點與分類
- **Catalog 總計 31 項 PDF／MP3**：
  - **28 項公開學習資源**（學科/術科音檔與 PDF 講義，現況因 Render 缺 `SUPABASE_STORAGE_AUTHORIZATION_JWT` 回傳 `403 RESOURCE_STORAGE_AUTH_ERROR`）。
  - **3 項受保護壓縮包內音檔**（`starter-kits-unpacked-*.mp3`，維持 `401 UNAUTHENTICATED` 登入保護）。
- **現有程式支援（均已通過 9/9 測試）**：
  - `backend/src/services/storage/gcs-storage.provider.ts`：私有物件讀取、Range `206`/`416`、`HEAD`、SHA-256 校驗與失敗重試。
  - `backend/src/modules/resources/resource.service.ts`：`404`/`500`/`503`/Timeout/Network Error 觸發 `tryReadGcsBackup()`；`401`/`403` **絕不**觸發備援。
  - `backend/scripts/sync-storage-replicas.ts`：支援 `--dry-run`、`--apply`、`--verify`、`--report`（相同檔跳過，衝突絕不覆寫）。

### 2. 私有 Bucket 與最小權限 IAM 建議
- **建議 Bucket（Staging）**：`code-to-know-staging-resources`
  - 區域：`asia-east1`（台灣，低延遲）
  - Storage Class：`STANDARD`
  - 存取控制：**Uniform bucket-level access** + **Public access prevention = enforced**（嚴禁公開 Bucket）
- **最小權限 Service Account**：
  - 執行期讀取 SA：`ctk-staging-storage-reader@code-to-know.iam.gserviceaccount.com` → 僅授與 `roles/storage.objectViewer`（限該 Bucket）
  - 同步寫入 SA（本機／CI 一次性同步）：`ctk-staging-storage-sync@code-to-know.iam.gserviceaccount.com` → 僅授與 `roles/storage.objectCreator` + `roles/storage.objectViewer`（**不給刪除權限**，防止誤刪）

### 3. 雙寫、同步、驗證、切換與回滾
1. **同步（不刪 Supabase 原檔）**：執行 `sync-storage-replicas.ts --dry-run` → `--apply` → `--verify`。
2. **驗證**：逐檔核對 31 項物件之 `bytes` 與 `SHA-256`，並實測 GET、HEAD、Range `206`、`416` 與 3 項受保護音檔 `401`。
3. **雙寫（可選）**：未來新上傳教材先寫主儲存並鏡像寫入 GCS，記錄失敗重試佇列。
4. **切換**：確認 31/31 `VERIFIED` 後，才透過環境變數切換主要讀取來源為 GCS。
5. **回滾**：切回環境變數 `GCS_READ_FALLBACK_ENABLED=false` 並指向保留中的 Supabase `learning-resources`（**全過程絕不刪除 Supabase 原始檔案**）。

---

## 三、Cloud SQL for PostgreSQL 完整遷移方案

### 1. Schema 與相容性盤點（已於 2026-12-20 隔離 PG17 還原演練證實）
- **規模**：`83` 張 `public` 資料表、`318` 個索引、`105` 個外鍵、`14` 筆已完成的 `_prisma_migrations`（含 `User=7`、`UserProfile=7`、`TeacherApplication=3`、`Session=26`）。
- **Prisma 相容性**：使用 `@prisma/adapter-pg`，Cloud SQL PG17 原生相容。
- **Auth 無痛轉移**：本專案會員系統全數在 `public."User"` / `Session` / `user_identities`，**未使用 Supabase `auth.users`**。
- **Supabase → 原生 PG17 差異處理**：
  - 排除 Supabase 系統擴充 `supabase_vault`（`pgcrypto`、`uuid-ossp`、`pg_stat_statements` 於 Cloud SQL 原生可用）。
  - 還原 `--schema=public --no-owner --no-acl` 時過濾 `SET (pg_attver=...)` 欄位中繼參數。
  - 先建立最小權限角色 `app_runtime`（`LOGIN`、強密碼）與隔離角色 `anon`/`authenticated`（`NOLOGIN`），保留既有 `app_runtime_rw` RLS 政策。

### 2. 備份、還原、比對與回滾程序
1. **備份**：確認最新 `pg_dump -Fc` + `.sha256` + `pg_restore --list` 通過（2026-12-20 備份已 `PASS`）。
2. **還原**：以過濾版 SQL 匯入全新隔離的 Cloud SQL PG17 Staging 資料庫，驗證 `ERROR_COUNT=0`。
3. **套用 Migration**：執行 `npx prisma migrate deploy`（套用 Migration #23），核對 `_prisma_migrations`、`user_identities`（5 索引、1 FK、RLS `t`）與 `User.passwordHash` nullable。
4. **資料比對**：逐表比對筆數（`User`、`UserProfile`、`TeacherApplication`、`Session` 等）與關鍵查詢回應。
5. **切換與回滾**：先以獨立 Staging API 實例驗證讀寫與登入；若有任何異常，立即切回 Supabase Staging `DATABASE_URL`（原資料庫全程保留唯讀備份）。

---

## 四、Cloud Run（Express API）部署準備

已準備零秘密容器化檔案（**尚未部署、尚未建立 Cloud Run 服務**）：
- `backend/Dockerfile`：多階段 `node:22-alpine` 建置（`prisma generate` + `tsc` + `npm prune --omit=dev`）、非 root `node` 使用者、`PORT=8080`、內建 `/api/health` `HEALTHCHECK`。
- `backend/.dockerignore`：嚴格排除 `.env*`、`node_modules`、`tests`、`dist`、`*.log`、`*.dump`、`*.pem`、`*.key`。

### 相容性檢查與注意事項
- **`PORT` 綁定**：`backend/src/server.ts` 執行 `app.listen(env.PORT, ...)`，可接受 Cloud Run 注入之 `PORT=8080`。
- **背景排程風險（重要）**：`server.ts` 內建 `setInterval` 啟動 `startEmailQueueWorker()` 與 `startAnalyticsRetentionWorker()`。若 Cloud Run 設為 `min-instances=0`（scale-to-zero / request-only CPU），計時器在無請求時會暫停。建議二選一：
  1. 改由 **Cloud Scheduler** 定期呼叫受保護管理端點觸發清理與寄信；**或**
  2. Staging/Production 至少維持 `min-instances=1` 搭配 `--no-cpu-throttling`（需注意費用）。
- **資料庫與 CORS**：搭配 Cloud SQL Auth Proxy（Unix socket）或 TLS `verify-full`；維持既有 `CORS_ORIGIN` 與 HttpOnly Secure `SameSite=None` Cookie 設定。
- **機密管理**：前期可先用 Cloud Run Environment Secrets（或未來啟用 `secretmanager.googleapis.com` 搭配 `gcp-secret-manager.provider.ts`）。

---

## 五、Google 登入與 Email 方案比較

### 1. Google OAuth
- **決策**：**保留既有 Express Google OAuth + PKCE `S256` + `state` + `nonce` + HttpOnly Cookie 架構**（`configured: true`），**不**導入 Firebase Auth / Identity Platform 以避免雙重帳號系統。
- **唯一阻塞點**：雲端 Staging 尚未套用 **Migration #23**（建立 `user_identities`、`User.passwordHash` nullable）。

### 2. Email 驗證與六位數 OTP 技術比較

| 比較項目 | 現行 GAS（`codetoknow.notification@gmail.com`） | Firebase Auth Email | Gmail API（OAuth / Service Account） |
| --- | --- | --- | --- |
| 原生六位數 OTP | **`PASS`**（已實作 + 50/50 測試） | **`FAIL`**（僅支援驗證連結，不支援自訂 6 碼 OTP） | `PASS`（可自行送出 HTML OTP 模板） |
| `EmailQueue` / `EmailDeliveryLog` / HMAC 稽核 | **`PASS`**（完整支援） | **`FAIL`**（不整合本地 Prisma 稽核表） | `PASS` |
| 額外雲端費用 / 門檻 | 極低（受 Google 每日配額限制） | 低（但須重構登入系統） | 低（需 Google Workspace / Gmail API OAuth 設定） |
| **建議** | **短期保留並補齊 Render Staging 6 項環境變數** | **不採用** | **長期擴量時可選替代方案** |

---

## 六、需要 Billing／帳戶持有人授權項目與正式遷移順序

### 需要 Billing 的項目（未經授權絕不啟用）
1. 建立私有 GCS Bucket 與同步檔案（`code-to-know-staging-resources`）。
2. 建立 Cloud SQL PG17 執行個體（持續計費，非 Always Free）。
3. 啟用 `run.googleapis.com` / `cloudbuild.googleapis.com` 部署 Cloud Run（及選用 `secretmanager.googleapis.com`）。

### 未來正式遷移建議執行順序
1. **（可立即進行，無需 GCP Billing）**：於 Render Staging API 補齊 `SUPABASE_STORAGE_AUTHORIZATION_JWT` 解除 28 資源 `403`；本機安全執行 `npx prisma migrate deploy` 套用 Staging Migration #23；補齊 GAS 6 項環境變數並實測 OAuth 與 OTP。
2. **授權 GCP Billing** → 建立私有 GCS Bucket + 最小權限 SA → 執行 `sync-storage-replicas.ts` 同步與 31 項 SHA-256 驗證。
3. （可選）建立 Cloud SQL PG17 Staging → 還原過濾版 dump → 套用 Migration #23 → 比對資料筆數與 RLS。
4. （可選）啟用 Cloud Run / Cloud Build → 以 `backend/Dockerfile` 部署 Staging Cloud Run 並切換背景排程為 Cloud Scheduler → 雙環境驗收後再評估切離 Render。
