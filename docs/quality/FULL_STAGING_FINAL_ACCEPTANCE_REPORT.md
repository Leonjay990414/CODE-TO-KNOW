# CODE TO KNOW｜Staging 上線最終驗收報告
## FULL STAGING FINAL ACCEPTANCE REPORT

**WAVE：** `FULL WEBSITE COMPLETION`
**BATCH：** `STAGING DATABASE + BACKEND + FRONTEND + DEPLOYMENT`
**TASK：** `FULL-STAGING-IMPLEMENTATION-AND-FINAL-ACCEPTANCE`
**驗收日期：** 2026-12-01
**最終驗收判定：** **LOCAL PRE-FLIGHT PASS / CLOUD STAGING ACCEPTANCE PENDING (`NEEDS USER ACTION`)**

> [!IMPORTANT]
> 本報告嚴格區分「本機已實測通過項目」與「雲端待建置驗收項目」，**絕不將本機測試冒充雲端驗收，亦不預先填寫 PASS**。

---

## 一、9.1 程式測試與建置驗收（本機實際執行結果）

| 驗收項目 | 執行指令 | 實際結果 | 判定 |
| :--- | :--- | :--- | :---: |
| **Backend Offline Tests** | `npm --prefix backend run test:offline` | **38 個測試套件、507 項測試全部通過（0 失敗，4.59s）**；含 `db-config-safety.test.ts` (91/91)、`database-ssl-config.test.ts` (10/10)、`announcements-api.test.ts` (5/5)、`admin-questions-api.test.ts` (6/6)、`admin-practicals-and-session-renewal.test.ts` (4/4) | **PASS** |
| **Backend TypeScript Build** | `npm --prefix backend run build` | `tsc` Exit Code `0`（0 型別錯誤） | **PASS** |
| **Frontend Production Build** | `npm --prefix frontend run build` | `tsc && vite build` Exit Code `0`（2.72s，1,682 modules） | **PASS** |
| **Prisma Schema Validate** | `cd backend; npx prisma validate` | `The schema at prisma\schema.prisma is valid` | **PASS** |
| **Staging Bootstrapper Syntax** | `PSParser::Tokenize` on `scripts/database/bootstrap-supabase-staging.ps1` | `PS1 Syntax OK`（0 語法錯誤） | **PASS** |
| **Seed Dry-Run（學科 & 術科）** | `seed-theory-questions.ts --dry-run` & `seed-practical-tasks.ts` | 605 題 / 2,420 選項、5 術科題組 / 71 步驟全數通過，0 寫入 | **PASS** |
| **RLS SQL 本機 PG17.11 回滾實測** | `supabase_staging_least_privilege_rls.sql` 於 `ctk_core01_db001_scratch` 交易回滾測試 | `rls_enabled_tables=36`, `anon_sel=f`, `auth_sel=f`, `audit_ins=t`, `audit_upd=f`, `audit_del=f`, `visible_questions_under_nobypassrls=605`, `leftover_roles=0` | **PASS（本機沙盒）** |
| **Git Diff Check** | `git diff --check` | Exit Code `0`（0 空白格式錯誤） | **PASS** |

---

## 二、9.2 雲端資料庫驗收（Supabase Staging `code-to-know-staging`）

| 項目 | 狀態 | 說明 |
| :--- | :---: | :--- |
| 獨立 Supabase Staging 專案建立（Project Ref ≠ `ypibmyfxfhsyfdwxprpi`） | **NEEDS USER ACTION** | AI 代理無使用者 Supabase Dashboard 帳號授權，須由使用者於 Dashboard 建立 Free 專案。 |
| TLS `verify-full` + `prod-supabase-ca.crt` 實機連線 | **PENDING** | 待 `code-to-know-staging` 建立後透過 `npm run verify:staging:db` 實測。 |
| `npx prisma migrate deploy`（37 表 + Enum） | **PENDING** | 待使用者於本機安全終端機執行。 |
| `supabase_staging_least_privilege_rls.sql`（`NOBYPASSRLS` + RLS + `AuditLog` Append-Only） | **PENDING** | 待於 `code-to-know-staging` SQL Editor 執行並由 `verify:staging:db` 驗證。 |
| Staging Seed 資料筆數（Role / 605 題 / 5 術科題組 / 測試管理員） | **PENDING** | 待使用者執行 Seed 後由 `verify:staging:db` 驗證。 |
| Production Ref `ypibmyfxfhsyfdwxprpi` 阻擋驗證 | **PASS（程式碼與自動化測試實證）** | `db-config-safety.test.ts` (STG-01/04/06/08) 與 `verify-supabase-staging-db.ts` 均已實測強制阻斷。 |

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
