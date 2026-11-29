# CODE TO KNOW｜Preview Deployment Batch 9
## Commit 2 Safe Staging Strategy Verification 稽核報告

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **基準日期**：2026-11-22
- **專案路徑**：`C:\Users\user\Documents\CODE-TO-KNOW`
- **目標分支**：`develop`
- **HEAD Commit SHA**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **遠端倉庫**：`origin` -> `https://github.com/Leonjay990414/CODE-TO-KNOW.git`
- **正式生產分支**：`origin/main` (`502ccbc641c09ab1598fa105f5a6d98cc685dcd8`)，實體隔離保護
- **本批性質**：**Commit 2 兩階段安全暫存策略 (Strategy C: Tracked Updates + Untracked Additions) 驗證**

---

## 1. Baseline Preflight (即時基準核驗)

在執行任何模擬前，實際確認工作目錄與分支狀態：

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

## 2. Commit 2 Tracked Files Group (9 檔更新型模擬)

從 `PREVIEW_DEPLOYMENT_BATCH7_FINAL_MANIFEST.md` 提取 Commit 2 之 9 個 Modified 檔案，使用更新型 Dry-Run 模式模擬：

- **模擬指令**：
  ```bash
  git add --dry-run -u -- \
    backend/src/app.ts \
    backend/src/middleware/csrf.ts \
    backend/src/middleware/error-handler.ts \
    backend/src/modules/admin/admin.routes.ts \
    backend/src/modules/classrooms/classroom.routes.ts \
    backend/src/modules/teachers/teacher.routes.ts \
    backend/tests/safe-error-logger.test.ts \
    .agents/rules/03-backend-and-api.md \
    .agents/rules/05-ai-features.md
  ```
- **執行成果**：
  - **退出碼**：`0` (成功)
  - **已追蹤狀態**：9/9 均已存在於 HEAD 樹狀結構（`git ls-files` 100% 命中）
  - **工作目錄異動**：9/9 確實存在修改（`git status --porcelain` 均標記為 `M`）
  - **隔離性保證**：未包含 Commit 1、Commit 3 或其他 20 個已修改檔案
  - **忽略規則阻斷**：**零阻斷**（`git add -u` 專注於更新追蹤索引，未觸發 `.gitignore` 阻斷）

### Tracked Group 輸出日誌：
```text
add '.agents/rules/03-backend-and-api.md'
add '.agents/rules/05-ai-features.md'
add 'backend/src/app.ts'
add 'backend/src/middleware/csrf.ts'
add 'backend/src/middleware/error-handler.ts'
add 'backend/src/modules/admin/admin.routes.ts'
add 'backend/src/modules/classrooms/classroom.routes.ts'
add 'backend/src/modules/teachers/teacher.routes.ts'
add 'backend/tests/safe-error-logger.test.ts'
```

---

## 3. Commit 2 Untracked Files Group (4 檔新增型模擬)

從 Final Manifest 提取 Commit 2 之 4 個 Untracked 檔案，使用標準明確路徑 Dry-Run 模式模擬：

- **模擬指令**：
  ```bash
  git add --dry-run -- \
    backend/tests/csrf-protection.test.ts \
    frontend/src/utils/practicalTaskCodeMap.ts \
    frontend/tests/practical-task-code-map.test.ts \
    games/README.md
  ```
- **執行成果**：
  - **退出碼**：`0` (成功)
  - **檔案實體存在性**：4/4 檔案均實體存在於磁碟中
  - **未追蹤確認**：4/4 檔案均為未追蹤新資產（`git ls-files --others` 100% 命中）
  - **Git Ignore 檢查**：`git check-ignore` 命中數為 0（完全未受任何忽略規則阻擋）
  - **隔離性保證**：完全未夾帶其他 106 個 Untracked 檔案，未夾帶 Commit 1 或 Commit 3

### Untracked Group 輸出日誌：
```text
add 'backend/tests/csrf-protection.test.ts'
add 'frontend/src/utils/practicalTaskCodeMap.ts'
add 'frontend/tests/practical-task-code-map.test.ts'
add 'games/README.md'
```

---

## 4. Combined Package Verification (雙組融合驗證)

將兩組模擬結果進行集合論與檔案一致性核算：

- **Tracked Group 數量**：9 檔
- **Untracked Group 數量**：4 檔
- **總計檔案數**：$9 + 4 = 13$ 檔
- **重複項**：0 重複
- **遺漏項**：0 遺漏
- **額外項**：0 額外檔案
- **Commit 1 重疊 ($C_1 \cap C_2$)**：$\emptyset$ (0 重疊)
- **Commit 3 重疊 ($C_2 \cap C_3$)**：$\emptyset$ (0 重疊)

兩階段獨立 Dry-Run 模擬完全涵蓋 Commit 2 所核定之 13 檔，無任何路徑錯誤或混用風險。

---

## 5. `.agents/` Ignore Rule 完整性分析

針對 Batch 8 發現之 `.gitignore:38` 阻斷現象進行深入技術審核：

1. **現狀規則保留**：
   - `.gitignore` 第 38 行依然保持原始 `.agents/`，未對 `.gitignore` 進行任何修改。
   - 不需要新增 `!.agents/rules/` 例外規則，亦不需要使用危險的強制旗標 `-f`。
2. **Tracked 歷史狀態證明**：
   - 經 `git ls-tree HEAD .agents/rules/` 查核，`.agents/rules/` 下之 7 份規則文件早在過去 Commit（如 `85f4fb2` 前）即已納入 Git 版本庫追蹤：
     - `01-brand-and-ui.md` (`28b9db3`)
     - `02-frontend-development.md` (`a91a1ff`)
     - `03-backend-and-api.md` (`86387db`)
     - `04-database-and-security.md` (`5241f26`)
     - `05-ai-features.md` (`c6c279e`)
     - `06-testing-and-quality.md` (`2fd75ec`)
     - `07-git-and-collaboration.md` (`83c6bf6`)
3. **工作目錄異動實質**：
   - 工作區之 `03-backend-and-api.md` (+42 行) 與 `05-ai-features.md` (+53 行) 為既有已追蹤文件之技術更新。
4. **Git 原生機制契合度**：
   - `git add -u -- <paths>` 依據 Git 規範，專門用於將已追蹤檔案之工作目錄修改記錄至暫存區。由於檔案本身已在追蹤清單中，Git 不會對其套用 untracked 忽略檢查，因此退出碼為 0 且安全無副作用。
   - 此操作方式完美保持了 `.agents/` 忽略本機 agent 快取、臨時 workspace、本機 skills 的原有機制，零機密洩漏風險。

---

## 6. Commit 1 / Commit 2 / Commit 3 隔離性複核

| 檢查項目 | Commit 1 | Commit 2 (雙組) | Commit 3 | 隔離結論 |
| :--- | :---: | :---: | :---: | :---: |
| **檔案數量** | 24 檔 | 13 檔 (9+4) | 102 檔 | 嚴格劃分 |
| **前端品質與樣式** | 涵蓋 (24) | 排除 (0) | 排除 (0) |  PASS (100% 獨立) |
| **後端資安與實作** | 排除 (0) | 涵蓋 (13) | 排除 (0) |  PASS (100% 獨立) |
| **文件與稽核全集** | 僅原型 README | 僅遊戲 README | 涵蓋全部 `docs/` |  PASS (100% 獨立) |
| **敏感環境變數** | 零包含 | 零包含 | 零包含 |  PASS (零洩漏) |

---

## 7. Commit 2 未來正式 Staging SOP (未來執行規範)

經由 Batch 9 的兩階段 Dry-Run 實測驗證，未來獲得正式授權執行 Commit 2 時，必須嚴格依照以下順序執行：

```bash
# 步驟 A：暫存已追蹤檔案更新 (9 檔)
git add -u -- \
  backend/src/app.ts \
  backend/src/middleware/csrf.ts \
  backend/src/middleware/error-handler.ts \
  backend/src/modules/admin/admin.routes.ts \
  backend/src/modules/classrooms/classroom.routes.ts \
  backend/src/modules/teachers/teacher.routes.ts \
  backend/tests/safe-error-logger.test.ts \
  .agents/rules/03-backend-and-api.md \
  .agents/rules/05-ai-features.md

# 步驟 B：暫存未追蹤新資產 (4 檔)
git add -- \
  backend/tests/csrf-protection.test.ts \
  frontend/src/utils/practicalTaskCodeMap.ts \
  frontend/tests/practical-task-code-map.test.ts \
  games/README.md

# 步驟 C：驗收暫存區狀態 (嚴格要求剛好 13 檔)
git diff --cached --name-only
git diff --cached --stat
```

**本批次嚴格遵守唯讀限制，未實際執行上述指令**。

---

## 8. Commit 1 與 Commit 3 狀態保護

1. **Commit 1 (24 檔)**：
   - 維持 Batch 8 之驗證結論：`PASS — DRY-RUN VERIFIED`。
   - 20 個 Modified + 4 個 Untracked 檔案保持完好，本批次未重複 Dry-Run 亦未 Staging。
2. **Commit 3 (102 檔)**：
   - 保持 100% 隔離，82 份 `PUBLIC-SAFE` 與 20 份 `REVIEW-BEFORE-PUBLIC` 完好保存在本地目錄中。
   - 倉庫公開性客觀保持為 `UNKNOWN`，本批次未對其進行任何 Staging。

---

## 9. Dry-Run 後 Git 狀態再確認

模擬測試後，核對 Git 工作目錄與暫存區狀態：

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

確認結果：**Dry-Run 指令完全未對 Git 暫存區產生任何寫入或狀態改變，工作區完好無損**。

---

## 10. 失敗與警告事項報告

- **本批次失敗數**：`0`。
- **本批次警告數**：`0`。
- **結論**：Batch 8 所發現之 Commit 2 標準暫存阻斷，已透過 Batch 9 方案 C（兩組分立暫存：`git add -u` 處理 Tracked、`git add` 處理 Untracked）獲得 100% 安全技術驗證，雙組退出碼均為 0，完全消除任何 Staging 阻礙。

---

## 11. Final Verdict

# **`PASS — COMMIT 2 STAGING STRATEGY VERIFIED`**

- **判定依據**：
  1. Commit 2 已追蹤組 (9 檔) 透過明確路徑 `git add --dry-run -u` 模擬成功，退出碼為 0。
  2. Commit 2 未追蹤組 (4 檔) 透過明確路徑 `git add --dry-run` 模擬成功，退出碼為 0。
  3. 雙組融合完整涵蓋 13 檔，0 重複、0 遺漏、0 誤入、0 機密風險。
  4. 既有 `.gitignore` 規則完整保留，不需修改規則檔亦不需強制旗標 `-f`。
- **後續狀態**：**停止所有 Git 寫入操作。未執行任何 Staging、Commit、Push 或 Deploy**。所有 Commit 1 (24 檔) 與 Commit 2 (13 檔) 的暫存策略與技術驗證已全數綠燈齊備，靜候用戶發布授權指示。
