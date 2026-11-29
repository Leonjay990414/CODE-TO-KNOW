# CODE TO KNOW｜Preview Deployment Batch 19
## Authorized Exact-File Git Staging Execution 執行完成報告
### 密級標註：`REVIEW-BEFORE-PUBLIC / STRICTLY LOCAL UNTIL REVIEWED` (因遠端儲存庫為公開，本報告嚴禁提交至遠端)

---

## 1. 任務執行概述 (Executive Summary)

本報告為 **Preview Deployment Batch 19** 之正式產出。在獲得使用者明確授權執行 Git Staging 之下，本批次完成原定 **37 個核定檔案之精確 Git Staging** 作業，嚴格排除未核定檔案與全部 C3 文件。

### 1.1 核心成果摘要
1. **執行前 SHA-256 數位指紋 100% 吻合**：全部 37 個核定檔案在 Staging 前逐一重新計算 SHA-256，與 Batch 18 基線記錄 100% 精確匹配，確認代碼 0 漂移、0 變更。
2. **精確分組 Staging 完成**：
   - **Commit 1 (Quality & Preview Runtime Core)**：精確暫存 **24 檔**。
   - **Commit 2 Tracked Updates**：使用 `git add -u` 精確暫存 **9 檔**。
   - **Commit 2 Untracked Additions**：精確暫存 **4 檔**。
   - **總暫存檔案數 (Total Staged)**：$\mathbf{24 + 9 + 4 = 37}$ 檔，無任何多餘或遺漏（Extra = 0, Missing = 0）。
3. **C3 Documentation 100% 隔離維持**：C3 全部 102 份專案文件（包含 20 份 `REVIEW-BEFORE-PUBLIC` 敏感文檔）**全數未進入 Staging**，完整保留於本機 Untracked 狀態。
4. **嚴格停止邊界落實**：未執行 `git commit`、未執行 `git push`、未操作 Render、未執行任何部署。

---

## 2. 基準狀態驗證 (Preflight Results)

現場即時核驗 Git 狀態與遠端對齊情形：

| 檢查項目 | 基準預期值 | 實測核驗值 | 狀態評定 |
| :--- | :--- | :--- | :--- |
| **儲存庫名稱** | `CODE-TO-KNOW` | `CODE-TO-KNOW` | ✅ 一致 |
| **GitHub 可見性** | `PUBLIC` | `PUBLIC` | ✅ 一致 |
| **當前分支 (Branch)** | `develop` | `develop` | ✅ 一致 |
| **本地 HEAD Commit** | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | ✅ 一致 |
| **遠端對齊 (origin/develop)** | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab` | ✅ 對齊 (0 Ahead, 0 Behind) |
| **正式生產分支 (origin/main)** | `502ccbc641c09ab1598fa105f5a6d98cc685dcd8` | `502ccbc641c09ab1598fa105f5a6d98cc685dcd8` | ✅ 實體隔離 (零接觸) |
| **衝突狀態 (Conflicts)** | 0 | 0 | ✅ 無衝突 |

---

## 3. 分支與 HEAD 基準核對 (Branch / HEAD / Origin Verification)

- **分支狀態**：`develop` 分支目前指向 `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`，與遠端 `origin/develop` 保持一致。
- **生產分支狀態**：`origin/main` 鎖定在 `502ccbc641c09ab1598fa105f5a6d98cc685dcd8`，無任何合併、切換或寫入。

---

## 4. Batch 18 Manifest 來源依據 (Batch 18 Manifest Source)

本批次採納之 Staging 檔案清單、分組結構與路徑，嚴格依循：
- `docs/quality/PREVIEW_DEPLOYMENT_BATCH18_REPORT.md`
- `docs/quality/PREVIEW_DEPLOYMENT_BATCH7_FINAL_MANIFEST.md`

無任何路徑猜測、替換或自訂路徑。

---

## 5. 執行前 SHA-256 數位指紋驗證結果 (SHA-256 Verification Results)

在執行任何 `git add` 之前，對 37 個核定檔案執行加密雜湊重算，比對結果如下：

| 分組 | 檔案數 | 驗證通過數 | 雜湊不符數 | 缺失檔案數 | 判定 |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Commit 1 (Quality Core)** | 24 | 24 | 0 | 0 | **100% MATCH** |
| **Commit 2 Tracked Updates** | 9 | 9 | 0 | 0 | **100% MATCH** |
| **Commit 2 Untracked Additions**| 4 | 4 | 0 | 0 | **100% MATCH** |
| **總計** | **37** | **37** | **0** | **0** | **ALL 37 MATCHED (PASS)** |

---

## 6. Commit 1 暫存統計 (C1 Staged Count)

- **預期數量**：24 files
- **實測暫存數量**：**24 files (100%)**
- **包含**：
  - 20 個 Modified 檔案（包含 `frontend/index.html`、`frontend/src/app/App.tsx` 等）。
  - 4 個 Untracked 檔案（`ErrorBoundary.tsx`、`lazyWithRetry.ts`、`error-boundary.test.tsx`、`route-lazy-loading.test.tsx`）。

---

## 7. Commit 2 Tracked 暫存統計 (C2 Tracked Staged Count)

- **預期數量**：9 files
- **實測暫存數量**：**9 files (100%)**
- **執行方式**：`git add -u -- <9 exact paths>`
- **包含**：`backend/src/app.ts`、`csrf.ts`、`error-handler.ts`、`admin.routes.ts`、`classroom.routes.ts`、`teacher.routes.ts`、`safe-error-logger.test.ts`、`.agents/rules/03-backend-and-api.md`、`.agents/rules/05-ai-features.md`。

---

## 8. Commit 2 Untracked 暫存統計 (C2 Untracked Staged Count)

- **預期數量**：4 files
- **實測暫存數量**：**4 files (100%)**
- **執行方式**：`git add -- <4 exact paths>`
- **包含**：`backend/tests/csrf-protection.test.ts`、`frontend/src/utils/practicalTaskCodeMap.ts`、`frontend/tests/practical-task-code-map.test.ts`、`games/README.md`。

---

## 9. 總暫存檔案統計 (Total Staged Count)

$$\mathbf{C_1\ (24)\ +\ C_{2,\text{tracked}}\ (9)\ +\ C_{2,\text{untracked}}\ (4)\ =\ 37\ Files}$$
- 實測命令 `git diff --cached --name-only` 輸出恰為 **37 行**。
- 無任何未核定檔案混入，多餘檔案數（Extra）為 **0**，遺漏檔案數（Missing）為 **0**。

---

## 10. 精確已暫存檔案清單 (Exact Staged File List)

經 `git diff --cached --name-only` 實測，暫存區（Git Index）檔案逐項清單：

```
1.  .agents/rules/03-backend-and-api.md
2.  .agents/rules/05-ai-features.md
3.  backend/src/app.ts
4.  backend/src/middleware/csrf.ts
5.  backend/src/middleware/error-handler.ts
6.  backend/src/modules/admin/admin.routes.ts
7.  backend/src/modules/classrooms/classroom.routes.ts
8.  backend/src/modules/teachers/teacher.routes.ts
9.  backend/tests/csrf-protection.test.ts
10. backend/tests/safe-error-logger.test.ts
11. frontend/index.html
12. frontend/src/app/App.tsx
13. frontend/src/components/AuthLoadingView.tsx
14. frontend/src/components/ErrorBoundary.tsx
15. frontend/src/components/FeedbackModal.tsx
16. frontend/src/components/Footer.tsx
17. frontend/src/components/Hero.tsx
18. frontend/src/components/Navbar.tsx
19. frontend/src/components/NotificationCenterModal.tsx
20. frontend/src/components/StudentTeacherDual.tsx
21. frontend/src/hooks/useRouteSeo.ts
22. frontend/src/pages/public/AICoachPage.tsx
23. frontend/src/pages/public/TeacherDashboardPage.tsx
24. frontend/src/pages/public/TheoryPracticePage.tsx
25. frontend/src/pages/student/practical/PracticalDetailPage.tsx
26. frontend/src/pages/student/practical/PracticalLessonPage.tsx
27. frontend/src/styles/base.css
28. frontend/src/styles/components.css
29. frontend/src/styles/tokens.css
30. frontend/src/utils/lazyWithRetry.ts
31. frontend/src/utils/practicalSandboxEngine.ts
32. frontend/src/utils/practicalTaskCodeMap.ts
33. frontend/tests/error-boundary.test.tsx
34. frontend/tests/practical-task-code-map.test.ts
35. frontend/tests/route-lazy-loading.test.tsx
36. games/README.md
37. prototype/README.md
```

---

## 11. 未暫存剩餘檔案狀態 (Unstaged Remaining Files)

經 `git status --short` 實測：
- **Modified Tracked Files (M)**：**0 檔**（原 29 個修改中檔案已 100% 依分組暫存至 Index）。
- **Untracked Files (??)**：
  - `docs/README.md`
  - `docs/master/wave0/`
  - `docs/master/wave1/`
  - `docs/master/wave2/`
  - `docs/master/wave3/batch1/W3B1_*`
  - `docs/quality/` (含各批次稽核報告)
  - 均為 Commit 3 專案歷史與稽核文檔，未被暫存。

---

## 12. C3 文件強制隔離核驗 (C3 Exclusion Verification)

- **C3 總檔案數**：102 檔（含 20 份 `REVIEW-BEFORE-PUBLIC` 敏感文檔）。
- **Staging 檢查**：
  - `git diff --cached --name-only | findstr docs` $\rightarrow$ **輸出為空 (0 檔)**。
- **結論**：C3 文件 **100% 零暫存**，嚴格隔離於本機 Untracked 狀態，無外洩風險。

---

## 13. Git Index 與環境狀態核驗 (Git Index Verification)

- **Index 狀態**：包含 29 個更新（Modified）與 8 個新增（Added），總計 37 個項目。
- **生產環境與遠端**：
  - `origin/main`（`502ccbc`）：完全未受影響。
  - `origin/develop`（`bbcfe75`）：完全未受影響。
  - 本地 HEAD：保持在 `bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`。

---

## 14. 提交、推送與部署狀態宣告 (Commit / Push / Deploy Status)

依照嚴格停止邊界約束：
- **Git Commit**：**未執行 (0 次提交)**
- **Git Push**：**未執行 (0 次推送)**
- **Render Service 建立/修改**：**未執行**
- **預覽站或生產站部署**：**未執行**
- **資料庫或環境變數修改**：**未執行**

---

## 15. 問題與處置紀錄 (Problems & Remediation)

- **執行過程**：無任何報錯、無非預期中斷、無 SHA-256 雜湊不符。
- **處置紀錄**：Git 在加入部分純 LF 換行檔案時輸出標準的 CRLF 轉換警告，符合 Windows 環境標準行為，未對檔案實質內容造成任何破壞。

---

## 16. 最終判定 (Final Verdict)

$$\mathbf{FINAL\ VERDICT:\ PASS\ —\ EXACT\ 37\ FILES\ STAGED\ —\ READY\ FOR\ COMMIT\ REVIEW}$$

**判定說明**：
- 37 個經授權核定之候選檔案已精確加入暫存區（Index）。
- C3 102 份文檔 100% 隔離排除。
- 專案已準備好進入下一步 **Commit 1 / Commit 2 提交審查**。
