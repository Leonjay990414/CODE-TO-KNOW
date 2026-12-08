# CTK-UI-MOTION-01-REPORT — CODE TO KNOW 全站動態效果整合與互動體驗升級報告

> - **任務代號**：`CTK-UI-MOTION-01`（涵蓋於整體 `CTK-UI-MOTION-MASTER-01` 實作基準）
> - **開發分支**：`develop`（嚴格保留 6 個既有未提交檔案、不修改 `main`、不部署 Production）
> - **日期**：2026-12-08
> - **詳盡全量 17 種動效驗收矩陣請參閱**：[CTK-UI-MOTION-MASTER-01-REPORT.md](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK-UI-MOTION-MASTER-01-REPORT.md)

## 一、核心摘要

1. **實際導入之動態效果與對應頁面**：
   - **首頁（[HomePage.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/HomePage.tsx) / [HomeMotionShowcases.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/HomeMotionShowcases.tsx)）**：
     - `#01 Staggered Card Reveal`：六大核心學習模組 3×2 斜向依序浮現（`stagger: { grid: [2, 3], from: 'start', amount: 0.6 }`、`power3.out`、模糊漸清）。
     - `#02 Focus Carousel`：五大官方術科題組焦點輪播（置中 `100%`、相鄰 `82%` 半透明、拉長指示點、箭頭與手機滑動）。
     - `#03 Border Spotlight Grid`：六項平台技術規格聚光網格（`requestAnimationFrame` 更新 `--x`/`--y` 雙層 `radial-gradient` 跨卡邊框柔光；觸控維持靜態邊框）。
     - `#05 Liquid Glass Flip Card`：AI 引導與教材特色液態玻璃翻卡（依進入象限自動判斷 `rotateX`/`rotateY`、雙層背景模糊透鏡與 `conic-gradient` 稜鏡光邊）。
     - `#06 Bento Learning Showcase`：改造為真實題庫（`1,124` 題）與教材（`85+` 檔）成果展示牆（零假評價／假頭像，支援兩版面百分比補間變形、數字跳轉與左→右螢光筆動畫）。
   - **學習資源與遊戲成就（[PracticalResourcesCenterPage.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/PracticalResourcesCenterPage.tsx)、[GameAchievementsModal.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/GameAchievementsModal.tsx)）**：
     - `#04 Masonry Cascade`：五大術科官方圖檔 3 欄瀑布流（`back.out(1.4)`、`rotation` 回正、缺圖降級處理）。
     - `#07 Sticker Peel`：學習成就徽章撕貼紙效果（僅用於學習徽章，嚴禁套用登入/刪除/送出按鈕）。
   - **儀表板與教師題庫（[StatCard.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/common/StatCard.tsx)、[AdminOverviewPanel.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/admin/AdminOverviewPanel.tsx)、[TeacherQuestionBankPanel.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/teacher/TeacherQuestionBankPanel.tsx)）**：
     - `#08 Stat Cards`：真實資料庫數字累加＋原生 `stroke-dasharray` SVG 趨勢線繪製＋立即警示條無延遲顯示。
     - `#09 Selectable Cards`：教師 605 題庫卡片 `aria-pressed` 勾選邊框放大動畫＋底部浮動「已選 N 項」控制膠囊真實串接 `/api/teacher/*`。
2. **確定不導入（`NOT_APPLICABLE`）項目及原因**：
   - `Pricing Toggle`：平台無正式月付／年付訂閱價格方案，禁止虛構商業付費頁面。
   - `Long-press Quick Menu`：平台無手機即時通訊收件匣清單功能，禁止虛構假訊息清單。
   - `Drag & Toss`：既有 `CodePuzzlePage` 採嚴格上下語法序排程、`CSSDesignerPage` 採數值滑桿調校，自由拋擲卡片將干擾排程與觸控捲動，且無 GSAP `InertiaPlugin` 授權。
3. **新增套件與授權狀態**：僅安裝標準開源 `gsap`（Core + ScrollTrigger，透過 `npm --prefix frontend install gsap`）；零安裝／零依賴未授權付費外掛（`DrawSVGPlugin`、`InertiaPlugin` 均未導入）。
4. **效能與 RWD／無障礙驗收**：
   - `gsap.context()` 於 React 元件 unmount 時自動 `ctx.revert()` 釋放所有 Tween 與 ScrollTrigger。
   - 支援 `@media (prefers-reduced-motion: reduce)` 與 `usePrefersReducedMotion()`（實機無障礙檢核 `reducedMotionVisible: true`）。
   - Chrome CDP 四種寬度實測零水平溢位：`390px`（`0`）、`768px`（`-15`）、`1024px`（`-15`）、`1440px`（`-15`），Console Error `0`、5xx `0`。
   - 後端編譯（`tsc`）、前端編譯與打包（`1,736 modules`）與 Vitest 全數離線測試（**58 files / 633 tests passed / 0 failed**）皆為 **PASS**；Staging／Production 線上尚未部署。
