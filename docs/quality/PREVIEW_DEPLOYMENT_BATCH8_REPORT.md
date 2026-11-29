# CODE TO KNOW｜Preview Deployment Batch 8
## Staging Dry-Run & Pre-Commit Safety Gate 稽核報告

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **基準日期**：2026-11-22
- **專案路徑**：`C:\Users\user\Documents\CODE-TO-KNOW`
- **目標分支**：`develop`
- **HEAD Commit SHA**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **遠端倉庫**：`origin` -> `https://github.com/Leonjay990414/CODE-TO-KNOW.git`
- **正式生產分支**：`origin/main` (`502ccbc641c09ab1598fa105f5a6d98cc685dcd8`)，實體隔離保護
- **本批性質**：**Git Staging Dry-Run 唯讀模擬與 Pre-Commit 安全閘門審查**

---

## 1. Batch 8 執行摘要

本批次依據 `docs/quality/PREVIEW_DEPLOYMENT_BATCH7_FINAL_MANIFEST.md` 凍結之清單，針對預計先行提交之 **Commit 1 (Quality & Preview Runtime Core, 24 檔)** 與 **Commit 2 (Backend Security & Tools, 13 檔)** 進行了完整的 Git Staging Dry-Run (`git add --dry-run`) 模擬測試，並核驗敏感資訊防護與 Commit 3 隱私隔離。

### 核心成果與閘門裁決：
1. **Commit 1 Dry-Run (24 檔)**：**完全通過 (`PASS`)**。24 個檔案實體存在、0 重複、0 忽略、0 警告，Dry-Run 模擬完成，退出碼為 0。
2. **Commit 2 Dry-Run (13 檔)**：**觸發安全閘門阻斷 (`BLOCKED`)**。
   - 13 個檔案均實體存在且無路徑錯誤、與 Commit 1 零重疊 ($C_1 \cap C_2 = \emptyset$)。
   - 然而，執行標準 `git add --dry-run` 時，發現 `.agents/rules/03-backend-and-api.md` 與 `.agents/rules/05-ai-features.md` 命中 `.gitignore:38` 之 `.agents/` 規則，導致 Git 標準暫存指令輸出警告並以退出碼 1 中止（`exit code 1: The following paths are ignored by one of your .gitignore files: .agents`）。
   - 經技術核驗：該 2 檔自歷史提交以來已受 Git 追蹤（Tracked in HEAD），但在未附加強制旗標 `-f` 或未將 `.gitignore` 補充白名單 `!.agents/rules/` 前，標準 `git add <paths>` 無法無阻礙執行。
3. **Commit 3 隱私防護 (102 檔)**：100% 隔離未觸碰，82 份 `PUBLIC-SAFE` 與 20 份 `REVIEW-BEFORE-PUBLIC` 完好保存在工作區，未被任何暫存指令納入。
4. **Git 狀態保護**：全程嚴格唯讀，Dry-Run 後 Staged files 保持為 **0**，29 個 Modified 檔案與 110 個 Untracked 檔案 100% 完整無損。
5. **最終閘門判定**：**`BLOCKED — DRY-RUN FAILURE`**（因 Commit 2 存在 `.gitignore` 阻擋規則，需待處置確認）。

---

## 2. Git Baseline (即時基準核驗)

在執行任何 Dry-Run 前，實際驗證工作目錄與分支狀態：

```text
================================================================================
Git Baseline Preflight Check
================================================================================
Current Branch        : develop
HEAD Commit SHA       : bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab
origin/develop Commit : bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab (Ahead = 0, Behind = 0)
origin/main Commit    : 502ccbc641c09ab1598fa105f5a6d98cc685dcd8 (Untouched)
Staged (Index) Files  : 0
Modified Tracked Files: 29
Untracked Files (Pre) : 110
Deleted Files         : 0
Merge Conflicts       : 0
================================================================================
```

---

## 3. Commit 1 Dry-Run 結果 (24 檔)

依據 Final Manifest 所載 24 檔，以明確檔案路徑執行 `git add --dry-run -- <24 paths>`：

- **模擬指令**：`git add --dry-run -- frontend/index.html ... (24 個明確路徑)`
- **退出碼**：`0` (成功)
- **檔案存在性檢查**：24/24 通過 (100%)
- **重複與重疊檢查**：0 重複、0 額外檔案
- **Git Ignore 檢查**：0 命中 (無任何檔案被忽略)
- **路徑有效性**：24/24 正常

### Commit 1 模擬暫存輸出日誌：
```text
add 'frontend/index.html'
add 'frontend/src/app/App.tsx'
add 'frontend/src/components/AuthLoadingView.tsx'
add 'frontend/src/components/FeedbackModal.tsx'
add 'frontend/src/components/Footer.tsx'
add 'frontend/src/components/Hero.tsx'
add 'frontend/src/components/Navbar.tsx'
add 'frontend/src/components/NotificationCenterModal.tsx'
add 'frontend/src/components/StudentTeacherDual.tsx'
add 'frontend/src/hooks/useRouteSeo.ts'
add 'frontend/src/pages/public/AICoachPage.tsx'
add 'frontend/src/pages/public/TeacherDashboardPage.tsx'
add 'frontend/src/pages/public/TheoryPracticePage.tsx'
add 'frontend/src/pages/student/practical/PracticalDetailPage.tsx'
add 'frontend/src/pages/student/practical/PracticalLessonPage.tsx'
add 'frontend/src/styles/base.css'
add 'frontend/src/styles/components.css'
add 'frontend/src/styles/tokens.css'
add 'frontend/src/utils/practicalSandboxEngine.ts'
add 'prototype/README.md'
add 'frontend/src/components/ErrorBoundary.tsx'
add 'frontend/src/utils/lazyWithRetry.ts'
add 'frontend/tests/error-boundary.test.tsx'
add 'frontend/tests/route-lazy-loading.test.tsx'
```

---

## 4. Commit 2 Dry-Run 結果 (13 檔)

依據 Final Manifest 所載 13 檔，以明確檔案路徑執行 `git add --dry-run -- <13 paths>`：

- **檔案存在性檢查**：13/13 通過 (100% 存在於磁碟)
- **重複與重疊檢查**：0 重複、與 Commit 1 重疊為 0
- **標準 Dry-Run 指令**：`git add --dry-run -- backend/src/app.ts ... (13 個明確路徑)`
- **標準指令退出碼**：`1` (**失敗 / 觸發阻斷**)
- **標準指令 Stderr 輸出**：
  ```text
  The following paths are ignored by one of your .gitignore files:
  .agents
  hint: Use -f if you really want to add them.
  hint: Disable this message with "git config set advice.addIgnoredFile false"
  ```
- **受阻檔案**：
  1. `.agents/rules/03-backend-and-api.md`
  2. `.agents/rules/05-ai-features.md`
- **強制 Dry-Run 模式比對**：
  - 執行 `git add --dry-run -f -- <13 paths>` 時退出碼為 `0`，13 檔全數正常模擬加入。
  - 執行 `git add --dry-run -u` 單獨模擬該 2 檔時退出碼為 `0`。

---

## 5. Dry-Run 檔案逐項驗證總表

| # | 套件 | 檔案相對路徑 | Git 狀態 | 磁碟存在 | Git Ignore 命中 | Dry-Run 狀態 |
| :-: | :---: | :--- | :---: | :---: | :---: | :---: |
| 1 | C1 | `frontend/index.html` | M | YES | NO |  PASS |
| 2 | C1 | `frontend/src/app/App.tsx` | M | YES | NO |  PASS |
| 3 | C1 | `frontend/src/components/ErrorBoundary.tsx` | ?? | YES | NO |  PASS |
| 4 | C1 | `frontend/src/utils/lazyWithRetry.ts` | ?? | YES | NO |  PASS |
| 5 | C1 | `frontend/tests/error-boundary.test.tsx` | ?? | YES | NO |  PASS |
| 6 | C1 | `frontend/tests/route-lazy-loading.test.tsx` | ?? | YES | NO |  PASS |
| 7 | C1 | `frontend/src/components/AuthLoadingView.tsx` | M | YES | NO |  PASS |
| 8 | C1 | `frontend/src/components/FeedbackModal.tsx` | M | YES | NO |  PASS |
| 9 | C1 | `frontend/src/components/Footer.tsx` | M | YES | NO |  PASS |
| 10 | C1 | `frontend/src/components/Hero.tsx` | M | YES | NO |  PASS |
| 11 | C1 | `frontend/src/components/Navbar.tsx` | M | YES | NO |  PASS |
| 12 | C1 | `frontend/src/components/NotificationCenterModal.tsx` | M | YES | NO |  PASS |
| 13 | C1 | `frontend/src/components/StudentTeacherDual.tsx` | M | YES | NO |  PASS |
| 14 | C1 | `frontend/src/hooks/useRouteSeo.ts` | M | YES | NO |  PASS |
| 15 | C1 | `frontend/src/pages/public/AICoachPage.tsx` | M | YES | NO |  PASS |
| 16 | C1 | `frontend/src/pages/public/TeacherDashboardPage.tsx` | M | YES | NO |  PASS |
| 17 | C1 | `frontend/src/pages/public/TheoryPracticePage.tsx` | M | YES | NO |  PASS |
| 18 | C1 | `frontend/src/pages/student/practical/PracticalDetailPage.tsx` | M | YES | NO |  PASS |
| 19 | C1 | `frontend/src/pages/student/practical/PracticalLessonPage.tsx` | M | YES | NO |  PASS |
| 20 | C1 | `frontend/src/styles/base.css` | M | YES | NO |  PASS |
| 21 | C1 | `frontend/src/styles/components.css` | M | YES | NO |  PASS |
| 22 | C1 | `frontend/src/styles/tokens.css` | M | YES | NO |  PASS |
| 23 | C1 | `frontend/src/utils/practicalSandboxEngine.ts` | M | YES | NO |  PASS |
| 24 | C1 | `prototype/README.md` | M | YES | NO |  PASS |
| 25 | C2 | `backend/src/app.ts` | M | YES | NO |  PASS |
| 26 | C2 | `backend/src/middleware/csrf.ts` | M | YES | NO |  PASS |
| 27 | C2 | `backend/src/middleware/error-handler.ts` | M | YES | NO |  PASS |
| 28 | C2 | `backend/src/modules/admin/admin.routes.ts` | M | YES | NO |  PASS |
| 29 | C2 | `backend/src/modules/classrooms/classroom.routes.ts` | M | YES | NO |  PASS |
| 30 | C2 | `backend/src/modules/teachers/teacher.routes.ts` | M | YES | NO |  PASS |
| 31 | C2 | `backend/tests/safe-error-logger.test.ts` | M | YES | NO |  PASS |
| 32 | C2 | `.agents/rules/03-backend-and-api.md` | M | YES | **YES (.agents/)** |  **BLOCKED** (exit 1) |
| 33 | C2 | `.agents/rules/05-ai-features.md` | M | YES | **YES (.agents/)** |  **BLOCKED** (exit 1) |
| 34 | C2 | `backend/tests/csrf-protection.test.ts` | ?? | YES | NO |  PASS |
| 35 | C2 | `frontend/src/utils/practicalTaskCodeMap.ts` | ?? | YES | NO |  PASS |
| 36 | C2 | `frontend/tests/practical-task-code-map.test.ts` | ?? | YES | NO |  PASS |
| 37 | C2 | `games/README.md` | ?? | YES | NO |  PASS |

---

## 6. Commit 1 / Commit 2 隔離性複核 (Isolation Check)

- **交集驗證**：$C_1 \cap C_2 = \emptyset$（0 重疊）。
- **文件包隔離**：$C_1$ 僅含前端原型說明 `prototype/README.md`，完全不含 `docs/` 文件。
- **品質修復包隔離**：$C_2$ 完全不含 $C_1$ 之 ErrorBoundary、lazy 載入與前端樣式代碼。
- **Commit 3 隔離**：$C_1$ 與 $C_2$ 完全不含 $C_3$ 之 102 份規劃、結案與稽核報告。
- **非核定資產隔離**：$C_1$ 與 $C_2$ 均不含任何資料庫 dump、金鑰、本地環境設定檔。

---

## 7. Commit 3 公開性閘門複核 (Public Safety Recheck)

本批次恪守操作邊界，**未對 Commit 3 執行任何 Staging 或 Dry-Run**。

- **Commit 3 總數**：102 檔
- **`PUBLIC-SAFE`**：82 檔（專案總導引、Wave 0~2 權威架構、官方技術稽核）
- **`REVIEW-BEFORE-PUBLIC`**：20 檔（P08 規劃 6 份、獨立品質審核與部署批次報告 14 份）
- **遠端倉庫公開性**：因本機無認證存取，客觀標記為 `UNKNOWN`
- **隔離確認**：$C_1$ 與 $C_2$ 的 Dry-Run 指令均使用絕對路徑清單，完全無 `.` 或 `-A`，絕無意外夾帶 $C_3$ 任何文件的風險。

---

## 8. Git Ignore 與機密檔案防護核驗 (Sensitive File Safety)

針對專案常見機密與大型資產進行唯讀 `git check-ignore -v` 核驗：

| 檢查項目 | 磁碟狀態 | `.gitignore` 比對結果 | 防護結論 |
| :--- | :---: | :--- | :---: |
| `.env` | 存在 | `.gitignore:4:.env` |  PASS (安全阻斷) |
| `backend/.env` | 存在 | `.gitignore:4:.env` |  PASS (安全阻斷) |
| `frontend/.env` | 存在 | `.gitignore:4:.env` |  PASS (安全阻斷) |
| `.env.production` | 不存在 | `.gitignore:5:.env.*` |  PASS (規則涵蓋) |
| `.env.local` | 不存在 | `.gitignore:5:.env.*` |  PASS (規則涵蓋) |
| `900060A19.mp3` | 存在 | `.gitignore:23:/900060A19.mp3` |  PASS (安全阻斷) |
| `173003B13.7z` | 存在 | `.gitignore:27:/173003B13.7z` |  PASS (安全阻斷) |
| `node_modules/` | 存在 | `.gitignore:1:node_modules/` |  PASS (安全阻斷) |
| `frontend/dist/` | 存在 | `.gitignore:2:dist/` |  PASS (安全阻斷) |
| `scratch/` | 存在 | `.gitignore:30:scratch/` |  PASS (安全阻斷) |
| `tmp/` | 存在 | `.gitignore:31:tmp/` |  PASS (安全阻斷) |

核驗結論：**所有本地環境變數、大檔案、建置輸出與暫存目錄均受 `.gitignore` 嚴格保護，且未列入 Commit 1 或 Commit 2 清單中**。

---

## 9. Dry-Run 後 Git 狀態再確認

執行 Dry-Run 與驗證後，立即比對 Git 實際狀態：

```text
================================================================================
Post Dry-Run Working Tree Status
================================================================================
$ git diff --cached --stat
(Empty - Staged = 0)

$ git diff --cached --name-only
(Empty - Staged = 0)

$ git status --short
 M (29 modified files unchanged)
?? (110 untracked files unchanged)

HEAD SHA: bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab (Unchanged)
develop : Up to date with origin/develop (Unchanged)
main    : 502ccbc641c09ab1598fa105f5a6d98cc685dcd8 (Untouched)
================================================================================
```

確認結果：**Dry-Run 指令完全未對 Git 暫存區產生任何寫入或狀態改變**。

---

## 10. 失敗、警告與限制事項

1. **Commit 2 標準 Dry-Run 阻斷 (`BLOCKED`)**：
   - **根本原因**：在過去歷史 Commit `85f4fb2` 中，`.gitignore` 第 38 行新增了 `.agents/` 規則（本意為忽略本機 agent 快取與技能）。然而專案既有的規範文檔 `.agents/rules/*.md` 早已納入版本控制。
   - **Git 行為**：使用明確路徑 `git add -- <path>` 暫存已被忽略規則涵蓋的檔案時，Git 預設視為衝突並拒絕加入（Exit Code 1）。
   - **規範限制**：本批次為唯讀檢查，禁止修改 `.gitignore`。
2. **Commit 1 完全可執行**：
   - Commit 1 的 24 個檔案完全未受任何 `.gitignore` 規則干擾，可隨時在獲得正式授權後執行暫存。

---

## 11. 下一階段建議處置方案

針對 Commit 2 的 `.agents/` 阻斷問題，提供以下 3 種技術處理路徑供決策：

- **方案 A (推薦：精確白名單規則)**：
  在 `.gitignore` 的 `.agents/` 下方新增例外規則 `!.agents/rules/`，允許專案架構規範納入版本控制，同時持續忽略其他 agent 暫存檔。完成後 Commit 2 即可使用標準 `git add` 零警告加入。
- **方案 B (授權使用 `-f` 旗標)**：
  在後續正式執行 Commit 2 Staging 時，針對該 2 個受影響的檔案授權使用 `git add -f .agents/rules/...`，其餘 11 檔維持標準加入。
- **方案 C (分包排除或更新)**：
  使用 `git add -u .agents/rules/...`（因該 2 檔已是 tracked，`-u` 更新模式不會觸發忽略警告）。

---

## 12. Final Verdict

# **`BLOCKED — DRY-RUN FAILURE`**

- **判定依據**：
  - Commit 1 (24 檔) 模擬暫存完全成功 (`PASS`)。
  - Commit 2 (13 檔) 於標準 `git add --dry-run` 模式下，因 `.agents/rules/03-backend-and-api.md` 與 `.agents/rules/05-ai-features.md` 命中 `.gitignore:38:.agents/` 規則而傳回 Exit Code 1，不符合「無被忽略檔案」與「Dry-Run 成功」之標準前置條件。
- **後續狀態**：**停止所有 Git 寫入操作。未執行任何 Staging、Commit、Push 或 Deploy**。待確認 Commit 2 處置方案後再行重測或推進。
