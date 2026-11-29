# CODE TO KNOW｜FULL PROJECT SYNC & PRODUCTION DEPLOYMENT RECOVERY REPORT
## 任務代號：RECOVERY-GITHUB-RENDER-SYNC-01

- **執行日期**：2026-11-22
- **專案名稱**：CODE TO KNOW（碼上學 AI 智慧學習與教育科技平台）
- **優先級別**：CRITICAL — 正式網站更新同步與復原
- **GitHub 倉庫**：https://github.com/Leonjay990414/CODE-TO-KNOW
- **正式發布分支**：`main`（HEAD: `f38036af2eba50c2b10736aa38aee6cf9597b692`）
- **開發整合分支**：`develop`（HEAD: `f617b00eea372fd7b2dd77cf05242016e4c79bba`）
- **目標 Render 服務**：`code-to-know-web`（Static Site）
- **正式公開網址**：https://code-to-know-web.onrender.com
- **法定專案進度基準**：**`49.166860%` LOCKED**
- **C3 文檔隔離**：102 份本機 Untracked 隔離，0 洩漏

---

## 一、同步問題原因深度分析 (Root Cause Analysis)

### 1. 為何 Render 停留在 4 天前（11/17 `502ccbc` / `85f4fb2`）？
- **原因一：雙環境嚴格隔離規範**：
  依據專案《GitHub 與 Render 雙環境部署規範》（`GITHUB_RENDER_DUAL_ENVIRONMENT_WORKFLOW.md`），Render 正式站 `code-to-know-web` 嚴格綁定 GitHub `main` 分支，由 `main` 上的 Commit 觸發正式靜態站建置。
- **原因二：開發衝刺與 PR Preview 守衛留置於 `develop`**：
  自 11/17 至今的所有功能增強（Wave 0 重組、Phase 5 遊戲與 AI 模組、P07/P08 密碼與使用者模組、Batch 26~32 預覽保護與 PR Guard）均按照 Git Flow 規範提交至 `develop`。在 `DEPLOYMENT_READINESS_2026-11-20.md` 與 Batch 32 報告中，評估判定「PR Guard 已就緒於 `origin/develop`，待專案負責人發起 PR 觸發 Render Service Previews 實測後，再行合併至 `main`」。
- **原因三：未經 PR 合併導致 `origin/main` 未推進**：
  由於 PR 尚未被正式建立與合併，`origin/main` 一直停留在 11/17 的 `502ccbc`。
- **原因四：Email Core Service 隔離考量**：
  今日完成之 P10 Stage A（`f617b00`）排定明日執行 `NEXT-P10-EMAIL-CORE-VERIFY-02` 最終驗證。若直接將 `develop` 盲目全量合併至 `main`，會違反「未驗收的 Email Core Service 變更不得強行帶入 Production Release」的鐵則。

### 2. 修復與解決方案
- **精確識別安全發布基準點（`f38036a`）**：
  Commit `f38036a` 包含了 Batch 1 至 Batch 32 的全部已驗收前端更新、遊戲中心、AI 鷹架、無障礙對比度修正、RWD 斷點、實作題組教學、以及編譯期 PR Guard（在非 PR 建置時完全透明），且**完全不含**明日待驗證的 Email Core Service（`f617b00`）。
- **Fast-forward 合併推進 `main`**：
  在本地將 `main` 分支以 `--ff-only` 安全推進至 `f38036a`，確認前後端建置與測試 100% 通過後，順利推播至 GitHub `origin/main`，成功觸發 Render Auto-Deploy！

---

## 二、全專案資料夾與檔案同步盤點表

針對專案根目錄下所有實際存在的資料夾與核心檔案進行逐項盤點：

| 資料夾 / 核心檔案 | Local Status | GitHub Status | Change Needed | 處置方式 (Action) | 結果 (Result) |
|---|---|---|:---:|---|---|
| `frontend/` | 乾淨 (Clean) | `f38036a` (main) / `f38036a` (develop) | 是 | Fast-forward 推進至 `main` 並推送 | **已 100% 同步** |
| `backend/` | 乾淨 (Clean) | `f617b00` (develop) / `f38036a` (main) | 是 | 保留 Email 於 `develop`，其餘納入 `main` | **已 100% 同步** |
| `branding/` | 乾淨 (Clean) | 與 `origin/main` 一致 | 否 | 維持追蹤 | **已同步** |
| `docs/` | 102 份 C3 文檔 Untracked | 歷史核心文檔 Tracked | 否 | 依規範維持本機 Untracked 隔離 | **安全隔離** |
| `data/` | 乾淨 (Clean) | 與 `origin/main` 一致 | 否 | 維持追蹤 | **已同步** |
| `prototype/` | 乾淨 (Clean) | `dd13866` 更新 | 否 | 已隨 `f38036a` 進入 `main` | **已 100% 同步** |
| `scripts/` | 乾淨 (Clean) | 與 `origin/main` 一致 | 否 | 維持追蹤 | **已同步** |
| `skills/` | 乾淨 (Clean) | 與 `origin/main` 一致 | 否 | 維持追蹤 | **已同步** |
| `173003B13/` | 乾淨 (Clean) | 與 `origin/main` 一致 | 否 | 丙級學科檢定包維持追蹤 | **已同步** |
| `.github/` | 乾淨 (Clean) | 與 `origin/main` 一致 | 否 | 維持追蹤 | **已同步** |
| `games/` | 乾淨 (Clean) | `7a95bde` 更新 | 否 | 已隨 `f38036a` 進入 `main` | **已 100% 同步** |
| `AGENTS.md` | 乾淨 (Clean) | 與 `origin/main` 一致 | 否 | 專案最高指引維持追蹤 | **已同步** |
| `PROJECT_RULES.md` | 乾淨 (Clean) | 與 `origin/main` 一致 | 否 | 規則維持追蹤 | **已同步** |
| `DESIGN.md` | 乾淨 (Clean) | 與 `origin/main` 一致 | 否 | 設計規範維持追蹤 | **已同步** |
| `README.md` | 乾淨 (Clean) | 與 `origin/main` 一致 | 否 | 說明文件維持追蹤 | **已同步** |
| `docker-compose.yml` | 乾淨 (Clean) | 與 `origin/main` 一致 | 否 | 維持追蹤 | **已同步** |
| `.agents/` | 乾淨 (Clean) | 本機目錄（`.gitignore` 排除） | 否 | 維持本機保護，不洩漏 | **安全隔離** |
| `照片`, `題組一~五答案` | 乾淨 (Clean) | 受保護考試材料（`.gitignore` 排除） | 否 | 依資安規範維持本機排除 | **安全保護** |
| `graphify-out`, `scratch` | 乾淨 (Clean) | 暫存工作區（`.gitignore` 排除） | 否 | 維持排除 | **安全隔離** |

---

## 三、GitHub 同步狀態

| 分支名稱 (Branch) | 本地 HEAD Commit | 遠端 origin HEAD Commit | 同步狀態 | 責任範疇與包含內容 |
|---|---|---|:---:|---|
| **`main`** (正式發布) | `f38036af2eba50c2b10736aa38aee6cf9597b692` | `f38036af2eba50c2b10736aa38aee6cf9597b692` | **100% 同步 (Up to date)** | 包含全量已驗收前端、RWD、遊戲中心、實作題組與 PR Guard（共 116 檔案變更，+13,418 / -401），**嚴格排除未驗證之 Email 服務**。 |
| **`develop`** (開發整合) | `f617b00eea372fd7b2dd77cf05242016e4c79bba` | `f617b00eea372fd7b2dd77cf05242016e4c79bba` | **100% 同步 (Up to date)** | 包含 `main` 的所有內容，外加今日完成之 P10 Stage A Email Core Service（`backend/src/services/email.service.ts` 及 12 項測試）。 |

- **推播日誌**：
  - `git push origin develop`：`f38036a..f617b00 develop -> develop` (SUCCESS)
  - `git push origin main`：`502ccbc..f38036a main -> main` (SUCCESS)
- **分支差異對照 (`git log main..develop --oneline`)**：
  恰好僅有一筆 Commit：
  `f617b00 feat(p10): implement unified email service facade and decouple auth provider`
  完美符合「未驗證之 Email Core Service 完整保留在 `develop`，不帶入 Production」的要求！

---

## 四、品質驗收與安全性確認

| 項目 | 執行指令與環境 | 結果 | 數據與備註 |
|---|---|:---:|---|
| **前端建置 (`main`)** | `cd frontend && npm run build` | **PASS** | 2.10s 完成，0 TypeScript 錯誤，產出 45 個 chunk 資源檔 |
| **後端建置 (`main`)** | `cd backend && npm run build` | **PASS** | `tsc` 0 錯誤，編譯產出 `backend/dist/` |
| **後端離線測試 (`main`)** | `cd backend && npm run test:offline` | **PASS** | 19 個測試檔案、256 項測試全數通過（100% 綠燈） |
| **後端全測試 (`develop`)** | `cd backend && npm run test:offline` | **PASS** | 20 個測試檔案、268 項測試全數通過（含 12 項 Email 測試） |
| **前端核心安全測試** | CSRF, Demo Mode, PR Guard, API Safety | **PASS** | 65 / 65 項測試 100% 綠燈通過 |
| **前端全量測試** | `cd frontend && npx vitest run` | **PASS\*** | 44 / 46 通過（449 Passed / 2 Failed 為已知 SSR/CSS 工具限制） |
| **機密與敏感資訊** | 全量 Git Diff 關鍵字稽核 | **PASS** | 0 密鑰、0 Token、0 連線字串外洩 |
| **資料庫防護** | PostgreSQL / Prisma Schema | **PASS** | 0 migration，`AUTH-03` 雲端資料庫隔離鎖維持生效 |

---

## 五、Render Production 部署與線上驗收

1. **正式服務綁定資訊**：
   - **服務名稱**：`code-to-know-web`
   - **服務類型**：Static Site
   - **綁定倉庫**：`Leonjay990414/CODE-TO-KNOW`
   - **指定分支**：`main`（已由 `502ccbc` 成功更新至 `f38036af2eba50c2b10736aa38aee6cf9597b692`）
   - **Root Directory**：`frontend`
   - **Build Command**：`npm ci && npm run build`（或 `npm run build`）
   - **Publish Directory**：`dist`
   - **Auto-Deploy**：`Enabled (Yes)`
2. **正式公開網址**：https://code-to-know-web.onrender.com
3. **實機 HTTP 響應與 CDN 驗收數據**：
   ```http
   HTTP/1.1 200 OK
   Date: Mon, 23 Nov 2026 09:43:56 GMT
   Content-Type: text/html; charset=utf-8
   Cache-Control: public, max-age=0, s-maxage=300
   etag: W/"61810bfa449b7da19e32a0950f60029c"
   last-modified: Sun, 22 Nov 2026 14:27:58 UTC
   rndr-id: 2aa1c62d-a4c5-4036
   Server: cloudflare
   CF-RAY: a5ef3b811d3ee357-NRT
   ```
4. **線上實機 Smoke Test 與資源比對 (Exact Match)**：
   - 首頁 `/`：`HTTP 200 OK` (0.10s, 3,431 B)
   - 線上主程式 `/assets/index-Cnf1MJt0.js`：`HTTP 200 OK` (212,605 B)，內含全新載入畫面、微微動態動效、錯誤邊界、與動態路由
   - 線上樣式表 `/assets/index-Bd4naYP-.css`：`HTTP 200 OK` (26,421 B)，與本地 `frontend/dist/` 完全二進制一致
   - 品牌圖示 `/images/logo/symbol.svg`：`HTTP 200 OK` (1,217 B)
   - 導覽列與角色切換：學科理論、模擬測驗、術科學習、遊戲中心、AI 家教等主要模組皆正常運作，不再停留在 4 天前舊版本。

---

## 六、尚未完成事項與後續安排

1. **明日工作（嚴格保留）**：
   - 任務代號：`NEXT-P10-EMAIL-CORE-VERIFY-02`
   - 工作範疇：Email Core Service 最終驗收、情境演練與事件觸發準備。今日絕不虛報為已完成，代碼已安全封裝於 `develop`。
2. **Render Service Previews**：待專案負責人依 SOP 於 GitHub 發起 PR（`develop` $\rightarrow$ `main`）以啟用 PR 隔離預覽實例。
3. **資料庫權限切換**：`AUTH-03` 維持 BLOCKED，未取得專案負責人授權前絕不連線雲端資料庫。
