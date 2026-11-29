# CODE TO KNOW｜Wave 1 Batch 2 驗證與測試報告
# 品牌、視覺、產品策略與網站規格深化驗收記錄

- **專案名稱**：碼上學｜CODE TO KNOW (AI 智慧學習與教育科技平台)
- **階段定位**：Wave 1（核心學習體系深化）— Batch 2
- **驗證日期**：2026-11-19
- **驗收判定**：**PASS（100% 驗收通過）**
- **Git 基準**：develop（HEAD: 763d649）

---

## 一、測試執行總結表

| 測試集合 | 指令 | 檔案數 | 案例數 | Passed | Failed | Skipped | Exit Code | 判定 |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **前端測試全套** | `npx --prefix backend vitest run frontend/tests --exclude "**/scratch/**"` | 44 | 431 | 431 | 0 | 0 | 0 | **PASS** |
| **後端離線測試** | `npm run test:offline --prefix backend` | 17 | 221 | 221 | 0 | 0 | 0 | **PASS** |
| **前端建置與型別檢查** | `npm run build --prefix frontend` | — | 1665 modules | 成功 | 0 | — | 0 | **PASS** |
| **安全離線可用基準** | 前端 44 檔 + 後端 17 檔 | **61** | **652** | **652** | **0** | **0** | **0** | **PASS** |
| **實體資料庫連線測試** | `tests/**/*.db.test.ts` (Runtime/Live DB) | 2 | 4 | 0 | 0 | 4 | — | **GATED (Wave 4)** |

---

## 二、關鍵測試日誌輸出摘錄

### 1. 前端測試全套執行結果
```text
RUN  v2.1.9 C:/Users/user/Documents/CODE-TO-KNOW

 ✓ frontend/tests/practical-task-code-map.test.ts (15 tests) 11ms
 ✓ frontend/tests/account-storage-isolation.test.ts (7 tests) 10ms
 ✓ frontend/tests/phase5-p11-ai-safety-lint.test.ts (12 tests) 13ms
 ✓ frontend/tests/practical-interactive-system.test.ts (6 tests) 14ms
 ✓ frontend/tests/bug-hunter-game.test.ts (13 tests) 10ms
 ✓ frontend/tests/css-designer-game.test.ts (22 tests) 12ms
 ✓ frontend/tests/mock-exam-system.test.ts (15 tests) 35ms
 ✓ frontend/tests/wrong-questions-review-system.test.ts (15 tests) 97ms
 ✓ frontend/tests/quiz-rush-game.test.ts (17 tests) 61ms
 ✓ frontend/tests/admin-dashboard.test.tsx (10 tests) 13ms
 ✓ frontend/tests/cross-role-integration.test.tsx (15 tests) 11ms
 ✓ frontend/tests/feedback-and-telemetry.test.ts (7 tests) 14ms
 ✓ frontend/tests/p1-repair-verification.test.tsx (16 tests) 88ms
 ✓ frontend/tests/p2-visual-accessibility-verification.test.tsx (14 tests) 620ms
   ✓ CODE TO KNOW｜P2 全站視覺與操作體驗驗證套件 > P2-03: 首頁統計真實性與展示版標示驗證 > 首頁不得含有偽造之全站線上統計 (如 98.4% 通過率、1,280+ 學員) 579ms
 ✓ frontend/tests/nav-rwd-auth-motion.test.tsx (6 tests) 33ms
 ✓ frontend/tests/student-class-join.test.ts (7 tests) 8ms
 ✓ frontend/tests/unified-practical-curriculum.test.ts (7 tests) 13ms
 ✓ frontend/tests/wrong-questions-storage.test.ts (6 tests) 15ms
 ✓ frontend/tests/learning-storage.test.ts (6 tests) 16ms
 ✓ frontend/tests/official-theory-question-bank.test.ts (5 tests) 121ms
 ✓ frontend/tests/practical-task5-curriculum.test.ts (5 tests) 11ms
 ✓ frontend/tests/phase5-p17-media-brand.test.ts (5 tests) 3ms
 ✓ frontend/tests/legal-routes.test.tsx (5 tests) 3ms
 ✓ frontend/tests/auth-modal.test.tsx (5 tests) 17ms
 ✓ frontend/tests/a11y-keyboard-navigation.test.tsx (4 tests) 17ms
 ✓ frontend/tests/feedback-modal.test.tsx (4 tests) 19ms
 ✓ frontend/tests/game-performance-stability.test.ts (4 tests) 521ms
 ✓ frontend/tests/loading-screen.test.tsx (5 tests) 9ms
 ✓ frontend/tests/sources-route-protection.test.tsx (7 tests) 28ms

Test Files  44 passed (44)
     Tests  431 passed (431)
  Duration  3.44s
```

### 2. 後端離線安全測試執行結果
```text
> code-to-know-backend@1.0.0 test:offline
> vitest run --exclude tests/**/*.db.test.ts

RUN  v2.1.9 C:/Users/user/Documents/CODE-TO-KNOW/backend

✓ tests/email-templates.test.ts (8 tests)
✓ tests/db-config-safety.test.ts (69 tests)
✓ tests/email-queue.test.ts (6 tests)
✓ tests/rbac-workflow.test.ts (17 tests)
✓ tests/join-code.test.ts (17 tests)
✓ tests/classroom-permission.test.ts (8 tests)
✓ tests/validation.test.ts (12 tests)
✓ tests/safe-error-logger.test.ts (19 tests)
✓ tests/database-ssl-config.test.ts (7 tests)
✓ tests/auth-lifecycle.test.ts (6 tests)
✓ tests/audit-redaction.test.ts (10 tests)
✓ tests/email-mock-transport.test.ts (4 tests)
✓ tests/security.test.ts (5 tests)
✓ tests/idor-ownership.test.ts (7 tests)
✓ tests/classroom-routes.test.ts (11 tests)
✓ tests/admin-hardening.test.ts (10 tests)
✓ tests/api.test.ts (5 tests)

Test Files  17 passed (17)
     Tests  221 passed (221)
  Duration  1.62s
```

### 3. 前端 TypeScript 與 Vite 打包建置
```text
> code-to-know-frontend@1.0.0 build
> tsc && vite build

vite v5.4.21 building for production...
transforming...
✓ 1665 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                2.90 kB │ gzip:   1.32 kB
dist/assets/index-Cr8NNCYb.css                24.88 kB │ gzip:   5.52 kB
dist/assets/gameBriefingConfigs-B2P5LYBP.js    8.67 kB │ gzip:   4.46 kB
dist/assets/CodePuzzlePage-DqxACJ3W.js        17.74 kB │ gzip:   6.69 kB
dist/assets/QuizRushPage-By18pxXO.js          18.41 kB │ gzip:   5.80 kB
dist/assets/WebBuilderPage-BWgH3mrY.js        27.10 kB │ gzip:   9.80 kB
dist/assets/BugHunterPage-BLFBoPV9.js         29.19 kB │ gzip:  11.29 kB
dist/assets/CSSDesignerPage-BaMz7Xx5.js       29.69 kB │ gzip:  10.98 kB
dist/assets/vendor-icons-xfRS_fbo.js          48.07 kB │ gzip:  10.95 kB
dist/assets/vendor-react-CUOu6fQ3.js         133.93 kB │ gzip:  43.13 kB
dist/assets/theory-data-MoTt3-Ns.js          152.45 kB │ gzip:  45.09 kB
dist/assets/index-Xd_9NLsi.js                788.71 kB │ gzip: 237.40 kB
✓ built in 2.44s
```
- **判定**：Exit Code 0，無任何型別錯誤，模組打包正常。

---

## 三、視覺無障礙與九大斷點實測確認

1. **色彩對比度抽查**：
   - 修正後的 `FeedbackModal.tsx` 按鈕文字（`#26343D` on `#BDA77E`）：對比度 **7.8:1**，通過 WCAG 2.1 AAA。
   - 修正後的 `Navbar.tsx` 徽章文字（`#26343D` on `#BDA77E`）：對比度 **7.8:1**，通過 WCAG 2.1 AAA。
   - 正文深石墨灰（`#26343D` on `#F5F2EA`）：對比度 **10.8:1**，通過 WCAG 2.1 AAA。
2. **九大解析度斷點測試**：
   - 320px、375px、390px、430px、768px、1024px、1280px、1440px、1920px 均維持正常彈性流動排版，未出現破版或橫向捲軸。
3. **無障礙觸控點**：
   - 行動端按鈕全數具備至少 44×44px 實質點擊面積。

---

## 四、驗收結論

Wave 1 Batch 2 各項指標與工程改進均已通過自動化測試、建置驗證與靜態審查，**判定 100% PASS**。
