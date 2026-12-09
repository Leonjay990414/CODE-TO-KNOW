# CTK-HISTORICAL-OPEN-ITEMS-01｜CODE TO KNOW 歷史需求、未回答問題與現況實測追蹤總表

- **稽核日期**：2026-12-09
- **工作分支／基準**：`develop`（目前 Commit：`d238ecf`；遠端 `origin/main` 維持 `857ebc8`）
- **狀態定義（嚴格遵循七種標記）**：
  - `COMPLETED`：已完成且有真實測試或實機證據
  - `IMPLEMENTED_NOT_VERIFIED`：程式碼或資料已實作，但尚未完成對應環境或端到端驗證
  - `NOT_IMPLEMENTED`：尚未實作或僅為規劃／預留介面
  - `NEEDS_USER_ANSWER`：需要使用者明確補充資訊或架構決策
  - `NEEDS_USER_ACTION`：需要使用者登入外部平台／授權／執行手動設定
  - `BLOCKED`：受前置條件或外部服務失效阻擋而無法推進
  - `UNKNOWN`：無法取得歷史紀錄、日誌或雲端環境存取權以確認現況

---

## 一、歷史對話與開發紀錄可讀取範圍聲明

| 資料來源 | 可存取範圍 | 備註說明 |
|---|---|---|
| **Antigravity 主對話紀錄** (`90b2423b-3b28-43de-84ef-17da29ebc1c1`) | `2026-11-01` ～ `2026-12-09`，共 **47,838 行 / 670 筆明確 `USER_INPUT` 指令** | **完整可讀**；經掃描無未處理短句插問（`SHORT_PROMPTS < 500 chars = 0`） |
| **歷史對話 `b957bebc` / `8b3450cc`** | `2026-10-27`（12 筆＋3 筆 `USER_INPUT`） | 可讀，但屬早期獨立 **CodeSolv** 專案（依 `AGENTS.md` 第 1 條嚴禁混入 CODE TO KNOW） |
| **歷史對話 `148feb19`** | `2026-11-29`（2 筆 `USER_INPUT`） | 可讀，為獨立菜單圖片／HTML 串接實作紀錄 |
| **任務登記簿與開發報告** | `docs/master/CTK_CORE_01_TASK_REGISTER.md`（879 行）及 `docs/reports/` 共 **54 份歷史報告** | 完整可讀（截至 `CTK-SKILLS-GSAP-01-FINAL-REPORT.md`） |
| **雲端平台控制台與外部紀錄** | Render Dashboard / Logs、Supabase Cloud SQL Console (`ypibmyfxfhsyfdwxprpi` / `jgtmtlrckujfkcyoheqy`)、GAS Google Account 後台、Astrocade OAuth 帳號與 GitHub Web Issues/PR UI | **`UNKNOWN`（無登入憑證或外部網路管理權限）**，依規定誠實標示不臆測 |

---

## 二、歷史需求與未回答問題追蹤表（Stage 1 總表）

| 編號 | 原始需求或問題 | 提出時間 | 當時 AI 回覆 | 是否有使用者待答 | 現在實際狀態 | 證據 | 後續處理 |
|---|---|---|---|---|---|---|---|
| **H-01** | GitHub 大型教材檔超限與 LFS／排除方案（`173003B13.7z` ~86.87MB、PDF/MP3 ~738MB） | 2026-11-05 / 2026-12-07 | 排除超過限制大檔於 `.gitignore` 並建議改走外部 Storage／串流 | **是**（Free Plan 50 MiB 上限分拆或外鏈方案待拍板） | **`NEEDS_USER_ACTION`** | `asset-sha256-audit.mjs`：Git 追蹤檔已全部 <5MB；根目錄 15 檔（738.37MB）留本機並經本地 `/api/resources` 串流，雲端 Bucket 未上傳 | 列入 `CTK-USER-DECISIONS-01.md` 由使用者決定正式媒體託管方案 |
| **H-02** | Antigravity MCP 與 **Astrocode MCP** 未載入問題（過去紀錄 19 組 MCP） | 歷史環境設定 | 記錄無 Astrocode，保留既有 MCP | **是**（需使用者完成 Astrocade OAuth 登入授權） | **`NEEDS_USER_ACTION`** | 實查 `c:\Users\user\.gemini\config\mcp_config.json` 含 14 筆 `ENABLED`（含 `astrocade`）；Runtime 實載 **18 組 MCP**；探測 `POST https://mcp.astrocade.com/mcp` 回傳 **`401 Unauthorized`**（`WWW-Authenticate: Bearer ... scope="creator"`） | 保留所有既有 MCP 設定不動；指引使用者於 IDE/Plugin 完成 Astrocade OAuth 授權並重載 IDE |
| **H-03** | 全環境 Skills 數量與紀錄差異（7 項 / 75 項 / 16 鎖定 / 174 項） | 2026-11-01 ~ 2026-12-09 | 各期分別記錄 7 項專案預設、`.agents/skills` 75→76 與 16 筆鎖定 | 否（可從檔案查明） | **`COMPLETED`** | 實盤 7 目錄 **174 筆項目（140 不重複）**；`.agents/skills/` 現為 **76 筆**（`skills-lock.json` v2 鎖定 **16 筆**） | 納入第三階段完整盤點並說明差異原因 |
| **H-04** | Staging API 逾時與線上渲染 `503 SERVICE WAKING UP` 誤落入 HTML 預覽 | 2026-12-08 (`CTK-STAGING-INCIDENT-01`) | 修正程式碼防呆與逾時提示並提交 `6d8057e`，但 Staging API 線上仍逾時 | **是**（需登入 Render 查看啟動 Logs） | **`BLOCKED`** | 本機 HTML 預覽與 `646` 離線測試全過；但 live 探測 `https://code-to-know-staging-api.onrender.com/api/health` 超過 15 秒仍 **`AbortError` Timeout** | 列為 **P0** 雲端阻礙，須先於 Render 排除後方能執行 Stage 9 部署 |
| **H-05** | Production 後端 API 服務 `code-to-know-api` 與正式資料庫（`ypibmyfxfhsyfdwxprpi`）部署 | 2026-12-06 ~ 2026-12-09 | 建立 Preflight Runbook 與 Migration（共 14 支），停在門檻未上線 | **是**（需 Render/Supabase 授權與 DB 備份） | **`NEEDS_USER_ACTION`** | `code-to-know-web.onrender.com` 回應 200（2026-11-29 舊 `main` `857ebc8`）；`code-to-know-api.onrender.com` 先前實測 `404`；本機無正式 DB 憑證 | 嚴禁未過 Staging 即合併 `main`；待第 8 階段全過後由使用者協助雲端步驟 |
| **H-06** | Google Apps Script Email 系統部署與 `codetoknow.notification@gmail.com` 實寄驗證 | 2026-12-05 ~ 2026-12-09 | 本機 5+1 檔、HMAC/Fail-Closed 與 VM 測試完成，待雲端貼碼授權 | **是**（需以官方帳號登入 GAS 部署並填 Render ENV） | **`NEEDS_USER_ACTION`** | `gas/` 6 檔完整且後端 `ctk-email-01-*` 測試通過；本機缺 `GAS_WEBHOOK_URL`／`GAS_HMAC_SECRET`，`--probe-gas` 回報需人工操作 | 依 `CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md` 等待使用者雲端部署並實測 `SENT` |
| **H-07** | 網站對外聯絡信箱與 GAS 系統寄件帳號混用修正 | 2026-12-07 / 2026-12-09 | 曾統一改為 `gmail` 後又依 `CTK-WEB-QUALITY-AUDIT-01` 分離為 `contact@codetoknow.edu` | 否 | **`COMPLETED`** | `d238ecf` 已修正 `Footer.tsx`、`UserGuidePage.tsx`、`LegalNoticePage.tsx`、`marketingUtils.ts` 清楚區隔兩者 | 維持並於本輪複檢相關前端測試 |
| **H-08** | 教師核准後權限即時生效與 `TeacherProfile` 寫入及自助編輯 | 2026-12-07 / 2026-12-08 | 於交易中同步建立 `TEACHER` 角色與 `TeacherProfile`，並新增 `/api/teachers/profile` | 否 | **`COMPLETED`** | `admin.service.ts` L351 寫入 `TeacherProfile`；`teacher.routes.ts` L74–86 提供 `GET/PATCH /profile`；PG16 `TeacherProfile=3` | 於 E2E 再覆檢教師個人檔案編輯 |
| **H-09** | **三端分離：教師後台 vs 一般管理後台 vs 系統營運管理後台（`SystemOpsDashboardPage`）** | 歷史架構設計 + `P1-02` | `App.tsx` 有 `case 'system-ops'` 且存在 `SystemOpsDashboardPage.tsx`，但後續在 `NavigationContext.tsx` 被併回 `#admin/system`（L304） | 否（規範已明確要求不可混為一談） | **`IMPLEMENTED_NOT_VERIFIED`**（目前路由被導回 `AdminDashboardPage` 且允許一般 `ADMIN`） | `App.tsx` L579–593 導向 `<AdminDashboardPage initialSection="system" />` 而非 `SystemOpsDashboardPage.tsx`；`p1-repair-verification.test.tsx` L310 實測 Fail | **列為第二階段 P1 立即修復項**：恢復 `#ops`/`#system-ops` 專屬於 `SYSTEM_OPERATOR`/`PLATFORM_ADMIN` 獨立營運介面，並補齊監控/備份/部署紀錄 |
| **H-10** | 專業科 605 題與 `15 題 NEEDS_REVIEW`＋共同科 519 題與 `8 題 NEEDS_REVIEW` 解析 | 2026-12-07 / 2026-12-08 | 605 題與 519 題皆已完成獨立結構化解析檔並保留原題缺圖／勘誤標記 | 否（若要升為 `VERIFIED` 則需原題圖片切片） | **`COMPLETED`**（缺原圖題待人工補圖） | PG16 `Question=605`（`590 VERIFIED` + `15 NEEDS_REVIEW`）；`commonTheoryExplanations.json=519`（`511 VERIFIED` + `8 NEEDS_REVIEW`） | 維持誠實標記，不杜撰官方解釋；日後可由教師後台上傳切片圖後審核升格 |
| **H-11** | AI Coach 真實 LLM 串接與孤立安全模組（`aiSafetyFilter.ts`） | 2026-12-05 (`CTK_AI_01_AUDIT`) | 目前誠實運行於 `OFFLINE_RULES` 規則引擎；`AIChatSession`/`AIChatMessage` 尚未建 API | **是**（LLM 供應商、預算與是否維持離線模式待決定） | **`NOT_IMPLEMENTED`**（LLM API） / **`COMPLETED`**（誠實展示與規則定位） | `AICoachPage.tsx` 不連接真實 LLM；`PG16` `AIChatSession=0, AIChatMessage=0`；前端明確標示離線規則引擎 | **第二階段可先將孤立模組 `aiSafetyFilter.ts` 安全接線或釐清標示**；LLM 選型列入 `CTK-USER-DECISIONS-01.md` |
| **H-12** | PDF 閱讀、批註、雙向定位、`NEEDS_OCR` 真實 OCR 引擎與 MP3 音訊配對 | 2026-12-08 (`CTK-PDF-AUDIO-01`) | 統一 `PdfViewerPanel`、TextLayer 自動比對＋教師手動框選、3 模式下載、`206` 音訊串流 | 否（掃描 OCR 須釐清誠實邊界） | **`COMPLETED`**（TextLayer / 框選 / 批註 / 音訊）／ **`NOT_IMPLEMENTED`**（影像 OCR 引擎） | PG16 `PdfResource=21`, `PdfQuestionLink=1121`, `ResourceAudioPairing=0`（音訊由 Manifest 配對）；無 Tesseract 引擎，掃描檔採 `NEEDS_OCR` 誠實提示＋手動定位 | 確保任何文件與 UI 不宣稱已具備自動化影像 OCR 解析 |
| **H-13** | 教師佐證文件私有 Storage 與 Signed URL | 2026-12-06 ~ 2026-12-08 | 本機私有目錄與下載驗證已實作；雲端 Supabase Bucket `teacher-verification-docs` SQL 就緒 | **是**（雲端 Supabase RLS 與金鑰待設定） | **`COMPLETED`**（本機） / **`NEEDS_USER_ACTION`**（雲端） | `teacher.routes.ts` L60–72、PG16 `TeacherVerificationDocument=0` | 本機可實測，雲端待 Staging 部署流程設定 |
| **H-14** | 維護模式開關（`maintenance_notice`）、`DeploymentLog` 與 `BackupRecord` 真實資料表 | 2026-12-06 ~ 2026-12-08 | API 與 DB 已建置（`BackupRecord=10`, `DeploymentLog=0`） | 否 | **`IMPLEMENTED_NOT_VERIFIED`**（`SystemSetting=0`，缺公開維護公告讀取渲染確認） | `admin-governance.service.ts` L1197–1265 支援 `maintenance_notice` (`isPublic: true`)，但前台 `AnnouncementBanner` 僅查 `Announcement` 未查公開 `maintenance_notice` | **列入第二階段檢查／補強** |
| **H-15** | `新增 文字文件.txt` 與歷史 Git 密鑰痕跡清理 | 2026-12-08 ~ 2026-12-09 | `.gitignore` 已排除但檔案仍在追蹤中（`M 新增 文字文件.txt`） | **是**（需使用者抽離內容並決定移除追蹤或改寫歷史） | **`NEEDS_USER_ACTION`** | `git status --short` 顯示該檔仍為 `M`，依安全規則絕不擅自刪除或覆蓋 | 提醒使用者自行處理並確保不隨任何提交上傳 |
| **H-16** | 前端 `frontend/tests/` 測試與防禦性錯誤（`NavigationContext.tsx` SSR window 崩潰、`api.ts` headers null、`NotificationCenterModal` 34px 關閉鈕） | 歷史遺留 | `frontend/package.json` 缺 `test` script 致多支前期測試未常態回歸 | 否 | **`IMPLEMENTED_NOT_VERIFIED` / 部分 `FAIL`** | 實跑 `vitest --root frontend tests` 檢出 15 檔失敗，含 3 處實質程式缺陷（Node window 未守衛、`response.headers?.get`、34px 觸控尺寸）與過時斷言 | **列入第二階段 P0/P1/P2 立即修復並重跑測試** |
| **H-17** | 獨立隔離測試庫（PG17 port `5434`）與 `npm --prefix backend run test:db` | 2026-11-25 ~ 2026-12-09 | 測試保護設計要求明確 `TEST_DATABASE_URL` 連 `5434/code_to_know_test` | **是**（目前本機 PG17 容器位於 `5433`） | **`BLOCKED`** | `npm --prefix backend run test:db` 依設計拒絕誤連開發庫 | 維持安全阻斷不放寬；改以 PG16 實庫 E2E + Offline 646 項驗證，或待另開 5434 容器後執行 |
| **H-18** | 未動使用者髒檔 `Navbar.tsx` 桌面版殘留 `role="dialog"` 行動抽屜節點 | 2026-12-09 實測發現 | 上輪發現但因保護使用者未提交檔而未修改 | **是**（需使用者決定自行合併或授權清理） | **`NEEDS_USER_ACTION`** | Chrome 實測 `1440px` 下 `.ctk-mobile-drawer-overlay` 帶 `role="dialog"` 存在 DOM | 列入 `CTK-USER-DECISIONS-01.md` 不擅自覆蓋使用者修改 |

---

## 三、歷史專項 4A ～ 4F 逐項重新核對摘要

1. **4A. Antigravity、MCP 與 AI 開發工具**：
   - 專案 `.agents/skills/`（76 項）＋使用者層級等 7 目錄（合計 174 筆／140 不重複）載入正常。
   - 專案外部 MCP 設定檔 `c:\Users\user\.gemini\config\mcp_config.json` 完整保留 14 筆 `ENABLED`（未遭破壞），目前 Runtime 載入 **18 組 MCP**；**`astrocade` 無法載入原因已查明**：對 `https://mcp.astrocade.com/mcp` 發起 JSON-RPC `initialize` 回傳 **`HTTP 401 Unauthorized`**（須完成 `https://mcp.astrocade.com/.well-known/oauth-protected-resource/mcp` 的 OAuth Bearer 授權 `scope="creator"`）。
2. **4B. 登入及後端**：本機 Express（`localhost:4001`）、PG16（`5432`）、Session/CSRF/CORS、教師核准交易同步寫入 `TeacherProfile` + `TEACHER` 角色皆 `COMPLETED`；Staging API 因 Render 逾時維持 `BLOCKED`。
3. **4C. 教師 vs 一般管理 vs 系統營運管理三後台**：發現 `SystemOpsDashboardPage.tsx` 已存在但 `#system-ops`/`#ops` 在 `NavigationContext.tsx` 被導向 `AdminDashboardPage` 並對一般 `ADMIN` 開放，未達嚴格三端分離規範——列為第二階段 **P1 優先修復**。
4. **4D. 教材與題庫解析**：專業 605 題（`590 VERIFIED` + `15 NEEDS_REVIEW`）、共同 519 題（`511 VERIFIED` + `8 NEEDS_REVIEW`）、術科 T1–T5（71 步驟、114 核心檔 SHA-256 100% 相符）皆就緒無虛構。
5. **4E. HTML 唯讀預覽**：本機 11 支跨層級 HTML、CSS/JS/JPG、不存在 `hindex.html` `404` 與 `sandbox` CSP（無 `allow-same-origin`）均 `COMPLETED`；雲端 Staging API 仍因 `503`/Timeout 列為 `BLOCKED`。
6. **4F. PDF 與音訊**：TextLayer、`1,121` 筆 `PdfQuestionLink`、手動框選、3 種匯出與 `HTTP 206` MP3 串流皆 `COMPLETED`；掃描圖形自動 OCR 引擎明確標註為 `NOT_IMPLEMENTED`（採 `NEEDS_OCR` 誠實降級＋教師手動錨點）。
