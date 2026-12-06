# WAVE CTK-FINAL-RELEASE-01｜CODE TO KNOW 全平台 GitHub 同步、Staging 驗收與正式環境發布總報告

- **報告日期**：2026-12-06 22:30 (CST)
- **專案目錄**：`C:\Users\user\Documents\CODE-TO-KNOW`
- **最高原則**：嚴格遵守零機密外洩、不對 `main` 強制覆寫、未通過 Staging 全部驗收不推 Production、不執行未經確認之正式資料庫不可逆操作。

---

## 一、GitHub 同步、分支與機密掃描結果（項次 1～3）

| 編號 | 項目 | 實測結果與 SHA | 狀態 |
| :---: | :--- | :--- | :---: |
| **1** | **GitHub `develop` 最新 SHA** | 程式／預檢提交：`3acc20d15c3ed9adf599fd50b52ea3014e115cb1`；完整報告整合：`0c8669b4e375965628f6cc6a8fc2f354519f7152`（及本最終報告提交），與 `origin/develop` 同步。 | **PASS** |
| **2** | **GitHub `main` 最新 SHA** | `857ebc8770b1dcce06ba9b6c550531642ce02918`（凍結隔離中；`origin/main..origin/develop` 相差 458 筆檔案變更）。依規則須待 Staging 全部通過與機密清理後再行合併。 | **BLOCKED（須先過 Staging）** |
| **3** | **工作區與機密檢查** | 已保留使用者尚未提交的 `scripts/database/backup-supabase-staging.ps1`、`rollout-supabase-staging.ps1`、`docs/reports/CTK_AI_01_AUDIT_2026-12-05.md` 與 `新增 文字文件.txt`。**重大資安警示**：檢查發現追蹤中之 `新增 文字文件.txt` 含有本地/Staging 密碼與連線字串（本次嚴格未提交亦未輸出任何內容）；`backend/scripts/test_db_conn.ts` 亦有本機 PG 測試密碼字樣。 | **PARTIAL（已阻止外洩；待人工清理與輪替）** |

### 本次新增與修改檔案重點摘要（提交 `3acc20d`～`0c8669b`）
- **後端安全／權限／契約**：`backend/src/middleware/authorize.ts`（嚴格單向繼承）、`rate-limiter.ts`（寫入 `RATE_LIMITED` `SecurityEvent`）、`admin-governance.service.ts`（限 `PLATFORM_ADMIN` 寫設定＋`game_configs`）、`ownership.ts`、`utils/question-id.ts`（官方題號與 UUID 互操作）、`wrongQuestion.schema.ts` / `wrongQuestion.service.ts`。
- **後端真實資料庫 API**：`student.{schema,service,controller,routes}.ts`（`/api/student/bookmarks*`）、`classroom.{service,controller,routes}.ts`（`GET /api/classrooms/:id/hotspots`）、`backend/src/modules/ai/*`（`/api/ai/status`, `/api/ai/sessions*` 持久化與 `OFFLINE_RULES` 誠實引擎）、`announcement.{service,controller,routes}.ts`（`/api/announcements/game-configs` 含 `P2021` 容錯）、`app.ts`。
- **前端整合與修正**：`ProtectedRoute.tsx`、`NavigationContext.tsx` & `App.tsx`（統一 `#ops` 至 `#admin/system`；新增 `#faq`）、`LegalNoticePage.tsx`、`Footer.tsx`、`AdminDashboardPage.tsx`、`TeacherDashboardPage.tsx`、`TheoryPracticePage.tsx`、`PracticalLearningPage.tsx`、`PracticalSandboxPage.tsx`、`AICoachPage.tsx`、`StudentClassJoinModal.tsx`、`services/api.ts`、`utils/practicalTaskCodeMap.ts`。
- **測試與報告文件**：`backend/tests/ctk-release-01.test.ts`、更新 `rbac-workflow.test.ts` / `int004-student-teacher-admin.test.ts`、`docs/reports/CTK_ADMIN_01_RBAC_MATRIX.md`、`docs/reports/CTK_PRODUCTION_API_PREFLIGHT_AND_RUNBOOK_2026-12-06.md`、`docs/reports/CTK_FULL_PLATFORM_RELEASE_2026-12-06.md`、本報告。

---

## 二、建置與自動化測試結果（項次 4～6）

| 編號 | 檢核項目 | 實測數據 | 狀態 |
| :---: | :--- | :--- | :---: |
| **4** | **前端建置與 TypeScript** | `tsc --noEmit` 0 錯誤；`npm --prefix frontend run build` 轉換 `1,699` modules 成功。Chrome CDP E2E（`#hero`, `#faq`, `#certifications`, `#theory`, `#practical`, `#ai-coach`, `#games`, `#ops`, `#admin` × `390px/768px/1440px`）共 `27 / 27 PASS`，`CONSOLE_ERRORS=0`、`overflowX=false`。 | **PASS** |
| **5** | **後端建置與 Offline 測試** | `npm --prefix backend run build`（`tsc`）0 錯誤；`npm --prefix backend run test:offline` **50 / 50 測試檔、599 / 599 案例全部 PASS（100%）**；本機 PG16 (`localhost:4001/api`) 註冊→登入→CSRF 輪替→書籤→AI 持久化對話→登出與權限 `403` 實測通過。 | **PASS** |
| **6** | **隔離 DB Tests (`test:db`)** | 本機 Docker 僅啟動 Port `5432` 與 `5433`，無 Port `5434` `code_to_know_test` 與 `TEST_APP_RUNTIME_URL`，依誠實原則標記未執行。 | **NOT STARTED（環境未建置 `5434`）** |

---

## 三、Staging、Production 部署與資料庫／郵件狀態（項次 7～10）

| 編號 | 檢核項目 | 實測狀態與原因 | 狀態 |
| :---: | :--- | :--- | :---: |
| **7** | **Staging Web / API 部署 SHA** | `code-to-know-staging-web`：`HTTP 200`（`/assets/index-DdNExqml.js` 指向 Staging API，Dashboard Exact SHA `UNKNOWN`）。`code-to-know-staging-api`：`/api/health` 回傳 `HTTP 200`、`verify:staging:smoke` `7/7 PASS`，但 `/api/resources/catalog` 回傳 **`HTTP 404`**，確認仍停留於舊版 **`3ddd7ff`**。本機無 Render API Key 與 `render` CLI，無法遠端觸發部署。 | **PARTIAL / NEEDS USER ACTION** |
| **8** | **Production Web / API 部署 SHA** | `code-to-know-web`：`HTTP 200`（`/assets/index-BUeAjfzE.js`，編譯為 `isDemoMode=false`、`VITE_API_URL=""`，未誤連 Staging/localhost）。**Production API（`code-to-know-api`）不存在**：Render `code-to-know-prod` 目前僅 1 個 Static Site，`https://code-to-know-api.onrender.com/api/health` 實測 **`HTTP 404`**。 | **BLOCKED / NEEDS USER ACTION** |
| **9** | **Supabase Migration 與 RLS** | Schema 共 50 Models / 9 Enums；7 個 Migration 合計建立 50 張表、142 個索引；`prisma validate` 通過；本機 PG16 已成功套用 7/7 Migration；`supabase_staging_least_privilege_rls.sql` 動態對 `public` 全 50 表啟用 RLS 並鎖定 5 張 Append-Only 表。但本機無 `STAGING_DATABASE_URL`、`psql` 與 Prod 權限，雲端 Staging (`jgtmtlrckujfkcyoheqy`) Migration #6/#7、Seed 及 Production (`ypibmyfxfhsyfdwxprpi`) 均尚未執行。 | **PARTIAL（本機 PASS；雲端 NEEDS USER ACTION / BLOCKED）** |
| **10** | **GAS 郵件整合狀態** | `verify:email:predeploy -- --skip-tests`：`PASS=6 \| FAIL=0 \| NEEDS USER ACTION=4`（本機 5 檔與 `EMAIL_FROM=codetoknow.notification@gmail.com` 一致，但本機無 `clasp` 與 Render/GAS Secret，未完成線上 `--probe-gas` 實測）。 | **NEEDS USER ACTION** |

---

## 四、五大系統與管理後台線上驗收狀態（項次 11～12）

| 系統層級／模組 | 本機前後端實機狀態 | 線上（Staging / Production）實機狀態 | 總體狀態 |
| :--- | :---: | :--- | :---: |
| **1. 公開宣傳網站（Layer 1）** | **PASS**（含 `#faq`） | Staging Web `200` / Prod Web `200`（純靜態可用） | **PASS（本機／靜態）** |
| **2. 學生學習平台（Layer 2）** | **PASS**（題庫／錯題／書籤／術科沙盒／AI PG） | Staging API 缺新端點（404）；Prod 無 API（已安全攔截） | **BLOCKED（待雲端部署）** |
| **3. 教師教學管理後台（Layer 3）** | **PASS**（開班／成員／作業／錯題熱點 IDOR） | Staging API 停在 `3ddd7ff`；Prod 無 API | **BLOCKED（待雲端部署）** |
| **4. 平台管理後台（Layer 4）** | **PASS**（單向 RBAC／審核／題庫／遊戲／稽核） | Staging API 缺新 Governance/Resource 端點（404） | **BLOCKED（待雲端部署）** |
| **5. 系統營運與監控（Layer 5）** | **PASS**（`#ops` 統一／`RATE_LIMITED` 遙測） | GAS Probe 未執行；Staging API 未升版；Prod 無 API | **BLOCKED / NEEDS USER ACTION** |

---

## 五、尚未完成人工設定、風險與阻塞事項（項次 13～15）

### 1. 風險與阻塞事項
- **機密曝險風險（高）**：`新增 文字文件.txt` 現階段被 Git 追蹤於 `develop` 歷史中且含密碼／Staging 連線字串；合併至 `main` 前**必須先輪替該檔案內所有密碼／Secret，並自 Git 移除追蹤（`git rm --cached "新增 文字文件.txt"`）**，同時檢視 `backend/scripts/test_db_conn.ts`。
- **前後端版本斷裂阻塞**：Render `code-to-know-staging-api` 尚未部署 `develop`（停在 `3ddd7ff`），導致 `code-to-know-staging-web` 新 UI 無法存取 `/api/resources/*`、`/api/ai/*`、`/api/student/bookmarks` 與 `/api/admin/system/*`。
- **正式環境架構缺口**：Render `code-to-know-prod` 尚未建立 `code-to-know-api` Web Service，故 `code-to-know-web`（Production Web）目前無法執行登入、資料寫入或管理後台線上操作。

### 2. 必須由使用者親自執行之步驟清單
1. **立即資安處理**：於 Staging / KeePassXC 輪替 `新增 文字文件.txt` 內暴露的密碼與字串，決定保留本機並執行 `git rm --cached "新增 文字文件.txt"`（切勿留在 `develop` 帶進 `main`）。
2. **完成 Supabase Staging（`jgtmtlrckujfkcyoheqy`）**：執行 `.\scripts\database\backup-supabase-staging.ps1` → 套用 `npm --prefix backend run prisma:deploy`（補齊 #6/#7）→ 執行 `seed:resources:staging` → 於 SQL Editor 執行 `supabase_staging_least_privilege_rls.sql`。
3. **部署 GAS Staging & Render Staging**：依 `CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md` 部署 GAS Web App；至 Render `code-to-know-staging-api` 補齊 env 並重部署 `develop` 最新版（連同 `code-to-know-staging-web`），確認 `/api/resources/catalog` 回傳 `200` 且執行 `verify:staging:smoke` 與 `--probe-gas` 全數通過。
4. **準備與建立 Production API（`code-to-know-api`）**：Staging 100% 通過後，先備份 Supabase Production（`ypibmyfxfhsyfdwxprpi`）並核准 Migration／RLS，再依 [`docs/reports/CTK_PRODUCTION_API_PREFLIGHT_AND_RUNBOOK_2026-12-06.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_PRODUCTION_API_PREFLIGHT_AND_RUNBOOK_2026-12-06.md) 建立 `code-to-know-api`、將乾淨之 `develop` 正常 Merge 至 `main`、驗證 `https://code-to-know-api.onrender.com/api/health` 與全部業務 API 後，再將 `code-to-know-web` 的 `VITE_API_URL` 設為 `https://code-to-know-api.onrender.com/api` 重新部署並完成線上五大系統驗收。
