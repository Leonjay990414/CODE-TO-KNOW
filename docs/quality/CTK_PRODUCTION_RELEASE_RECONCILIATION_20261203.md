# WAVE CTK-PRODUCTION-RELEASE-RECONCILIATION-20261203
## 分支差異整理、Staging 驗收與正式發布風險報告（`develop` → `main`）

- **報告日期：** `2026-12-03`
- **Repository：** `Leonjay990414/CODE-TO-KNOW`
- **目標方向：** `develop` → `main`（**僅準備與建立 PR 規格，嚴禁合併、嚴禁 Force Push、嚴禁觸發 Production 部署、嚴禁接觸 Production Supabase `ypibmyfxfhsyfdwxprpi`**）
- **進度基準（嚴格獨立）：**
  - **CTK-CORE-01 整體進度：** `UNCALCULATED`
  - **原 20 階段基準：** `49.166860%（LOCKED）`
  - **原 P10 基準：** `8.00%（LOCKED）`

---

## 一、TASK 01｜`develop` 與 `main` 分支差異完整分析

### 1. 分支基準點與分歧實測（`git fetch origin` 後核對）

| 參照 | Commit SHA | 說明 |
|---|---|---|
| `origin/main`（正式分支） | `857ebc8770b1dcce06ba9b6c550531642ce02918` | 2026-11-29 22:28 合併提交（`Merge: b499222 97b2df5`） |
| Render Production 部署點 | `b499222168fcbaabfb10207173edbd96228d431b` | 2026-11-29 22:23 PR #1 合併點（`Merge: f38036a 4d888ce`） |
| 共同祖先（Merge Base） | `97b2df568bb122234cea4777fb4566ecd8fb93e1` | `main` 最後一次同步自 `develop` 的內容基點 |
| `origin/develop`（分析基準） | `5b5d7ab1bbaa9cdd0e1354bcb722d8e79d3ec243` | 領先 `origin/main` **31 筆提交**（加上本報告與 CI 修復提交後更新） |

### 2. 「落後 2 筆」與衝突檢查實證

- **`develop` 落後 `main` 的 2 筆提交實查：**
  1. `b499222` — `release(production): merge develop into main for CTK-CORE-01 INT-009-B`（純合併提交，父提交含 `4d888ce`）
  2. `857ebc8` — `docs(production): sync daily closeout documentation to main`（純合併提交，父提交含 `97b2df5`）
- **數學差異驗證：** `git diff 97b2df56..origin/main` 輸出 **`ZERO_UNIQUE_FILE_DIFFS_ON_MAIN`**（`main` 上沒有任何獨立於 `develop` 之外的檔案改動）。
- **零副作用衝突試算：** `git merge-tree --write-tree origin/main origin/develop` → **`MERGE_TREE_EXIT=0`**（**0 衝突**，可 100% 乾淨合併，**絕不需要 force push 或重設 `main`**）。

### 3. `develop` 領先 `main` 的 31 筆提交五大主題歸納

| 主題分類 | 代表 Commit 範圍 | 核心變更內容 |
|---|---|---|
| **1. INT-010 E2E 與班級作業閉環** | `1e55055` ～ `23e7ef7` | 16 項 E2E 驗收套件、`OBS-009B04-01` 10 視口 0px 溢出修復、班級作業持久化與繳交名冊 |
| **2. 註冊連線修復與全站稽核** | `cc92485` ～ `263b177` | 原子註冊 Session、滑動續期、10 視口 50 張截圖實測、非 JSON 錯誤對映強化 |
| **3. Staging 雲端隔離與嚴格 TLS** | `b8c2961` ～ `7f7d24b` | `STAGING_SUPABASE_PROJECT_REF` 白名單＋AUTH-03 Production 永久阻斷、Root CA TLS（`TLS-001`）、`NOBYPASSRLS` 最小權限 RLS、公告模組、管理端題庫／術科 CRUD、`verify:staging:smoke` |
| **4. CTK-EMAIL-01 全鏈路實作** | `b6a86f6` ～ `82fb223` | 5 張增量 Model + Migration SQL + `EmailDeliveryLog` 雙重 Append-Only、`gas/` 完整 6 檔、後端簽章派送與通知／偏好／重送 API、前端 `NotificationCenterModal` 升級 |
| **5. 全站稽核修正與 Staging 28P01 驗收** | `742823e` ～ `5b5d7ab` | `env.ts` 啟動容錯加固、`/verify-email` 與 `/reset-password` 落地流程、全站 `.animate-spin` 補齊、`NotificationCenterModal` 品牌色對齊、45s API 逾時、Staging API Live 連線驗收通過 |

### 4. PR 變更檔案總計（`origin/main...origin/develop` 基準 `5b5d7ab`）

- **新增檔案（Added）：** **155 檔**（含 2 項新 Prisma Migration SQL、10 支後端腳本、15 支後端模組與服務、11 支新增測試套件、6 支 `gas/` 檔案、2 支前端元件、2 支 Staging 資料庫腳本、19 份品質報告與 90 份實測截圖證據）
- **修改檔案（Modified）：** **60 檔**（後端核心設定／控制器／服務／測試、前端核心頁面／元件／API Client／樣式、`.env.example`、`CTK_CORE_01_TASK_REGISTER.md`）
- **刪除檔案（Deleted）：** **0 檔**
- **重新命名（Renamed）：** **0 檔**
- **合計：** **215 檔**（含本次報告與 CI 修復提交後為 216 檔新增/修改）

---

## 二、TASK 02｜正式發布安全與相容性檢查

### 1. Staging Smoke Test 實測結果（`2026-12-03 22:19`）

| 項目 | 結果 | 實測數據 |
|---|:---:|---|
| `[SMK-01]` Production 隔離守衛 | **PASS** | `api=code-to-know-staging-api`, `web=code-to-know-staging-web` |
| `[SMK-02]` Staging API `/api/health` + Supabase `app_runtime` | **PASS** | `HTTP 200, status=healthy, db=connected, latencyMs=716` |
| `[SMK-03]` CORS 精確白名單 | **PASS** | 允許 Staging Web + `credentials=true`，不放行 Production |
| `[SMK-04]` CSRF Token 與跨站 Cookie 屬性 | **PASS** | `SameSite=None; Secure; 無 Domain` |
| `[SMK-05]` 無 CSRF 變更請求阻斷 | **PASS** | `HTTP 403, code=CSRF_VALIDATION_FAILED` |
| `[SMK-06]` Staging Web 首頁、SPA Rewrite、API 指向與零洩漏 | **FAIL（僅 1 子項）** | `home=200`, `bundle=/assets/index-D401rUzt.js`, `pointsToStagingApi=true`, `leakFree=true`, **`spa=404`**（Render Static Site 尚未加設 `/* → /index.html` Rewrite） |
| `[SMK-07]` Production Web 零影響確認 | **PASS** | `https://code-to-know-web.onrender.com` → **HTTP 200** |

**總計：** **6/7 PASS**（尚未達成目標 **7/7 PASS**，待使用者於 Render Staging Web 補設 SPA Rewrite 後即可 7/7 PASS）。

### 2. 前後端、GAS、Migration 與 CI 相容性檢查

| 檢查層面 | 相容性評估 | 關鍵發現與風險 |
|---|---|---|
| **Production Web (`code-to-know-web`)** | **需於合併前確認環境變數** | 實測線上 bundle `index-BUeAjfzE.js` 目前為 `isDemoMode:!1` 且無 `VITE_API_URL`（無後端 API 連線）。若合併至 `main` 觸發自動部署，須確認 Production Static Site 是要維持純前端展示（設 `VITE_DEMO_MODE=true`）或同步建立正式 Production API（設 `VITE_API_URL` + `VITE_DEMO_MODE=false`） |
| **Backend & `.env.example`** | **高度相容** | `EMAIL_PROVIDER` 未設時於 `production` 自動停用（`DisabledEmailProvider`），不會在未設 GAS Secret 時導致啟動失敗；`env.ts` 已具備大小寫／空白容錯 |
| **Prisma Migration（重要風險！）** | **Production 落後 2 項 Migration** | `main` 僅含 2 項 Migration；`develop` 新增 `20261201000000_sync_exam_practical_wrongquestion_fields` 與 `20261203120000_add_ctk_email_01_notification_module`。若未來上線 Production API，須先在維護視窗套用該 2 項增量 Migration 並同步 RLS（本次嚴格未動 Production Supabase） |
| **GAS (`gas/`)** | **完全隔離，零風險** | 純獨立資料夾，零硬編碼 Secret，不影響前後端建置 |
| **GitHub Actions CI（已主動排除阻礙）** | **原本存在 `.xml` 阻斷，已於 `develop` 修正** | `.github/workflows/deploy-preview.yml` 第 103 行副檔名白名單原本漏掉 `.xml`，推送 `main` 時 `frontend/dist/sitemap.xml` 會觸發 CI 失敗；本次已於 `develop` 補上 `".xml"`，本地模擬 52 個 dist 檔 **0 違規** |

---

## 三、TASK 03｜正式發布風險等級與合併前閘門（NO-MERGE UNTIL GATE PASSED）

| 風險編號 | 等級 | 風險描述 | 解除條件 |
|---|:---:|---|---|
| **REL-R1** | **High** | Staging Smoke Test 目前 **6/7 PASS**（`SMK-06` `spa=404`） | 使用者於 Render `code-to-know-staging-web` 新增 `/* → /index.html` Rewrite 並複跑 `verify:staging:smoke` 達 **7/7 PASS** |
| **REL-R2** | **High** | 合併 `develop` → `main` 將立即觸發 Render `code-to-know-web` 自動部署；須確認正式站是否要切為 `VITE_DEMO_MODE=true` 或搭配正式 Production API | 使用者確認 Production Render Web 環境變數策略 |
| **REL-R3** | **High** | Staging 尚未執行 Seed（題庫／角色為 0 筆）與三角色實機畫面驗收；第 4 項 Email Migration 亦尚未套用至 Staging | 使用者完成 Staging 畫面／功能檢查與必要資料驗證 |
| **REL-R4** | **Medium** | Production Supabase（`ypibmyfxfhsyfdwxprpi`）尚落後 2 項增量 Migration（僅影響未來 Production API，不影響純靜態前端） | 未來正式啟動 Production API 前規劃獨立 Migration 維護視窗 |
| **REL-R5** | **Low/Medium** | 後端 `npm audit --omit=dev` 仍有 5 項套件通告（依規範不執行 `npm audit fix --force`） | 排入後續獨立相依性升級視窗 |

---

## 四、Pull Request 建立資訊（待使用者於 GitHub 一鍵建立，切勿立即合併）

> 因本機未安裝 `gh` CLI，AI 無法由終端機直接送出 GitHub PR API 請求；以下已備妥零衝突驗證後之**一鍵開啟 PR 連結**與標準 PR 內文：

- **一鍵開啟 PR 網址（`base: main` ← `compare: develop`）：**
  `https://github.com/Leonjay990414/CODE-TO-KNOW/compare/main...develop?expand=1`
- **建議 PR 標題：**
  `release(production): reconcile develop into main (INT-010, Staging hardening, CTK-EMAIL-01 & Full-Site Audit)`
- **建議 PR 狀態：** 開啟為 **Draft Pull Request（草稿 PR，禁止自動合併）**，待 Staging 7/7 驗收與使用者畫面檢查完成後再正式 Review & Merge。
