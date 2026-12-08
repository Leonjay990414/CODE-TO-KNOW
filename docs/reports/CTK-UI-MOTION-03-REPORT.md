# CTK-UI-MOTION-03｜首頁 5 項視覺動效整合與全站 30 項統一動態效果驗收報告

> - **任務代號**：`CTK-UI-MOTION-03`
> - **產出日期**：2026-12-08
> - **工作分支**：`develop`（嚴格維持僅於 `develop`；不觸及 `main`、不部署 Production）
> - **使用者工作保護**：完整保留並零衝突包裝使用者未提交之 [Hero.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Hero.tsx) 與 [AIScaffoldingDemo.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/AIScaffoldingDemo.tsx)

---

## 01. 本輪新增 5 項設計與動效目標達成狀態

| 編號 | 動效項目 | 實作元件 / 修改位置 | 核心設計與技術細節 | 驗證狀態 |
| :--- | :--- | :--- | :--- | :--- |
| **#26** | **Aurora Gradient**（流動光暈背景） | [HomeExtraVisionMotions.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/HomeExtraVisionMotions.tsx) (`HeroAuroraStage`)、[HomePage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/HomePage.tsx)、[motion.css](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/motion.css) | 於 Hero 外層建立 4 顆柔和光球（`.ctk-aurora-orb-1..4`），採用暖米白／霧藍灰／香檳金對齊品牌色票；無修改 `Hero.tsx` 原始文案；`prefers-reduced-motion` 自動關閉光球動畫層 | **PASS** |
| **#27** | **Z-pattern Reveal**（視覺 Z 型動線揭露） | [HomeExtraVisionMotions.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/HomeExtraVisionMotions.tsx) (`HeroAuroraStage`) | 透過 GSAP `timeline`（`duration: 0.55`, `stagger: 0.14`, `power2.out`）依序揭示 Hero badge → `h1` → 描述 → 視覺示範卡 → CTA → 信任列；使用 `window.__ctkHeroZRevealed` 旗標防止切頁返回重複播放，確保首屏文字永遠可讀 | **PASS** |
| **#28** | **Morphing Pill Nav**（響應式膠囊漢堡切換與抽屜） | [Navbar.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Navbar.tsx)、[motion.css](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/motion.css) | 於 `< 1221px` 平板／手機視寬自動切換膠囊切換鈕與可捲動導覽抽屜，內建 Tab 焦點循環鎖定（Focus Trap）、`Escape` 關閉並自動還原焦點、依 RBAC 嚴格隱藏未授權入口且絕不自動彈開 | **PASS** |
| **#29** | **4-Layer Marquee**（四層交替橫向關鍵詞跑馬燈） | [HomeExtraVisionMotions.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/HomeExtraVisionMotions.tsx) (`BrandMarqueeSection`)、[HomePage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/HomePage.tsx) | 4 條左／右交替等速平滑跑馬燈（雙塊無縫循環，純品牌學習關鍵詞：`LEARN BEYOND LIMITS.`、`HTML / CSS / JAVASCRIPT`、`104301～104305` 等，無虛構數據）；於減少動態偏好下切換為靜態並排展示 | **PASS** |
| **#30** | **Image Filled Text**（圖片填字品牌視覺橫幅） | [HomeExtraVisionMotions.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/HomeExtraVisionMotions.tsx) (`ImageFilledBannerSection`)、[HomePage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/HomePage.tsx) | `LEARN BEYOND LIMITS` 超大標題以同源本地圖片 `./practical/104303/answer/images/0301.jpg` 套用 `background-clip: text` 填字呈現，並內建隱藏 `<img onError>` 偵測與純 CSS 漸層高對比退避（`is-fallback-gradient`）確保永不隱形 | **PASS** |

---

## 02. 首頁整合架構與使用者工作保留確認

- `HeroAuroraStage` 以外部容器模式包裹既有 `<Hero />`，並使用現有 DOM 選擇器驅動 Z-pattern Reveal 與 Aurora 光暈背景，**完全未更動**使用者既有未提交檔案 [Hero.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Hero.tsx) 及 [AIScaffoldingDemo.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/AIScaffoldingDemo.tsx)。
- `BrandMarqueeSection` 與 `ImageFilledBannerSection` 依循 CODE TO KNOW 頁面韻律置於首頁合適段落，並通過 [components/motion/index.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/index.ts) 統一匯出。

---

## 03. 全站 30 項統一動態效果完整總表

| 編號 | 動效名稱 | 落地位置 / 元件 | 本輪狀態 | 備註 |
| :--- | :--- | :--- | :--- | :--- |
| 01 | Staggered Card Reveal | 首頁 (`HomeMotionShowcases.tsx`) | **PASS** | GSAP ScrollTrigger `grid:[2,3]` |
| 02 | Focus Carousel | 首頁 (`HomeMotionShowcases.tsx`) | **PASS** | 中央縮放聚焦輪播 |
| 03 | Border Spotlight Grid | 首頁 (`HomeMotionShowcases.tsx`) | **PASS** | 鼠標 `--x/--y` 邊框追光 |
| 04 | Masonry Cascade | 術科資源中心 (`MasonryAndLightbox.tsx`) | **PASS** | 瀑布流進場與破圖保護 |
| 05 | Liquid Glass Flip Card | 首頁 (`HomeMotionShowcases.tsx`) | **PASS** | 象限翻轉與玻璃透鏡 |
| 06 | Bento Learning Showcase | 首頁 (`HomeMotionShowcases.tsx`) | **PASS** | 真實數據呈現牆（0 假見證） |
| 07 | Sticker Peel | 遊戲成就彈窗 (`StickerPeelBadge.tsx`) | **PASS** | `clip-path` 撕貼徽章 |
| 08 | Stat Cards | 管理／教師／學生儀表板 (`StatCard.tsx`) | **PASS** | 真實 API 計數與 SVG 折線 |
| 09 | Selectable Cards | 教師題庫中心 (`TeacherQuestionBankPanel.tsx`) | **PASS** | 多選底欄與批次操作 |
| 10 | Swipe Down to Dismiss | 術科圖庫燈箱 (`MasonryAndLightbox.tsx`) | **PASS** | 下滑飛回縮圖 |
| 11 | Audio Waveform | 有聲教材／題組音檔 (`AudioWaveformPlayer.tsx`) | **PASS** | 26 根 SVG rect 實時隨音頻跳動 |
| 12 | Sliding Nav Highlight | 桌面導覽列 (`Navbar.tsx`) | **PASS** | 膠囊滑塊＋不重疊修補通過 |
| 13 | Modal Dialog | 全站 6 個核心對話框 | **PASS** | 修復拖曳反白誤關，保留 Esc／Focus Trap |
| 14 | Hamburger Menu Reveal | `< 1221px` 行動抽屜 (`Navbar.tsx`) | **PASS** | 平板／手機圓形揭示與焦點回歸 |
| 15 | Pricing Toggle | 評估項目 | **NOT_APPLICABLE** | 平台無付費訂閱制 |
| 16 | Long-press Quick Menu | 評估項目 | **NOT_APPLICABLE** | 平台無通訊收件匣清單 |
| 17 | Bento Grid Expand | 首頁 (`InteractiveMotions.tsx`) | **PASS** | `2.4fr / 1.8fr` 展開磚牆 |
| 18 | Gentle Fade Up | 首頁 (`InteractiveMotions.tsx`) | **PASS** | ScrollTrigger `once: true` |
| 19 | Collapsible Sidebar | 管理後台 (`AdminLayout.tsx`) | **PASS** | 本輪管理員帳號實測 `256px <-> 76px` |
| 20 | Step Progress | 教師申請 (`TeacherApplyModal.tsx`)＋教師組卷 (`TeacherExamPaperCenterPanel.tsx`) | **PASS** | 本輪擴充為可配對 6 步驟組卷精靈 |
| 21 | List Row Fill | 教材樞紐 (`ResourceCenterHubPage.tsx`) | **PASS** | 5 列題組滑掃填充 |
| 22 | Accordion FAQ | 法務與常見問答 (`LegalNoticePage.tsx`) | **PASS** | `0fr -> 1fr` 風琴展開 |
| 23 | Empty State | 全站空狀態 (`EmptyState.tsx`) | **PASS** | 彈跳圖示與重設條件 CTA |
| 24 | Split Doors Reveal | 首頁願景區 (`InteractiveMotions.tsx`) | **PASS** | 雙門揭曉願景（支持減少動態退場） |
| 25 | Curtain Page Transition | 全站路由切換 (`App.tsx`) | **PASS** | 1500ms fail-safe 非阻塞 |
| **26** | **Aurora Gradient** | 首頁 Hero 外層 (`HomeExtraVisionMotions.tsx`) | **PASS** | 4 顆柔和流動光暈層 |
| **27** | **Z-pattern Reveal** | 首頁 Hero 要素 (`HomeExtraVisionMotions.tsx`) | **PASS** | 首訪依序 Z 軸視覺引導進場 |
| **28** | **Morphing Pill Nav** | 全站導覽列 `< 1221px` (`Navbar.tsx`) | **PASS** | 膠囊抽屜、Focus Trap 與角色過濾 |
| **29** | **4-Layer Marquee** | 首頁品牌關鍵詞帶 (`HomeExtraVisionMotions.tsx`) | **PASS** | 4 層正反向無縫橫向跑馬燈 |
| **30** | **Image Filled Text** | 首頁標語橫幅 (`HomeExtraVisionMotions.tsx`) | **PASS** | `LEARN BEYOND LIMITS` 圖片填字 + 失敗漸層保底 |

> 總計：**27 項 PASS**、**3 項 NOT_APPLICABLE**（無付費訂閱制與通訊清單設計），**0 項未驗證**。

---

## 04. Chrome CDP 實機渲染與互動數據（`verify_all_ctk_02_03.mjs`）

- **`homeMotion03`（`1440×900`）**：
  - `hasAuroraStage: true`、`auroraOrbCount: 4`
  - `hasMarquee: true`、`marqueeTrackCount: 4`
  - `hasImageFilled: true`、`imageFilledText: "LEARN BEYOND LIMITS"`
  - `overflowX: false`
- **`morph1024`（`1024×768` 平板）**：
  - `overflowX: false`、`pillToggleVisible: true`、`drawerOpened: true`
- **`mobileStudent390`（`390×844` 手機）**：
  - `viewportW: 390`、`overflowX: false`、`headerHeight: 72`、`logoWidth: 181`

---

## 05. 無障礙（Accessibility）與 `prefers-reduced-motion` 相容性

- **減少動態系統偏好**：
  - `HeroAuroraStage` 在 `prefersReducedMotion === true` 時不渲染流動光球，也不執行 GSAP 位移進場。
  - `BrandMarqueeSection` 與 `ImageFilledBannerSection` 確保文字對比清晰且無強制閃爍。
- **鍵盤操作**：`Navbar.tsx` 平板／手機抽屜於開啟時鎖定焦點順序（Focus Trap），按下 `Escape` 自動關閉並把焦點還原至切換鈕。

---

## 06. 效能與 GPU 合成安全檢查

- Aurora 球體動畫、4 層跑馬燈均僅驅動 `transform` / `opacity` 合成屬性；Z-pattern Reveal 結束後執行 `clearProps: 'transform,opacity'` 釋放行內圖層。
- 全流程於 Chrome CDP 實測 `consoleErrorCount: 0`、`network5xxCount: 0`。

---

## 07. 前端編譯、測試與視覺截圖對照

- `npm --prefix frontend run build`：`1,740 modules`，Exit Code `0`。
- `npm --prefix backend run test:offline`：**60 test files / 641 tests passed**。
- 視覺實拍圖證：
  - 桌面 Hero Aurora + Header（`1440px`）：[e2e_repair02_header_admin_1440.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/e2e_repair02_header_admin_1440.png)
  - 手機 `390px` 首頁與膠囊切換按鈕：[e2e_repair02_mobile_390.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/e2e_repair02_mobile_390.png)

---

## 08. 跨瀏覽器 CSS 與退避策略說明

- `@property --ctk-border-angle` 與 `-webkit-background-clip: text` 皆已附上標準 fallback 宣告與 `<img>` `onError` 偵測切換 `is-fallback-gradient`，確保未支援環境維持明確邊框與高對比文字。

---

## 09. 修改與新增檔案清單

- [HomeExtraVisionMotions.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/HomeExtraVisionMotions.tsx)
- [components/motion/index.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/index.ts)
- [HomePage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/HomePage.tsx)
- [Navbar.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Navbar.tsx)
- [motion.css](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/motion.css)

---

## 10. 最終綜合判定

- **判定**：**PASS**（首頁 5 項新動效全數自然整合、零衝突保留使用者 `Hero.tsx` 與 `AIScaffoldingDemo.tsx` 未提交修改，且全站 30 項動效架構統一收斂完畢）。
