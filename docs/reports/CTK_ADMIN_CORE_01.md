# CTK-ADMIN-CORE-01｜CODE TO KNOW 全平台管理後台與資料庫整合啟用報告

- **專案名稱**：碼上學 CODE TO KNOW
- **作業分支**：`develop`（嚴格不動用 `main` 分支及 Production 正式環境）
- **本地資料庫**：PostgreSQL `127.0.0.1:5432/code_to_know`（共 10 個 Prisma Migration 全部已套用）
- **報告產出時間**：2026-12-07

---

## 一、總覽與實測結論摘要

本次 `CTK-ADMIN-CORE-01` 已將既有 `AdminDashboardPage`、模組化管理面板、Express REST API、Prisma ORM、PostgreSQL 資料表與多角色 RBAC 整合為可完整運作的全平台中央管理後台，並補齊原先缺少的 HTML 多檔案沙盒教材管理、資料庫持久化的遊戲設定管理、行政班級完整 CRUD、學生全方位學習詳情抽屜、教師名冊管理與真實 API APM 延遲監控。

---

## 二、模組完成與驗證狀態清單 (A–M)

| 模組 | 名稱 | 核心實作重點 | 驗證狀態 |
| :--- | :--- | :--- | :--- |
| **A** | 平台總覽 (Overview) | `adminGovernanceService.getDashboardMetrics` 即時聚合 PostgreSQL 真實指標（學生/教師/管理員數、待審教師申請、今日學習活動、7/30 日真實事件圖表） | **PASS** |
| **B** | 使用者治理 (Users) | 關鍵字搜尋、角色/狀態篩選、詳情彈窗、啟用/停用並自動吊銷失效 `Session`、嚴格防止 `ADMIN` 停用 `PLATFORM_ADMIN`/`SYSTEM_OPERATOR` 或自我升降權 | **PASS** |
| **C** | 學生管理 (Students) | 學生列表 + `GET /api/admin/students/:id/detail` 全方位學習抽屜（班級、單元進度、術科 5 大題組、模擬考、錯題、書籤、`UserResourceAnnotation` 筆記與高亮），檢視時寫入 `AuditLog` | **PASS** |
| **D** | 教師管理 (Teachers) | 教師資格申請審核 (`PENDING` / `NEEDS_REVISION` / `RESUBMITTED` / `APPROVED` / `REJECTED`) + 認證教師清冊 `GET /api/admin/teachers` 與檔案編輯 `PATCH /api/admin/teachers/:id` | **PASS** |
| **E** | 班級管理 (Classes) | 完整補齊管理員建立班級 (`POST /api/admin/classes`)、編輯狀態/轉派教師 (`PATCH /api/admin/classes/:id`)、成員新增/移除、班級公告及指派作業（含資料庫 `ClassAssignment_target_xor_check` 安全解析） | **PASS** |
| **F** | 學科題庫管理 (Questions) | 清單、建立、編輯、軟封存 (`DEPRECATED`)、`QuestionRevision` 版本歷史、JSON 批次匯入 (`POST /import`) 與匯出 (`GET /export`)，並實作 `17300` 官方原題核心題幹/答案保護鎖 (`OFFICIAL_SOURCE_PROTECTED`) | **PASS** |
| **G** | 術科教材管理 (Practicals) | 五大題組與步驟編輯 (`GET/PATCH /api/admin/practicals/*`)、`AdminManagedResource` 教材主控與音訊配對審查 | **PASS** |
| **H** | HTML 檔案管理與獨立連結 | 新增 `HtmlMaterial` / `HtmlMaterialFile` / `HtmlMaterialRevision`，保留多檔案相對路徑與目錄結構（`css/`、`js/`、圖檔）、防路徑穿越 (`..`/反斜線/副檔名檢查)、獨立站內路由 `#html/:slug` 及 `Content-Security-Policy: sandbox allow-scripts allow-forms allow-modals allow-popups`（不含 `allow-same-origin` 之 `null`-origin 隔離執行） | **PASS** |
| **I** | 公告管理 (Announcements) | 支援建立、編輯 (`PATCH`)、發布/封存切換、置頂、對象分類與排程發布時間 (`scheduledAt`) | **PASS** |
| **J** | Email 通知治理 (Email) | 固定官方寄件信箱 `codetoknow.notification@gmail.com`、模板檢查、佇列與投遞失敗日誌檢查；HMAC Secret 與敏感 URL 嚴格不對前端暴露 | **PASS** (本機 GAS 處於 `UNCONFIGURED` 模式，Staging GAS 實測見下節說明) |
| **K** | 教育遊戲設定 (Game Settings) | 徹底移除 `localStorage` 原型寫入，全面改接 PostgreSQL `GameConfigSetting` 與 `GamePlaySession` (`GET/PATCH /api/admin/game-configs`、`POST /reset` 與 `/api/announcements/game-configs`) | **PASS** |
| **L** | 稽核與 RBAC 治理 (Audit & RBAC) | 前後端對齊五角色權限邊界：`ADMIN` 與 `PLATFORM_ADMIN` 嚴格區隔、`SYSTEM_OPERATOR` 僅限維運監控端點且禁止存取學員/題庫/PII；新增 `RBAC_PRIVILEGE_ESCALATION_BLOCKED` 資安事件追蹤 | **PASS** |
| **M** | 系統維運與監控 (System Ops) | 新增 `apmMetricsMiddleware` 即時統計 15 分鐘請求量、P50/P95 延遲、錯誤率與 HTTP 429 計數；顯示 PostgreSQL 容量與連線數；新增 `BackupRecord` 元資料快照校驗與 `DeploymentLog` 部署登記 | **PASS** (本機環境下 Render ENV 未綁定，於頁面誠實顯示本機未綁定提示) |

---

## 三、資料庫 Schema 擴充 (Prisma Migration)

新增 Migration：`backend/prisma/migrations/20261207194500_add_ctk_admin_core_01_tables/migration.sql`
- 擴充 `Announcement`：`scheduledAt`、`classId`（支援班級專屬公告）。
- 擴充 `Question`：`imageUrl`、`sourceOrigin`、`reviewStatus`、`version`，並新增 `QuestionRevision`。
- 新增 `HtmlMaterial`、`HtmlMaterialFile`、`HtmlMaterialRevision`。
- 新增 `GameConfigSetting`、`GamePlaySession`。
- 新增 `BackupRecord`、`DeploymentLog`。
- 全數 62 張 Prisma 模型已同步登錄於 `backend/src/utils/ownership.ts` (`PRISMA_MODEL_OWNERSHIP_INVENTORY`)，並通過 IDOR 盤點一致性測試。

---

## 四、實際執行之建置、測試與瀏覽器實測紀錄

All checks below ran after the final code edit:

1. **後端 TypeScript 編譯 (`npm --prefix backend run build`)**：**PASS**（退出碼 0，無型別錯誤）。
2. **前端 TypeScript 與 Vite 正式建置 (`npm --prefix frontend run build`)**：**PASS**（退出碼 0，1,716 modules 完整建置）。
3. **後端離線自動化測試 (`npm --prefix backend run test:offline`)**：**PASS**（54 個測試檔共 **618 個測試案例全部通過**，0 失敗，0 略過），包含新增之 `backend/tests/ctk-admin-core-01.test.ts` 針對：
   - 5 種角色 (`STUDENT`, `TEACHER`, `ADMIN`, `PLATFORM_ADMIN`, `SYSTEM_OPERATOR`) 權限隔離與提權攔截測試。
   - `17300` 官方試題保護測試。
   - HTML 套件路徑穿越攔截與 `null`-origin CSP Sandbox Header（禁止 `allow-same-origin`）及 `AUTHENTICATED` 權限門檻測試。
   - `GameConfigSetting` 持久化與 `APM` 遙測欄位輸出測試。
4. **本機 PostgreSQL + 無頭 Chrome CDP 端對端實測 (`verify_admin_core_01.ts`)**：**PASS**
   - 實測管理總覽 KPI、`HTML 教材與獨立連結` 清單與 `#html/e2e-sandbox-lesson` 獨立沙盒頁：於瀏覽器實測 `iframe` 嘗試讀取 `document.cookie` 直接遭瀏覽器阻擋 (`Blocked: Failed to read the 'cookie' property from 'Document': The document is sandboxed and lacks the 'allow-same-origin' flag`)。
   - 實測遊戲設定於頁面重新整理 (`Page.reload`) 後確實自 PostgreSQL 讀回更新數值 (`25` 秒)。
   - 實測系統健康監控頁即時顯示 APM 延遲指標、端點耗時統計及資料庫快照紀錄。
   - 手機裝置寬度 (`390x844`) 檢視管理後台水平捲動溢出為 `0px`，且頁面零未捕獲 JavaScript 例外 (`pageErrors: []`)。

---

## 五、環境與尚未於遠端環境執行之項目

- **Staging / Production 雲端部署驗證**：**NOT TESTED / NEEDS USER ACTION** — 本次依照安全規範僅於 `develop` 分支與本機 PostgreSQL (`127.0.0.1:5432/code_to_know`) 執行開發、Migration 與實測，未操作 Production 分支或遠端資料庫。若後續於 Render Staging 啟用新表，需透過授權流程於 Staging 執行新增之 Migration `20261207194500_add_ctk_admin_core_01_tables` 與驗證 Render Staging 環境變數（Render API Token / GAS Webhook / Supabase Storage Service Key）。
- **既有未納入本次修改之工作區檔案**：依指示完整保留 `scripts/database/backup-supabase-staging.ps1`、`scripts/database/rollout-supabase-staging.ps1`、`新增 文字文件.txt` 與 `docs/reports/CTK_AI_01_AUDIT_2026-12-05.md`，未覆蓋或納入提交。
