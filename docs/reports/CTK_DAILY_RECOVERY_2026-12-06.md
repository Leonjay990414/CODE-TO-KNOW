# WAVE CTK-DAILY-RECOVERY-01｜今日全部成果整合、網址修復與 Staging 總檢收報告

- **日期**：2026-12-06
- **執行分支**：`develop`（嚴格隔離；`main`、Production Supabase `ypibmyfxfhsyfdwxprpi` 與 Production Render `https://code-to-know-web.onrender.com` 全程零改動、零部署）
- **核對依據**：實際 Git 提交與工作區、實際程序與 Port 監聽、真實 `tsc` / `vitest` / Chromium CDP 瀏覽器與 HTTP 探測結果（所有未知或雲端需人工授權之項目皆如實標記 `UNKNOWN` 或 `NEEDS USER ACTION`，絕不虛報 `PASS`）

---

## 一、A. 今日成果總覽

| 項目 | 原始狀態 | 最終狀態 | 證據 |
| :--- | :--- | :--- | :--- |
| **CTK-RESOURCE-01**（教材／題組／PDF／MP3／519 題） | 已提交至 `develop`（`1f09c92`），Render Staging 線上 API 回傳 `404` | **PASS（本機前端／後端實機與測試）／ NEEDS USER ACTION（Staging 上線）** | 本機 `http://localhost:4001/api/resources/catalog` HTTP 200（`95,247` bytes、241 原始索引檔、5 大題組、11 本講師／官方講義 PDF、10 組音訊配對、`commonTheoryQuestionBank.json` 519 題）；`ctk-resource-01.test.ts` 全數 PASS（含 MP3 Range 206、PDF nosniff、CSP sandbox、path traversal 400）；Staging `/api/resources/catalog` 目測為 `404` |
| **CTK-EMAIL-01**（GAS 通知／寄件人與 Fail-Closed） | 本機 `.env` 誤設 `EMAIL_FROM="noreply@codetoknow.edu"` 導致預檢 `#07` `FAIL`；遠端 GAS 版本未知 | **PASS（本機與程式碼全數修復）／ NEEDS USER ACTION（遠端 GAS 與 Render Env）** | 已修復 `backend/.env`、`env.ts`、`email.provider.ts`、`persistent-email.service.ts`、`backend/.env.example`、`verify-ctk-email-predeploy.ts`（Commit `61b48f6`）；7 個郵件測試檔 **71/71 PASS**；GAS 5 檔 SHA-256 100% 一致；預檢 `#07` 已轉為 **PASS**（整體 `PASS=6 \| FAIL=0 \| NEEDS USER ACTION=4`）；遠端 GAS 版本為 `UNKNOWN` |
| **CTK-ADMIN-01**（中央管理後台與前台隔離） | 大量未提交本機修改尚未整合驗證與提交 | **PASS（整合、測試、Chromium E2E 並已提交 `39a489d`）／ NEEDS USER ACTION（Staging 上線）** | 新增 `SystemAlert`/`SecurityEvent`/`SystemSetting`（Migration #7）＋ `SecurityEvent` Append-Only RLS；逐路由 RBAC 與 `SYSTEM_OPERATOR` SoD；獨立 `<AdminLayout>` 零前台 `<Navbar>`/`<Footer>`；`ctk-admin-01.test.ts` 與 Headless Chromium 10/10 隔離 E2E PASS（`pageErrors: []`, `consoleErrors: []`） |
| **本機前端（Vite）** | 3 個舊／重複 Vite 程序同時佔用 `3000`/`3001`/`3002`（`3001`/`3002` 遭 CORS `http://localhost:3000` 阻擋） | **PASS（已統一至單一 `http://localhost:3000`）** | 清理 3 舊程序，修改 [vite.config.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/vite.config.ts) 加入 `strictPort: true` 與 [frontend/.env.example](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/.env.example) 對齊 `4001`，並啟動唯一 `npm --prefix frontend run dev`（Port `3000` HTTP `200`，Chromium 實測無 CORS／Console 錯誤） |
| **本機後端（Express）** | `4000` 遭本機 `LicenseMan.exe` 佔用，後端實際運行於 `4001` (`tsx watch src/server.ts`) | **PASS（健康上線且已熱載最新路由）** | `http://localhost:4001/api/health` HTTP 200（`status: healthy`, `db: connected`）；`/api/resources/catalog` HTTP 200；`/api/admin/dashboard` HTTP 401；`/api/auth/csrf-token` HTTP 200 |
| **GitHub (`develop`)** | 未包含今日 `CTK-ADMIN-01`、`EMAIL_FROM` 修復及 Vite 設定統一 | **PASS（已完整提交並推送至 `origin/develop`）** | 含 `1f09c92` → `39a489d` → `61b48f6` → 本次最後推送；`main` 零修改 |
| **Render Staging** | 目前在線版本仍為舊提交 `3ddd7ff`；本機無 `RENDER_API_KEY`／`RENDER_DEPLOY_HOOK` | **NEEDS USER ACTION（部分舊服務在線，新波次尚未上線）** | `verify:staging:smoke` **7/7 PASS**、Staging `/api/health` HTTP 200；但 `/api/resources/catalog` 與 `/api/practical-tasks/1?version=VERSION_A` 實測回傳 `404`，證實 `1f09c92`、`39a489d`、`61b48f6` 尚未部署至 Render Staging |

---

## 二、Git 狀態七項誠實盤點

1. **已提交至 `develop` 的內容**：
   - `a964973`：CTK-EMAIL-01 安全強化與匯入包
   - `1f09c92`：CTK-RESOURCE-01 教師教材、PDF、MP3 與 519 題共同題庫
   - `39a489d`：CTK-ADMIN-01 中央管理後台、15+ 治理/監控 API、Migration #7 與 Index 隔離
   - `61b48f6`：CTK-EMAIL-01 `EMAIL_FROM` 與 Fail-Closed 寄件身分加固修復
   - 本報告完成時隨 [vite.config.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/vite.config.ts) 與 [frontend/.env.example](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/.env.example) 一併推送至 `develop`
2. **尚未提交的本機修改（故意完整保留，未覆蓋、未清除）**：
   - `scripts/database/backup-supabase-staging.ps1`（僅行尾 LF/CRLF 差異）
   - `scripts/database/rollout-supabase-staging.ps1`（僅行尾 LF/CRLF 差異）
   - `新增 文字文件.txt`（使用者個人本機密鑰備忘檔，嚴禁提交或輸出內容）
3. **新增但尚未追蹤的檔案（故意保留）**：
   - `docs/reports/CTK_AI_01_AUDIT_2026-12-05.md`
4. **已完成但未整合的功能**：無（所有 `CTK-RESOURCE-01`、`CTK-EMAIL-01`、`CTK-ADMIN-01` 前後端與路由已完整串接並保留）。
5. **已整合但未測試的功能**：本機無獨立 Staging Live GAS 測試（無 `GAS_WEBHOOK_URL`／`GAS_HMAC_SECRET`）與本機直接連線 PG 測試（本機 `.env` `127.0.0.1:5432/code_to_know` 驗證未啟動，`*.db.test.ts` 標記為由 Staging Migrate + Live 補測）。
6. **已測試但未部署的功能**：`1f09c92`（資源庫＋Migration #6）、`39a489d`（管理後台＋Migration #7）、`61b48f6`（`EMAIL_FROM` Fail-Closed 修復）與本波 `vite.config.ts` 修正皆已於本機建置／測試完成，**尚未部署至 Render Staging**。
7. **已部署但未通過線上驗收的功能**：Render Staging 舊版 `3ddd7ff` 雖通過基礎 Smoke Test `7/7`，但因尚未重部署最新 `develop`，`/api/resources/catalog` 與新管理介面在 Staging 線上尚為 `404`／舊版狀態。

### 教師資格審核缺口補充盤點（實碼核對）
- **已實作**：`POST /api/teachers/applications`、`POST /api/teachers/applications/:id/resubmit`（補件流程）、`POST /api/teachers/applications/:id/documents`（私有檔案上傳：Magic Bytes + 5MB 上限 + SHA-256 + `teacher-verification-docs` Private Bucket）、`GET .../documents/:docId/view`（`<=120s` 短效 Signed URL）、`TeacherApplicationReviewLog` 審核歷程、`POST /api/admin/teacher-applications/:id/approve | request-revision | reject`（含駁回/補件原因記錄）、30 天結案後過期證明清理（`/documents/purge-expired`）、管理員可透過 `PATCH /api/admin/users/:id/role` 撤銷使用者 `TEACHER` 角色。
- **現存缺口**：(1) 尚無獨立的「對已核准教師資格申請案件單本身標記撤銷（`/teacher-applications/:id/revoke`）」專有申請狀態與端點（目前是以角色撤銷處理）；(2) Render Staging 之 `SUPABASE_STORAGE_URL` / `SUPABASE_STORAGE_SERVICE_KEY` 環境設定與 Private Bucket 實傳須於 Staging Dashboard 補測確認。

---

## 三、B. 網站正確網址與本機多 Port 衝突根因修復

### 多開程序問題根因與處置
- **檢查發現**：Port `4000` 被系統 `LicenseMan.exe` 佔用，故後端合法運行於 `4001`；先前本機同時開了 **3 個** Vite 開發伺服器（`18:18` 的 Port `3000`、`19:43` 的 Port `3001`、`19:51` 的 Port `3002`）。因為後端 `CORS_ORIGIN="http://localhost:3000"`，跳去 `3001`/`3002` 的前端跨網域打 `http://localhost:4001/api` 會觸發 CORS 阻斷且容易開到舊版程式；且 `frontend/.env.example` 誤寫 `4000`。
- **已完成修復**：已安全終止上述 3 個舊 Vite 程序，於 [vite.config.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/vite.config.ts) 強制啟用 `port: 3000, strictPort: true`（禁止偷偷跳至 `3001`/`3002`），同步修正 [frontend/.env.example](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/.env.example) 為 `http://localhost:4001/api`，並已在本機重新啟動唯一潔淨 Vite 開發伺服器。

### 全環境正確網址對照表

| 項目 | 網址 / 位置 | 狀態 |
| :--- | :--- | :---: |
| **1. 本機 Frontend** | `http://localhost:3000`（嚴禁再使用 `3001` / `3002`） | **PASS（Live HTTP 200）** |
| **2. 本機 Backend** | `http://localhost:4001` | **PASS** |
| **3. 本機 API Health** | `http://localhost:4001/api/health` | **PASS（`healthy`, `connected`）** |
| **4. Staging Web** | `https://code-to-know-staging-web.onrender.com` | **PARTIAL（HTTP 200，待更新佈署）** |
| **5. Staging API** | `https://code-to-know-staging-api.onrender.com` | **PARTIAL（在線為舊版 `3ddd7ff`）** |
| **6. Staging API Health** | `https://code-to-know-staging-api.onrender.com/api/health` | **PASS（HTTP 200）** |
| **7. Production Web（僅供辨識，嚴禁部署）** | `https://code-to-know-web.onrender.com` | **UNTOUCHED / HTTP 200** |

### 本機開發標準啟動指令與「確認為最新版本」判斷方法
- **唯一正確啟動指令**（分別於兩個終端執行；若 `3000` 被舊程序佔用，Vite `strictPort: true` 會直接提示而不再偷偷改用 `3001`）：
  1. 後端：`npm --prefix backend run dev`（啟動於 `http://localhost:4001`）
  2. 前端：`npm --prefix frontend run dev`（啟動於 `http://localhost:3000`）
- **如何判斷自己開啟的是最新版本**：
  1. 網址列必須正好是 `http://localhost:3000/`（不可為 `3001` 或 `3002`）。
  2. 開啟 `http://localhost:4001/api/resources/catalog` 確認回傳 HTTP `200`（JSON 開頭含 `directoryDiscovery` 與 `taskGroups`）。
  3. 一般訪客開啟 `http://localhost:3000/#hero` 時，頂部導覽列完全沒有後台選項；以管理員登入進入 `http://localhost:3000/#admin` 時，應呈現**左側深米色／白底獨立管理側邊欄（`碼上學 中央管理後台 · 與前台 Index 隔離`）且無一般前台頁首與頁尾**。
  4. 本專案未使用任何 Service Worker；若瀏覽器曾載入舊資料，按 `Ctrl + Shift + R` 強制重新整理即可。

---

## 四、C. 完整測試與部署紀錄

### 1. 本機編譯與自動化測試實測數字
| 測試／檢查項目 | 執行指令 | 實測數字／結果 | 狀態 |
| :--- | :--- | :--- | :---: |
| **Backend `tsc` Build** | `npm --prefix backend run build` | 0 errors | **PASS** |
| **Frontend `tsc` + Vite Production Build** | `npm --prefix frontend run build` | 0 errors（`built in 4.20s`） | **PASS** |
| **Backend 全量離線測試套件**（含 Auth、RBAC、CSRF、IDOR、Admin API、Resource PDF/MP3/519、7 郵件測試） | `npm --prefix backend run test:offline` | **49 檔 / 589 項 PASS（0 失敗）**（排除需本機 DB 憑證之 `*.db.test.ts`） | **PASS** |
| **CTK-EMAIL-01 專屬安全／郵件套件** | `vitest run`（7 檔郵件安全／VM／Queue／OAuth／API／Migration） | **7 檔 / 71 項 PASS（0 失敗）** | **PASS** |
| **本機 `localhost:3000` + `4001` 無頭 Chromium 瀏覽器檢查** | CDP Chrome (`#hero`, `#practical-learning`, `#theory`, `#admin`) | `pageErrors: []`、`consoleErrors: []`、0 404/500、RWD 無溢位 | **PASS** |
| **Staging 唯讀煙霧驗證** | `npm --prefix backend run verify:staging:smoke` | **7/7 PASS**（`SMK-01`～`SMK-07`） | **PASS** |
| **GAS 部署前檢查 (`--probe-gas`)** | `npm --prefix backend run verify:email:predeploy -- --skip-tests --probe-gas` | `PASS=6 \| FAIL=0 \| NEEDS USER ACTION=4`（雲端環境變數尚未填入，未執行 Live Probe） | **BLOCKED / NEEDS USER ACTION** |

### 2. 部署紀錄
- **GitHub Branch**：`develop`（`main` 未觸動）
- **Commit SHA**：詳見本報告最後同步推送之最新 Commit SHA（含 `1f09c92` → `39a489d` → `61b48f6` → 本次提交）
- **Render Web Deploy (`code-to-know-staging-web`)**：**NEEDS USER ACTION**（本機無 `RENDER_API_KEY`／`RENDER_DEPLOY_HOOK`；目前在線仍為先前版本）
- **Render API Deploy (`code-to-know-staging-api`)**：**NEEDS USER ACTION**（線上目前為 `3ddd7ff`，實測 `/api/resources/catalog` 回傳 `404`）
- **Migration 狀態**：本機已定義完整且冪等之 Migration #6 與 Migration #7；Staging DB 待執行 `npx prisma migrate deploy` 與 RLS 同步（**NEEDS USER ACTION**）
- **Smoke Test 結果**：**7/7 PASS**
- **線上驗收結果**：**PARTIAL**（舊版 Health & Smoke 正常，今日 3 大功能尚待部署最新 `develop` 後正式線上開通驗收）

---

## 五、D. 未完成事項（Needs User Action）

| 缺少項目 | 為什麼尚未完成 | 需要使用者手動操作 | 下一步怎麼做 |
| :--- | :--- | :---: | :--- |
| **1. Render Staging Web 與 API 最新版上線** | 本機無 `RENDER_API_KEY`、`RENDER_DEPLOY_HOOK` 或已登入之 Render Dashboard 憑證 | **是** | 於 Render Dashboard 確認 `code-to-know-staging-web` 與 `code-to-know-staging-api` 分支為 `develop` 後觸發 **Manual Deploy (Deploy latest commit)**，確認部署 SHA 與 `origin/develop` HEAD 一致。 |
| **2. Staging Supabase DB Migration #6 / #7 與資源 Seed** | 本機無 `STAGING_DATABASE_URL` 或 Staging `postgres` 管理員密碼 | **是** | 備份 Staging 後執行 `npx prisma migrate deploy`、檢查 Staging SQL Editor 套用 [supabase_staging_least_privilege_rls.sql](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_least_privilege_rls.sql)，並視需求執行 `npm --prefix backend run seed:resources:staging`。 |
| **3. Render Staging 環境變數 & GAS 雲端新部署** | 遠端 GAS 專案為 `UNKNOWN`，且本機無 Google Apps Script OAuth 與 Render Secret 編輯權限 | **是** | 依 [`CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md) 以 `codetoknow.notification@gmail.com` 匯入 `gas/` 5 檔並建立新部署、填入 Script Properties 與 Render Staging API 環境變數（`EMAIL_PROVIDER=gas`, `GAS_ENVIRONMENT=staging`, `EMAIL_FROM=codetoknow.notification@gmail.com`, `GAS_WEBHOOK_URL`, `GAS_HMAC_SECRET`, `EMAIL_TEST_RECIPIENT_ALLOWLIST`, `SUPABASE_STORAGE_*`）。 |
| **4. 部署後 Live GAS Probe 與線上 Staging 驗收** | 依賴上方 1–3 完成後方可取得 Staging 真實 API 與有效 GAS `/exec` | **是** | 部署完成後執行 `npm --prefix backend run verify:email:predeploy -- --probe-gas` 確認 `10/10 PASS`，並於 `https://code-to-know-staging-web.onrender.com` 實測教材 PDF/MP3、管理後台 `#admin` 及 1 封受控白名單測試信。 |
