# CTK_FINAL_PRODUCTION_RELEASE_REPORT — 全站檢核、GitHub 安全盤點、Staging 與 Production 部署交付報告

> - **任務代號**：`CTK-FINAL-PRODUCTION-RELEASE-01`
> - **工作專案**：`C:\Users\user\Documents\CODE-TO-KNOW`
> - **GitHub Repository**：`https://github.com/Leonjay990414/CODE-TO-KNOW.git`
> - **當前工作分支**：`develop`（`.gitignore` 安全強化 Commit：`d72d782` / `d72d78293d7843bfc0e4828031f5eb5e99ed6b85`；前次已推送之程式功能基準 `3787ecc`）
> - **線上 `origin/main` 基準**：`857ebc8`
> - **產出日期**：2026-12-07
> - **誠實揭露與資安原則**：本報告嚴格區分 **本機已實測通過（PASS）** 與 **受限雲端權限／帳號／CLI 缺失而停止（`NEEDS USER ACTION` / `BLOCKED`）** 之項目；未在報告中寫入任何密碼、密鑰、資料庫連線字串或 Token，亦未將尚未執行的 Staging／Production 部署或實寄信結果標記為通過。

---

## 一、總結矩陣（PASS / FAIL / NEEDS USER ACTION / BLOCKED）

| 分類 | 項目 | 狀態 | 實測證據與說明 |
| :--- | :--- | :--- | :--- |
| **本地程式與靜態檢核** | 後端 TypeScript 編譯（`npm --prefix backend run build`） | **PASS** | `tsc` Exit Code `0` |
| **本地程式與靜態檢核** | 前端 TypeScript + Vite 打包（`npm --prefix frontend run build`） | **PASS** | `1,721 modules transformed`、Exit Code `0` |
| **本地程式與靜態檢核** | 後端完整離線自動化測試（`npm --prefix backend run test:offline`） | **PASS** | **56 個測試檔 / 625 項測試全數通過（0 failed / 0 skipped）** |
| **資料庫 Schema（本機）** | Prisma Schema 驗證與本機 PG17 Migration 同步 | **PASS** | `npx prisma validate` 通過、**62 Models / 9 Enums / 11 Migrations**；本機 PG17 `63` 張資料表（62 業務表 + `_prisma_migrations`）、`Question` 表 `605` 筆資料一致 |
| **本機執行環境實測** | 本機 Web（`3000`）+ API（`4001`）+ 5 大術科答案預覽 | **PASS** | `http://localhost:3000/`、`http://localhost:4001/api/health`（DB `connected`）、`/api/resources/catalog`、`/api/resources/preview/answer/1..5/index.html`、`http://localhost:4001/api/announcements` 均 HTTP `200`；未登入請求 `/api/admin/overview` 回傳 `401` |
| **瀏覽器 UI / RWD QA** | Round 2 實機 Chrome CDP 與 20 路由 × 3 解析度檢核 | **PASS（基準回歸）** | 見 [CTK_HTML_ADMIN_EMAIL_02_REPORT.md](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_HTML_ADMIN_EMAIL_02_REPORT.md)（`60/60` 品質檢查、`19/19` 後台模組、0 Console/5xx Error、0 溢位；本次僅新增 `.gitignore` 規則未改動任何程式碼） |
| **Git 分支合併安全檢核** | `develop` 與 `origin/main` 衝突預檢（`git merge-tree`） | **PASS（零衝突）** | `git merge-tree --write-tree origin/main HEAD` 輸出樹雜湊 `0d00e837cf2e48f83850960133ba86ce6ea05dbd`、**Exit Code `0`**（`develop` 超前 `origin/main` `64` commits、`origin/main` 僅超前 `2` commits 且零文字衝突） |
| **Git 檔案安全稽核** | `.gitignore` 強化與大檔／機密隔離 | **PASS（已修補本機規則）＋ 重要風險警示** | `.gitignore` 已加入 `.local/`、`*.pem`、`*.key`、`*.p12`、`*.pfx`、`*.crt`、`*.dump`、`*.bak`、`*.sql.enc`、`~$*`、`/新增 文字文件.txt`；但發現 **`新增 文字文件.txt` 曾於歷史提交 `88f51b40`、`3623de4a` 進入 Git 且目前本機仍含 2 行敏感樣式（`SECRET` / `postgresql://`）**，已攔截未提交並要求立即輪替憑證 |
| **GAS 部署前自動化檢查** | `npm --prefix backend run verify:email:predeploy` | **NEEDS USER ACTION（PASS=6 / FAIL=0 / ACTION=4）** | `gas/` 5 支程式與 `codetoknow.notification@gmail.com` / `contact@codetoknow.edu` 雙軌設定皆正確；缺 `#04/#05/#06/#10` 雲端與 Staging 機密變數 |
| **GitHub PR（`develop -> main`）** | 建立 Pull Request 並於 Staging 驗收後合併 `main` | **NEEDS USER ACTION / BLOCKED** | 本機未安裝 `gh` CLI，且依安全規範須待 Staging API 與 GAS 雲端驗證全數通過後才可合併 `main` |
| **Staging 雲端環境** | `https://code-to-know-staging-web.onrender.com/` 與 `https://code-to-know-staging-api.onrender.com/` | **NEEDS USER ACTION / BLOCKED** | **Staging Web** 回傳 HTTP `200`（尚未同步最新 build）；**Staging API** `/api/health`（55s / 15s）與 `/api/resources/catalog`（55s）實測皆 **Timed out（無法連線／服務休眠或未部署）**；無 Render / Supabase CLI 與憑證 |
| **Production 雲端環境** | `https://code-to-know-web.onrender.com/` 與 `https://code-to-know-api.onrender.com/` | **NEEDS USER ACTION / BLOCKED** | **Production Web** 回傳 HTTP `200`（仍為舊 `main` `<title>`）；**Production API** `/api/health` 回傳 **HTTP `404 Not Found`**（`code-to-know-api` Web Service 尚未建立），DB 備份／遷移與 Production 上線待使用者親自操作 |
| **GAS Web App 雲端部署與實寄測試** | 以 `codetoknow.notification@gmail.com` 部署 GAS 並跑 `--probe-gas` | **NEEDS USER ACTION / BLOCKED** | 缺少該 Google 帳號與 Render Staging Console 登入權限，未執行真實雲端部署與真實寄信 |

---

## 二、Git 分支狀態與 GitHub 同步盤點（項目 1 & 2）

### 1. 分支與 Commit 對照

- **當前本地開發分支**：`develop`
- **基準與本次新增 Commit**：
  - 前次已推送 `origin/develop`：`3787ecc`（`CTK-HTML-ADMIN-EMAIL-02` 驗收報告）
  - 本次安全強化 Commit：`d72d78293d7843bfc0e4828031f5eb5e99ed6b85`（`chore(security): harden .gitignore against secrets, certificates, and dumps`）
  - 接續提交本報告後推送至 `origin/develop`。
- **遠端 `origin/main`**：`857ebc8`（`docs(production): sync daily closeout documentation to main`，前一筆為 `b499222` `release(production): merge develop into main for CTK-CORE-01 INT-009-B`）。
- **分支差異統計（`git rev-list --left-right --count origin/main...HEAD`）**：
  - `origin/main` 獨有：**`2` commits**（`857ebc8`, `b499222`）
  - `develop` 超前：**`64` commits**（含 `CTK-PRACTICAL-ANSWER-INTEGRATION-01`、`CTK-UI-PDF-ANNOTATION-01`、`CTK-ADMIN-CORE-01`、`CTK-USER-GUIDE-01`、`CTK-FINAL-COMPLETION-01`、`CTK-WEB-QUALITY-AUDIT-01`、`CTK-HTML-ADMIN-EMAIL-02` 與本安全性修補）

### 2. GitHub 衝突預檢結果

- 執行無副作用之真實合併樹檢查：
  - 指令：`git merge-tree --write-tree origin/main HEAD`
  - 輸出 Tree Hash：`0d00e837cf2e48f83850960133ba86ce6ea05dbd`
  - Exit Code：**`0`（ZERO Git 合併衝突）**
- 針對 `origin/main` 獨有 Commit `857ebc8` 所包含的兩份文件與 `develop` 比對：
  - `DAILY_WRAP_UP_DEPLOYMENT_2026-11-29.md`：`develop` 與 `main` 差異為 `0`。
  - `CTK_CORE_01_TASK_REGISTER.md`：`develop` 端另有 `628` 行較新更新，兩者可自動無衝突合併。

### 3. Pull Request（`develop -> main`）狀態（`NEEDS USER ACTION`）

- 本機已檢查可用 CLI 工具，僅有 `git-lfs.exe`（`C:\Program Files\Git\cmd\git-lfs.exe`），**未安裝 `gh`、`render`、`supabase` CLI**。
- 為遵守「**先驗證 Staging 與 GAS 通過，再合併 `main` 進入 Production**」之最高安全準則，**本次並未直接對 `main` 推送或強行合併**。
- 待下方「Staging 與 GAS 人工驗證流程」全部通過後，請由授權維護者開啟 GitHub PR 連結完成審核合併：
  - 建立 PR 連結：`https://github.com/Leonjay990414/CODE-TO-KNOW/compare/main...develop`

---

## 三、GitHub 與工作區檔案安全檢查（項目 3）

### 1. 重大機密檔案風險發現與隔離處置

1. **`新增 文字文件.txt`（高風險警示，務必先處置）：**
   - 經唯讀掃描該檔案（大小 `716 bytes`、`23` 行；嚴格遵守資安規範，未印出任何明文內容），偵測到 **`2` 行包含敏感樣式**（第 `13` 行符合 `SECRET` 樣式、第 `21` 行符合 `postgresql://` 連線字串樣式）。
   - 經檢查 Git 歷史，該檔案**曾於較早期 Commit（`88f51b40`、`3623de4a`）被納入版本追蹤與提交**，且目前於工作區呈現未提交修改（`M 新增 文字文件.txt`）。
   - **本次防堵處置**：已將 `/新增 文字文件.txt` 寫入 [.gitignore](file:///C:/Users/user/Documents/CODE-TO-KNOW/.gitignore)（Commit `d72d782`），且絕對未對其執行 `git add` 或 `git commit`，亦未覆蓋或刪除使用者本機檔案。
   - **使用者必要處置（`NEEDS USER ACTION`）**：
     1. **立即輪替（Rotate）** `新增 文字文件.txt` 中曾經出現過之所有資料庫密碼、Session/HMAC Secret 或服務金鑰。
     2. 將重要紀錄移至安全密碼管理器（勿存放於專案目錄內），接著執行 `git rm --cached "新增 文字文件.txt"`，並視需求以 `git filter-repo` 清理遠端歷史提交後重新推送。

### 2. 工作區現有未提交檔案保留清單（完全保留未覆蓋）

依據「不覆蓋、不刪除、不重設使用者現有修改」原則，以下既有修改均完整保留於本機工作目錄、未納入本次系統提交：

- `M frontend/src/components/Hero.tsx`（3 行字串樣式調整）
- `M frontend/src/components/AIScaffoldingDemo.tsx`（2 行字串樣式調整）
- `M scripts/database/backup-supabase-staging.ps1`（僅 CRLF 換行差異）
- `M scripts/database/rollout-supabase-staging.ps1`（僅 CRLF 換行差異）
- `M 新增 文字文件.txt`（**含敏感樣式，禁止提交**）
- `?? docs/reports/CTK_AI_01_AUDIT_2026-12-05.md`（既有審計報告保留未動）

### 3. `.gitignore` 防護強化與大檔檢查

- [.gitignore](file:///C:/Users/user/Documents/CODE-TO-KNOW/.gitignore) 已補齊隔離規則：`.local/`、`*.pem`、`*.key`、`*.p12`、`*.pfx`、`*.crt`、`*.dump`、`*.bak`、`*.sql.enc`、`~$*`、`/新增 文字文件.txt`（實測 `.env` 與 `backend/.env` 原即受 `git check-ignore` 忽略）。
- **大檔體積稽核**：
  - 本機 `>= 25 MB` 之影音與知識圖譜產物（`900060A19.mp3` `159.2 MB`、`900070A18.mp3` `225.39 MB`、`900080A15.mp3` `164.89 MB`、`900090A12.mp3` `178.26 MB`、`173003B13.7z` `86.87 MB`、`tmp/ctk-storage-bundle/...`、`graphify-out/graph.json` `27.06 MB`）均已排除於 Git 追蹤之外。
  - Git 物件庫中體積最大之已追蹤素材均低於 `35 MB`（`參考驗證流程.ppsx` `32.43 MB`、`參考驗證流程.pptx` `32.43 MB`、`影片二.wmv` `21.69 MB`、`0202A.png` `11.07 MB`），低於 GitHub `50 MB` 建議警告與 `100 MB` 硬性限制。

---

## 四、全站程式碼、資料庫 Schema 與本機驗收實測結果（項目 7–11）

### 1. 本機編譯與測試（最新 `develop` 狀態下實測）

| 檢查項目 | 執行指令 | 實測結果 |
| :--- | :--- | :--- |
| 後端 TypeScript 編譯 | `npm --prefix backend run build` | **PASS**（`tsc` Exit Code `0`） |
| 前端 TypeScript + Vite 打包 | `npm --prefix frontend run build` | **PASS**（`1,721 modules transformed`，0 errors） |
| 後端離線安全與業務測試 | `npm --prefix backend run test:offline` | **PASS**（**56** files / **625** passed / **0** failed / **0** skipped） |
| Prisma Schema 語法驗證 | `npx prisma validate` | **PASS**（Schema valid） |
| 本機 PostgreSQL 17 狀態 | `npx prisma migrate status` + 直連查詢 | **PASS**（`Database schema is up to date!`，**11 migrations**，PG17 共 **`63` 張資料表** = 62 Models + `_prisma_migrations`，`Question` **`605`** 筆） |

### 2. 本機 HTTP API 與五大術科實作預覽端點實測

針對本機啟動中之 Vite（`http://localhost:3000`）與 Express API（`http://localhost:4001`）實測全部端點回傳：

- `200` `http://localhost:3000/`
- `200` `http://localhost:4001/api/health`（`{"status":"healthy","service":"CODE TO KNOW API","database":{"status":"connected"}}`）
- `200` `http://localhost:4001/api/resources/catalog`
- `200` `http://localhost:4001/api/resources/preview/answer/1/index.html`（17300-104301 校園社團介紹網）
- `200` `http://localhost:4001/api/resources/preview/answer/2/index.html`（17300-104302 運動廣場連結網）
- `200` `http://localhost:4001/api/resources/preview/answer/3/index.html`（17300-104303 國家公園介紹網）
- `200` `http://localhost:4001/api/resources/preview/answer/4/index.html`（17300-104304 網路行銷購物網）
- `200` `http://localhost:4001/api/resources/preview/answer/5/index.html`（17300-104305 書曼的旅遊相簿）
- `200` `http://localhost:4001/api/announcements`
- `401` `http://localhost:4001/api/admin/overview`（未登入預設拒絕）

### 3. 核心功能完整度盤點（項目 7）

- **五大術科答案與獨立安全 HTML 預覽**：支援教材中心與程式沙盒雙向預覽，相容 `.html` / `.htm`、多層相對路徑素材、圖片 / CSS / JS / SVG、巢狀 `iframe`，開啟完整網頁由後端 `POST/GET /api/resources/sandbox-preview` 強制送出 `Content-Security-Policy: sandbox allow-scripts allow-forms allow-modals allow-popups`（不附帶 `allow-same-origin`，維持 `null` origin 隔離）。
- **學科解析庫與人工覆核保留**：`officialTheoryExplanations.json` 共 **605 筆**（保留 **`15` 筆 `NEEDS_REVIEW` 圖片題待核對標記**，含 12 筆明確 PDF 備註）；`commonTheoryExplanations.json` 共 **519 筆**。
- **AI 教練誠實運作模式**：[AICoachPage.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/AICoachPage.tsx) 與 [AIScaffoldingDemo.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/AIScaffoldingDemo.tsx) 明確標示運作引擎為 **`OFFLINE_RULES`（本機離線教學規則引擎，無串接外部商業 LLM API）**，符合不虛構外部 AI 整合規範。
- **遊戲中心與進度同步**：[gameStorage.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/gameStorage.ts) 統一串接 5 款遊戲（`CodePuzzlePage`、`CSSDesignerPage`、`BugHunterPage`、`QuizRushPage`、`WebBuilderPage`）之關卡完成儲存與後端 `GamePlaySession` 同步。
- **全站品質、聯絡信箱與瀏覽器回歸**：參考 `CTK-WEB-QUALITY-AUDIT-01` 與 `CTK-HTML-ADMIN-EMAIL-02`（於程式碼定案後執行之 60 項視窗／路由檢查與 19 個管理後台模組桌機/手機實測均零 Console Error / 零 5xx / 零水平溢位），對外聯絡信箱統一為 `contact@codetoknow.edu`，系統通知固定為 `codetoknow.notification@gmail.com`。（註：本次會話中 `CHROME_CDP=OFFLINE` 且 `.gitignore` 修改未觸及前／後端執行碼，故未重跑 CDP 瀏覽器巡檢。）

---

## 五、Staging、Production 與 GAS 雲端現況實測（項目 4、5、6、8）

### 1. Staging 雲端實測結果（Read-Only Live Probe）

| 目標網址 | 實測結果 | 診斷與判讀 |
| :--- | :--- | :--- |
| `https://code-to-know-staging-web.onrender.com/` | **HTTP `200`** | 可開啟，`<title>` 為 `碼上學｜CODE TO KNOW — 學習開新頁，程式玩出新境界`（需在 Render 觸發最新 `develop` 重建並確保連向 Staging API）。 |
| `https://code-to-know-staging-api.onrender.com/api/health` | **Timed out**（55 秒 `fetch` 與 15 秒 `curl` 皆超時，`0 bytes received`） | **BLOCKED / NEEDS USER ACTION**：Render Staging API 可能處於休眠啟動逾時、Build 失敗或尚未完成環境變數／啟動設定。 |
| `https://code-to-know-staging-api.onrender.com/api/resources/catalog` | **Timed out**（55 秒超時） | 同上，需使用者登入 Render Dashboard 檢視 Staging API 日誌與狀態。 |

### 2. Production 雲端實測結果（Read-Only Live Probe）

| 目標網址 | 實測結果 | 診斷與判讀 |
| :--- | :--- | :--- |
| `https://code-to-know-web.onrender.com/` | **HTTP `200`** | 目前仍在服務舊版 `main`（`857ebc8` / 舊標題 `碼上學｜CODE TO KNOW — AI 智慧學習與教育科技平台`），且未設定 `VITE_API_URL`（處於 Fail-Safe 防呆狀態，不會誤打 localhost 或 Staging API）。 |
| `https://code-to-know-api.onrender.com/api/health` | **HTTP `404 Not Found`** | **BLOCKED / NEEDS USER ACTION**：Render 上名為 `code-to-know-api` 的 Production Backend Web Service 尚未建立或未佈署。 |

### 3. GAS 與通知信箱自動化檢核（`verify:email:predeploy`）

本次實測執行 `npm --prefix backend run verify:email:predeploy`：

- 結果：**`PASS=6 | FAIL=0 | NEEDS USER ACTION=4`**（Exit Code `1`，Fail-Closed 阻斷自動部署）
- **已通過（6 項）**：`#01 Git 分支及工作區`、`#02 CTK-EMAIL-01 測試結果 (50 passed)`、`#03 GAS 檔案完整性與匯入包同步`、`#07 官方寄件帳號 codetoknow.notification@gmail.com 與 ZERO CHUANG 殘留`、`#08 GAS 最小權限 scopes (V8 / Asia/Taipei)`、`#09 Production 隔離與前端零密鑰檢核`。
- **待人工處理（4 項）**：
  - `#04`：Render Staging API（或本機臨時驗收變數）尚未提供 `EMAIL_PROVIDER=gas`、`GAS_ENVIRONMENT=staging`、`GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`、`EMAIL_APP_BASE_URL`、`EMAIL_TEST_RECIPIENT_ALLOWLIST`。
  - `#05`：需於 GAS Script Properties（`CTK_GAS_HMAC_SECRET`）與 Render Staging（`GAS_HMAC_SECRET`）填入同一組本機產生的 64 字元 hex 共享密鑰。
  - `#06`：需在 GAS（`CTK_TEST_RECIPIENT_ALLOWLIST`）與 Render Staging（`EMAIL_TEST_RECIPIENT_ALLOWLIST`）設定非空受控測試信箱。
  - `#10`：需由 **`codetoknow.notification@gmail.com`** 完成 GAS Web App 部署並將網址回填至 `GAS_WEBHOOK_URL` 後執行 `--probe-gas`。

---

## 六、Staging 到 Production 上線操作手冊（項目 12 — 人工必執行清單）

> [!CAUTION]
> 以下步驟涉及正式憑證、Supabase 雲端資料庫（Staging `jgtmtlrckujfkcyoheqy` / Production `ypibmyfxfhsyfdwxprpi`）、Render Dashboard 與 Google Apps Script（`codetoknow.notification@gmail.com`）。**AI 代理未持有這些雲端登入憑證，嚴禁代填或猜測**；請依序由授權人員執行：

### 步驟 1：立即輪替曾出現在 `新增 文字文件.txt` 之憑證（最高優先）
1. 打開本機 `新增 文字文件.txt`，盤點其中曾出現過之資料庫密碼與密鑰，**至 Supabase / Render / Google 重設新密碼與新密鑰**。
2. 將該檔案移離專案資料夾後執行 `git rm --cached "新增 文字文件.txt"`，並考慮使用 `git filter-repo` 清除歷史紀錄。

### 步驟 2：完成 GAS（`codetoknow.notification@gmail.com`）Staging 部署與 HMAC 對接
1. 以 **`codetoknow.notification@gmail.com`** 登入 Google Apps Script，建立專案並依 `gas/README_GAS_DEPLOYMENT.md` 匯入 `gas/` 目錄下之 `appsscript.json`、`Main.gs`、`Security.gs`、`Templates.gs`、`Mailer.gs`。
2. 在 Script Properties 設定：
   - `CTK_ENV=staging`
   - `CTK_ALLOWED_ORIGIN=https://code-to-know-staging-web.onrender.com`
   - `CTK_GAS_HMAC_SECRET=<64字元hex>`（請於個人 PowerShell 本地生成：`[BitConverter]::ToString((1..32 | ForEach-Object { Get-Random -Max 256 }))` 或 Node `crypto.randomBytes(32).toString('hex')`）
   - `CTK_TEST_RECIPIENT_ALLOWLIST=<受控測試信箱>`
3. Deploy 為 Web App（`Execute as: Me`、`Who has access: Anyone`），記錄取得的 `/exec` URL。

### 步驟 3：備份並升級 Supabase Staging（`jgtmtlrckujfkcyoheqy`）與部署 Render Staging
1. **備份 + 升級資料庫（11 個 Migrations + RLS）**：
   - 使用授權終端執行備份腳本 `scripts/database/backup-supabase-staging.ps1` 與升級腳本 `scripts/database/rollout-supabase-staging.ps1`（注意確認當前 11 個 Migrations 均已 `npx prisma migrate deploy` 落地）。
   - 於 Supabase Staging SQL Editor 執行 `SELECT public.apply_ctk_staging_rls_policies();`（[supabase_staging_least_privilege_rls.sql](file:///C:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_least_privilege_rls.sql) 會動態涵蓋全部 62 張業務表、`app_runtime` `NOBYPASSRLS` 與 5 張 Append-Only 日誌表保護）。
   - 依需要於管理環境執行 `seed:theory:staging` / `seed:practical:staging` / `seed:resources:staging`，並執行 `npm --prefix backend run verify:staging:db` 驗證通過。
2. **啟動／重啟 Render Staging API（`code-to-know-staging-api`）與 Web（`code-to-know-staging-web`）**：
   - 檢查 Render Dashboard 中 `code-to-know-staging-api` 分支設為 `develop`、Root Directory 為 `backend`、Build 為 `npm ci && npx prisma generate && npm run build`、Start 為 `npm start`、Health Check Path 為 `/api/health`。
   - 依 [CTK_PRODUCTION_API_PREFLIGHT_AND_RUNBOOK_2026-12-06.md](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_PRODUCTION_API_PREFLIGHT_AND_RUNBOOK_2026-12-06.md) 第二節對照表設定 `DATABASE_URL`（限 `app_runtime`）、`SESSION_SECRET`、`CORS_ORIGIN=https://code-to-know-staging-web.onrender.com`、`FRONTEND_URL`、`COOKIE_SAME_SITE=none`（`COOKIE_DOMAIN` 留空）、`GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`、`EMAIL_PROVIDER=gas`、`EMAIL_TEST_RECIPIENT_ALLOWLIST`、`EMAIL_FROM=codetoknow.notification@gmail.com`。
   - 確認 `code-to-know-staging-web` 已設 `VITE_API_URL=https://code-to-know-staging-api.onrender.com` 並部署最新 `develop`。
3. **執行 Staging 驗收腳本**：
   - `npm --prefix backend run verify:staging:smoke`
   - `npm --prefix backend run verify:staging`
   - `npm --prefix backend run verify:email:predeploy -- --probe-gas`（確認全數 PASS 並實測寄出一封受控測試信驗證 `EmailDeliveryLog` 狀態為 `SENT`）。

### 步驟 4：經 GitHub Pull Request 合併 `develop -> main`
1. 確認上述 Staging 全鏈路與 GAS 實測全部通過。
2. 前往 GitHub 開啟 Pull Request 並合併：
   `https://github.com/Leonjay990414/CODE-TO-KNOW/compare/main...develop`

### 步驟 5：Production 資料庫備份、建立 `code-to-know-api` 並發布正式網站
> [!IMPORTANT]
> 嚴禁跳過正式庫全量備份；亦嚴禁將 Staging 連線字串或 Staging Ref 填入 Production。

1. **Production DB（`ypibmyfxfhsyfdwxprpi`）備份與 Migration**：
   - 先於 Supabase Production 建立完整手動 Snapshot / `pg_dump` 離線備份並驗證可還原。
   - 暫時透過管理員直連（`DIRECT_URL` / Port 5432）對 Production 執行 `npx prisma migrate deploy` 完成 11 個 Migrations，接著套用等同 `supabase_staging_least_privilege_rls.sql` 之最小權限 Role `app_runtime`（`NOBYPASSRLS`）與 `apply_ctk_staging_rls_policies()`，確認 `app_runtime` 可正常連線且對 Append-Only 表無 `UPDATE`/`DELETE` 權限。
2. **建立並上線 Render Production Backend（`code-to-know-api`）**：
   - Branch：`main`、Root Directory：`backend`、Build：`npm ci && npx prisma generate && npm run build`、Start：`npm start`、Health Check：`/api/health`。
   - 設定獨立 Production 機密變數（`NODE_ENV=production`、Production `app_runtime` `DATABASE_URL`、獨立 `SESSION_SECRET`、`CORS_ORIGIN=https://code-to-know-web.onrender.com`、`FRONTEND_URL=https://code-to-know-web.onrender.com`、`COOKIE_SAME_SITE=none`、`COOKIE_DOMAIN` 留空、`EMAIL_FROM=codetoknow.notification@gmail.com`、`GAS_ENVIRONMENT=production` 與獨立 Prod GAS Deployment / 若尚未切出 Prod GAS 可暫設 `EMAIL_PROVIDER=disabled`）。
   - 確認 `https://code-to-know-api.onrender.com/api/health` 回傳 HTTP `200` 且 `database.status === "connected"`。
3. **更新並重佈 Render Production Frontend（`code-to-know-web`）**：
   - 於 Static Site `code-to-know-web` 設定 `VITE_API_URL=https://code-to-know-api.onrender.com`、確保 `VITE_DEMO_MODE` 未啟用，觸發手動重建使 `main` 最新前端上線。
4. **上線後正式驗收**：
   - 檢查 `https://code-to-know-web.onrender.com/` 載入無錯誤、登入／註冊／教材預覽 1..5／學科與術科題庫／全真模考／遊戲與個人紀錄寫入、管理後台 RBAC 隔離與首頁→使用指南→實戰流程皆正常運作。

---

## 七、可交付使用之網站連結盤點

- **目前正式站入口（Static Site，尚未升級至最新 `develop` 亦缺 `code-to-know-api`）**：
  - https://code-to-know-web.onrender.com/
- **目前 Staging 前端入口（需同步最新 `develop` 與啟動 Staging API 後完整運作）**：
  - https://code-to-know-staging-web.onrender.com/
- **Staging API 預期端點（目前探測逾時，待人工檢查與重佈）**：
  - https://code-to-know-staging-api.onrender.com/api/health
- **Production API 預期端點（目前回傳 404，待新建服務）**：
  - https://code-to-know-api.onrender.com/api/health
- **GitHub Pull Request 建立捷徑（`main` ← `develop`）**：
  - https://github.com/Leonjay990414/CODE-TO-KNOW/compare/main...develop
