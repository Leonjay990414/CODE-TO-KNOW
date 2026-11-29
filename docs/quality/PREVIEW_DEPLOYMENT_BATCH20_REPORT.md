# CODE TO KNOW｜Preview Deployment Batch 20
## Verified Two-Commit Local Execution 執行報告
### 密級標註：`REVIEW-BEFORE-PUBLIC / STRICTLY LOCAL UNTIL REVIEWED` (因遠端儲存庫為公開，本報告嚴禁提交至遠端)

---

## 1. 任務執行概述 (Executive Summary)

本報告為 **Preview Deployment Batch 20** 之正式產出。在獲得使用者對專案各階段工作之明確授權下，本批次針對 Batch 19 已驗證暫存（Staged）之 37 個核定檔案，完成**兩筆獨立 Local Commits 之建立與驗證**，保留清晰、模組化且具可追溯性之版本控制歷史。

### 1.1 核心成果摘要
1. **執行前基準驗證通過 (Pre-Commit Safety Check PASS)**：
   - 工作分支確為 `develop`，基準 HEAD 指向 `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`，與 `origin/develop` 保持對齊。
   - 37 個已暫存檔案經差異安全掃描（Diff Security Scan），未包含任何敏感憑證、金鑰或生產環境設定。
2. **Commit 1 (C1: 前端核心與預覽改善) 精確建立**：
   - Commit Hash：`dd13866e0159132fc806b500360e494b605224c0` (Short: `dd13866`)
   - Commit Subject：`feat(preview): finalize frontend runtime and loading improvements`
   - 包含檔案：**精確 24 檔**，無任何 C2 或 C3 檔案混入。
3. **Commit 2 (C2: 後端安全與題組支援) 精確建立**：
   - Commit Hash：`7a95bde21fc04cb372ef6b8f9faa66e2d9ac54fd` (Short: `7a95bde`)
   - Commit Subject：`fix(preview): harden backend security and practical task support`
   - 包含檔案：**精確 13 檔**（9 檔追蹤更新 + 4 檔新增檔案），無任何 C1 或 C3 檔案混入。
4. **兩次提交合併驗證 (Combined 37 Files Verified)**：
   - `git diff HEAD~2..HEAD --name-only` 精確回傳 **37 檔**。
   - `git diff HEAD~2..HEAD --stat` 統計：`37 files changed, 2459 insertions(+), 213 deletions(-)`。
5. **C3 Documentation 100% 隔離維持**：
   - C3 全部 102 份專案文件維持本機 Untracked 狀態，兩筆 Commit 中 **0 份** C3 文件。
6. **嚴格安全邊界遵守**：
   - 未執行 `git push`（`origin/develop` 保持在 `bbcfe75`）。
   - 正式分支 `origin/main` 保持在 `502ccbc` 零接觸。
   - 未建立或觸發 Render 服務，未修改資料庫或環境變數。

---

## 2. 執行前基準狀態核驗 (Pre-Commit Baseline)

在建立 Commit 前執行的 Preflight 安全查核：

| 檢查項目 | 預期基準值 | 實測核驗值 | 判定 |
| :--- | :--- | :--- | :--- |
| **儲存庫名稱** | `CODE-TO-KNOW` | `CODE-TO-KNOW` | ✅ PASS |
| **當前分支 (Branch)** | `develop` | `develop` | ✅ PASS |
| **執行前 HEAD Commit** | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | ✅ PASS |
| **遠端對齊 (origin/develop)** | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | ✅ PASS (0 Ahead, 0 Behind) |
| **正式生產分支 (origin/main)** | `502ccbc641c09ab1598fa105f5a6d98cc685dcd8` | `502ccbc641c09ab1598fa105f5a6d98cc685dcd8` | ✅ PASS (完全隔離) |
| **暫存區總數 (Staged Count)** | 37 檔 | 37 檔 | ✅ PASS |
| **暫存敏感憑證掃描** | 0 處匹配 | 0 處匹配 | ✅ PASS (SAFE) |

---

## 3. Commit 1 (C1) 執行紀錄與檔案清單

### 3.1 提交元數據
- **Commit Hash**：`dd13866e0159132fc806b500360e494b605224c0`
- **Short Hash**：`dd13866`
- **Subject**：`feat(preview): finalize frontend runtime and loading improvements`
- **統計數據**：`24 files changed, 1532 insertions(+), 195 deletions(-)`
- **新增模式 (Create Mode)**：
  - `create mode 100644 frontend/src/components/ErrorBoundary.tsx`
  - `create mode 100644 frontend/src/utils/lazyWithRetry.ts`
  - `create mode 100644 frontend/tests/error-boundary.test.tsx`
  - `create mode 100644 frontend/tests/route-lazy-loading.test.tsx`

### 3.2 Commit 1 精確 24 檔案清單
```
1.  frontend/index.html
2.  frontend/src/app/App.tsx
3.  frontend/src/components/AuthLoadingView.tsx
4.  frontend/src/components/ErrorBoundary.tsx
5.  frontend/src/components/FeedbackModal.tsx
6.  frontend/src/components/Footer.tsx
7.  frontend/src/components/Hero.tsx
8.  frontend/src/components/Navbar.tsx
9.  frontend/src/components/NotificationCenterModal.tsx
10. frontend/src/components/StudentTeacherDual.tsx
11. frontend/src/hooks/useRouteSeo.ts
12. frontend/src/pages/public/AICoachPage.tsx
13. frontend/src/pages/public/TeacherDashboardPage.tsx
14. frontend/src/pages/public/TheoryPracticePage.tsx
15. frontend/src/pages/student/practical/PracticalDetailPage.tsx
16. frontend/src/pages/student/practical/PracticalLessonPage.tsx
17. frontend/src/styles/base.css
18. frontend/src/styles/components.css
19. frontend/src/styles/tokens.css
20. frontend/src/utils/lazyWithRetry.ts
21. frontend/src/utils/practicalSandboxEngine.ts
22. frontend/tests/error-boundary.test.tsx
23. frontend/tests/route-lazy-loading.test.tsx
24. prototype/README.md
```
- **審核結果**：24 / 24 精確吻合 C1 核定清單，無提前混入 C2，無 C3 文件。

---

## 4. Commit 2 (C2) 執行紀錄與檔案清單

### 4.1 提交元數據
- **Commit Hash**：`7a95bde21fc04cb372ef6b8f9faa66e2d9ac54fd`
- **Short Hash**：`7a95bde`
- **Subject**：`fix(preview): harden backend security and practical task support`
- **統計數據**：`13 files changed, 927 insertions(+), 18 deletions(-)`
- **新增模式 (Create Mode)**：
  - `create mode 100644 backend/tests/csrf-protection.test.ts`
  - `create mode 100644 frontend/src/utils/practicalTaskCodeMap.ts`
  - `create mode 100644 frontend/tests/practical-task-code-map.test.ts`
  - `create mode 100644 games/README.md`

### 4.2 Commit 2 精確 13 檔案清單
```
Tracked Updates (9 檔):
1.  .agents/rules/03-backend-and-api.md
2.  .agents/rules/05-ai-features.md
3.  backend/src/app.ts
4.  backend/src/middleware/csrf.ts
5.  backend/src/middleware/error-handler.ts
6.  backend/src/modules/admin/admin.routes.ts
7.  backend/src/modules/classrooms/classroom.routes.ts
8.  backend/src/modules/teachers/teacher.routes.ts
9.  backend/tests/safe-error-logger.test.ts

Untracked Additions (4 檔):
10. backend/tests/csrf-protection.test.ts
11. frontend/src/utils/practicalTaskCodeMap.ts
12. frontend/tests/practical-task-code-map.test.ts
13. games/README.md
```
- **審核結果**：13 / 13 精確吻合 C2 核定清單，無任何多餘或缺漏。

---

## 5. 兩次提交合併比對 (Combined 37-File Verification)

執行 `git diff HEAD~2..HEAD --stat` 與 `--name-only` 實測：

```
.agents/rules/03-backend-and-api.md                |  42 ++
.agents/rules/05-ai-features.md                    |  53 +++
backend/src/app.ts                                 |   9 +-
backend/src/middleware/csrf.ts                     |  20 +-
backend/src/middleware/error-handler.ts            |  50 ++-
backend/src/modules/admin/admin.routes.ts          |   3 -
backend/src/modules/classrooms/classroom.routes.ts |   4 -
backend/src/modules/teachers/teacher.routes.ts     |   2 -
backend/tests/csrf-protection.test.ts              | 198 +++++++++
backend/tests/safe-error-logger.test.ts            | 159 ++++++-
frontend/index.html                                |  29 +-
frontend/src/app/App.tsx                           | 276 ++++++++----
frontend/src/components/AuthLoadingView.tsx        |   2 +-
frontend/src/components/ErrorBoundary.tsx          | 493 +++++++++++++++++++++
frontend/src/components/FeedbackModal.tsx          |   6 +-
frontend/src/components/Footer.tsx                 |   8 +-
frontend/src/components/Hero.tsx                   |   4 +-
frontend/src/components/Navbar.tsx                 |   6 +-
frontend/src/components/NotificationCenterModal.tsx |   2 +-
frontend/src/components/StudentTeacherDual.tsx     |   4 +-
frontend/src/hooks/useRouteSeo.ts                  |  16 +-
frontend/src/pages/public/AICoachPage.tsx          |  23 +
frontend/src/pages/public/TeacherDashboardPage.tsx |   8 +-
frontend/src/pages/public/TheoryPracticePage.tsx   |  25 +-
frontend/src/pages/student/practical/PracticalDetailPage.tsx |   4 +-
frontend/src/pages/student/practical/PracticalLessonPage.tsx  |   2 +-
frontend/src/styles/base.css                       |   9 +-
frontend/src/styles/components.css                 |  51 ++-
frontend/src/styles/tokens.css                     |  23 +
frontend/src/utils/lazyWithRetry.ts                |  96 ++++
frontend/src/utils/practicalSandboxEngine.ts       |   4 +-
frontend/src/utils/practicalTaskCodeMap.ts         | 186 ++++++++
frontend/tests/error-boundary.test.tsx             | 259 +++++++++++
frontend/tests/practical-task-code-map.test.ts     | 179 ++++++++
frontend/tests/route-lazy-loading.test.tsx         | 258 +++++++++++
games/README.md                                    |  40 ++
prototype/README.md                                | 119 +++--
37 files changed, 2459 insertions(+), 213 deletions(-)
```

- **總變更檔案數**：**精確 37 檔**（$24 + 13 = 37$）。
- **數學閉合度**：與 Batch 7 / Batch 18 / Batch 19 核定範圍 100% 吻合。

---

## 6. Post-Commit Git 狀態與分支核驗

### 6.1 `git log -2 --oneline`
```
7a95bde fix(preview): harden backend security and practical task support
dd13866 feat(preview): finalize frontend runtime and loading improvements
```

### 6.2 `git status`
```
On branch develop
Your branch is ahead of 'origin/develop' by 2 commits.
  (use "git push" to publish your local commits)

Untracked files:
  (use "git add <file>..." to include in what will be committed)
	docs/README.md
	docs/master/wave0/
	docs/master/wave1/
	docs/master/wave2/
	docs/master/wave3/batch1/W3B1_CURRENT_SYSTEM_AUDIT.md
	docs/master/wave3/batch1/W3B1_GAP_ANALYSIS.md
	docs/master/wave3/batch1/W3B1_IMPLEMENTATION_APPROVAL_GATE.md
	docs/master/wave3/batch1/W3B1_IMPLEMENTATION_PLAN.md
	docs/master/wave3/batch1/W3B1_TEST_PLAN.md
	docs/master/wave3/batch1/W3B1_UID_SCOPE_AND_TRACEABILITY.md
	docs/quality/

nothing added to commit but untracked files present (use "git add" to track)
```

- **Index 狀態**：完全乾淨（無待提交的追蹤變更）。
- **develop 分支**：Ahead 2 commits, Behind 0 commits。
- **origin/develop**：保持在 `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`（未 Push）。
- **origin/main**：保持在 `502ccbc641c09ab1598fa105f5a6d98cc685dcd8`（未受任何影響）。

---

## 7. C3 文檔強制隔離確認 (C3 Exclusion Confirmation)

- **C3 總檔案數**：102 份文件。
- **Commit 歷史核查**：在 `git log -2` 包含的所有變更檔案中，無任何以 `docs/` 開頭之路徑。
- **本機工作目錄**：所有 `docs/` 文件維持純本地 Untracked 狀態，隔離率 100%。

---

## 8. 推送、雲端與生產狀態宣告 (Push / Render / Production Status)

- **Git Push**：**未執行 (0 次推送)**
- **Render Web Service 建立**：**未執行**
- **雲端部署觸發**：**未執行**
- **生產正式站 (Production)**：**完全隔離維持**
- **資料庫或環境變數**：**未作任何變更**

---

## 9. 問題與處置紀錄 (Issues and Remediation)

- **執行過程**：無任何異常中斷、無衝突、無非預期檔案混入。
- **處置**：透過從 Index 先行移除非本筆提交檔案（`git restore --staged`）再依序分組提交之標準流程，達成嚴格且乾淨的二階段提交歷史。

---

## 10. 最終判定 (Final Verdict)

$$\mathbf{FINAL\ VERDICT:\ PASS\ —\ BOTH\ COMMITS\ CREATED\ —\ 37\ FILES\ VERIFIED\ —\ READY\ FOR\ PREVIEW\ PUSH}$$

**判定說明**：
- 本地 2 筆 Commit 已成功建立，元數據與提交訊息符合規範。
- 37 個核定檔案精確歸屬於 Commit 1（24 檔）與 Commit 2（13 檔）。
- C3 102 份專案文件維持 100% 隔離未追蹤。
- 儲存庫已具備進入下一步 **Preview Push / Preview Service 部署** 之完整準備度。
