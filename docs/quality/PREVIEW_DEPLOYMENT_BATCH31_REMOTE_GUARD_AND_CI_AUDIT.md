# CODE TO KNOW｜Preview Deployment Batch 31
## PR Guard 遠端分支納入前置檢查與 CI 放行條件確認報告
### 密級標註：`REVIEW-BEFORE-PUBLIC / STRICTLY LOCAL UNTIL REVIEWED` (因遠端儲存庫為公開，本報告嚴禁提交至遠端)

---

## 1. 本批任務摘要 (Executive Summary)

本報告為 **Preview Deployment Batch 31** 之正式產出。承接 Batch 30 最終唯讀安全稽核結論，本批次深入查核 **PR Guard 尚未進入遠端分支之關鍵狀態**、**GitHub Actions CI 門檻**、**Batch 30 機密掃描退出碼 1 之技術根本原因**、以及**發起 PR 前安全提交與推送之必要前置條件**。

### 1.1 核心檢驗發現
1. **PR Guard 尚未進入遠端 `origin/develop`**：
   - Batch 29 所實作之 `frontend/vite.config.ts` 與 `frontend/tests/production-api-safety.test.ts` 目前**完全處於本機工作區之未暫存（Unstaged）狀態**，尚未進入任何 Git Commit。
   - 目前 GitHub 上之 `origin/develop` 與本機 `HEAD`（`7a95bde`）完全相同，**尚未包含 PR Guard 代碼**。
   - **重大因果判定**：若現在直接在 GitHub 建立 `develop` $\rightarrow$ `main` PR，PR 實質比對的是 `origin/develop`，**將不會包含 PR Guard**；Render PR Preview 抓取 `origin/develop` 編譯時亦不會觸發 PR Guard！
2. **安全納入路徑確立**：PR Guard 必須先依序在 `develop` 分支執行**精確 Staging $\rightarrow$ 獨立 Commit $\rightarrow$ 遠端 Push**，使 `origin/develop` 具備編譯期防護後，方可建立 PR。
3. **機密掃描退出碼 1 根本原因徹底查明**：
   - 經指令重構與管道診斷，退出碼 1 源於 PowerShell 管道中 `Select-Object -First 30` 在讀滿 30 筆後主動中斷管道（Broken Pipe），導致上游 `git diff` 進程因 EPIPE 異常退出（`LASTEXITCODE = -1 / 1`）。
   - 在完整執行無管道截斷的掃描下，`git diff` 退出碼穩定為 `0`。全量 149 處字串比對均為資料庫 Schema、密碼修改邏輯與單元測試代碼，**真實機密洩漏數為 0**。
4. **CI 門檻與 GitHub Actions 檢查**：
   - 專案 `.github/workflows/` 下僅有 `deploy-pages.yml` 與 `deploy-preview.yml` 兩份腳本，**觸發條件均限定為 `push: branches: [main]` 或 `workflow_dispatch`**。
   - 專案**未設定任何針對 `pull_request` 觸發的自動化 CI 工作流程**。
   - 因此，**全專案 2 項既有測試失敗絕對不會阻擋 PR 建立或合併**。

本批次全程維持唯讀檢驗與診斷，0 次 Git 寫入、0 次 commit、0 次 push、0 次 PR 建立、0 次部署。

---

## 2. 本機與遠端分支狀態比對 (Local & Remote Baseline Audit)

### 2.1 三方指針基準核對
- **本機當前分支**：`develop`
- **本機 HEAD Commit**：`7a95bde21fc04cb372ef6b8f9faa66e2d9ac54fd`
- **遠端 `origin/develop`**：`7a95bde21fc04cb372ef6b8f9faa66e2d9ac54fd`（Ahead 0 / Behind 0，完全一致）
- **遠端 `origin/main`**：`502ccbc641c09ab1598fa105f5a6d98cc685dcd8`
- **差異範圍**：
  - `git diff origin/develop..HEAD`：**0 差異（完全相同）**。
  - `git log origin/main..origin/develop --oneline`：恰好領先 4 個 Commits（`763d649`、`bbcfe75`、`dd13866`、`7a95bde`）。

---

## 3. PR Guard 遠端納入狀態與 PR 影響分析

### 3.1 檔案狀態實錄
- `frontend/vite.config.ts`：**Unstaged**（未暫存，修改於 Batch 29）。
- `frontend/tests/production-api-safety.test.ts`：**Unstaged**（未暫存，新增 3 項測試於 Batch 29）。
- 暫存區（Staged）：**0 檔**。
- 未追蹤檔案（Untracked）：**102 份 C3 文檔**（全部收錄於 `docs/`）。

### 3.2 「若現在直接建立 PR」之包含與不包含分析
- **現在建立 PR 會包含什麼**：
  - 僅包含 `origin/main` 與 `origin/develop` 之間的 4 筆 Commits（共 114 個檔案）。
  - 包含 Wave 0～Wave 2 之所有前端與後端安全修復代碼。
- **現在建立 PR 不會包含什麼**：
  - ⚠️ **不會包含 `frontend/vite.config.ts` 的 PR Guard 邏輯**！
  - ⚠️ **不會包含 `production-api-safety.test.ts` 的 PR Guard 驗證測試**！
  - ⚠️ Render 建立 PR Preview 實例時，拉取的是 GitHub 上的 `origin/develop` 代碼，**建置時將缺乏編譯期 Demo Mode 強制阻斷與 API 抹除機制**！

### 3.3 PR Guard 安全納入遠端分支之唯一標準流程
```mermaid
flowchart TD
    Step1["1. 本機精確 Staging<br/>git add frontend/vite.config.ts frontend/tests/production-api-safety.test.ts"] --> Step2["2. 建立獨立 Commit<br/>feat(preview): enforce compile-time PR guard for isolated demo mode"]
    Step2 --> Step3["3. 驗證 Commit 與本地乾淨度<br/>確認 Staged=0, Unstaged=0, C3維持Untracked"]
    Step3 --> Step4["4. 安全推送至遠端<br/>git push origin develop"]
    Step4 --> Step5["5. 遠端確認<br/>確認 GitHub develop 包含 PR Guard"]
    Step5 --> Step6["6. 正式發起 GitHub PR<br/>develop -> main 觸發 Render Service Preview"]
```

---

## 4. 機密掃描退出碼 1 根本原因追查 (Secret Scan Exit Code 1 RCA)

### 4.1 原始執行指令與現象
- **執行指令**：
  ```powershell
  git diff origin/main...develop | Select-String -Pattern "(?i)(api[_-]?key|secret|password|bearer|BEGIN PRIVATE KEY|AKIA[0-9A-Z]{16})" | Select-Object LineNumber, Line -First 30
  ```
- **終端機輸出結果**：正常輸出前 30 行匹配文字，但管道結束後回傳 `$LASTEXITCODE = -1`（或 Shell 判定為 Exit Code 1）。

### 4.2 技術根本原因分析
1. **PowerShell 管道斷裂機制 (Broken Pipe / EPIPE)**：
   - `git diff origin/main...develop` 產出數萬行 Diff 串流。
   - `Select-Object -First 30` 在獲取前 30 筆物件後，依 PowerShell 規格會**立即終止下游管道並關閉標準輸入**。
   - 上游之 `git.exe` 進程在嘗試繼續向已被關閉之管道寫入剩餘輸出時，接收到系統級管道中斷信號（Windows 相當於 EPIPE），非正常結束並返回非零退出碼（`-1` 或 `1`）。
2. **完整管道驗證（無管道截斷）**：
   - 執行指令：
     ```powershell
     $matches = git diff origin/main...develop | Select-String -Pattern "(?i)(api[_-]?key|secret|password|bearer|BEGIN PRIVATE KEY|AKIA[0-9A-Z]{16})"
     Write-Output "Count=$($matches.Count)"; Write-Output "LASTEXITCODE=$LASTEXITCODE"
     ```
   - **實測輸出**：`Count=149`, `LASTEXITCODE=0`, `SuccessState=True`。
   - **結論**：退出碼 1 純屬 `Select-Object -First 30` 造成的管道提早中斷，非掃描工具錯誤，亦非發現機密。

### 4.3 149 處匹配內容全量人工核驗
針對 149 筆匹配逐項檢視：
- **Schema 定義與驗證**：`changePasswordSchema`、`resetPasswordSchema`、`forgotPasswordSchema`、`currentPassword`。
- **安全規則文檔**：`.agents/rules/03-backend-and-api.md`（載明「禁止在前端暴露 Secrets」）。
- **後端安全中間件與日誌**：`redactStringSecrets`、`logSafeError`。
- **單元測試假資料**：`cookieParser('test-secret')`、`'Password123!'`、`expect(res.body.password).toBeUndefined()`。
- **結論**：**真實憑證、私鑰、API 金鑰洩漏數為 0**。

---

## 5. GitHub Actions 與 CI 門檻檢查 (CI & Branch Protection Audit)

經全面審查 `.github/` 目錄與倉庫配置：

### 5.1 工作流程定義查核
- 專案僅存在兩個 Workflow 檔案：
  1. `.github/workflows/deploy-pages.yml`（GitHub Pages 自動部署）
  2. `.github/workflows/deploy-preview.yml`（GitHub Pages 展示版部署）
- **觸發條件比對**：
  ```yaml
  on:
    push:
      branches:
        - main
    workflow_dispatch:
  ```
- **核心判定**：
  1. **PR 自動執行測試**：**否**。無任何 workflow 監聽 `pull_request` 事件。
  2. **PR 自動執行 TypeScript**：**否**。
  3. **PR 自動執行 Build**：**否**。
  4. **2 項測試失敗是否阻擋 CI**：**否**。因不存在 PR CI 工作流程，測試失敗不會觸發 GitHub PR 紅燈阻擋。
  5. **分支保護與必要狀態檢查 (Required Status Checks)**：在無 CI 工作流程的情況下，GitHub 無法配置強制要求通過的 Actions 狀態檢查。
  6. **其他部署流程影響**：PR 建立本身不會觸發任何 GitHub Actions 部署（僅在將來合併至 `main` 時才會觸發 Pages 部署）。

---

## 6. 兩項既有測試失敗深度分析 (Known Test Limitations)

| 測試案例 | 根本原因 | 真實環境影響 | 非破壞性修復方案 |
| :--- | :--- | :--- | :--- |
| **`tests/loading-screen.test.tsx:57`** | 正則表達式僅匹配裸露色碼 `#526B7B`，未匹配組件升級後的 CSS 變數 `var(--color-brand-deep-slate, #526B7B)`。 | **無影響**。前景色與背景色計算對比度為 **5.47:1**（WCAG AA 標準為 4.5:1），視覺呈現完全合規。 | 將正則放寬為支援 CSS 變數：<br/>`/color:\s*(?:var\([^,]+,\s*)?#526B7B\)?/` |
| **`tests/sources-route-protection.test.tsx:150`** | 測試使用同步 `renderToStaticMarkup` SSR 渲染動態載入（`lazyWithRetry`）組件，React 同步渲染回退 Suspense 載入畫面。 | **無影響**。在真實瀏覽器非同步 Chunk 載入環境中正常渲染內部標題與內容。 | 改用非同步測試工具或預先 import 解析組件：<br/>`await import('../src/pages/QuestionBankImportSystemPage')` |

- **維持原則**：嚴格未降低斷言、未刪除、未略過測試。

---

## 7. C3 文件隔離結果 (C3 Local-Only Isolation)

- **暫存區狀態**：`Staged: 0`。
- **未暫存異動**：僅 `vite.config.ts` 與 `production-api-safety.test.ts` 2 個核准檔案。
- **C3 歷史與品質文檔**：102 份文件 100% 保持本機 Untracked。
- **預計 PR 內容**：0 份 C3 文檔包含於預計發起的 PR 提交中。

---

## 8. 安全提交與推送的必要條件 (Safe Commit & Push Prerequisites)

在推進至建立 PR 之前，必須完成以下操作授權：
1. **使用者明確授權 Git Staging**：授權將 `frontend/vite.config.ts` 與 `frontend/tests/production-api-safety.test.ts` 加入暫存區。
2. **使用者明確授權 Local Commit**：授權建立包含 PR Guard 的本地提交（建議提交訊息：`feat(preview): enforce compile-time PR guard for isolated demo mode`）。
3. **使用者明確授權 Remote Push**：授權將 `develop` 分支推送至 GitHub `origin/develop`。
4. **遠端驗證**：確認 GitHub 上的 `origin/develop` 已包含該 Commit。
5. **發起 PR**：完成上述步驟後，發起之 PR 方能真正包含 PR Guard，使 Render Service Preview 享有 100% Fail-Closed 自動保護。

---

## 9. 五大核心問題明確答覆

### 1. PR Guard 是否已存在 GitHub develop？
**答：否。**  
目前 GitHub 上的 `origin/develop` 停留在 `7a95bde`，尚未包含 Batch 29 的 PR Guard 修改。

### 2. 如果現在建立 PR，是否會包含 PR Guard？
**答：不會。**  
GitHub PR 比較的是遠端分支（`origin/main` vs `origin/develop`）。本機未提交之變更不會出現在 PR 中，Render Preview 也無法獲得 PR Guard 保護。

### 3. 機密掃描退出碼 1 的原因是什麼？
**答：PowerShell 管道中斷（Broken Pipe）。**  
`Select-Object -First 30` 截斷了後續資料流，導致上游 `git diff` 寫入失敗退出。無截斷的全量掃描退出碼為 `0`，全案真實機密洩漏數為 `0`。

### 4. 兩項測試失敗會不會阻擋 CI？
**答：不會。**  
倉庫中目前沒有配置任何針對 `pull_request` 觸發的 GitHub Actions CI 工作流程，因此測試失敗不會阻擋 PR。

### 5. 下一步是否已具備安全提交及推送條件？
**答：已完全具備。**  
所有代碼修改、測試驗證、機密排除均已核驗完畢。只要專案負責人下達授權指令，即可安全執行 Staging $\rightarrow$ Commit $\rightarrow$ Push。

---

## 10. 最終放行判定 (Final Verdict)

$$\mathbf{FINAL\ VERDICT:\ CONDITIONAL\ PASS\ —\ LOCAL\ PR\ GUARD\ VERIFIED\ —\ PENDING\ AUTHORIZED\ COMMIT\ &\ PUSH}$$

**判定說明**：
- **架構安全性**：PASS。PR Guard 與隔離防線在本地經雙建置實證無誤。
- **放行條件**：PR Guard 目前仍在本地工作區，**必須先完成授權提交並推送至 `origin/develop`，方可發起 GitHub PR**。
