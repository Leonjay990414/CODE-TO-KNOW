# CTK-UI-MOTION-MASTER-01-REPORT — CODE TO KNOW 全站 17 種動態效果整合與互動體驗總驗收報告

> - **任務代號**：`CTK-UI-MOTION-MASTER-01`
> - **工作分支**：`develop`（嚴格維持僅於 `develop`；不觸及 `main`、不部署 Production；6 個既有未提交檔完整保留未動）
> - **技術基準**：React `18.3.1`・TypeScript `5.6.3`・Vite `5.4.10`・`gsap`（僅 Core + ScrollTrigger，零付費外掛）
> - **產出日期**：2026-12-08

---

## 一、17 種動態效果完整狀態、落地頁面與技術實作總表

| 編號 | 效果名稱 | 狀態 | 實際導入頁面 | 修改 / 新增元件 | 核心動畫技術 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **01** | Staggered Card Reveal | **PASS** | 首頁（`#hero`） | `HomePage.tsx`、`HomeMotionShowcases.tsx` | GSAP `ScrollTrigger`（`once: true`）＋ `fromTo` (`y:30→0`, `scale:0.95→1`, `blur(8px)→0`)＋ `stagger: { grid:[2,3], from:'start', amount:0.6 }`＋內部 4 層微延遲 |
| **02** | Focus Carousel | **PASS** | 首頁（`#hero`） | `HomeMotionShowcases.tsx` | 循環最短距計算 `translateX`、中卡 `scale:1`、相鄰 `0.82`、外側 `0.66`、`0.6s cubic-bezier(0.4,0,0.2,1)`＋箭頭／拉長指示點／滑動＋互動暫停 |
| **03** | Border Spotlight Grid | **PASS** | 首頁（`#hero`） | `HomeMotionShowcases.tsx`、`motion.css` | 外框 `1px`＋內層 `radial-gradient(--x,--y)`、`requestAnimationFrame` 節流計算邊界距離、觸控降級靜態細緻邊框 |
| **04** | Masonry Cascade | **PASS** | 術科資源中心（`#resources/practical`） | `PracticalResourcesCenterPage.tsx`、`MasonryAndLightbox.tsx` | `column-count: 3/2/1`＋GSAP `fromTo(y:-30→0, rotation:random(-5,5)→0, stagger:0.09, ease:'back.out(1.4)')`＋破圖替代面板 |
| **05** | Liquid Glass Flip Card | **PASS** | 首頁 AI 教練與教學特色（`#hero`） | `HomeMotionShowcases.tsx`、`motion.css` | 依進入座標象限判斷 `rotateX(±180)` / `rotateY(±180)`＋內層 `blur(14px) scale(1.06)` 透鏡＋`conic-gradient` 稜鏡邊框＋斜向掃光＋觸控點擊翻轉 |
| **06** | Bento Learning Showcase | **PASS** | 首頁平台成果區（`#hero`） | `HomeMotionShowcases.tsx`、`motion.css` | 改造為真實平台成果牆（0 假評價／假頭像）；5 格百分比 `left/top/width/height` 變形切換＋數字累加＋`.ctk-highlighter` 由左至右 `backgroundSize: 0%→100%` |
| **07** | Sticker Peel | **PASS** | 遊戲中心成就彈窗（`#games`） | `GameAchievementsModal.tsx`、`StickerPeelBadge.tsx` | 角點垂直平分線 `clip-path polygon` 摺角＋背膠鏡像三角形陰影＋點擊 GSAP 撕飛與 `back.out(1.8)` 貼附換色；觸控與減少動態自動簡化 |
| **08** | Stat Cards | **PASS** | 管理後台（`#admin`）、教師（`#teacher`）、學生（`#student`） | `StatCard.tsx`、`AdminOverviewPanel.tsx` | GSAP `timeline` 依序上浮＋千分位/小數計數動畫＋SVG `polyline` `stroke-dasharray` / `stroke-dashoffset`（免 `DrawSVGPlugin`）＋左淡入成長趨勢 |
| **09** | Selectable Cards | **PASS** | 教師題庫管理中心（`#teacher`） | `TeacherQuestionBankPanel.tsx`、`motion.css` | `aria-pressed` 控制框線/微縮與 SVG 勾勾繪製＋底部 `.ctk-selection-dock` 浮動「已選 N 項」膠囊＋真實串接 `/api/teacher/*` 批次操作 |
| **10** | Swipe Down to Dismiss | **PASS** | 術科官方圖文素材檢視（`#resources/practical`） | `MasonryAndLightbox.tsx` | 量測縮圖 `DOMRect` 補間 `left/top/width/height` 至全寬居中；下滑跟隨（最小 `0.6x`）與向上阻尼；超過視窗高度 `15%` 或甩動速度飛回原縮圖 |
| **11** | Audio Waveform | **PASS** | 學科有聲教材與題組音檔（`#resources/theory`, `#theory`, `#resources/practical`） | `AudioWaveformPlayer.tsx`、`AudioPairingPlayer.tsx`、`TheoryResourcesCenterPage.tsx`、`PracticalResourcesCenterPage.tsx` | 左播放圓鈕＋中央 26 根 SVG `<rect>` 僅於 `<audio>` 實際播放時驅動 GSAP `scaleY:'random(0.12,1)'`、`repeatRefresh:true`＋真實時間碼與語速 |
| **12** | Sliding Nav Highlight | **PASS** | 全站桌面版主導覽列 | `Navbar.tsx`、`motion.css` | 膠囊選單與 `.ctk-nav-slider`（`offsetLeft`/`offsetWidth`＋`cubic-bezier(.2,.9,.3,1.1)` 過衝），離開選單自動回原頁面項目 |
| **13** | Modal Dialog | **PASS** | 全站確認視窗與核心彈窗 | `ConfirmDialog.tsx`、`AuthModal.tsx`、`FeedbackModal.tsx`、`TeacherApplyModal.tsx`、`GameBriefingModal.tsx`、`GameAchievementsModal.tsx` | 遮罩 `0.35s` 淡入模糊＋對話框 `scale(.9)→1` `cubic-bezier(.3,1.4,.5,1)` 彈性進場＋`role="dialog"` / `aria-modal` / `Escape` / 焦點還原 |
| **14** | Hamburger Menu Reveal | **PASS** | 全站行動版主選單（`<1024px`） | `Navbar.tsx`、`motion.css` | 三線轉叉叉＋固定 Header 下方 `clip-path: circle(0% → 150%)` 圓形遮罩展開（`0.6s`）＋選單項目依序 `0.07s` 滑入＋捲動鎖定 |
| **15** | Pricing Toggle | **NOT_APPLICABLE** | — | — | 本平台尚無正式月付／年付訂閱價目服務，依規範嚴禁虛構收費頁面或假定價。 |
| **16** | Long-press Quick Menu | **NOT_APPLICABLE** | — | — | 本平台尚無類即時通訊收件匣清單功能，依規範嚴禁虛構假訊息清單。 |
| **17** | Drag & Toss | **NOT_APPLICABLE** | — | — | `CodePuzzle` 採嚴格上下行序操作、`CSSDesigner` 採控制項微調，自由拋擲不符教學互動且無 GSAP `InertiaPlugin` 商業授權。 |

---

## 二、共用動畫架構、套件、授權與真實資料來源

- **共用系統檔案**：
  - [motion.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/motion.ts)：集中註冊 `gsap` 與 `ScrollTrigger`，提供 `usePrefersReducedMotion()`、`useIsCoarsePointer()` 與自動清理 Tween／ScrollTrigger 的 `useGsapContext()`。
  - [motion.css](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/motion.css)：統一對齊暖米白 `#F5F2EA`、深石板藍 `#526B7B`、炭墨 `#26343D` 與香檳金 `#BDA77E`，包含全域 `@media (prefers-reduced-motion: reduce)` 退避規範。
  - `frontend/src/components/motion/` 模組化元件：`HomeMotionShowcases.tsx`、`AudioWaveformPlayer.tsx`、`MasonryAndLightbox.tsx`、`StickerPeelBadge.tsx`、`ConfirmDialog.tsx`、`index.ts`。
- **新增套件與授權**：僅新增開源套件 `gsap`（Core + ScrollTrigger）；**零商業付費外掛**（`DrawSVGPlugin`、`InertiaPlugin` 皆未安裝或假定可用）。
- **真實資料來源**：
  - Bento Showcase：連線 `GET /api/resources/catalog` 與官方靜態題庫統計（`1,124` 題學科 + `5` 大術科題組 + `85+` 官方素材）。
  - Masonry 圖庫：`frontend/public/practical/104301..104305/answer/...` 實際磁碟圖檔。
  - StatCards：`GET /api/admin/metrics/overview`（`AdminOverviewPanel`）、`Class`／`Question` 真實資料（`TeacherDashboardPage`）。
  - AudioWaveform：受登入權限保護之後端串流 `audioAsset.contentUrl`。

---

## 三、RWD、無障礙、效能與前後端測試實測結果（最後編輯後）

| 驗收面向 | 實測方式與範圍 | 實測結果 |
| :--- | :--- | :--- |
| **RWD 4 斷點檢查** | Chrome CDP 實測 `390×844`、`768×1024`、`1024×768`、`1440×900` | **PASS**（水平溢位 `scrollWidth - innerWidth` 分別為 `0` / `-15` / `-15` / `-15`，零重疊、零截斷） |
| **無障礙（Reduced Motion + 鍵盤）** | CDP 模擬 `prefers-reduced-motion: reduce`＋`aria-pressed`／`Escape`／`focus` | **PASS**（`reducedMotionVisible: true`；所有 Modal 支援 Esc 與 Cancel 焦點隔離） |
| **CDP 全站動效實測** | `verify_motion_and_repair03.mjs`（連同真實 PG17 後端與 Vite） | **PASS**（Home `#01` 6/6、`#02` 切換 `2/5`、`#03` 6 卡 `--x` 隨動、`#05` 3 卡翻轉、`#06` 5 卡變形換頁、Masonry `9/9` 圖載入＋Lightbox、`#07` 10 貼紙、`#09` 20 題選取與 Dock、`#11` 4 音檔 104 根 rect 波形、`#14` 行動選單展開、0 Console Error、0 5xx） |
| **前後端編譯與打包** | `npm --prefix backend run build` & `npm --prefix frontend run build` | **PASS**（Backend `tsc` Exit `0`；Frontend `1,736 modules` Exit `0`） |
| **Prisma & 全套 Vitest** | `npx prisma validate`、`migrate status`、`npm --prefix backend run test:offline` | **PASS**（12 Migrations 同步；**58 files / 633 tests passed / 0 failed / 0 skipped**） |

### 尚未完成項目與人工操作說明
1. **Staging／Production 雲端部署（`NEEDS USER ACTION`）**：本次依規定僅在 `develop` 完成程式碼與本機實測，尚未推送 `origin/develop` 或部署 Render Staging／Production。
