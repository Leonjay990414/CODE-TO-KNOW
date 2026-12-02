# CODE TO KNOW｜Staging 上線最終驗收報告
## FULL STAGING FINAL ACCEPTANCE REPORT

**WAVE：** `FULL WEBSITE COMPLETION`
**BATCH：** `STAGING DATABASE + BACKEND + FRONTEND + DEPLOYMENT`
**TASK：** `FULL-STAGING-IMPLEMENTATION-AND-FINAL-ACCEPTANCE`
**驗收日期：** 2026-12-02（最新實查）
**最終驗收判定：** **PARTIAL（本機 507 單元測試＋16 項實機 PostgreSQL 三角色 E2E 全數 PASS ／ 雲端 Staging 建置與線上驗收 `BLOCKED / NEEDS USER ACTION`）**

> [!IMPORTANT]
> 本報告嚴格區分「本機實機 PostgreSQL 已通過項目」與「雲端 Staging 待建置驗收項目」，**絕不將本機測試冒充雲端驗收，亦不預先填寫雲端 PASS**。

---

## 一、9.1 程式測試、建置與本機實機 PostgreSQL 16 項 E2E 驗收（2026-12-02 實際執行結果）

| 驗收項目 | 執行指令 / 範圍 | 實際結果 | 判定 |
| :--- | :--- | :--- | :---: |
| **Backend Offline Tests** | `npm --prefix backend run test:offline` | **38 個測試套件、507 項測試全部通過（0 失敗，7.53s）**；含修補後 `admin-practicals-and-session-renewal.test.ts` (`task-1`/`step-task1-a-1` 實機 ID 驗證) | **PASS** |
| **Backend TypeScript Build** | `npm --prefix backend run build` | `tsc` Exit Code `0`（0 型別錯誤） | **PASS** |
| **Frontend Production Build** | `npm --prefix frontend run build` | `tsc && vite build` Exit Code `0`（4.68s，1,682 modules） | **PASS** |
| **Prisma Schema Validate** | `cd backend; npx prisma validate` | `The schema at prisma\schema.prisma is valid` | **PASS** |
| **本機 PG17 沙盒資料筆數核對** | `ctk_core01_db001_scratch` (`127.0.0.1:5433`) | `public_tables=37`, `roles=4`, `questions=605`, `options=2420`, `practical_tasks=5`, `practical_steps=71` | **PASS（本機 PG17）** |
| **編譯版 Express + 實機 PostgreSQL 16 項三角色 E2E** | `node backend/dist/server.js` 實機 HTTP 驗收（註冊原子 Session、Bcrypt `$2a$`、CSRF 403、Profile/Password 變更、登出撤銷、滑動 Session 延長至 7 天、605 題/5 術科/學習時間、STUDENT RBAC 403、教師申請＋管理員核准、公告 CRUD、管理員題庫 CRUD、管理員術科管理、測試帳號全數清理） | **16/16 PASS**，`CLEANUP_VERIFY: questions=605, practicals=5, leftoverTestUsers=0`；並在實測過程中攔截且修復 `admin.schema.ts` 拒絕正式術科 ID（`task-1`/`step-task1-a-1`）之 400 缺陷 | **PASS（本機實機）** |
| **Staging Bootstrapper Syntax** | `PSParser::Tokenize` on `scripts/database/bootstrap-supabase-staging.ps1` | `PS1 Syntax OK`（純 ASCII，消除 Windows PS 5.1 BOM 編碼風險） | **PASS** |
| **RLS SQL 本機 PG17.11 回滾實測** | `supabase_staging_least_privilege_rls.sql` 於 `ctk_core01_db001_scratch` 交易回滾測試 | `rls_enabled_tables=36`, `anon_sel=f`, `auth_sel=f`, `audit_ins=t`, `audit_upd=f`, `audit_del=f`, `visible_questions_under_nobypassrls=605`, `leftover_roles=0` | **PASS（本機沙盒）** |
| **Git Diff Check** | `git diff --check` | Exit Code `0`（0 空白格式錯誤） | **PASS** |

---

## 二、9.2 雲端資料庫驗收（Supabase Staging `code-to-know-staging`）

| 項目 | 狀態 | 說明 |
| :--- | :---: | :--- |
| 獨立 Supabase Staging 專案建立（`code-to-know-staging`，Ref `jgtmtlrckujfkcyoheqy` ≠ `ypibmyfxfhsyfdwxprpi`） | **PASS（已建立並在線）** | 2026-12-02 19:05 實測 `https://jgtmtlrckujfkcyoheqy.supabase.co/rest/v1/` 在線（HTTP 401 Gateway）；Direct Host `db.jgtmtlrckujfkcyoheqy.supabase.co` 為 IPv6-only（IPv4 TCP 5432 不可達），須改用 Dashboard Session Pooler Host（Port 5432）。 |
| Supabase CLI 登入與專案連結（`jgtmtlrckujfkcyoheqy`） | **NEEDS USER ACTION** | 本機未安裝全域 `supabase` CLI 且 `~/.supabase/access-token` 不存在；須使用者本機互動登入與輸入密碼。 |
| TLS `verify-full` + `prod-supabase-ca.crt` 實機連線 | **NOT STARTED (`NEEDS USER ACTION`)** | 待使用者執行 `bootstrap-supabase-staging.ps1 -SchemaOnly` 並回報 `verify:staging:db -- --schema-only` 輸出。 |
| `npx prisma migrate deploy` & `migrate status`（37 表 + Enum） | **NOT STARTED (`NEEDS USER ACTION`)** | 待使用者透過 Session Pooler（Port 5432）執行。 |
| `supabase_staging_least_privilege_rls.sql`（`NOBYPASSRLS` + RLS + `AuditLog` Append-Only + `migration_admin` 表擁有權 + `apply_ctk_staging_rls_policies()`） | **NOT STARTED (`NEEDS USER ACTION`)** | 本機 PG17.11 沙盒已回滾實證；雲端待於 `jgtmtlrckujfkcyoheqy` SQL Editor 執行並由 `verify:staging:db -- --schema-only` 驗證。 |
| Staging Seed 資料筆數（Role / 605 題 / 5 術科題組 / 測試管理員） | **NOT STARTED** | 依 `SUPABASE-STAGING-INIT` TASK 5 規定，本階段不自行匯入正式資料與帳號，待安全驗收完成後再執行。 |
| Production Ref `ypibmyfxfhsyfdwxprpi` 阻擋驗證 | **PASS（程式碼與自動化測試實證）** | `db-config-safety.test.ts` (STG-01/04/06/08)、`bootstrap-supabase-staging.ps1` 與 `verify-supabase-staging-db.ts` 均已實測強制阻斷。 |

---

## 三、9.3 與 9.4 雲端 API 與網站 E2E 驗收（Render Staging）

| 項目 | 狀態 | 驗收工具 / 方式 |
| :--- | :---: | :--- |
| Render Staging API（`code-to-know-staging-api`）部署與 `/api/health` | **NEEDS USER ACTION** | 待使用者於 Render Dashboard 建立 Free Web Service（Branch: `develop`）。 |
| Render Staging Web（`code-to-know-staging-web`）部署 | **NEEDS USER ACTION** | 待使用者於 Render Dashboard 建立 Free Static Site（Branch: `develop`）。 |
| CORS / 註冊 / 登入 / Session / 登出 / CSRF / 教師申請 / 管理員審核（API 10 步） | **PENDING** | 雲端建立後執行 `npm run verify:staging -- --api-url <STAGING_API> --origin <STAGING_WEB>`。 |
| 網站 12 項真機 E2E（首頁、學習者/教育者/管理員全流程、學科/術科、RWD） | **PENDING** | 雲端建立後以 Chrome 一般視窗與手機視口實測並留存證據。 |
| 正式網站 `https://code-to-know-web.onrender.com` 零影響驗證 | **PASS（目前維持不動）** | 未更動 `main` 分支，未異動正式 Static Site 或 Supabase Production。 |

---

## 四、執行完成標準檢核表（依總指令第十一節，誠實勾選）

- [ ] 獨立 Supabase Staging 已建立（`NEEDS USER ACTION`）
- [ ] Migration 成功（`PENDING`）
- [ ] RLS 與最小權限成功（本機 PG17.11 已驗證；雲端 `PENDING`）
- [ ] Seed 成功（本機 Dry-Run 已驗證；雲端 `PENDING`）
- [ ] Staging API 已部署（`NEEDS USER ACTION`）
- [ ] Staging Web 已部署（`NEEDS USER ACTION`）
- [ ] 註冊與登入正常（本機已驗證；雲端 `PENDING`）
- [ ] 學科及術科功能正常（本機已驗證；雲端 `PENDING`）
- [ ] 教育者及管理者功能正常（本機已驗證；雲端 `PENDING`）
- [x] 最後完整離線測試與前後端建置通過（38 套件 507 項測試 PASS、前後端 Build PASS）
- [x] GitHub `develop` 已同步
- [x] 正式網站與 Supabase Production 未受到影響
- [x] 完整交付文件已更新
