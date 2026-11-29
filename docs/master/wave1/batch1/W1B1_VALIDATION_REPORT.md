# CODE TO KNOW｜Wave 1 Batch 1 驗證與測試報告
# 核心學習體系深化第一批測試執行與品質驗收

- **專案名稱**：CODE TO KNOW 碼上學 AI 智慧學習與教育科技平台
- **階段定位**：Wave 1（P01–P04 核心學習體系深化）— Batch 1
- **驗證日期**：2026-11-19
- **驗收判定**：**PASS（100% 驗收通過）**
- **Git 基準**：develop（HEAD: 763d649）

---

## 一、測試執行總結表

| 測試集合 | 指令 | 測試檔案數 | 測試案例數 | 通過數 (Pass) | 失敗數 (Fail) | 跳過數 (Skip) | 執行代碼 | 判定 |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **前端測試全套** | `npx --prefix backend vitest run frontend/tests --exclude "**/scratch/**"` | 44 | 430 | 430 | 0 | 0 | 0 | **PASS** |
| **後端離線測試** | `npm run test:offline --prefix backend` | 17 | 221 | 221 | 0 | 0 | 0 | **PASS** |
| **前端建置與型別檢查** | `npm run build --prefix frontend` | — | 1665 modules | 成功 | 0 | — | 0 | **PASS** |
| **正式離線可用基準** | 前端 44 檔 + 後端 17 檔 | **61** | **651** | **651** | **0** | **0** | **0** | **PASS** |
| **連線測試（門禁封存）** | `tests/**/*.db.test.ts` (Runtime/Live DB) | 2 | 4 | 0 | 0 | 4 | — | **GATED (Wave 4)** |

> **說明**：
> 1. 本批次新增 `frontend/tests/practical-task-code-map.test.ts`，前端測試檔案數由 43 檔增至 44 檔，案例數由 416 增加 14 項至 430 項，全數通過。
> 2. 後端離線測試套件維持 17 檔、221 項案例，全數通過。
> 3. 安全離線總測試案例由 Wave 0 結案之 637 項擴增至 **651 項**，通過率持續保持 **100.0%**。

---

## 二、關鍵測試執行紀錄

### 1. 前端測試（含新增 practical-task-code-map 驗證）
- **執行指令**：`npx --prefix backend vitest run frontend/tests --exclude "**/scratch/**"`
- **輸出摘要**：
  ```text
  RUN  v2.1.9 C:/Users/user/Documents/CODE-TO-KNOW

  ✓ frontend/tests/practical-task-code-map.test.ts (14 tests) 11ms
    ✓ practicalTaskCodeMap (ISS-INC-003 官方術科題組代碼對照與規範)
      ✓ toTaskNumber 轉換邏輯 > 正確轉換數字 1 ~ 5
      ✓ toTaskNumber 轉換邏輯 > 正確轉換字串 "1" ~ "5"
      ✓ toTaskNumber 轉換邏輯 > 正確轉換 6 碼檢定代碼 "104301" ~ "104305"
      ✓ toTaskNumber 轉換邏輯 > 正確轉換完整官方代碼 "17300-104301" ~ "17300-104305"
      ✓ toTaskNumber 轉換邏輯 > 正確轉換 slug 形式 "task-1" ~ "task-5"
      ✓ toTaskNumber 轉換邏輯 > 對非官方範圍輸入嚴格回傳 null
      ✓ toExamCode 與 toFullCode 雙向對應 > 回傳官方標準 6 碼與全碼
      ✓ getOfficialTaskMeta 查詢 > 取得完整的官方題組名稱與元資料
      ✓ getOfficialTaskMeta 查詢 > 查無資料時回傳 null
      ✓ isOfficialPracticalTask 驗證 > 官方合法題號與代碼回傳 true
      ✓ isOfficialPracticalTask 驗證 > 非法或未定義物件回傳 false
      ✓ isNonOfficialTopic 非官方主題過濾 > 正確識別展示型/非官方主題（如「台灣美食」）
      ✓ isNonOfficialTopic 非官方主題過濾 > 官方主題不應被判定為非官方
      ✓ getCanonicalStorageKey 與 learningStorage 100% 格式相容性 > 格式完全相容於 learningStorage.getStorageKey

  ✓ frontend/tests/practical-interactive-system.test.ts (6 tests)
  ✓ frontend/tests/account-storage-isolation.test.ts (7 tests)
  ✓ frontend/tests/phase5-p11-ai-safety-lint.test.ts (12 tests)
  ✓ frontend/tests/bug-hunter-game.test.ts (13 tests)
  ✓ frontend/tests/mock-exam-system.test.ts (15 tests)
  ✓ frontend/tests/css-designer-game.test.ts (22 tests)
  ✓ frontend/tests/wrong-questions-review-system.test.ts (15 tests)
  ✓ frontend/tests/quiz-rush-game.test.ts (17 tests)
  ✓ frontend/tests/cross-role-integration.test.tsx (15 tests)
  ✓ frontend/tests/p2-visual-accessibility-verification.test.tsx (14 tests)
  ✓ frontend/tests/p1-repair-verification.test.tsx (16 tests)
  ✓ frontend/tests/unified-practical-curriculum.test.ts (7 tests)
  ... (其餘 32 個測試檔略)

  Test Files  44 passed (44)
       Tests  430 passed (430)
    Duration  3.43s
  ```

### 2. 後端離線安全測試
- **執行指令**：`npm run test:offline --prefix backend`
- **輸出摘要**：
  ```text
  > code-to-know-backend@1.0.0 test:offline
  > vitest run --exclude tests/**/*.db.test.ts

  RUN  v2.1.9 C:/Users/user/Documents/CODE-TO-KNOW/backend

  ✓ tests/db-config-safety.test.ts (69 tests)
  ✓ tests/email-templates.test.ts (8 tests)
  ✓ tests/join-code.test.ts (17 tests)
  ✓ tests/email-queue.test.ts (6 tests)
  ✓ tests/rbac-workflow.test.ts (17 tests)
  ✓ tests/classroom-permission.test.ts (8 tests)
  ✓ tests/validation.test.ts (12 tests)
  ✓ tests/safe-error-logger.test.ts (19 tests)
  ✓ tests/database-ssl-config.test.ts (7 tests)
  ✓ tests/auth-lifecycle.test.ts (6 tests)
  ✓ tests/audit-redaction.test.ts (10 tests)
  ✓ tests/email-mock-transport.test.ts (4 tests)
  ✓ tests/idor-ownership.test.ts (7 tests)
  ✓ tests/classroom-routes.test.ts (11 tests)
  ✓ tests/security.test.ts (5 tests)
  ✓ tests/admin-hardening.test.ts (10 tests)
  ✓ tests/api.test.ts (5 tests)

  Test Files  17 passed (17)
       Tests  221 passed (221)
    Duration  1.58s
  ```

### 3. 前端 TypeScript 編譯與 Vite 打包建置
- **執行指令**：`npm run build --prefix frontend`
- **輸出摘要**：
  ```text
  > code-to-know-frontend@1.0.0 build
  > tsc && vite build

  vite v5.4.21 building for production...
  transforming...
  ✓ 1665 modules transformed.
  rendering chunks...
  computing gzip size...
  dist/index.html                                2.90 kB │ gzip:   1.32 kB
  dist/assets/index-BWzQFItx.css                24.63 kB │ gzip:   5.46 kB
  dist/assets/gameBriefingConfigs-BD_GxlxU.js    8.67 kB │ gzip:   4.46 kB
  dist/assets/CodePuzzlePage-EXPAZOtU.js        17.74 kB │ gzip:   6.69 kB
  dist/assets/QuizRushPage-HMMYx9FQ.js          18.41 kB │ gzip:   5.81 kB
  dist/assets/WebBuilderPage-rr-A8NMX.js        27.10 kB │ gzip:   9.80 kB
  dist/assets/BugHunterPage-BJ2kmzOt.js         29.19 kB │ gzip:  11.29 kB
  dist/assets/CSSDesignerPage-DZQ3I3ZV.js       29.69 kB │ gzip:  10.98 kB
  dist/assets/vendor-icons-xfRS_fbo.js          48.07 kB │ gzip:  10.95 kB
  dist/assets/vendor-react-CUOu6fQ3.js         133.93 kB │ gzip:  43.13 kB
  dist/assets/theory-data-MoTt3-Ns.js          152.45 kB │ gzip:  45.09 kB
  dist/assets/index-BMUU5nYK.js                788.56 kB │ gzip: 237.38 kB
  ✓ built in 2.60s
  ```
- **建置判定**：Exit Code 0，型別檢查完全通過，打包無阻礙。

---

## 三、回歸與安全性稽核

1. **使用者進度相容性驗證**：
   - 經由 `practical-task-code-map.test.ts` 驗證，使用新代碼對照函式產生的儲存鍵值與 `learningStorage.getStorageKey` 100% 相同。
   - 既有學生在 LocalStorage 中存放的題組一至五學習歷程，完全不受任何影響。
2. **非官方題組防護**：
   - 透過 `isNonOfficialTopic` 成功隔離「台灣美食」等自訂或社群題組，杜絕統計失真問題。
3. **無破壞性變更**：
   - 未執行任何 Git 提交、推送、合併或標籤操作。
   - 未改動任何資料庫設定或執行 SQL 指令。
   - 未變更任何 `.env` 或相依套件版本。

---

## 四、驗收判定與結論

**Wave 1 Batch 1 驗證結論：PASS**
所有目標功能與測試均已高標準通過，無任何殘留錯誤或型別衝突，具備交接給 Wave 1 Batch 2 進行深度實作的完整條件。
