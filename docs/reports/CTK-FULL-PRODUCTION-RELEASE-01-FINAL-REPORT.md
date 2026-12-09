# CTK-FULL-PRODUCTION-RELEASE-01｜全專案盤點、分支稽核與部署準備報告

- **執行日期**：2026-12-09
- **本機專案路徑**：`C:\Users\user\Documents\CODE-TO-KNOW`
- **工作分支**：`develop`
- **目前分支 / HEAD（修補後）**：`develop`（修補程式提交 `6d8057e4a177bcd1843d4caba1d330e5625cab98`，建基於 `46bb7b3646dbc0262434a35dd2e18805b091c81f`） vs `origin/main` (`857ebc8770b1dcce06ba9b6c550531642ce02918`)

---

## 一、第一階段：完整檔案與 Git 安全盤點

### 1. Git 分支與 Commit 狀態（`PASS`）

| 項目 | 實測結果 | 狀態 |
|---|---|---|
| 目前分支 / HEAD | `develop` / `46bb7b3646dbc0262434a35dd2e18805b091c81f` | PASS |
| `origin/develop` vs `origin/main` 差異 | `develop` 領先 `71` commits；`origin/main` 有 `2` 筆 docs 同步 commit 未合入 `develop`（`857ebc8` 合併 `97b2df5`：`CTK_CORE_01_TASK_REGISTER.md` 與 `DAILY_WRAP_UP_DEPLOYMENT_2026-11-29.md`） | PASS |
| Git 已追蹤檔案總數 | **8,058 檔**（含 `frontend` 360 檔、`backend` 351 檔、`gas` 6 檔、`scripts` 20 檔、`docs` 884 檔、官方題庫/PDF/術科圖檔等） | PASS |
| GitHub 單檔大小上限檢查（>5 MB） | 全部 8,058 個已追蹤檔案皆小於 5 MB（`0` 個超標檔案），無須額外導入 Git LFS 即可安全推送 | PASS |

### 2. 工作目錄未提交變更與機密安全保護（`PASS` — 已完整隔離保護）

本機除本次 `CTK-STAGING-INCIDENT-01` 所修補的 6 支程式碼與報告外，尚保留使用者既有未提交檔案（全部未遭覆蓋或刪除）：
- 已修改（保留不動）：
  - `frontend/src/components/Hero.tsx`
  - `frontend/src/components/AIScaffoldingDemo.tsx`
  - `frontend/src/components/Navbar.tsx`
  - `scripts/database/backup-supabase-staging.ps1`
  - `scripts/database/rollout-supabase-staging.ps1`
- 未追蹤檔案（保留不動）：
  - `docs/reports/CTK_AI_01_AUDIT_2026-12-05.md`
- **高風險提醒（`新增 文字文件.txt`）**：
  - `.gitignore` 第 77 行雖已列入 `/新增 文字文件.txt`，但該檔案先前曾被提交入 Git 追蹤清單，因此仍呈現 `M 新增 文字文件.txt`。
  - **必須於使用者確認機密已抽離後另行執行 `git rm --cached "新增 文字文件.txt"`，禁止將其隨任何 PR 或 Commit 推送至 GitHub！**

### 3. 環境變數與敏感設定安全（`PASS`）

- 已核對 `backend/.env` 與 `frontend/.env*` 鍵名完整性：
  - 後端鍵名：`NODE_ENV`、`PORT`、`DATABASE_URL`、`SESSION_SECRET`、`COOKIE_SECRET`、`JWT_SECRET`、`BCRYPT_ROUNDS`、`CORS_ORIGIN`、`FRONTEND_URL`、`COOKIE_DOMAIN`、`EMAIL_FROM`、`POSTGRES_PASSWORD`。
  - 前端鍵名：`VITE_API_URL`、`VITE_DEMO_MODE`。
- 全程未於終端機、程式碼或報告中輸出任何密碼、Token、HMAC Secret 或資料庫連線字串。

---

## 二、資料庫、Prisma 與 PostgreSQL 盤點（`PASS` 本機 / `BLOCKED` 雲端）

| 環境 / 實例 | 實測確認結果 | 狀態 |
|---|---|---|
| Prisma Schema 模型數量 | **70 個 models**（[`backend/prisma/schema.prisma`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/schema.prisma)），`backend/prisma/migrations` 共 **14 個遷移版本** | PASS |
| 本機 PG16 (`127.0.0.1:5432` Docker `code_to_know_postgres`) | Healthy；`npx prisma migrate status` 回傳 `Database schema is up to date!`；`/api/health` 回應 `200`（`latencyMs: 2ms`） | PASS |
| 本機 PG17 Restore Sandbox (`127.0.0.1:5433` Docker `code_to_know_pg17_restore_sandbox`) | Healthy；內含 `code_to_know_c2kb_prod_restore_clean_v2` 等 8 個還原驗證資料庫 | PASS |
| Supabase Staging (`jgtmtlrckujfkcyoheqy`) | 僅能確認本專案備有 [`backup-supabase-staging.ps1`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/backup-supabase-staging.ps1)、[`rollout-supabase-staging.ps1`](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/rollout-supabase-staging.ps1) 與 3 份 SQL 政策腳本；因無雲端 DB 連線密碼且 `code-to-know-staging-api` 逾時，雲端目前連線與 Migration 狀態無法直接驗證 | NOT VERIFIED / NEEDS USER ACTION |
| Supabase Production (`ypibmyfxfhsyfdwxprpi`) | 嚴格隔離防護確認：[`backend/src/config/env.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts#L180-L347) 已明確禁止 Staging 環境指向 `ypibmyfxfhsyfdwxprpi`。本環境無 Production DB 密碼，未接觸亦未修改 Production 資料 | NEEDS USER ACTION |

---

## 三、Render 雲端服務與 GitHub Actions CI/CD 盤點

| 目標服務 / 檔案 | 實測狀態與觀察 | 狀態 |
|---|---|---|
| `https://code-to-know-staging-web.onrender.com` | 目前回傳 `HTTP 200`（部署舊版束 `assets/index-Cgn1884k.js`，內嵌 `VITE_API_URL=https://code-to-know-staging-api.onrender.com/api`，5 大題組 `/practical/10430x/answer/...` 為 `200`） | PASS（舊版） |
| `https://code-to-know-staging-api.onrender.com` | TCP+TLS 正常（`35ms`），但請求 `/`、`/api/health`、`preview` 皆卡死 >70s（`TimeoutError`）或回傳 `503 SERVICE WAKING UP` | FAIL / BLOCKED |
| `https://code-to-know-web.onrender.com` | 目前回傳 `HTTP 200`（`1324ms`），仍為較早期版本 | PASS（舊版） |
| Production API 服務 | **尚未取得已確認存在之 Production API 網址或 Render Dashboard 檢視權限**，需由管理者登入 Render 確認服務是否已建立及對應 URL | NEEDS USER ACTION |
| `.github/workflows/deploy-pages.yml` 與 `deploy-preview.yml` | 針對推送 `main` 分支自動建置 `VITE_DEMO_MODE=true` 預覽與執行密鑰掃描；Render Production 正式建置與部署不依賴 `VITE_DEMO_MODE=true` | PASS |

---

## 四、本機品質驗證總表（本次執行實測）

| 檢查項目 | 指令 / 方式 | 結果 |
|---|---|---|
| 前端正式環境建置 | `npm --prefix frontend run build` (`tsc && vite build`) | `PASS`（exit 0，1744 modules） |
| 前端展示模式建置 | `npm --prefix frontend run build:demo` | `PASS`（exit 0） |
| 後端 TypeScript 編譯 | `npm --prefix backend run build` (`tsc`) | `PASS`（exit 0） |
| 後端離線測試全套 | `npm --prefix backend run test:offline` | `PASS`（**61 / 61 檔案、646 / 646 測試通過**） |
| Headless Chrome E2E（預覽／503 降級／登入逾時與認證鏈路） | CDP 實機操作本機 Vite + Express + PG16 | `PASS`（`ALL_E2E_CHECKS_PASSED`） |
| Staging 線上端到端驗收腳本（`verify-staging-deployment.ts`） | 未執行通過（因 `code-to-know-staging-api` 逾時） | `BLOCKED` |
| GAS 真實發信測試（`verify:email:predeploy -- --probe-gas`） | 未於雲端執行（需 GAS Web App URL / HMAC Secret / 目標白名單權限） | `NEEDS USER ACTION` |

---

## 五、正式部署（Production Release）卡點與完整步驟清單

基於安全門檻（Staging 尚未驗收通過且雲端環境 Dashboard／資料庫憑證未授權給本工作階段），**本次尚未合併 `main` 與執行 Production 部署（嚴格遵守不盲推、不覆蓋歷史原則）**。請依照以下順序完成：

1. **排除 `新增 文字文件.txt` 與整理 `develop` 提交（`NEEDS USER ACTION`）**
   - 確認 `新增 文字文件.txt` 內容並決定從 Git 索引安全移除追蹤（`git rm --cached "新增 文字文件.txt"`，保留本機檔案不刪除），並決定是否同時提交另外 5 個先前未提交之修改與 1 份報告檔。
   - 本次修復之 6 支程式與 2 份報告可單獨先行提交並推送 `origin/develop`。
2. **修復並啟動 Render Staging API + Supabase Staging（`NEEDS USER ACTION`）**
   - 登入 Render 檢視 `code-to-know-staging-api` Application/Deploy Logs、確認環境變數齊全且 `NODE_ENV=production` 未誤缺必要參數而退出。
   - 登入 Supabase Staging（`jgtmtlrckujfkcyoheqy`）確認資料庫非 Paused，備份後以 `npx prisma migrate deploy` 確認 14 個 Migrations 均已套用。
   - 執行 `npm --prefix backend run verify:email:predeploy -- --probe-gas` 驗證 `codetoknow.notification@gmail.com` GAS 郵件服務。
3. **執行 Staging 線上全鏈路驗收（`BLOCKED` 待步驟 2）**
   - 運行 `npx tsx backend/scripts/verify-staging-deployment.ts --api-url https://code-to-know-staging-api.onrender.com --origin https://code-to-know-staging-web.onrender.com` 與瀏覽器實測確認登入 + 教學預覽雙版本皆為 `HTTP 200` PASS。
4. **安全同步 `develop` ↔ `main` PR（`BLOCKED` 待步驟 3）**
   - 透過 Pull Request 確認將 `origin/main` 上僅存的兩筆文檔更新（`CTK_CORE_01_TASK_REGISTER.md` 與 `DAILY_WRAP_UP_DEPLOYMENT_2026-11-29.md`）無衝突整合，禁止 force push 與覆蓋歷史。
5. **Production 環境部署（`NEEDS USER ACTION`）**
   - 先備份 Production Supabase（`ypibmyfxfhsyfdwxprpi`）並以 `prisma migrate deploy` 套用增量遷移（嚴禁 `db push`）。
   - 於 Render 確認／建立正式 API 服務（Root Directory: `backend`、Branch: `main`）及設定所有正式環境 HTTPS CORS／Cookie／Session／GAS 變數，驗證 `/api/health` 回傳 `200 connected` 後，將正式 Web `VITE_API_URL` 指向上線後端 API 重新部署並執行最終全站驗收。
