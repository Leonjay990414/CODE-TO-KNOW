# CODE TO KNOW 2.0｜部署前完整差異盤點與安全部署計畫

- **盤點時間**：2026-12-17T17:55+08:00
- **盤點範圍**：`C:\Users\user\Documents\CODE-TO-KNOW`（唯讀盤點，本輪零程式修改、零 Git 變更操作、零雲端異動）
- **目標分支**：`develop`（Staging）／ 嚴格隔離 `main`（Production）與 Production Supabase (`ypibmyfxfhsyfdwxprpi`)

---

## 一、總覽與狀態標記摘要

| 檢查項目 | 狀態 | 摘要說明 |
| --- | --- | --- |
| 工作目錄與程式碼乾淨度 | **PASS**（業務檔）／**NEEDS USER ACTION**（Skill 雜訊） | 無未提交業務程式碼或網站設定檔；但工作目錄仍有 **53** 個未提交 AI Skill 檔案修改與 **2** 個未追蹤外部工具資料夾（`.codex/`、`geo-seo-claude/`）。 |
| GitHub `develop` Commit 差異 (`c4de588..a111a34`) | **PASS**（已驗證內容與同步狀態） | 12 個 Commit（`f1b0416` 至 `a111a34`）已完成依賴核對與檔案盤點；依前一輪既有授權操作，`origin/develop` 目前已快轉同步至 `a111a34486332c6b179c05a9067305d1361ef23a`，`origin/main` 維持 `857ebc8770b1dcce06ba9b6c550531642ce02918` 未動。 |
| `a111a34` 整合範圍核對 | **PASS** | 包含會員隱私隔離（`UserPrivateIdentity`）、Avatar Storage Adapter、多裝置 Session、Email D6–D8 強化與治理面板；AI 核心模組則由前序 Commit `daa4da0`、`7b97601`、`1f698ec` 提供。 |
| 前後端部署相依性與機密掃描 | **PASS** | 8,194 追蹤檔掃描 0 機密外洩；`geo-seo-claude/` 含嵌入式 `.git`（1,808 檔）與 0 文本機密外洩；`ai/.env` 已被 `.gitignore` 忽略。 |
| Staging Supabase 資料庫直接查詢 | **BLOCKED** | 未安裝 `supabase` CLI，環境變數亦無 `STAGING_DATABASE_URL`／管理員連線密碼，無法由本機唯讀查詢 Staging `_prisma_migrations`、`user_private_identities`、`user-avatars` bucket 與 RLS 現況（嚴禁猜測）。 |
| Staging Supabase 最新備份狀況 | **FAIL**／**NEEDS USER ACTION** | `CODE-TO-KNOW_STAGING_BACKUPS` 內 2026-12-15 的 8 個資料夾均為空（認證失敗未產出 Dump）；最新完整備份停留在 **2026-12-04**，執行任何雲端 Migration 前必須重建並驗證最新備份。 |
| Render Staging Web & API 唯讀探測 | **PASS**（熱啟動狀態）／**NOT VERIFIED**（DB 相依功能） | `code-to-know-staging-web` 已載入 `a111a34`（`/version.json` 200）；`code-to-know-staging-api` `/api/health` 200（318–1182 ms）、`/api/system/status` 200、`/api/ai/status` 200；但受 DB Migration 未確認影響，新資料庫功能與真機 E2E 尚未驗證（**NOT VERIFIED**）。 |
| Render Dashboard 設定直接讀取 | **BLOCKED**／**NEEDS USER ACTION** | 未安裝 `render` CLI 且無 `RENDER_API_KEY`，須由管理員於 Render Dashboard 確認環境變數與 Storage/Email 金鑰。 |
| Production (`main` / `ypibmyfxfhsyfdwxprpi`) | **BLOCKED（安全保護）** | 本階段嚴禁碰觸正式環境。 |

---

## 二、Git Commit 差異分析（`c4de588..a111a34` 共 12 個 Commit）

### 1. 目前實際 Git 指標與先前基線對照

- **本機 `develop` HEAD**：`a111a34486332c6b179c05a9067305d1361ef23a`
- **先前遠端 `origin/develop` 基線（盤點起點）**：`c4de5883adafa01c76e83cb7694c6c91daee3475`
- **目前遠端 `origin/develop` HEAD**：`a111a34486332c6b179c05a9067305d1361ef23a`（前一輪步驟已執行 fast-forward push，`0 behind / 0 ahead`；本輪維持唯讀不重覆 push）
- **目前遠端 `origin/main`**：`857ebc8770b1dcce06ba9b6c550531642ce02918`（未變動）
- **評估基準**：針對原本領先 `c4de588` 的 12 個 Commit（`git log c4de5883adafa01c76e83cb7694c6c91daee3475..a111a34486332c6b179c05a9067305d1361ef23a`）逐一盤點如下。

### 2. 12 個 Commit 詳細盤點表

| # | Commit Hash（短／全） | 時間 | 完整 Commit 訊息 | 涉及層面 | 修改檔案摘要 | 相依性與是否可單獨部署 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `f1b0416` (`f1b0416cbc1e017789c01dfa4e0e9e3dd6525f43`) | 2026-12-15 21:59 | `docs(ctk-v2): add Phase 0 master architecture, IA, design, motion & DB blueprints` | 文件 | `docs/ctk-v2/00..07-*.md`（8 個藍圖文件） | 純文件，無執行期相依；可單獨存在。 |
| 2 | `daa4da0` (`daa4da09f0b3ec35e133e51704d29506d8d08190`) | 2026-12-15 21:59 | `feat(ai,backend): add local 17300 RAG brain, Ollama/Qwen/Langflow clients, auth/RBAC & DB hardening` | AI / 後端 / Email / 資料庫腳本 | `ai/langflow/ctk-rag-socratic-flow.json`、`backend/src/modules/ai/{ai.*,rag.service.ts,providers/*}`、`backend/src/middleware/authenticate.ts`、`backend/src/modules/auth/auth.routes.ts`、`backend/src/services/{email.templates.ts,gas-signing.ts}`、`backend/src/utils/ownership.ts`、`gas/Templates.gs`、`scripts/database/*`、`backend/prisma/seed.ts`、`backend/tests/*`（22 檔） | **建議與 #3/#4/#5 整合部署**；新增 `/api/ai/*` 與 `LOCAL_RAG_SOCRATIC` 核心。 |
| 3 | `71b0648` (`71b0648e0e1a51564af9c1f550600b37ec746da4`) | 2026-12-15 21:59 | `feat(ui): implement CODE TO KNOW 2.0 shell, AI drawer, PDF Reader 2.0, Admin 2.0 & RWD/AA polish` | 前端 / AI UI / PDF 資源 | `frontend/src/components/AiAssistantDrawer.tsx`、`Navbar.tsx`、`Hero.tsx`、`PdfViewerPanel.tsx`、`PracticalCodeExplorerPanel.tsx`、`AdminDashboardPage.tsx`、`services/api.ts` 等（40 檔） | **不可早於 #2 單獨部署**（前端 AI Drawer 呼叫 #2 新增的 `/api/ai/*`）。 |
| 4 | `7b97601` (`7b9760171f8abd14343f650495a61d26791a0a3e`) | 2026-12-16 19:31 | `feat(ai): deploy isolated Ollama/Qwen3/Langflow stack and full Express AI gateway with Admin governance` | AI / 後端 / 管理權限 | `ai/{.env.example,docker-compose.yml}`、`backend/src/modules/ai/ai.telemetry.ts`、`backend/src/modules/admin/*`、`rate-limiter.ts`、`ai.*`（13 檔） | 新增 Admin AI 治理與 telemetry API，為 #5 前端控管的後端前提。 |
| 5 | `1f698ec` (`1f698ecd05719d357e745b68dbbe6c68396f789c`) | 2026-12-16 19:31 | `feat(ui): add AI stop/retry/copy controls, RAG citations, and Admin AI governance toggles` | 前端 / AI UI | `AiAssistantDrawer.tsx`、`AdminTelemetrySecurityGovernancePanels.tsx`、`AICoachPage.tsx`、`api.ts` 等（6 檔） | **不可單獨早於 #4 部署**（依賴 #4 的 AI 停止／治理 API）。 |
| 6 | `ec40d24` (`ec40d244bebd144ae37fb36689256c6aa62ac62b`) | 2026-12-16 19:46 | `feat(motion,layout): expand spatial widths, remove old marquees, and integrate SpatialMotionKit across pages and Admin 2.0` | 前端 UI / Motion | `SpatialMotionKit.tsx`、`styles/*`、`pages/public/*` 等（34 檔） | 純前端空間寬度與動態系統，建立在 #3 之上。 |
| 7 | `05cdfc8` (`05cdfc800fc2564a21551ce7270b6cd186088b09`) | 2026-12-16 19:56 | `feat(ui): integrate 3D translucent glassmorphism and arc geometry design system across CODE TO KNOW 2.0` | 前端 UI / CSS Token | `GlassSurface.tsx`、`styles/{tokens,components,motion}.css`、各頁面玻璃元件（28 檔） | 建立在 #6 之上，不獨立相依 DB。 |
| 8 | `10f00f6` (`10f00f6d96dc0240f24d77d0581d503bdd42fa35`) | 2026-12-16 20:32 | `feat(ui,preview): bidirectional HTML preview scrolling, UserGuide gap fix, sitewide BackToTop, Legal typography, and Liquid Glass 3D upgrade` | 前端 / 後端（資源 CSP）/ 教材預覽 | `backend/src/modules/resources/resource.controller.ts`、`IsolatedHtmlPreviewPane.tsx`、`BackToTopControl.tsx`、`PracticalAnswerPreviewPanel.tsx` 等（29 檔） | 含後端預覽 CSP 調整與前端預覽捲動，建議前後端同步部署。 |
| 9 | `99ba790` (`99ba79040791cbc26eec67215df32eb8096e1b6e`) | 2026-12-16 20:49 | `fix(ui,mobile): resolve CookieBanner clearance, z-index layering, and GlassCard spotlight` | 前端 RWD / UI | `Navbar.tsx`、`GlassSurface.tsx`、`EdTechMotionKit.tsx`、`HomePage.tsx`、`styles/*`（7 檔） | 修復手機版遮擋與 GlassCard 聚光，建議必含於本次前端部署。 |
| 10 | `bd51416` (`bd51416d7a4184e21c75f6b4ec3d844148b2790d`) | 2026-12-16 21:13 | `feat(frontend): optimize practical learning path, teacher hub liquid glass layout, and mock exam pre-setup flow` | 前端 UX | `MockExamPage.tsx`、`PracticalLearningPage.tsx`、`TeacherDashboardPage.tsx`、`teacherLayoutStorage.ts` 等（8 檔） | 建立在 #7/#9 UI 元件之上。 |
| 11 | `9fe7980` (`9fe7980828de57954297d9b1305794c5c176b1bc`) | 2026-12-16 21:32 | `feat(auth,ui): sync UserProfile across AuthContext/dashboards, unify ProfileSettingsModal, harden avatar fallback, and raise modal z-index` | 前端 / 後端 Auth & Student | `backend/src/modules/auth/auth.service.ts`、`student.service.ts`、`AuthContext.tsx`、`ProfileSettingsModal.tsx`、`userDisplay.ts` 等（23 檔） | 前後端對齊會員欄位，須與後端同步；#12 直接延續此檔案。 |
| 12 | `a111a34` (`a111a34486332c6b179c05a9067305d1361ef23a`) | 2026-12-17 17:40 | `feat(membership): complete avatar storage adapter, legal identity isolation, email D6-D8 hardening, and multi-device session controls` | 前端 / 後端 / 資料庫 Migration #17 / Email / Avatar Storage | `backend/prisma/{schema.prisma,migrations/20261216000000_...}`、`avatar.service.ts`、`auth.*`、`persistent-email.service.ts`、`admin-*`、`ProfileSettingsModal.tsx`、`supabase_staging_avatar_storage.sql` 等（27 檔） | **嚴禁在未套用 Staging Migration #17 前單獨啟用新 API**：`AuthService` 與 `AdminGovernanceService` 會查詢 `"user_private_identities"` 資料表；同時對應 #11 前端界面。 |

### 3. 特別核對 Commit `a111a34486332c6b179c05a9067305d1361ef23a`

- **會員（Membership & Sessions）**：**完整包含**（`UserPrivateIdentity` 隱私隔離、`GET/PATCH /api/auth/identity/legal`、`GET /api/admin/users/:id/legal-identity`、`GET /api/auth/sessions`、`DELETE /api/auth/sessions/:sessionId`、`POST /api/auth/logout-all`、前後端 UI `ProfileSettingsModal.tsx` 與 `SystemOpsDashboardPage.tsx`）。
- **雲端儲存（Avatar Cloud Storage）**：**完整包含程式碼與設定 SQL**（`SupabaseAvatarStorageAdapter`、`LocalDiskAvatarStorageAdapter`、`AVATAR_STORAGE_BUCKET` 環境變數、Production `ypibmyfxfhsyfdwxprpi` 防誤連阻斷、`scripts/database/supabase_staging_avatar_storage.sql`）。需 Staging 執行 Bucket SQL 並於 Render 設定 `SUPABASE_STORAGE_URL`／`SUPABASE_STORAGE_SERVICE_KEY`。
- **郵件（Email D6–D8）**：**完整包含程式碼強化**（`auth.service.ts` 孤兒驗證與重設 Token 撤銷、`persistent-email.service.ts` Queue 重入防鎖與原子搶鎖、`deliveryStageLabel`）。未更改 GAS 實體密鑰。
- **AI 整合**：`a111a34` **未直接修改** `backend/src/modules/ai/` 核心，但搭配 `c4de588..a111a34` 內的 #2 (`daa4da0`)、#4 (`7b97601`)、#5 (`1f698ec`) 已構成完整的 Express RAG + Optional Ollama/Langflow 整合，且本輪 `AdminTelemetrySecurityGovernancePanels.tsx` 亦納入統一治理面板。

---

## 三、53 個未提交修改檔案完整分析

經 `git diff` 與內容 SHA-256 雜湊比對確認：**其中 52 個為同一套 AI Agent Skill（`web-design-guidelines/SKILL.md`）在不同 IDE／Agent 工具目錄下的完全相同變更**（Diff 主體 SHA-256 片段全數皆為 `56FBBB1287A0`），第 53 個為其鎖定檔 `skills-lock.json`。

### 1. 修改內容與原因判定（可由 Git Diff 直接確認）

- **52 個 `*/skills/web-design-guidelines/SKILL.md`**：
  - **修改內容**：將版本號從 `1.0.0` 升至 `1.1.0`；將原本透過網路抓取 `https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md` 改為讀取本地附帶的 `[references/command.md](references/command.md)`（釘選上游 Commit `434b7f91364665f2f733b310ec54809bf8f37937` 與 SHA-256 `d246b026...`），並新增離線更新規範。
  - **判定原因**：本機透過 `npx skills` CLI 更新／安裝開發輔助 Skill 時，工具自動同步寫入多平台 Skill 目錄與 `skills-lock.json`。
- **第 53 個 `skills-lock.json`**：
  - **修改內容**：新增 `frontend-code-review`（`langflow-ai/langflow`）與 `hallmark`（`Nutlope/hallmark`），並更新 `web-design-guidelines` 的 `commit` 與 `computedHash`。

### 2. 屬性判定結論（53 個檔案一致）

- **是否為 AI Agent Skill**：**是**（52 個為 Skill 定義檔、1 個為 Skill 版本鎖定檔）
- **是否為網站執行必要檔案**：**否**（`frontend/` 與 `backend/` 均無任何 `import` 或執行期參照）
- **是否為開發工具設定**：**是**（各家 AI Coding Agent 共用本地 Skill 路徑與鎖定檔）
- **是否會影響 Render Build**：**否**（`code-to-know-staging-web` Root 為 `frontend`，`code-to-know-staging-api` Root 為 `backend`）
- **是否涉及機密或個資**：**否**（僅公開 GitHub Skill 指南與雜湊值）
- **是否應納入 GitHub**：**建議不混入功能／部署 Commit**；因這 53 個檔案原本已被專案追蹤，可於部署與測試分離後，依使用者決定「另立 `chore(skills)` 提交」或「還原工作目錄」。

### 3. 53 個已修改檔案逐一清單

| # | 檔案完整路徑 | 修改摘要 | AI Skill | 網站執行必要 | 開發工具設定 | 影響 Render Build | 含機密/個資 | 建議處置 |
| --- | --- | --- | :---: | :---: | :---: | :---: | :---: | --- |
| 1 | `.adal/skills/web-design-guidelines/SKILL.md` | `web-design-guidelines` v1.0.0→1.1.0（改用本地 `references/command.md`） | 是 | 否 | 是 | 否 | 否 | 非部署必要；獨立清理或另立 `chore(skills)` |
| 2 | `.agents/skills/web-design-guidelines/SKILL.md` | 同 #1（Diff 主體同 `56FBBB1287A0`） | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 3 | `.aider-desk/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 4 | `.augment/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 5 | `.autohand/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 6 | `.bob/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 7 | `.claude/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 8 | `.codeartsdoer/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 9 | `.codebuddy/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 10 | `.codemaker/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 11 | `.codestudio/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 12 | `.commandcode/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 13 | `.continue/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 14 | `.cortex/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 15 | `.crush/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 16 | `.devin/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 17 | `.forge/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 18 | `.goose/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 19 | `.grok/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 20 | `.hermes/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 21 | `.iflow/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 22 | `.inferencesh/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 23 | `.jazz/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 24 | `.junie/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 25 | `.kimchi/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 26 | `.kiro/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 27 | `.kode/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 28 | `.lingma/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 29 | `.mcpjam/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 30 | `.minimax/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 31 | `.moxby/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 32 | `.mux/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 33 | `.neovate/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 34 | `.ona/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 35 | `.openhands/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 36 | `.pochi/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 37 | `.posit/assistant/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 38 | `.qoder/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 39 | `.qwen/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 40 | `.reasonix/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 41 | `.roo/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 42 | `.rovodev/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 43 | `.tabnine/agent/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 44 | `.terramind/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 45 | `.tinycloud/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 46 | `.trae/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 47 | `.vibe/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 48 | `.windsurf/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 49 | `.zcode/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 50 | `.zencoder/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 51 | `data/skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 52 | `skills/web-design-guidelines/SKILL.md` | 同 #1 | 是 | 否 | 是 | 否 | 否 | 同 #1 |
| 53 | `skills-lock.json` | 鎖定檔新增 `frontend-code-review`、`hallmark` 並更新 `web-design-guidelines` hash | 是（鎖定檔） | 否 | 是 | 否 | 否 | 與 tracked skill 同步處理，不影響上線 |

---

## 四、2 個未追蹤資料夾完整分析

### 1. `.codex/`

- **實際內容**：僅含 **1** 個檔案 `.codex/hooks.json`（`1,084` bytes），設定 Codex CLI 的 `PostToolUse`（`Edit|Write|apply_patch`）與 `Stop` hook 去呼叫 `.agents/skills/impeccable/scripts/impeccable`。
- **判斷結論**：
  1. 包含必要 Skill 嗎？**否**，僅為開發工具 Hook 設定檔（呼叫已安裝的 `impeccable` skill）。
  2. 包含安裝說明嗎？**否**。
  3. 包含執行程式嗎？**僅設定命令勾點**，本身不含網站應用程式。
  4. 網站實際引用嗎？**否**（`frontend/src` 與 `backend/src` 零引用）。
  5. 只供開發工具使用嗎？**是**（僅供 Codex／本機 AI 開發工具）。
  6. 存在機密／憑證／個資嗎？**否**。
  7. 需要提交 GitHub 嗎？**不需要**（建議保留本機，或在日後維護時加入 `.gitignore`）。

### 2. `geo-seo-claude/`

- **實際內容**：共 **1,808 個檔案**，本身包含獨立的 **`.git` 目錄**（`.pack`、`.idx`、`sample`），主要子目錄為 `agents/`、`assets/`、`claude-seo/`、`docs/`、`examples/`、`geo/`、`geo-seo-claude/`、`schema/`、`scripts/`（含 Python 工具 `brand_scanner.py`、`citability_scorer.py`、`crm_dashboard.py`、`fetch_page.py`、`llmstxt_generator.py` 與 `webapp/templates/`）、`skills/`（14 個 `geo-*` 技能）、`templates/`、`tests/`、`white-label/`，以及根目錄 `README.md`、`CLAUDE.md`、`install.sh`、`install-win.sh`、`uninstall.sh`、`requirements.txt`。
- **判斷結論**：
  1. 包含必要 Skill 嗎？**含外部第三方 GEO/SEO Skill（`geo-audit`、`geo-schema` 等）**，非網站運行必要項目。
  2. 包含安裝說明嗎？**是**（`README.md`、`install.sh`、`install-win.sh`）。
  3. 包含執行程式嗎？**是**（第三方 Python SEO 分析腳本與測試），但屬離線 SEO CLI／工具套件，與 CODE TO KNOW 平台無關。
  4. 網站實際引用嗎？**否**（`frontend/src` 與 `backend/src` 零引用）。
  5. 只供開發／分析工具使用嗎？**是**（來自外部倉庫 `zubair-trabzada/geo-seo-claude` 的獨立 clone）。
  6. 存在機密／憑證／個資嗎？掃描全部純文字檔案，**0 hits**。
  7. 需要提交 GitHub 嗎？**強烈建議不要提交**（不但非專案程式，且內含嵌入式 `.git` 倉庫與 1,808 個無關檔案）。

---

## 五、完整部署相依性架構分析

```text
GitHub (Leonjay990414/CODE-TO-KNOW, branch: develop)
├── Frontend (frontend/)                        -> GitHub 保存 -> Render Static Site (code-to-know-staging-web)
├── Backend API (backend/src/)                  -> GitHub 保存 -> Render Web Service (code-to-know-staging-api)
├── AI Modules (backend/src/modules/ai/)        -> GitHub 保存 -> 隨 Backend API 部署至 Render；可選接 Ollama / Langflow
├── AI Agent Stack (ai/)                        -> GitHub 保存設定 (.env.example / docker-compose / flow JSON)；不部署至 Render Free，供本機/獨立 GPU 主機運行；ai/.env 已 .gitignore
├── Email Services (backend/src/services/ + gas/) -> backend 進 Render API；gas/ 獨立部署於 Google Apps Script；獨立 CODE-TO-KNOW-EMAIL-SERVICE 位於獨立外部倉庫，以 HTTPS API 串接
├── Avatar Storage (backend/.../avatar.service.ts + supabase_staging_avatar_storage.sql) -> Supabase Storage Private Bucket `user-avatars`
├── PDF / MP3 / Learning Resources (backend/src/modules/resources/ + frontend/public/) -> 靜態公共資源隨 Web 打包；教材中心檔案串流自後端 / Supabase Storage Bucket `learning-resources`（總量需控管 Free Bucket 上限）
├── Prisma Schema (backend/prisma/schema.prisma) -> GitHub 保存（82 Models / 9 Enums）-> Render API Build 執行 `prisma generate`
├── Database Migrations (backend/prisma/migrations/) -> GitHub 保存（17 支遷移檔）-> 本機安全終端 / CI 對 Supabase Staging 執行 `prisma migrate deploy` + RLS 同步
├── Skills (.agents/, skills/, skills-lock.json, .codex/, geo-seo-claude/) -> 僅供本機 AI Agent 使用；不參與 Render Build 或線上執行
└── Render & CI Configuration (docs/RENDER_STAGING_DEPLOYMENT_BLUEPRINT.md, .github/workflows/ci-quality-gate.yml) -> GitHub 保存；Render 服務設定於 Render Dashboard 維護（無專案根 render.yaml）
```

### 各類責任邊界清單

1. **GitHub 必須保存的程式碼**：`frontend/`、`backend/`（含 `prisma/schema.prisma`、`prisma/migrations/`、`certs/prod-supabase-ca.crt`、`tests/`）、`ai/docker-compose.yml`、`ai/.env.example`、`ai/langflow/ctk-rag-socratic-flow.json`、`gas/`、`scripts/`、`.github/workflows/`、`docs/`。
2. **Render 必須部署的服務**：
   - `code-to-know-staging-web`（Root：`frontend`、Build：`npm ci && npm run build`、Publish：`dist`、Rewrite：`/* -> /index.html`）
   - `code-to-know-staging-api`（Root：`backend`、Build：`npm ci --include=dev && npx prisma generate && npm run build`、Start：`npm run start`、Health：`/api/health`）
3. **Supabase Staging (`jgtmtlrckujfkcyoheqy`) 必須建立／確認的資料表**：
   - 依序套用完整 17 支 Prisma Migrations（特別核對 `#15` 會員雙向同步、`#16` 第一方分析、`#17` `user_private_identities`）＋ `supabase_staging_least_privilege_rls.sql`（`apply_ctk_staging_rls_policies()`）。
4. **Supabase Storage 必須建立的 Bucket**：
   - `user-avatars`（Private，上限 2 MB，MIME `image/png, image/jpeg, image/webp`）
   - `teacher-verification-docs`（Private）
   - `learning-resources`（Private／受控權限串流）
5. **必須設定的環境變數（僅列名稱，不含任何機密值）**：
   - **Frontend (`code-to-know-staging-web`)**：`VITE_API_URL=https://code-to-know-staging-api.onrender.com/api`、`VITE_DEMO_MODE=false`
   - **Backend (`code-to-know-staging-api`)**：
     - Core & DB：`NODE_ENV=production`、`STAGING_SUPABASE_PROJECT_REF=jgtmtlrckujfkcyoheqy`、`STAGING_SUPABASE_POOLER_HOST`、`DATABASE_URL`（必須使用 `app_runtime.<staging_ref>` + `sslmode=verify-full`）
     - Auth / Security：`SESSION_SECRET`、`CORS_ORIGIN=https://code-to-know-staging-web.onrender.com`、`FRONTEND_URL=https://code-to-know-staging-web.onrender.com`、`COOKIE_SAME_SITE=none`（不設 `COOKIE_DOMAIN`）、`VERIFICATION_CODE_PEPPER`
     - Storage：`SUPABASE_STORAGE_URL`、`SUPABASE_STORAGE_SERVICE_KEY`、`AVATAR_STORAGE_BUCKET=user-avatars`、`LEARNING_RESOURCES_BUCKET=learning-resources`、`TEACHER_DOCS_BUCKET=teacher-verification-docs`
     - Email：`EMAIL_PROVIDER`、`EMAIL_FROM=codetoknow.notification@gmail.com`、`GAS_ENVIRONMENT=staging`、`GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`、`EMAIL_TEST_RECIPIENT_ALLOWLIST`（或 `EMAIL_SERVICE_URL` + `EMAIL_SERVICE_API_KEY`）、`EMAIL_QUEUE_SWEEP_INTERVAL_MS`
     - AI（可選；未設時安全降級 `LOCAL_RAG_SOCRATIC`）：`OLLAMA_BASE_URL`、`OLLAMA_MODEL`、`LANGFLOW_API_URL`、`LANGFLOW_FLOW_ID`、`LANGFLOW_API_KEY`
6. **僅供本機 AI Agent 使用的 Skill／檔案**：`.adal/`..`.zencoder/`、`skills/`、`data/skills/`、`skills-lock.json`、`.codex/`、`geo-seo-claude/`。

---

## 六、Staging 資料庫唯讀盤點（`jgtmtlrckujfkcyoheqy`）

| 盤點項目 | 本地程式定義 | Staging 實際狀態 | 說明 |
| --- | --- | --- | --- |
| 最新 Prisma Migration | `#17`: `20261216000000_add_user_private_identity_and_legal_name` | **BLOCKED** | 本機無 `supabase` CLI 且無 `STAGING_DATABASE_URL`，無法直接查詢 `_prisma_migrations`。 |
| Staging Migration 同步狀態 | 應包含 `#1`–`#17` | **BLOCKED** | 同上，無法連線 Staging DB。 |
| `user_private_identities` 資料表 | `backend/prisma/migrations/20261216000000_...` | **BLOCKED** | 同上；必須於核准執行 Migration `#17` 後以 `verify:staging:db` 驗證。 |
| `user-avatars` Private Bucket | `scripts/database/supabase_staging_avatar_storage.sql` | **BLOCKED** | 無法直接查詢 `storage.buckets`；須由授權管理員確認或執行 Bucket SQL。 |
| RLS Policy (`app_runtime_rw` / Append-Only) | `scripts/database/supabase_staging_least_privilege_rls.sql` | **BLOCKED** | 無法直接查詢 `pg_policies`；且套用 `#17` 後必須補執行 `apply_ctk_staging_rls_policies()`，否則 `app_runtime` 將無權讀寫新表。 |
| AI 模組資料表 (`AIChatSession`, `AIChatMessage`, `ExamAttempt`, `PracticalTask`, `WrongQuestionRecord`) | 定義於 `backend/prisma/schema.prisma`（82 Models 之一部） | **BLOCKED**（直接查表）／**NOT VERIFIED** | `/api/ai/status` 可正常回傳 `200`（不依賴寫入新表），但資料庫現況須直連 Staging PG 確認。 |
| Email 模組資料表 (`EmailTemplate`, `EmailNotification`, `EmailQueue`, `EmailDeliveryLog`, `EmailVerificationToken`, `VerificationChallenge`, `PasswordResetToken`) | 定義於 `backend/prisma/schema.prisma` | **BLOCKED** | 同上，須待 Staging DB 直連盤點。 |

---

## 七、Staging API 逾時與健康檢查分析

針對 `https://code-to-know-staging-api.onrender.com/api/health` 與相關公開端點進行唯讀探測（`2026-12-17T09:53Z`）：

- **DNS 解析（`Resolve-DnsName`）**：**PASS**
  - `code-to-know-staging-api.onrender.com` -> `CNAME gcp-us-west1-1.origin.onrender.com` -> `gcp-us-west1-1.origin.onrender.com.cdn.cloudflare.net`
- **HTTPS / TLS 憑證**：**PASS**
  - Subject: `CN=onrender.com`；Issuer: `CN=WE1, O=Google Trust Services, C=US`；Cloudflare 邊緣節點（`CF-Ray: ...-TPE`、`Server: cloudflare`、`x-render-origin-server: Render`）
- **連續回應時間實測**：
  - `PROBE_1`：`GET /api/health` -> **HTTP `200`**，總耗時 **`1182 ms`**，DB Ping **`727 ms`**
  - `PROBE_2`：`GET /api/health` -> **HTTP `200`**，總耗時 **`327 ms`**，DB Ping **`102 ms`**
  - `PROBE_3`：`GET /api/health` -> **HTTP `200`**，總耗時 **`318 ms`**，DB Ping **`102 ms`**
- **其他 Health / Status Endpoint（於 `backend/src/app.ts` 查核）**：
  - `GET /api/system/status` -> **HTTP `200`**（`1442 ms`，`{"success":true,"data":{"maintenanceMode":false,"message":""}}`）
  - `GET /health`（無 `/api` 前綴）-> **HTTP `404`**（未定義，屬預期行為）
- **逾時原因判斷（為什麼偶發逾時）**：
  - `code-to-know-staging-api` 屬 **Render Free Web Service**，閒置 **15 分鐘** 後自動進入休眠；休眠喚醒（Cold Start）需約 **30～60 秒**（前端若超過請求逾時閾值便會看到連線逾時或喚醒提示）。本次實測期間服務已處於喚醒狀態，故回應速度恢復為 `318–327 ms`。

---

## 八、建議安全部署順序

1. **Step 1｜Skill 與工作目錄整理計畫（`NEEDS USER ACTION`）**
   - 保持 `.codex/` 與 `geo-seo-claude/` 不納入 CODE TO KNOW Git 倉庫（建議後續將 `.codex/` 與 `geo-seo-claude/` 加入 `.gitignore` 或移出 Repo）。
   - 將 53 個已追蹤 Skill 修改檔（52 × `SKILL.md` + `skills-lock.json`）另行處置（獨立 `chore(skills)` 提交或還原），不與功能程式混同。
2. **Step 2｜Git Commit 整合計畫（`PASS`）**
   - 12 個功能／文件 Commit（`f1b0416..a111a34`）已依架構分層且不含秘密資料。
3. **Step 3｜GitHub `develop` 推送計畫（`PASS`）**
   - `develop` 與 `origin/develop` 目前均已在 `a111a34486332c6b179c05a9067305d1361ef23a`（若前述 Step 1 另立 `chore(skills)` Commit，僅推送至 `develop`，嚴禁 `--force` 與碰觸 `main`）。
4. **Step 4｜Staging Supabase 備份與 Migration 計畫（`NEEDS USER ACTION` / 阻塞閘門）**
   - 先於本機安全終端執行 `.\scripts\database\backup-supabase-staging.ps1` 建立 2026-12-17 最新備份並驗證 `pg_restore --list`。
   - 依序確認並執行尚未套用的 Migrations（含 `#15`、`#16`、`#17` `20261216000000_add_user_private_identity_and_legal_name`）。
   - 立即補執行 `scripts/database/supabase_staging_least_privilege_rls.sql`（`<KEEP_EXISTING>`）與 `SELECT public.apply_ctk_staging_rls_policies();` 確保 `app_runtime` 對 `"user_private_identities"` 具備最小必要權限。
   - 執行 `npm --prefix backend run verify:staging:db` 驗證通過。
5. **Step 5｜Avatar Storage 設定計畫（`NEEDS USER ACTION`）**
   - 於 Staging Supabase 執行 `scripts/database/supabase_staging_avatar_storage.sql` 建立私有 `user-avatars` Bucket（2 MB、PNG/JPEG/WEBP、Fail-Closed RLS）。
6. **Step 6｜Render API 部署計畫（`NEEDS USER ACTION`）**
   - 於 Render Dashboard 確認 `code-to-know-staging-api` 全部必要環境變數（特別是 `SUPABASE_STORAGE_URL`、`SUPABASE_STORAGE_SERVICE_KEY`、`AVATAR_STORAGE_BUCKET`、`SESSION_SECRET`、`COOKIE_SAME_SITE=none`、`CORS_ORIGIN`、`FRONTEND_URL`、`EMAIL_*`），並於 Migration 完成後確認服務執行 `a111a34`。
7. **Step 7｜Render Web 部署計畫（`PASS` / 待 DB 後驗收）**
   - 已確認 `code-to-know-staging-web` 部署 `a111a34`（`/version.json`），核對 `VITE_API_URL=https://code-to-know-staging-api.onrender.com/api` 與 Rewrite 規則正常。
8. **Step 8｜AI、Email、Avatar、檔案與會員 E2E 驗收計畫（`NOT VERIFIED`）**
   - DB Migration 與環境變數到位後，執行真實 Staging E2E（禁止 Mock）：
     - 註冊／登入／CSRF／跨裝置登出全部階段（`/api/auth/sessions`、`/api/auth/logout-all`）
     - 真實姓名與對外暱稱隔離讀寫（`/api/auth/identity/legal` & Admin RBAC）
     - 頭像上傳至 `user-avatars` 並於另一裝置讀取（`/api/student/avatar/file/:avatarKey`）
     - AI `/api/ai/status` + 對話 RAG 引用與持久化
     - Email OTP／密碼重設實際寄信至測試允許名單並核對投遞日誌（D6–D8）
     - PDF／MP3 資源列表與串流播放檢查
9. **Step 9｜Production 正式發布計畫（`BLOCKED` — 本輪嚴禁執行）**
   - 須待 Staging 全數項通過簽核後，方得啟動獨立 PR 審查（`develop` -> `main`）、Production Supabase 獨立備份與 Migration、Production Render API/Web 建置與驗收。

---

## 九、當前所有阻塞事項總表

1. **Staging Supabase 連線與 Migration 未確認（`BLOCKED`／`NEEDS USER ACTION`）**：須由管理員先建立最新備份並套用 `#17`（及缺漏之 `#15`/`#16`）＋ RLS 同步。
2. **Staging Avatar Private Bucket (`user-avatars`) 未確認（`BLOCKED`／`NEEDS USER ACTION`）**：須執行 `supabase_staging_avatar_storage.sql` 並於 Render 設定 `SUPABASE_STORAGE_URL`／`SUPABASE_STORAGE_SERVICE_KEY`。
3. **Render Dashboard 環境變數與 Email/Storage 金鑰未讀取驗證（`BLOCKED`／`NEEDS USER ACTION`）**：本機無 `render` CLI／API Key。
4. **工作目錄存在 53 個 Skill 修改與 2 個外部工具資料夾（`NEEDS USER ACTION`）**：須隔離處理避免誤提交 `geo-seo-claude/`（含嵌入式 `.git`）。
5. **依賴新表之線上功能尚未真機驗收（`NOT VERIFIED`）**：須待上述 1–3 項解除阻塞後實測。
