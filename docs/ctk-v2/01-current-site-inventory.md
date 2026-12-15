# CODE TO KNOW 2.0｜Phase 0 現有網站完整盤點（Current Site Inventory）

> **盤點基準**：Workspace `C:\Users\user\Documents\CODE-TO-KNOW`｜Git 分支 `develop`｜Commit `c4de588`｜盤點日期 `2026-12-15`  
> **實機瀏覽器狀態**：因本機 Chrome Remote Debugging（`DevToolsActivePort`）未開啟，實際多裝置視覺截圖與即時互動行為均標記為 `NOT VERIFIED / BLOCKED`；下列結論皆直接來自本機靜態程式碼與資料夾實際讀取證據。

---

## 1. 總覽統計

| 盤點類別 | 實際數量 | 證據來源 |
|---|---|---|
| 前端 `AppPage` 聯集型別 | **30** 個（其中 1 個 `system-ops` 為不可達死分支） | `frontend/src/context/NavigationContext.tsx` |
| 前端 `.tsx` 頁面檔案 | **34** 個（28 `public/` + 5 `student/practical/` + 1 孤立 `system-ops/`；另有 6 個僅含 `README.md` 的空目錄） | `frontend/src/pages/**` |
| 後端 API 掛載模組群組 | **18** 組主要路由掛載（全部位於 `backend/src/modules/**`，無 `routes/` 目錄） | `backend/src/app.ts` |
| Prisma 資料表／列舉 | **81** 個 Model / **9** 個 Enum（共 16 支 Migrations） | `backend/prisma/schema.prisma`, `backend/prisma/migrations/` |
| 前端 CSS 檔案與動效 | **4** 支樣式檔（`tokens` / `base` / `components` / `motion` 共 **5,616** 行）+ **13** 支 Motion 元件檔 | `frontend/src/styles/`, `frontend/src/components/motion/` |
| 已盤點獨立動效 | **74** 項 Master Inventory + **2** 重複對照 + **6** 項近期捲動/頁首擴充 | `docs/reports/CTK_MOTION_MASTER_INVENTORY_2026-12-15.md` + `ScrollVisualUpgrades.tsx` + `UserGuidePage.tsx` |
| 專案鎖定／目錄 Skills | `skills-lock.json` **18** 項；`.agents/skills/` **77** 個；`.claude/skills/` **11** 個；個人 `~/.agents/skills/` **13** 個；內建 **20** 個 | `skills-lock.json`, `.agents/skills/`, `.claude/skills/` |
| 自動化測試檔 | 前端 **50** 支（Vitest 479 tests PASS 基準）；後端 **88** 支（79 offline + 2 `.db.test.ts` + 7 verification/helper） | `frontend/tests/`, `backend/tests/` |

---

## 2. 網站路由與權限矩陣（Frontend Routing Inventory）

來源：`frontend/src/context/NavigationContext.tsx`（`parseHash`）、`frontend/src/app/App.tsx`（`renderCurrentPage`）、`frontend/src/components/Navbar.tsx`、`frontend/src/components/Footer.tsx`。

| 領域 | `AppPage` | 支援 Hash 路徑 | 存取限制 | Navbar 入口 | Footer 入口 |
|---|---|---|---|---|---|
| 公開首頁 | `home` | `""`, `#hero`, `#story`, `#experience`, `#ai-learning`, `#dual-audience`（未知 hash fallback） | 公開 | `#hero`（桌機、抽屜、Logo） | `#hero`, `#story`, `#experience`, `#ai-learning`, `#dual-audience` |
| 證照目錄 | `certifications` | `#certifications` | 公開 | `#certifications` | 無 |
| 證照詳情 | `certification-detail` | `#certifications/:id` | 公開 | 納入 `#certifications` 高亮 | 無 |
| 17300 Demo | `web-design-demo` | `#certifications/web-design-c/demo`, `#web-design-demo` | 公開 | 納入 `#certifications` 高亮 | 無 |
| 使用指南 | `user-guide` | `#user-guide`, `#guide`, `#how-to-start` | 公開（維護模式可豁免） | `#user-guide` + `SpeedDialFab` | `#user-guide` |
| 學科練習 | `theory-practice` | `#theory`, `#theory-learning`, `*/theory` | 公開（登入可同步雲端） | `#theory` | `#theory` |
| 全真模擬考 | `mock-exam` | `#mock-exam`, `*/mock-exam`, `#mock-exam?assignmentId=...` | 公開（登入可同步雲端） | `#mock-exam` | `#mock-exam` |
| 術科學習（公開） | `practical-learning` | `#practical`, `#practical-learning`, `*/practical` | 公開（預設直接顯示互動子頁） | `#practical` | `#practical` |
| 程式沙盒 | `code-editor` | `#code-editor`, `#editor`, `#code-editor?task=N` | 公開 | `#code-editor`（工具下拉 & 抽屜） | 無 |
| 術科專區（學生） | `student-practical` | `#student/practical*`, `#student-practical*` | `ProtectedRoute`（需登入） | **無入口 / 無高亮** | 無 |
| AI 教練 | `ai-coach` | `#ai-coach`, `#coach` | 公開介面（對話需登入驗證） | `#ai-coach`（工具下拉 & 抽屜） | 無 |
| 數位教材總覽 | `resource-hub` | `#resources`, `#resource-center` | 公開 | `#resources` | `#resources` |
| 學科數位教材 | `theory-resources` | `#resources/theory`, `#theory-resources` | 公開 | 納入 `#resources` 高亮 | `#resources/theory` |
| 術科數位教材 | `practical-resources` | `#resources/practical`, `#practical-resources`, `#resources-practical`, `#resources/practical/[1-5]` | 公開 | 納入 `#resources` 高亮 | `#resources/practical` |
| 術科考前檢核 | `practical-checklist` | `#resources-checklist`, `#practical-checklist`, `#resources/practical/[1-5]/checklist` | 公開 | 納入 `#resources` 高亮 | 無 |
| PDF 智慧閱讀器 | `pdf-reader` | `#resources/pdf`, `#resources/pdf/:resourceId?page=X&questionId=Y...` | 公開（上傳/雲端書籤需登入） | **未高亮於 `#resources` 下** | 無 |
| HTML 教材檢視器 | `html-viewer` | `#html/:slug` | 依教材發布設定由 API 檢查 | 無 | 無 |
| 互動遊戲中心 | `game-center` | `#games`, `#game-center`, `#games-center` | 公開 | `#games`（工具下拉 & 抽屜） | `#games` |
| 5 款互動遊戲 | `code-puzzle`, `css-designer`, `bug-hunter`, `quiz-rush`, `web-builder` | `#games/{slug}`, `#{slug}` | 公開（成績同步依會員） | 納入 `#games` 高亮 | 無 |
| 學生學習中心 | `student-dashboard` | `#student`, `#student-dashboard` | `ProtectedRoute` | 使用者頭像膠囊 | 無 |
| 學習進度與分析 | `learning-progress` | `#progress`, `#learning-progress` | `ProtectedRoute` | `#progress`（工具下拉 & 抽屜） | `#progress` |
| 教師中心 | `teacher-dashboard` | `#teacher`, `#teacher-dashboard` | `ProtectedRoute` (`TEACHER`, `ADMIN`) | 角色 CTA 按鈕 | 僅教師/管理員顯示 `#teacher` |
| 中央管理後台 | `admin-dashboard` | `#admin`, `#admin-dashboard`, `#admin/:section`（21 個子分頁）及 `#ops`, `#system-ops` | `ProtectedRoute` (`ADMIN`, `PLATFORM_ADMIN`, `SYSTEM_OPERATOR`) | 角色 CTA 按鈕 | 無 |
| 維運監控（死路） | `system-ops` | `AppPage` 與 `App.tsx:728-742` 定義，**`parseHash()` 永不回傳** | `ProtectedRoute` (`SYSTEM_OPERATOR`, `ADMIN`, `PLATFORM_ADMIN`) | 無 | 無 |
| 題庫來源登記 | `import-system` | `#sources`, `#import-system`, `#question-bank` | `ProtectedRoute` (`ADMIN`, `PLATFORM_ADMIN`) | 無 | 無 |
| 法遵與說明中心 | `legal` | `#privacy`, `#terms`, `#security`, `#cookies`, `#legal`, `#ethics`, `#faq` 等 | 公開（維護模式可豁免） | `SpeedDialFab` 含 Cookie 設定 | 完整 6 類法遵＋意見回饋 |

另 `App.tsx:528-601` 攔截 `/verify-email?token=...` 與 `/reset-password?token=...`，自動清除 URL Token 並喚起 `AuthModal`。

---

## 3. 全站頁面盤點與實際功能（34 `.tsx` + 6 空目錄）

### 3.1 `frontend/src/pages/public/`（28 頁）

| 檔案 | 行數 | 頁面實際功能 | 備註／分類檢核 |
|---|---|---|---|
| `HomePage.tsx` | 172 | 平台首頁：公告條、極光 Hero、模組網格、跑馬燈、品牌故事、學習體驗 3 模組、AI 鷹架示範、即時訪客/題庫統計、見證卡片檔、學生教師雙身分、Bento 展示、權限比較、FinalCTA、Footer | 頁面極長（17 個區塊堆疊），存在跨區塊動效密度問題 |
| `CertificationsPage.tsx` | 492 | 證照總覽：關鍵字搜尋、分類/學科篩選、認證卡片聚焦縮暗與上滑 | 正常運作 |
| `CertificationDetailPage.tsx` | 520 | 單一證照介紹、試題結構與導向學科/術科/模擬考入口 | 正常運作 |
| `WebDesignCDemoPage.tsx` | 755 | 17300 丙級專題展示：題組規格、線框示意圖、單檔 HTML 沙盒、範例學科題與 AI 提示 | 含硬編碼 `gridTemplateColumns: '140px 1fr'` |
| `UserGuidePage.tsx` | 1,259 | 10 章節使用指南：GSAP 頁首 Editorial Text Reveal、桌機側邊目錄與手機快速條、動手操作導引 | 正常（實機視覺待測） |
| `ResourceCenterHubPage.tsx` | 386 | 數位教材中心總入口：連結學科資源、五大術科資源/檢核、PDF 閱讀器與訪客 IndexedDB 合併提示 | 正常 |
| `TheoryResourcesCenterPage.tsx` | 959 | 學科數位教材中心：整合 173003 (605 題)、90011 (120 題)、90006–90009 (399 題)、AI 深度解說、`PdfViewerPanel`、`AudioWaveformPlayer` | 音檔在 Staging 待上傳 |
| `PracticalResourcesCenterPage.tsx` | 1,217 | 術科 1–5 題組教材中心：步驟課程、ZIP 下載、圖片燈箱牆、解答預覽、熱點圖、`PracticalAssetComparisonPanel`、`PracticalCodeExplorerPanel`、`PdfViewerPanel` | 內容豐富，需確認手機/平板排版 |
| `PracticalChecklistPage.tsx` | 513 | 17300-104301～104305 考前檢核清單：致命失分篩選、勾選開關、單項筆記、計時器與雲端同步 | 正常 |
| `PdfReaderHubPage.tsx` | 710 | PDF 智慧閱讀工作站：官方目錄、近期閱讀、登入/訪客 PDF 上傳（25MB 限制）、註記與題庫連動 | 路由未在 Navbar `#resources` 高亮 |
| `TheoryPracticePage.tsx` | 2,142 | 學科題庫練習引擎：篩選、錯題本、書籤、筆記、8 段式解析卡片、AI 深度解說、PDF 跳轉、Scratch 記憶口訣 | 單檔超過 2,100 行，建議 2.0 拆分模組 |
| `MockExamPage.tsx` | 1,568 | 80 題計時模擬考：隨機種子打散選項/題序、F5 續考保護、題號矩陣、教師指派試卷模式、PDF 匯出與錯題收錄 | 題號盤 `repeat(8, 1fr)` 在手機會嚴重擠壓 |
| `PracticalLearningPage.tsx` | 830 | 公開術科入口：切換 `interactive`（完整實作流程與沙盒）與 `spec`（官方規格與動效） | **與 `StudentPracticalHubPage` 高度重複**且對未登入者開放互動工作區 |
| `CodeEditorPage.tsx` | 717 | 線上程式沙盒：切換 `multipage`（嵌入 `PracticalSandboxPage`）與 `single`（HTML/CSS/JS 三頁籤編輯＋隔離預覽） | 單檔清晰，惟與 `PracticalSandboxPage` 界線可更明確 |
| `AICoachPage.tsx` | 750 | 4 階段蘇格拉底式 AI 引導與 17300 題型/程式碼診斷 | 建議移動至 `student/` 或學習中心分類 |
| `LearningProgressPage.tsx` | 1,024 | 學生學習進度、雷達圖弱點分析、自適應行動卡、成長趨勢圖與每日分鐘目標轉輪 | 屬 `ProtectedRoute` 卻放在 `pages/public/` |
| `StudentDashboardPage.tsx` | 787 | 學生學習儀表板：班級加入、教師公告、指派考卷/作業、快捷入口 | 屬受保護頁卻在 `pages/public/`；含硬編碼 fallback `275 / 605` 等假數據 |
| `TeacherDashboardPage.tsx` | 3,368 | 教師教學中心：班級 CRUD、邀請碼、學生詳情、公告、題庫管理、六階段組卷中心、PDF 框選題庫關聯、遊戲任務 | **分類錯誤（在 `public/`）且單檔 3,368 行過度肥大** |
| `AdminDashboardPage.tsx` | 3,410 | 中央管理後台：包裹於 `AdminLayout`，含 21 個管理分頁（含 `system` 維運健康與資料庫） | **分類錯誤（在 `public/`）且單檔 3,410 行** |
| `QuestionBankImportSystemPage.tsx` | 442 | 官方題庫來源註冊表與合規說明（管理員專用） | **分類錯誤（在 `public/`）** |
| `LegalNoticePage.tsx` | 1,080 | 法遵與說明中心：隱私權、資安、Cookie、服務條款、AI 倫理、FAQ 6 個頁籤 | 正常 |
| `GameCenterPage.tsx` | 973 | 教育遊戲中心：5 款遊戲、每日任務與連勝、弱點推薦、成就勳章 | 屬學習模組卻在 `pages/public/` |
| `CodePuzzlePage.tsx` | 650 | 程式積木拼圖遊戲 | 遊戲核心邏輯完善 |
| `CSSDesignerPage.tsx` | 904 | 樣式切版調校師遊戲 | 局部低對比文字待修 |
| `BugHunterPage.tsx` | 912 | 程式碼除錯獵人遊戲 | 正常 |
| `QuizRushPage.tsx` | 943 | 知識極速挑戰（連動 605 題學科庫與錯題本） | 正常 |
| `WebBuilderPage.tsx` | 1,307 | 網頁組裝工廠語意標籤遊戲 | 局部 2 欄 grid 缺手機斷點 |
| `HtmlMaterialViewerPage.tsx` | 124 | 獨立 `null-origin` 沙盒 HTML 互動教材瀏覽器 | **缺少語意化 `<h1>` 標題** |

### 3.2 `frontend/src/pages/student/practical/`（5 頁）
- `StudentPracticalHubPage.tsx` (191 行)、`PracticalHomePage.tsx` (336 行)、`PracticalDetailPage.tsx` (701 行)、`PracticalLessonPage.tsx` (478 行)、`PracticalSandboxPage.tsx` (1,718 行)。
- **重複現況**：這 4 個子頁被 `StudentPracticalHubPage`（`#student/practical`）與 `PracticalLearningPage`（`#practical`）**同時重複嵌入**，導致導覽位置與訪客/會員邊界混亂。

### 3.3 `frontend/src/pages/system-ops/`（1 頁）與 6 個僅含 `README.md` 的資料夾
- `SystemOpsDashboardPage.tsx` (482 行)：**執行期完全孤立（0 import）**，僅被測試直接匯入；實務功能已被 `AdminDashboardPage` 的 `#admin/system` 取代。
- `pages/{marketing, platform-admin, shared, student, system-ops, teacher}/README.md`：僅為早期架構遷移佔位文件。

---

## 4. 重複內容、重複／未使用元件與 CSS 盤點

### 4.1 未使用／重複元件清單
1. **`components/common/FileDropUpload.tsx` (250 行)**：**未使用且與 `ExtendedMotionKit.tsx` 匯出的 `FileDropUpload` 同名衝突**。
2. **`components/common/PageHeader.tsx` (109 行)**：**0 次被使用**。
3. **`pages/system-ops/SystemOpsDashboardPage.tsx` (482 行)**：**執行期未使用（死路由分支）**。
4. **13 項在 `src/` 完全未使用（僅出現在測試或被新版取代）的 Motion 匯出**：
   - `EdTechMotionKit.tsx`: `SegmentedControl`, `DonutChartSegments`, `TimelineDraw`, `LinkPreviewPopover`, `DirectionFillButton`, `RangeSliderBubble`, `BottomSheet`（共 7 項）。
   - `ExtendedMotionKit.tsx`: `PasswordStrengthMeter`（已被 `AuthModal.tsx:1348-1382` 手寫進度條重複實作）。
   - `HomeExtraVisionMotions.tsx`: `BrandMarqueeSection`, `ImageFilledBannerSection`（已被 `ScrollMarqueeText`、`OutlineTextReveal` 取代為舊版遺留）。
   - `HomeMotionShowcases.tsx`: `FocusCarouselSection`, `LiquidGlassFlipSection`。
   - `InteractiveControls.tsx`: `HoldToConfirmButton`。
   - `InteractiveMotions.tsx`: `BentoGridExpandSection`, `SplitDoorsRevealSection`。
5. **Navbar 雙重搜尋 UI**：`Navbar.tsx:551-584` 並排放置 `<ExpandingSearch />`（5 條捷徑）與 `⌘K` CommandPalette 觸發鈕，功能重複。

### 4.2 重複或過期內容 / CSS
1. **CSS 重複規則（`frontend/src/styles/components.css`）**：`.btn`、`.card`、`.interactive-card:hover`、`.fade-in-section` 在同一支檔案重複定義 2–3 次；`.toast-container` / `.toast-item`（L998–1017）為已廢棄舊樣式（現行使用 `motion.css` 的 `.ctk-toast-stack`）。
2. **Email 設定不一致**：`Footer.tsx:94` 與 `frontend/src/utils/marketingUtils.ts:43` 仍顯示 `contact@codetoknow.edu`，而 `backend/src/config/env.ts` 與 `CODE TO KNOW 2.0` 規範指定唯一官方 Email 為 **`codetoknow.notification@gmail.com`**。
3. **跨領域離題範例文案**：`StudentTeacherDual.tsx:279` 出現 `"指標記憶體位址存取"`（C 語言主題），與本平台 17300 網頁設計核心無關。
4. **資料目錄冗餘**：`backend/data/practical-ref/` 與 `frontend/public/practical/` 各維護一份靜態檔案，另有 `backend/data/common-theory-explanations.json` 與 `frontend/src/data/commonTheoryExplanations.json`＋分塊檔同步維護問題。

---

## 5. 失效連結、程式缺陷與分類錯誤

| 編號 | 嚴重度 | 位置 | 問題現象與根因 |
|---|---|---|---|
| **BUG-01** | **P0** | `frontend/src/app/App.tsx:411-428, 463-480` | **兩個重複 `useEffect`** 同時呼叫 `installGlobalRipple()` 與監聽 `Ctrl/Cmd + K`，導致按快捷鍵反轉狀態兩次（無法開啟 Command Palette）且每次點擊產生雙倍水波紋 DOM。 |
| **BUG-02** | **P1** | `ProtectedRoute.tsx:146`, `AdminDashboardPage.tsx:1209,1830,1974`, `TeacherDashboardPage.tsx:851` | 使用 `animation: 'spin ...'`，但全站 CSS 僅定義 `@keyframes ctk-spin`（`base.css:55`），導致讀取中 Spinner 圖示靜止不會旋轉。 |
| **BUG-03** | **P1** | `Footer.tsx:56-59, 80` + `NavigationContext.tsx:374` | 從非首頁點擊 Footer 的 `#story`、`#experience`、`#ai-learning`、`#dual-audience` 時，僅回到首頁頂端，未捲動至對應區段。 |
| **BUG-04** | **P1** | `frontend/src/utils/useRouteSeo.ts` | 使用錯誤路由鍵名 `'practical'` / `'games'`（應為 `'practical-learning'` / `'game-center'`），且漏掉 15 個路由頁面，造成瀏覽器標題與 SEO meta 錯置為首頁。 |
| **BUG-05** | **P1** | `StudentDashboardPage.tsx:258, 271, 310` | 當 `dashboardData` 為空或離線時，仍硬編碼顯示 `剩餘 28 天`、`45%`、`已作答 275 / 605 題` 等假數據，違反「不捏造假統計」規範。 |
| **BUG-06** | **P1** | `PracticalLearningPage.tsx` vs `MembershipComparison.tsx:109-111` | `MembershipComparison` 明確說明訪客僅看規格介紹，但公開頁 `#practical` 卻直接預設載入完整互動 `PracticalSandboxPage` 與 `PracticalResourcesWorkspace`，角色邊界矛盾。 |
| **BUG-07** | **P2** | `NavigationContext.tsx:313-315` + `App.tsx:728-742` | `system-ops` 路由在 `App.tsx` 為無法抵達之死程式碼；`Navbar` 的 `#resources` 判定邏輯漏掉 `pdf-reader`。 |

---

## 6. 手機版、平板、摺疊機 RWD 與文字排版問題

1. **大量未加斷點的 Inline Fixed Grid（15+ 處）**：
   - `MockExamPage.tsx:1088`（`repeat(8, 1fr)` 題號盤在 <400px 窄螢幕會擠壓變形）、`MockExamPage.tsx:774`（`1fr 1fr`）
   - `WebDesignCDemoPage.tsx:375`（`140px 1fr`）
   - `Hero.tsx:231`（`repeat(3, 1fr)` 在 <360px 摺疊機外螢幕過窄）
   - `ProfileSettingsModal.tsx:424, 484, 530`、`StudentDashboardPage.tsx:290`、`TeacherDashboardPage.tsx:1802,2715,3119,3145`、`StudentTeacherDual.tsx:266`、`WeaknessSubjectCard.tsx:209`、`AuthModal.tsx:1078,1207,1386`、`WebBuilderPage.tsx:1183`、`AdminDashboardPage.tsx:2811`、`CertificationsPage.tsx:386`、`GameBriefingModal.tsx:220`、`QuestionBankImportSystemPage.tsx:300`
2. **無外層捲動的表格與樹狀欄**：`PracticalDetailPage.tsx:294, 313`（`minWidth: 160px` 未換行與 `<table>` 缺 `overflowX: auto`）。
3. **`.btn-nowrap` CSS 優先權覆寫錯誤**：`components.css:790`（`.btn-nowrap { white-space: nowrap; }`）寫在 line 271 `@media (max-width: 480px) { .btn { white-space: normal; } }` 之後，造成窄螢幕按鈕無法折行而撐寬版面。
4. **導覽列密度區間擁擠**：`Navbar.tsx` 於 `1221px–1460px` 同時展開 8 個主連結＋搜尋＋雙指令＋鈴鐺＋身份標籤＋角色 CTA＋登出；缺乏 `280px–340px` 摺疊機蓋板螢幕及平板直/橫向專屬佈局斷點，且部分頁面缺少 `env(safe-area-inset-*)` 劉海/底部安全區內距。
5. **文字排版細節缺口**：全站未系統性使用 `text-wrap: balance`（標題平衡）與 `text-wrap: pretty`（長文防孤兒行），且局部卡片長篇說明採置中對齊，閱讀掃視線不齊。

---

## 7. 無障礙（Accessibility）與安全問題

1. **可點擊非互動標籤（缺鍵盤與 `role`）**：`Navbar.tsx:913-933`（手機會員區 `<div>`）、`PracticalEvaluationModal.tsx:679-689`、`PdfViewerPanel.tsx:2557-2574`、`TheoryPracticePage.tsx:2002-2019`、`InteractiveControls.tsx:101-114`（改用 `<label>`）。
2. **彈窗未實作 `Escape` 關閉**：`PracticalEvaluationModal.tsx`、`ProfileSettingsModal.tsx`。
3. **色彩對比度未達 WCAG AA 4.5:1**：
   - `#8FA9B8` 置於 `#FFFFFF` / `#FAF8F2`（約 2.4:1）：`PracticalDetailPage.tsx:328`、`PracticalHomePage.tsx:105, 191`、`PracticalLessonPage.tsx:157`、`FeedbackModal.tsx:183, 395`。
   - `#94A3B8` 置於淺底（約 2.55:1）：`GameAchievementsModal.tsx:300`、`CSSDesignerPage.tsx:276`、`AdminEmailManagementPanel.tsx:451, 642`、`PracticalCodeExplorerPanel.tsx:555, 590`。
   - `#BDA77E` 置於淺底（約 2.1:1）：`AuthModal.tsx:1353`、`UserGuidePage.tsx:365`。
4. **缺漏主標題**：`HtmlMaterialViewerPage.tsx` 以 `<div>` 取代 `<h1>`。
5. **原生阻塞對話框**：`PracticalLearningPage.tsx:139` 使用 `window.confirm`（全站其餘改用 `ConfirmDialog`）。

---

## 8. 已安裝 AI Skills 清冊與核心規範摘要

### 8.1 安裝位置清冊
- **`skills-lock.json`（18 項鎖定項目）**：`beautiful-article`、`design-taste-frontend`、`emil-design-eng`、`frontend-design`、`gemini-frontend-design`、`gpt-image-2`、`hallmark`、`impeccable`、`kb-retriever`、`motion-showreel`、`supabase`、`supabase-postgres-best-practices`、`ui-ux-pro-max`、`vercel-composition-patterns`、`vercel-react-best-practices`、`web-design-engineer`、`web-design-guidelines`、`web-video-presentation`。
- **專案目錄**：`.agents/skills/` 共 **77** 個目錄；`.claude/skills/` 共 **11** 個項目（9 junction + 2 dir）。
- **使用者與系統目錄**：`C:\Users\user\.agents\skills\` **13** 個；`C:\Users\user\.gemini\antigravity\builtin\skills\` **20** 個。
- **結論**：優先檢查之 9 項 Skills **全數已安裝於專案 `.agents/skills/`**，後續開發**不得重複安裝**。

### 8.2 優先檢查 9 項 Skill `SKILL.md` 核心工作法摘要

| Skill | 實際路徑 | 2.0 升級核心規範與應用方式 |
|---|---|---|
| `ui-ux-pro-max` | `.agents/skills/ui-ux-pro-max/SKILL.md` | 10 層優先級規則（1 Accessibility CRITICAL → 2 Touch CRITICAL → 3 Perf HIGH → 4 Style → 5 Layout/RWD → 6 Type/Color → 7 Motion），透過 `scripts/search.py` 產生或核對系統調色盤與字體配對。 |
| `hallmark` | `.agents/skills/hallmark/SKILL.md` | 16 項不可退讓檢查（`:root` Tokens、禁用 `transition: all` / `width` 動畫、`overflow-x: clip`、真實統計不造假、拒絕紫藍漸層 AI 模板與巢狀重複卡片）；**規範提醒：僅於使用者指定或全新頁面建立時採用，不直接覆蓋既有品牌**。 |
| `impeccable` | `.agents/skills/impeccable/SKILL.md` | 區分 `Refine（精緻微調）` 與 `Redesign（重設架構）`，實作前必讀 `reference/craft-floor.md`，支援 `critique`/`audit`/`polish`/`harden`/`adapt` 等指令流並強調實機視覺截圖驗收。 |
| `web-design-guidelines` | `.agents/skills/web-design-guidelines/SKILL.md` | 依 `references/command.md` 執行 Vercel Web Interface Guidelines 稽核（無障礙語意、焦點環、表格、表單、排版細節），輸出 `file:line` 精確追蹤。 |
| `bug-fixing` | `.agents/skills/bug-fixing/SKILL.md` | 先重現與追根因（不掩蓋症狀），以最小風險範圍修補，保留既有資料與秘鑰，必須於修復後實跑 Build/Typecheck/Test。 |
| `feature-development` | `.agents/skills/feature-development/SKILL.md` | 依 `.agents/rules/01..07` 分離前後端／DB／AI 職責，檢查 Loading/Empty/Error 狀態與完整文件同步。 |
| `release-check` | `.agents/skills/release-check/SKILL.md` | 發布 11 點檢查（Git 潔淨、依賴安全、RBAC 分離、Migration 與可復原備份、Smoke test、Rollback），決策 `Ready` / `Ready with limitations` / `Not ready`。 |
| `vercel-react-best-practices` | `.agents/skills/vercel-react-best-practices/SKILL.md` | 消除 Waterfall、縮減主 Bundle（將大型靜態題庫、PDF Worker 與肥大頁面進一步 Split/Lazy-load）、減少重渲染、靜態 JSX 提升與 Passive event listeners。 |
| `vercel-composition-patterns` | `.agents/skills/vercel-composition-patterns/SKILL.md` | 以 Compound Components 與顯式 Variant 取代布林屬性膨脹（改善 2,000–3,400 行單檔頁面的元件耦合）。 |
