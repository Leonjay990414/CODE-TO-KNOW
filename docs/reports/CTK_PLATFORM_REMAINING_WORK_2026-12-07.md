# CODE TO KNOW 全平台功能盤點與未完成項目總報告（2026-12-07）

- **盤點基準分支**：`develop`（基準提交 `a2a9b12`，並納入本次 `CTK-USER-GUIDE-01`）
- **本機驗證資料庫**：PostgreSQL `127.0.0.1:5432/code_to_know`（10 個 Prisma Migration 全部存在於 `backend/prisma/migrations/`）
- **原則聲明**：本報告嚴格區分「本機程式碼／本地資料庫實測通過」與「需遠端環境配置或待補齊功能」，所有未經實地部署驗證項目均誠實標示為 **`PARTIAL`**、**`NOT TESTED`** 或 **`NEEDS USER ACTION`**。

---

## 一、管理後台 15 項子項目與資料庫整合盤點

| # | 子項目 | 本機程式碼／DB 狀態 | 遠端／跨環境與待補缺口 | 狀態判定 |
| :-: | :--- | :--- | :--- | :--- |
| 1 | 平台總覽 (`overview`) | `adminGovernanceService.getDashboardMetrics` 即時聚合 PostgreSQL 真實指標與活動事件 | Staging / Production 尚未驗證同步執行最新 Migration | **PASS**（本機） / **NEEDS USER ACTION**（雲端） |
| 2 | 使用者治理 (`users`) | 搜尋、篩選、啟用／停用並撤銷 `Session`、禁止 `ADMIN` 停用高權限角色或自改權限 | 無缺失 | **PASS** |
| 3 | 學生管理 (`students`) | `GET /api/admin/students/:id/detail` 完整抽屜讀取班級、進度、模擬考、錯題、`UserResourceAnnotation`，寫入 `AuditLog` | 無缺失 | **PASS** |
| 4 | 教師管理 (`teachers`) | 申請審核（`PENDING` / `NEEDS_REVISION` / `RESUBMITTED` / `APPROVED` / `REJECTED`）＋名冊編輯 `PATCH /api/admin/teachers/:id` | **缺口**：教師本人尚無前端／HTTP 自助編輯公開簡介 (`updateProfile`) API；雲端佐證檔上傳見第九節 | **PARTIAL** |
| 5 | 班級管理 (`classes`) | `POST/PATCH /api/admin/classes` 班級 CRUD、轉派教師、成員增減、班級公告與作業指派 | 無缺失 | **PASS** |
| 6 | 題庫管理 (`questions`) | 列表、編修、封存、`QuestionRevision`、JSON 匯入匯出、`17300` 官方題保護鎖 | **缺口**：共用／共同科目 **519 題**尚無 6 段式深度解析 | **PARTIAL** |
| 7 | 教材管理 (`practicals` / `html-materials` / `learning`) | 術科 5 題組設定編輯 + 多檔案 HTML 教材沙盒 (`#html/:slug` + `null`-origin CSP) | 雲端 Staging Storage 上傳見第四節說明 | **PASS**（本機） |
| 8 | 公告管理 (`announcements`) | 建立、編輯、封存、置頂、班級分眾與排程時間 `scheduledAt` | 無缺失 | **PASS** |
| 9 | Email 通知管理 (`email`) | 固定官方寄件信箱 `codetoknow.notification@gmail.com`、模板及 `EmailDeliveryLog` 稽核檢視，不暴露 Secret | 本機處於 `UNCONFIGURED`，雲端 GAS 實測待完成（見第二節） | **PARTIAL** / **NEEDS USER ACTION** |
| 10 | 遊戲設定 (`game-configs`) | 徹底移除 `localStorage` 原型，改為 PostgreSQL `GameConfigSetting` / `GamePlaySession` 持久化 | 需確認遊戲得分仍維持「練習指標」定義，勿混同官方評分 | **PASS** |
| 11 | 角色與權限 (`roles` / `security`) | 五角色 (`STUDENT` / `TEACHER` / `ADMIN` / `PLATFORM_ADMIN` / `SYSTEM_OPERATOR`) 邊界隔離與提權攔截 `AuditLog` | 無缺失 | **PASS** |
| 12 | 稽核紀錄 (`audit-logs`) | 操作檢視、資安事件與權限異動即時寫入 `AuditLog` | 無缺失 | **PASS** |
| 13 | 系統監控與維運 (`system`) | `apmMetricsMiddleware` 即時統計請求數、P50/P95 延遲、錯誤率與 HTTP 429 計數；檢視 DB 連線與大小 | 本機未綁定 Render ENV，僅顯示未綁定誠實提示 | **PARTIAL**（雲端監控 API 待設定） |
| 14 | 資料庫治理 (`database`) | 62 張 Prisma Model 納入 `PRISMA_MODEL_OWNERSHIP_INVENTORY` 一致性檢查；支援 `BackupRecord` 元資料快照檢視 | `BackupRecord` 為元資料與校驗紀錄，不含一鍵下載完整邏輯 SQL 匯出檔案功能 | **PARTIAL** |
| 15 | 備份與部署紀錄 (`BackupRecord` / `DeploymentLog`) | 資料表與管理 API 已實作並於 `20261207194500` Migration 落地 | 尚無自動化 Staging/Prod CI/CD Webhook 自動寫入與遠端執行驗證 | **PARTIAL** / **NEEDS USER ACTION** |

---

## 二、CTK-EMAIL-01 與 Google Apps Script (GAS) 十項逐點實態檢核

依據 `gas/` 追蹤檔案與 `CTK_EMAIL_01_FINAL_DEPLOYMENT_REPORT_2026-12-06.md`、`CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md`、`CTK_EMAIL_01_GAS_IMPORT_PACKAGE.md` 紀錄：

| # | 檢核項目 | 目前實態 | 狀態判定 |
| :-: | :--- | :--- | :--- |
| 1 | `gas/` 檔案完整性 (`appsscript.json` / `Main.gs` / `Security.gs` / `Templates.gs` / `Mailer.gs` / `README_GAS_DEPLOYMENT.md`) | 6 份檔案完整存在於 `develop` 工作區，fail-closed 環境檢查與寄件規格齊全 | **PASS** |
| 2 | SHA-256 部署封包校驗與匯入指引 | 指南與檢核文件已完備，可供人工匯入 GAS 編輯器 | **PASS** |
| 3 | 指定官方寄件信箱鎖定 | 後端與 GAS 統一鎖定 `codetoknow.notification@gmail.com` | **PASS** |
| 4 | Google Apps Script 專案建立與程式貼入 | 需由帳號擁有者於雲端 Google Apps Script 後台手動貼入 | **NEEDS USER ACTION** |
| 5 | GAS Script Properties 機密設定（HMAC Secret、Allowlist 等） | 尚未於雲端 GAS 專案完成手動確認 | **NEEDS USER ACTION** |
| 6 | GAS OAuth 同意畫面與授權核准 | 需以指定 Google 帳號登入執行授權視窗 | **NEEDS USER ACTION** |
| 7 | GAS Web App 部署與執行網址取得（`/exec`） | 尚未在本機或報告中獲得有效正式部署回傳認證 | **NEEDS USER ACTION** |
| 8 | Render Staging 後端環境變數 (`GAS_WEBHOOK_URL` / `GAS_HMAC_SECRET` 等) | 尚未完成遠端 ENV 寫入與確認 | **NEEDS USER ACTION** |
| 9 | 雲端連線實測 (`--probe-gas`) | 受上述遠端部署條件前置限制，尚未執行現場連通探測 | **NOT TESTED / NEEDS USER ACTION** |
| 10 | 白名單測試帳號真實寄信與 `EmailDeliveryLog` `SENT` 驗證 | 本機呈 `UNCONFIGURED` 模式；雲端實寄與收信檢查待執行 | **NOT TESTED / NEEDS USER ACTION** |

---

## 三、AI 教練與程式查核能力實態揭露

- **AI 教練 (`#ai-coach` / `/api/ai/*`)**：
  - 目前運行於 **`OFFLINE_RULES` 確定性規則引導模式**（`provider: 'NONE'`, `llmConnected: false`），具備安全防作弊過濾 (`aiSafetyFilter`)、靜態程式規則提示 (`codeLintRuleEngine`) 與 PostgreSQL 對話持久化 (`AIChatSession` / `AIChatMessage`)。
  - **未完成項目**：尚未串接外部大型語言模型 API Key（例如 Gemini / OpenAI），開放式語意理解受規則集邊界限制。
- **程式查核 (`#code-editor` / `PracticalSandboxPage`)**：
  - 已完成多頁與單頁 HTML/CSS/JS 安全隔離預覽（`iframe sandbox="allow-scripts"` + CSP `connect-src 'none'`）與 35 項 `DOMParser` 靜態結構檢查，並支援人工複核狀態切換（`manualReviewStatus`）。
  - **未完成項目**：後端自動化無頭瀏覽器（Playwright）多頁面實際渲染截圖與互動點擊評分引擎尚未建置；子頁互動與排版外觀目前仍需人工對照檢查。

---

## 四、其餘平台主要未完成項目與跨環境差距清單

1. **`CTK-UI-PDF-ANNOTATION-01` 雲端環境同步**：
   - 本機開發、Migration `20261207000000_add_digital_resource_annotations_and_checklists` 與連續滾輪 PDF／筆記功能均已完成；**Staging / Production 資料庫尚未同步套用最近三次 Migration（含 `20261207000000`、`20261207100000`、`20261207194500`）**（`NEEDS USER ACTION`）。
2. **學科 519 題共用／共同科目深度教學解析**：
   - `frontend/src/data/officialTheoryQuestionBank.json` 之 **605 題**專業學科已全數具備 `backend/data/official-theory-explanations.json` 之 6 段式深度解析。
   - `frontend/src/data/commonTheoryQuestionBank.json` 之 **519 題**（`90006–90009`、`90011`）尚未建置 6 段式深度教學解析（目前僅提供題目、正確解答與 PDF 頁碼來源）（`PARTIAL` / 待後續題庫擴充專案製作）。
3. **術科五大題組 (`104301–104305`) 官方資產雲端儲存**：
   - 本機 `frontend/public/practical/104301..104305` 與 `173003B13/17300網頁設計丙級檢定用檔案-(應檢人參考用)` 已完整整合並可於本機取用。
   - 若需上傳全部官方大檔（含 `173003B13.7z` 約 86.87 MB）至 Supabase Storage，**Supabase Free Plan 單檔 50 MiB 上限會阻擋原始 `.7z` 壓縮包直傳**，需採分拆子壓縮檔或使用專屬靜態託管路徑，此雲端上傳動作尚未完成（`NEEDS USER ACTION`）。
4. **教師佐證文件私有 Storage 與個人資料自助編輯 API**：
   - 後端 `teacher.routes.ts` 已支援上傳與檢視教師審核佐證文件（上限 5 MB），本機已運作；但雲端 Staging 私有 Bucket（`teacher-verification-docs`）對應 SQL／Service Key 權限開通仍屬雲端前置作業（`NEEDS USER ACTION`）。
   - 目前 `teacher.routes.ts` 僅有教師申請／補件／傳檔路由，**尚未提供認證教師本人自行編輯個人教學簡介之自助 HTTP API**（僅管理員可透過 `/api/admin/teachers/:id` 修改）（`PARTIAL`）。
5. **Render Staging 前後端同步與 Production API 建立**：
   - 依 `CTK_STAGING_DEPLOYMENT_2026-12-06.md` 與 `CTK_PRODUCTION_API_PREFLIGHT_AND_RUNBOOK_2026-12-06.md` 紀錄：Staging API 版本較 Staging Web 與最新 `develop` 舊（需觸發手動重新部署與補跑新 Migration），且 **Production 後端服務（`code-to-know-api`）尚未建立**（`NEEDS USER ACTION`）。
6. **高優先安全與營運補強提醒**：
   - 本次依指示保留未提交之資料庫維運腳本 `scripts/database/backup-supabase-staging.ps1`、`scripts/database/rollout-supabase-staging.ps1` 與稽核筆記 `docs/reports/CTK_AI_01_AUDIT_2026-12-05.md`，上線 Staging／Production 前需由擁有權限人員統一審校執行。
