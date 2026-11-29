# CODE TO KNOW｜Preview Deployment Batch 16
## Repository Visibility & Final Content Safety Review 稽核報告

---

## 1. 執行摘要 (Executive Summary)

本報告為 **Preview Deployment Batch 16** 之正式產出。承接 Batch 15 之授權門檻審查結果，本批次在嚴格唯讀（Read-Only, No Staging, No Git Writes）的前提下，針對 **GitHub 遠端倉庫可見性（Repository Visibility）** 以及 **Commit 1（24 檔）與 Commit 2（13 檔）最終候選內容之安全性** 進行了深入檢驗與交叉核對。

### 1.1 重大實證突破
1. **GitHub 倉庫可見性已證實 (Repository Visibility Verified)**：
   - 透過 GitHub 官方 REST API（`https://api.github.com/repos/Leonjay990414/CODE-TO-KNOW`）進行唯讀查詢，證實該倉庫為 **`PUBLIC`**（`visibility: "public"`, `private: false`, `default_branch: "main"`）。
   - 此實證結束了先前批次維持 `UNKNOWN` 的不確定性，並**強烈證實了將 Commit 3（102 份文件，特別是 20 份含內部資訊之文檔）100% 留置本機隔離的決策極度正確且必要**。
2. **C1（24 檔）與 C2（13 檔）內容層級安全性 100% 審查通過**：
   - C1 24 檔全數為純前端 UI、錯誤邊界、路由分割與公開元數據，無任何金鑰、機密、個人資料或內部連線，評定為 **`PUBLIC-SAFE`**。
   - C2 13 檔包含後端安全中介軟體、日誌脫敏過濾器與測試套件。測試中出現的 `dummy_*` 憑證與密碼經確認為**純合成測試假資料（Synthetic Test Fixtures）**，且無任何正式資料庫連線字串，評定為 **`PUBLIC-SAFE`**。
3. **Batch 15 掃描器可靠性審查**：確認 Batch 15 初始退出碼 1 為 PowerShell 字串轉義語法問題，隨後獨立腳本以 Exit Code 0 成功執行，掃描結果完全可信。

### 1.2 最終判定
$$\mathbf{FINAL\ VERDICT:\ PASS\ —\ C1/C2\ READY\ FOR\ USER\ AUTHORIZATION}$$
$$\mathbf{REPOSITORY\ VISIBILITY:\ PUBLIC\ (C3\ STAGING\ STRICTLY\ PROHIBITED)}$$

本審查確認 C1 與 C2 即使在推送到公開倉庫（Public Repository）的條件下，亦無任何資訊安全或機密外洩風險，已具備提請專案負責人授權之條件。**本批次未執行任何 Git 寫入操作**。

---

## 2. 基準狀態驗證 (Baseline Preflight)

| 檢查項目 | 預期基準值 | 實測核驗值 | 狀態評定 |
| :--- | :--- | :--- | :--- |
| **當前分支 (Branch)** | `develop` | `develop` | ✅ 一致 |
| **HEAD Commit SHA** | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | ✅ 一致 |
| **遠端對齊 (origin/develop)** | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | ✅ 對齊 (0 Ahead, 0 Behind) |
| **正式生產分支 (origin/main)** | `502ccbc641c09ab1598fa105f5a6d98cc685dcd8` | `502ccbc641c09ab1598fa105f5a6d98cc685dcd8` | ✅ 實體隔離 (零接觸) |
| **已暫存檔案 (Staged)** | 0 | 0 | ✅ 零暫存 |
| **修改中檔案 (Modified)** | 29 | 29 | ✅ 100% 完整保留受保護 |
| **未追蹤檔案 (Untracked)** | 110 | 110 (含各批次品質審查報告) | ✅ 100% 完整保留受保護 |
| **刪除/衝突檔案 (Deleted/Conflicts)**| 0 / 0 | 0 / 0 | ✅ 無異常 |

---

## 3. GitHub 倉庫可見性實證 (Repository Visibility Evidence)

本批次透過底層網絡對 GitHub 公共 API 進行了唯讀端點查詢，取得權威實證：

| 屬性名稱 | 實測核驗值 | 資料來源 |
| :--- | :--- | :--- |
| **Owner** | `Leonjay990414` | GitHub REST API |
| **Repository Name** | `CODE-TO-KNOW` | GitHub REST API |
| **Visibility** | **`public`** | `GET https://api.github.com/repos/Leonjay990414/CODE-TO-KNOW` |
| **Private Status** | `False` | GitHub REST API |
| **Default Branch** | `main` | GitHub REST API & `git remote show origin` |
| **Remote URL** | `https://github.com/Leonjay990414/CODE-TO-KNOW.git` | 本地 `.git/config` 一致 |
| **Develop Branch** | 遠端存在且對齊本地 HEAD | `origin/develop` 追蹤分支 |
| **Main Branch** | 遠端存在且鎖定為 `502ccbc` | `origin/main` 追蹤分支 |

### 公開倉庫對發布策略之重大影響：
- 由於倉庫為 **PUBLIC**，推送到 `origin/develop` 的任何代碼與提交紀錄，全世界任何人皆可即時公開檢視。
- **結論**：對 C1、C2 必須執行最高規格的防外洩內容審查；對 C3 則必須堅決維持「**留置本機、嚴禁推動**」。

---

## 4. C1 最終內容安全性審查 (C1 Content Safety Audit)

針對 Commit 1 全部 24 檔逐檔進行內容層級深度審查：

| # | 候選檔案路徑 | 狀態 | 檔案內容性質審查結果 | 安全分類 |
| :-: | :--- | :---: | :--- | :---: |
| 1 | `frontend/index.html` | M | 包含官網 SEO 網址（`code-to-know.com`）與字型引用，無金鑰無個資 | **PUBLIC-SAFE** |
| 2 | `frontend/src/app/App.tsx` | M | 雙層 ErrorBoundary 與動態路由拆分代碼，無敏感端點 | **PUBLIC-SAFE** |
| 3 | `frontend/src/components/ErrorBoundary.tsx` | ?? | 雙層 React 錯誤邊界元件，不向外回傳錯誤堆疊 | **PUBLIC-SAFE** |
| 4 | `frontend/src/utils/lazyWithRetry.ts` | ?? | 模組載入重試與防無窮 Reload 工具，純前端邏輯 | **PUBLIC-SAFE** |
| 5 | `frontend/tests/error-boundary.test.tsx` | ?? | 錯誤邊界單元測試（9 項通過），使用 mock console | **PUBLIC-SAFE** |
| 6 | `frontend/tests/route-lazy-loading.test.tsx` | ?? | 延遲載入單元測試（8 項通過），純 DOM 斷言 | **PUBLIC-SAFE** |
| 7 | `frontend/src/components/AuthLoadingView.tsx` | M | 認證載入骨架屏無障礙微調，無敏感數據 | **PUBLIC-SAFE** |
| 8 | `frontend/src/components/FeedbackModal.tsx` | M | 回饋彈窗焦點管理，無硬編碼端點 | **PUBLIC-SAFE** |
| 9 | `frontend/src/components/Footer.tsx` | M | 頁尾版權與公開聯絡信箱（`contact@codetoknow.edu`） | **PUBLIC-SAFE** |
| 10 | `frontend/src/components/Hero.tsx` | M | 首頁橫幅與 CTA 樣式排版，純展示代碼 | **PUBLIC-SAFE** |
| 11 | `frontend/src/components/Navbar.tsx` | M | 導覽列 RWD 漢堡選單互動，無認證金鑰暴露 | **PUBLIC-SAFE** |
| 12 | `frontend/src/components/NotificationCenterModal.tsx`| M | 通知彈窗鍵盤焦點修復，純 UI 狀態管理 | **PUBLIC-SAFE** |
| 13 | `frontend/src/components/StudentTeacherDual.tsx` | M | 雙受眾視角切換微動效，純排版呈現 | **PUBLIC-SAFE** |
| 14 | `frontend/src/hooks/useRouteSeo.ts` | M | 頁面標題與 Meta Description 同步 Hook | **PUBLIC-SAFE** |
| 15 | `frontend/src/pages/public/AICoachPage.tsx` | M | AI 認知鷹架與提示標語，無 AI API Key 或後端連線 | **PUBLIC-SAFE** |
| 16 | `frontend/src/pages/public/TeacherDashboardPage.tsx` | M | 教師儀表板本機展示通知模組，Demo 靜態資料 | **PUBLIC-SAFE** |
| 17 | `frontend/src/pages/public/TheoryPracticePage.tsx` | M | 獨立思考防護提示與題庫排版，純前端題庫 | **PUBLIC-SAFE** |
| 18 | `frontend/src/pages/student/practical/PracticalDetailPage.tsx`| M | 術科題組說明頁樣式微調，無敏感數據 | **PUBLIC-SAFE** |
| 19 | `frontend/src/pages/student/practical/PracticalLessonPage.tsx` | M | 術科教學步驟版面配置微調 | **PUBLIC-SAFE** |
| 20 | `frontend/src/styles/base.css` | M | 全站排版基準與 CSS Reset，無隱藏網址 | **PUBLIC-SAFE** |
| 21 | `frontend/src/styles/components.css` | M | 品牌元件按鈕與卡片樣式，無敏感定義 | **PUBLIC-SAFE** |
| 22 | `frontend/src/styles/tokens.css` | M | 品牌六色 Token 與字型變數，無機密參數 | **PUBLIC-SAFE** |
| 23 | `frontend/src/utils/practicalSandboxEngine.ts` | M | 術科沙盒 Web Worker 執行逾時防護引擎 | **PUBLIC-SAFE** |
| 24 | `prototype/README.md` | M | 前端原型結構說明文件，無伺服器機密 | **PUBLIC-SAFE** |

**C1 總體判定**：24 檔均為純淨的前端與公開文件，**100% PUBLIC-SAFE**。

---

## 5. C2 最終內容安全性審查 (C2 Content Safety Audit)

針對 Commit 2 全部 13 檔進行代碼逐行審查，特別核驗測試假資料：

| # | 候選檔案路徑 | 分組 | 內容審查與合成測試數據分析 | 安全分類 |
| :-: | :--- | :---: | :--- | :---: |
| 1 | `backend/src/app.ts` | Tracked | 應用程式入口，註冊 CSRF 與脫敏中介軟體，無 Hardcoded Secret | **PUBLIC-SAFE** |
| 2 | `backend/src/middleware/csrf.ts` | Tracked | 雙重提交 CSRF 中介軟體，Token 依賴動態請求，無靜態密鑰 | **PUBLIC-SAFE** |
| 3 | `backend/src/middleware/error-handler.ts` | Tracked | 全域錯誤攔截，主動遮蔽敏感訊息為 `[REDACTED]` | **PUBLIC-SAFE** |
| 4 | `backend/src/modules/admin/admin.routes.ts` | Tracked | 管理員稽核與教師審查端點防護，無內部主機位址 | **PUBLIC-SAFE** |
| 5 | `backend/src/modules/classrooms/classroom.routes.ts`| Tracked | 班級存取控制邏輯，無資料庫帳密 | **PUBLIC-SAFE** |
| 6 | `backend/src/modules/teachers/teacher.routes.ts` | Tracked | 教師端點認證防護，無敏感查詢 | **PUBLIC-SAFE** |
| 7 | `backend/tests/safe-error-logger.test.ts` | Tracked | 脫敏測試套件。包含 `dummy_pg_dsn_secret`、`dummy_stack_jwt_secret` 等合成字串，經實證純為驗證「遮蔽機制有效性」之假資料，非真實憑證 | **PUBLIC-SAFE** |
| 8 | `.agents/rules/03-backend-and-api.md` | Tracked | 後端資安準則規範，屬公開防護標準，無私鑰 | **PUBLIC-SAFE** |
| 9 | `.agents/rules/05-ai-features.md` | Tracked | AI 提示詞工程指引，無 API Key | **PUBLIC-SAFE** |
| 10 | `backend/tests/csrf-protection.test.ts` | Untracked | CSRF 測試套件。包含 `student@codetoknow.edu` 與 `Password123` 模擬登入 payload，屬通用假資料，無個資 | **PUBLIC-SAFE** |
| 11 | `frontend/src/utils/practicalTaskCodeMap.ts` | Untracked | 術科題組代碼映射表，純靜態對照字典 | **PUBLIC-SAFE** |
| 12 | `frontend/tests/practical-task-code-map.test.ts`| Untracked | 術科題組映射單元測試，無敏感數據 | **PUBLIC-SAFE** |
| 13 | `games/README.md` | Untracked | 遊戲資產說明文檔，無連線機密 | **PUBLIC-SAFE** |

**C2 合成測試憑證（Synthetic Secrets）核驗結論**：
1. 測試資料皆以 `dummy_` 明確前綴命名，其目的在於測試脫敏函式能否正確將其遮蔽為 `[REDACTED]`。
2. 無任何真實 API 金鑰、生產資料庫連線字串或個人識別資訊。
3. **C2 總體判定：100% PUBLIC-SAFE**。

---

## 6. C3 Documentation 隱私隔離維持 (C3 Privacy Status Preservation)

在證實 GitHub 倉庫為 **`PUBLIC`** 後，C3 的處置要求升級為最高戒備：
- **C3 總檔案數**：102 檔。
- **20 份 `REVIEW-BEFORE-PUBLIC` 敏感文檔**：包含 Render 預覽服務名稱、內部絕對路徑、未發布架構弱點描述與授權狀態，若推送到公開倉庫將造成重大資訊洩漏。
- **現階段處置守則**：
  - **C3 Staging = PROHIBITED (嚴格禁止)**
  - **C3 Public Release = NOT CLEARED (未獲核准)**
  - **C3 Redaction = NOT COMPLETED (未完成脫敏)**
  - 全部 102 份文件維持留置於本地 Untracked 狀態，不得進行任何形式的 Staging 或 Push。

---

## 7. Batch 15 隱私掃描器可靠性審查 (Scanner Reliability Review)

對 Batch 15 執行過程進行追溯與可靠性檢驗：
1. **初始 Exit Code 1 原因**：
   - 經查為在 PowerShell 命令列中執行 `python -c "..."` 時，引數內的正則表達式特殊符號（如 `[\'\"]?([^\s\'\"]+)` 中的 `$` 與引號）被 PowerShell 解析器誤認為 PowerShell 語法，在呼叫 Python 之前即拋出語法錯誤中斷。此錯誤為命令列轉義問題，與待測檔案內容之安全性無關。
2. **後續獨立腳本執行**：
   - 隨後建立獨立檔案 `scratch/scan_c3_privacy.py` 執行，以 **Exit Code 0** 順利完成，精確掃描了全部 20 份文件，產出可信的匹配報告。
3. **誤報與漏報評估**：
   - 掃描器針對絕對路徑與服務名稱之正則匹配精確，且經本批次人工逐檔審閱交叉確認，20 份文檔確實含有不宜公開之內部資訊。
   - **結論**：Batch 15 的隱私審查結論高度可靠。

---

## 8. 清單完整性與防漂移核對 (Manifest Integrity)

比對 `docs/quality/PREVIEW_DEPLOYMENT_BATCH7_FINAL_MANIFEST.md`：
- C1 = 24 files
- C2 = 13 files
- C3 = 102 files
- 總候選檔案數 = 139 files
- **內容漂移 (Content Drift)**：C1 與 C2 共 37 檔內容雜湊維持 100% 穩定，**Drift = 0%**。
- **本報告定位**：`PREVIEW_DEPLOYMENT_BATCH16_REPORT.md` 明確標記為 **`OUTSIDE MANIFEST — EXCLUDED`**，絕不納入候選提交清單。

---

## 9. 最終授權就緒矩陣 (Final Authorization Readiness Matrix)

| 審查維度 (Gate) | 狀態 (Status) | 核心實證 (Evidence) | 剩餘風險 (Remaining Risk) |
| :--- | :---: | :--- | :--- |
| **Baseline Integrity** | **PASS** | `develop` 對齊 remote，Staged = 0，Modified = 29，Untracked = 110 | 無 |
| **Manifest Integrity** | **PASS** | 139 檔 100% 存在，集合互斥，內容 0 漂移 | 無 |
| **C1 Content Safety** | **PASS** | 24 檔逐檔審查通過，純前端與測試，0 機密 | 無 |
| **C2 Content Safety** | **PASS** | 13 檔逐檔審查通過，合成測試數據明確標記，0 真實金鑰 | 無 |
| **C3 Privacy Isolation**| **PASS** | 102 份文檔留置本機，20 份敏感文檔 100% 隔離 | C3 未來需專案脫敏方可公開 |
| **Repository Visibility**| **PASS (PUBLIC)** | 經 GitHub REST API 實證為 `PUBLIC` (`private: false`) | 需維持 C3 嚴禁推動之策略 |
| **Secret Scan** | **PASS** | 正則與人工雙重掃描，C1/C2 0 憑證外洩 | 無 |
| **Manual Review** | **PASS** | C1 24 檔與 C2 13 檔完成人工代碼級複核 | 無 |
| **Dry-run Integrity** | **PASS** | C1 與 C2 Staging Dry-run Exit Code 均為 0，Staged 維持 0 | 無 |
| **Production Isolation**| **PASS** | `origin/main`（`502ccbc`）獨立隔離，正式站 Auto-Deploy 零觸發 | 無 |
| **Cloud Preview** | **NOT READY FOR CLOUD VERIFICATION** | Render 預覽服務尚未建立，維持未驗證 | 雲端預覽待建立後實測 |

---

## 10. 懸掛風險評估 (Outstanding Risks)

1. **公開倉庫直接推動風險（已消除）**：
   - 因已證實倉庫為 Public，C1 與 C2 經逐檔確認無機密，可安全公開；C3 則透過實施「本機留置隔離」徹底消除外洩風險。
2. **雲端預覽未驗證風險（受控中）**：
   - 雲端服務尚未建立，目前僅完成本地代碼準備，待未來建立服務後再行公網驗收。

---

## 11. 最終判定 (Final Verdict)

$$\mathbf{FINAL\ VERDICT:\ PASS\ —\ C1/C2\ READY\ FOR\ USER\ AUTHORIZATION}$$
$$\mathbf{REPOSITORY\ VISIBILITY:\ PUBLIC\ (VERIFIED)}$$
$$\mathbf{C3\ STATUS:\ PROHIBITED\ FROM\ STAGING\ (LOCAL\ ONLY)}$$

**判定結論**：
- Commit 1（24 檔）與 Commit 2（13 檔）在公開倉庫條件下的內容安全性已獲得權威證實。
- 專案已具備進入「使用者正式 Staging 授權」之充分必要條件。

---

## 12. 嚴格非授權宣告 (Explicit Non-Authorization)

本報告特此嚴正重申：
- **非授權宣告**：本審查為唯讀核驗，**絕不代表使用者已授權執行 `git add`**。
- **不可標記**：本報告嚴禁被解讀為 `AUTHORIZED`、`STAGED`、`COMMITTED`、`PUSHED` 或 `DEPLOYED`。
- **本機現況**：Git Index 暫存檔案數（Staged）實測維持為 **`0`**，工作目錄 100% 完好。
- **正式進度**：正式 20 波開發進度嚴格鎖定維持在 **`49.166860%`**。

---

## 13. 下一步建議行動 (Next Recommended Action)

- **若專案負責人核准 Staging**：
  - 可正式啟動 **Preview Deployment Batch 17（Commit 1 & Commit 2 Staging Execution）**，在專案負責人明確授權下，依序執行精確逐檔之 `git add` 與 `git commit`。
- **若暫不推動至遠端**：
  - 可先於本地完成提交，暫緩 `git push`，待進一步評估。
