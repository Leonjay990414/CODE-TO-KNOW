# CTK-MASTER-INTEGRATION-01-FINAL-REPORT｜全站功能、34 項動態效果、API、資料庫、GAS 與部署閘門總交付報告

> - **任務代號**：`CTK-MASTER-INTEGRATION-01`
> - **專案品牌**：碼上學｜CODE TO KNOW（`碼上學，學無止境。｜Learn Beyond Limits.`）
> - **產出日期**：2026-12-08
> - **執行分支**：`develop`（嚴格遵守安全閘門：因 Production API 未建立、Staging API 逾時且無雲端 OAuth／Render／Supabase 操作憑證，**未合併至 `main`、未執行高風險 Production DB 操作、未宣稱正式部署完成**）
> - **指定唯一郵件寄件與官方聯絡信箱**：`codetoknow.notification@gmail.com`
> - **安全聲明**：本報告與 Git 追蹤內容**絕未收錄**任何密碼、Token、HMAC Secret、GAS Webhook URL 或雲端資料庫連線字串。

---

## H. 最終總判定與 13 項關鍵問題明確回覆（誠實結論）

| 編號 | 關鍵確認問題 | 最終狀態 | 實測依據與說明 |
| :--- | :--- | :---: | :--- |
| 1 | **本機是否完整可用？** | **PASS** | 前端 Vite（`1,740 modules`）、後端 Express（`tsc`）、PostgreSQL 17（`13` Migrations / `65` Models）、`60` 檔 / `641` 項離線測試、4 身分登入、五大術科 `T1–T5` 沙盒預覽、建班、六階段組卷／匯出、管理後台 19 模組全部通過實測。 |
| 2 | **GitHub (`origin/develop`) 是否更新？** | **PASS** | `develop` 已於本次修補（斷鏈、遊戲數文案、法務說明對齊、本總報告）後提交並推送至 `origin/develop`；`origin/main`（`857ebc8`）刻意保留未動。 |
| 3 | **正式前端 (`code-to-know-web`) 是否上線？** | **PASS（舊版 `main`）／ BLOCKED（新版）** | `https://code-to-know-web.onrender.com` 實測回傳 HTTP `200`（仍為 `origin/main` 舊靜態包 `index-BUeAjfzE.js`）；因第 9 階段安全閘門未全數通過，**未推送新版至 `main`**。 |
| 4 | **正式 API (`code-to-know-api`) 是否正常？** | **FAIL / BLOCKED** | 實測 `https://code-to-know-api.onrender.com/api/health` 回傳 **HTTP `404 Not Found`**（正式 API 服務尚未於 Render 建立）；另 Staging API `https://code-to-know-staging-api.onrender.com/api/health` 25 秒與 65 秒探測均 **Timed out**。 |
| 5 | **正式資料庫 (`ypibmyfxfhsyfdwxprpi`) 是否連線？** | **BLOCKED / NEEDS USER ACTION** | 本機未安裝 `supabase` CLI、無 Production DB 連線憑證且正式 API 服務為 404；依第 9 階段閘門禁止執行未備份／未經 Staging 驗證的 Production Migration。 |
| 6 | **學生是否可以登入？** | **PASS（本機）／ BLOCKED（正式站）** | 本機 `POST /api/auth/login` 回傳 `200`，Session/CSRF 持久化、`#student`、`#progress`、`#mock-exam` 實測通過；正式站因無正式 API 無法線上登入。 |
| 7 | **教師是否可以登入？** | **PASS（本機）／ BLOCKED（正式站）** | 本機教師帳號登入、`TEACHER` 權限同步、`#teacher` 儀表板實測通過；正式站受阻於缺正式 API。 |
| 8 | **教師是否可以建立班級？** | **PASS（本機）／ BLOCKED（正式站）** | 已修復 `certificationId: 'web-design-c'` 觸發 `P2003` 之根因；本機實測 `POST /api/classrooms` 回傳 `201` 寫入 PG17 並通過編輯／匯出／跨師 IDOR `403`；正式站受阻於缺正式 API。 |
| 9 | **教師是否可以建立及發布試卷？** | **PASS（本機）／ BLOCKED（正式站）** | 本機六階段組卷精靈、`POST /api/teacher/exam-papers` 回傳 `201`、純 Node `.docx`/`.pdf`/`.xlsx`/`.csv` 匯出與附件拖放上傳皆通過；正式站受阻於缺正式 API。 |
| 10 | **管理員是否可以使用後台？** | **PASS（本機）／ BLOCKED（正式站）** | 本機 `PLATFORM_ADMIN` 登入 `#admin` 後，`overview`／`users`／`teacher-applications`／`email/status`／`audit-logs` 與 19 模組側欄收合（`256px <-> 76px`）全數 HTTP `200`；正式站受阻於缺正式 API。 |
| 11 | **GAS 是否正式部署？** | **NEEDS USER ACTION / BLOCKED** | 本機 `gas/` 5 支程式碼檢查（`#01, #02, #03, #07, #08, #09`）全數 PASS；但 `GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET` 未提供且無 `codetoknow.notification@gmail.com` OAuth 授權權限，雲端尚未完成部署驗收（`--probe-gas` 回報 `NEEDS USER ACTION=4`）。 |
| 12 | **Email 是否真正寄達？** | **NOT VERIFIED / NEEDS USER ACTION** | 本機後端以 `CONSOLE` 模式運行，未取得 `codetoknow.notification@gmail.com` Web App 實寄環境變數與授權，**未執行也未假稱真實雲端寄達測試**。 |
| 13 | **全站動態效果是否完成？** | **PASS（31 項啟用通過 + 3 項依架構不適用）** | 全 34 項動效已逐一對照程式碼與實機 CDP：31 項實際互動頁面/元件皆 **PASS**，另 3 項（`#9 Pricing Toggle`、`#10 Long-press Quick Menu`、`#11 Drag & Toss`）因無付費訂閱制／無 IM 收件匣／教學順序安全規範誠實標記 **NOT_APPLICABLE**。 |

---

## 第九階段：19 項正式部署安全閘門查核總表

> 因尚有雲端閘門為 `BLOCKED` / `FAIL` / `NEEDS USER ACTION`，依「寧可安全停下，不可帶病發布」原則，**未執行 `develop -> main` 合併與正式部署**。

| 閘門 # | 檢查項目 | 結果 | 證據與阻擋原因（如有） |
| :---: | :--- | :---: | :--- |
| 1 | Frontend Build (`tsc && vite build`) | **PASS** | `1,740 modules` 建置通過（Exit `0`） |
| 2 | Backend Build (`tsc`) | **PASS** | Exit `0` |
| 3 | Automated Tests (`test:offline`) | **PASS** | **60 test files / 641 tests passed**；獨立 `test:db` 因需 port `5434` 隔離測試庫未運行，另由實機 Chrome CDP 針對 PG17 覆蓋 |
| 4 | Prisma Schema & Migrations | **PASS** | `prisma validate` 與 `prisma migrate status` 顯示 **13 Migrations / 65 Models / 9 Enums** 全數對齊本機 PG17 |
| 5 | Staging Migration (`jgtmtlrckujfkcyoheqy`) | **BLOCKED** | 無 `STAGING_DATABASE_URL`／`supabase` CLI／Dashboard 登入憑證，無法代為套用最新 Migrations 至雲端 Staging |
| 6 | Production Backup (`ypibmyfxfhsyfdwxprpi`) | **BLOCKED** | 本機未安裝 `pg_dump` 且無正式 DB 連線憑證，禁止未備份執行正式遷移 |
| 7 | Production API Health | **FAIL / BLOCKED** | `https://code-to-know-api.onrender.com/api/health` 回傳 HTTP **`404`**（服務尚未建立）；Staging API 65 秒逾時 |
| 8 | Production Database Connection | **BLOCKED** | 無正式 API 服務及正式 Supabase 憑證 |
| 9 | Production CORS | **BLOCKED** | 本機 CORS（含 `exposedHeaders`）PASS；正式 CORS 需待 `code-to-know-api` 與新版 `code-to-know-web` 部署後實測 |
| 10 | Student Login | **PASS（本機）／ BLOCKED（正式）** | 本機 CDP `200` + Reload 持久化；正式站缺 API |
| 11 | Teacher Login | **PASS（本機）／ BLOCKED（正式）** | 本機 CDP `200` + `TEACHER` 權限；正式站缺 API |
| 12 | Admin Login | **PASS（本機）／ BLOCKED（正式）** | 本機 CDP `200` + `PLATFORM_ADMIN`；正式站缺 API |
| 13 | Classroom Create | **PASS（本機）／ BLOCKED（正式）** | 本機 `POST /api/classrooms` `201`（修補 `17300` / `'web-design-c'` 別名）；正式站缺 API |
| 14 | Exam Create | **PASS（本機）／ BLOCKED（正式）** | 本機 `POST /api/teacher/exam-papers` `201` + `.docx`/`.pdf`/`.xlsx` 真檔匯出；正式站缺 API |
| 15 | Email Delivery | **NEEDS USER ACTION** | 缺 `GAS_WEBHOOK_URL`、`GAS_HMAC_SECRET`、`EMAIL_TEST_RECIPIENT_ALLOWLIST` 及 `codetoknow.notification@gmail.com` 帳號授權 |
| 16 | GAS HMAC | **PASS（程式與離線 VM）／ NEEDS USER ACTION（Live Probe）** | 50 項 GAS/HMAC 單元測試 PASS；`--probe-gas` 因缺雲端網址與密鑰回傳 `NEEDS USER ACTION=4` |
| 17 | Storage Access | **PASS（本機）／ NOT VERIFIED（Supabase Cloud）** | 本機私人目錄 `backend/storage/teacher-attachments/` 權限與防毒檢查 PASS；雲端 Bucket 需 Supabase 權限驗證 |
| 18 | RBAC | **PASS（本機）／ BLOCKED（正式）** | 本機實測學生存取 Admin/Teacher 皆 `403`、未登入 `401`、跨師 IDOR `403`、缺 CSRF `403` |
| 19 | No Secrets Exposed | **PASS（Git 追蹤庫）／ NEEDS USER ACTION（歷史檔案處置）** | 追蹤檔案無雲端密鑰；但未暫存本機檔 `新增 文字文件.txt` 含敏感樣式且曾存在早期 commit `88f51b40`/`3623de4a`，需使用者輪替密碼並清理歷史 |

---

## A. 全站功能與路由實測結果（公開前台 / 學生 / 教師 / 管理員）

### 1. 本次全域稽核實際發現並已修補的缺陷

在盤點全部 **29 個前端 `AppPage` 路由**（[NavigationContext.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/context/NavigationContext.tsx)、[App.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/app/App.tsx)）時，發現並於本輪即時修復以下真實問題：
1. **首頁 Focus Carousel 與 Liquid Flip Card 導覽斷鏈（[HomeMotionShowcases.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/HomeMotionShowcases.tsx)、[NavigationContext.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/context/NavigationContext.tsx)）**：
   - 原 `FOCUS_SLIDES` 指向 `#resources-practical`、`FLIP_CARDS` 指向 `#resources-checklist`，因 `parseHash` 僅匹配 `#resources/practical/:n` 與 `#resources/practical/:n/checklist` 導致點擊會靜默退回首頁。
   - **已修正**：將 `FOCUS_SLIDES` 對應連結更新為 `#resources/practical/1`～`#resources/practical/5`、`FLIP_CARDS` 更新為 `#resources/practical/1/checklist`，並於 `parseHash` 補入向後相容別名。實機點擊 `前往題組一教材` 驗證直接進入 `#resources/practical/1`。
2. **首頁遊戲數量與 CTA 文案對齊（[HomeMotionShowcases.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/HomeMotionShowcases.tsx)、[FinalCTA.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/FinalCTA.tsx)）**：
   - 修正首頁卡片與成果統計「`GAMES · 4 MODES` / `4 款實作訓練`」過時描述，統一對齊實際 **5 款** 互動遊戲（`CodePuzzle`、`CSSDesigner`、`BugHunter`、`QuizRush`、`WebBuilder`）。
   - 將 `FinalCTA.tsx` 原標示「預約教師/機構演示」（實為開啟註冊對話框）改為「`閱讀平台使用指南`」直接導流至 `#user-guide`（實測跳轉通過）。
3. **隱私權條款 Cookie 鍵名同步（[LegalNoticePage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/LegalNoticePage.tsx)、[PRIVACY_POLICY.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/legal/PRIVACY_POLICY.md)）**：
   - 將過時文件記錄 `c2k_session` / `c2k_csrf` / `intended_route` 及 `Prisma 36 模型`，更新為實際程式實作之 **`code_to_know_session`**、**`XSRF-TOKEN`**、**`ctk_intended_route`** 與 **`Prisma 65 業務模型`**，並補上 GAS 郵件中繼說明。
4. **已知非阻塞保留備忘**：
   - `SystemOpsDashboardPage.tsx` 已併入 `AdminDashboardPage`（`adminSection: 'system'`）保留為歷史相容檔。
   - 首頁 `LearningExperience.tsx` 與 `StudentTeacherDual.tsx` 之計算機科學示範卡片明確標註「`(UI 原型預覽)` / `(示範模擬)`」，未假稱為資料庫真實資料；全專案聯絡／官方通知信箱皆已統一為 `codetoknow.notification@gmail.com`（`contact@codetoknow` 搜尋 `0` 筆）。

### 2. 分角色實機驗證矩陣（`localhost:3000` + `localhost:4001` Chrome CDP）

| 角色 / 頁面群組 | 實測項目與關鍵數據 | 本機結果 |
| :--- | :--- | :---: |
| **公開前台 (`1440×900` & `390×844`)** | `#hero`、`#user-guide`、`#resources`、`#resources/theory`、`#resources/practical/1`、`#resources/practical/1/checklist`、`#theory`、`#ai-coach`、`#games`、`#faq`、`#privacy` 全數 **0 Horizontal Overflow**、內容完整渲染、0 Console Errors、0 5xx | **PASS** |
| **五大術科即時預覽 (`T1–T5`)** | 點擊 `[data-testid="practical-mode-preview"]` 載入 `http://localhost:4001/api/resources/preview/answer/{1..5}/index.html`：全數 `hasIframe: true`、`hasErr: false`，沙盒為 `allow-scripts allow-forms allow-modals allow-popups allow-downloads`（無 `allow-same-origin` 與 `allow-top-navigation`） | **PASS** |
| **學生端 (`STUDENT`)** | 登入 `200` → 重載保持 `200` (`學員` 徽章) → `GET /api/notifications` (`200`) → `GET /api/student/progress-analytics` (`200`) → `POST /api/exams/generate` (`201`) → 越權試探 `/api/admin/overview` 與 `/api/teacher/exam-papers` 皆回傳 **`403`** | **PASS** |
| **教師端 (`TEACHER`)** | 登入 `200` → `#teacher` 渲染 → `POST /api/classrooms` (`17300` 與 `'web-design-c'` 別名，回傳 **`201`** 寫入 PG17）→ `POST /api/teacher/exam-papers` (**`201`**) → 純 Node Word/PDF/Excel 匯出與附件拖放上傳（合法 `200`、`<script>` `400`）→ 跨師 IDOR **`403`** | **PASS** |
| **管理員端 (`PLATFORM_ADMIN`)** | 登入 `200` → `#admin` 總覽 → `overview` / `users` / `teacher-applications` / `email/status` (`CONSOLE`, `codetoknow.notification@gmail.com`) / `audit-logs` 全數 **`200`** → 側欄收合 `256px <-> 76px` → `0` 水平溢位 → 登出後 `/api/auth/me` 回傳 **`401`** | **PASS** |

---

## B. 全站 34 項動態效果完整盤點與核對矩陣

> 全站共用基座：[motion.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/motion.ts)（單次註冊 `gsap` Core + `ScrollTrigger`，提供 `useGsapContext`、`usePrefersReducedMotion`、`useIsCoarsePointer`，**零未授權付費外掛**，考試倒數與答題中絕不插入干擾轉場）與 [motion.css](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/motion.css)。

| # | 動態效果名稱 | 實作位置（檔案 / 元件） | 頁面 | 觸發與技術 | 手機 / 鍵盤 / 無障礙 / 衝突 | 狀態 |
| :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| 1 | **Staggered Card Reveal** | `HomeMotionShowcases.tsx` (`StaggeredCoreModulesSection`) | 首頁 | `ScrollTrigger once` / GSAP `fromTo` `grid:[2,3]` | 3->2->1 欄 / `<button>` / Reduced 跳過 / 無衝突 | **PASS** |
| 2 | **Focus Carousel** | `HomeMotionShowcases.tsx` (`FocusCarouselSection`) | 首頁 | 自動 4.5s+點擊+滑動 / CSS `translateX scale()` | 窄版滑動 / 箭頭與 `tab` 鍵 / Reduced 停自動 / 斷鏈已修 | **PASS** |
| 3 | **Border Spotlight Grid** | `HomeMotionShowcases.tsx` (`BorderSpotlightSection`)、`motion.css` | 首頁 | `pointermove` rAF / CSS `--x,--y radial-gradient` | 觸控停用 / 原生可讀 / Reduced 停追蹤 / 無衝突 | **PASS** |
| 4 | **Masonry Cascade** | `MasonryAndLightbox.tsx` (`MasonryAssetGallery`)、`motion.css` | 術科資源中心 | `ScrollTrigger once` / `column-count` + GSAP | 3->2->1 欄 / `<button>` / Reduced 跳過 / 無衝突 | **PASS** |
| 5 | **Liquid Glass Flip Card** | `HomeMotionShowcases.tsx` (`LiquidGlassFlipSection`)、`motion.css` | 首頁 | 懸停/點擊 / GSAP 3D 翻轉 + CSS `blur` | 觸控改點擊 / `Enter`/`Space` / Reduced 停旋轉 / 斷鏈已修 | **PASS** |
| 6 | **Bento Testimonial Wall** *(轉為真實成果牆)* | `HomeMotionShowcases.tsx` (`BentoLearningShowcaseSection`)、`motion.css` | 首頁 | 6s/按鈕 / GSAP 座標變形 + Highlighter | `<900px` 堆疊 / `<button>` / Reduced 靜態 / 零假評價 | **PASS** |
| 7 | **Sticker Peel** | `StickerPeelBadge.tsx`、`motion.css` | 遊戲中心成就彈窗 | 滑鼠角折+點擊 / Dynamic `clip-path` + GSAP | 觸控簡化 / `Enter`/`Space` / Reduced 停呼吸 / 無衝突 | **PASS** |
| 8 | **Stat Cards** | `StatCard.tsx` | 管理後台、學習歷程、教師後台 | Mount / GSAP 計數 + SVG `strokeDashoffset` | 響應式柵格 / 可選聚焦 / Reduced 停計數 / 無衝突 | **PASS** |
| 9 | **Pricing Toggle** | — | *(未採用)* | 平台全功能目前免費開源教學，未設商業付費訂閱方案，依規定嚴禁虛構假定價 | — | **NOT_APPLICABLE** |
| 10 | **Long-press Quick Menu** | — | *(未採用)* | 平台無類即時通訊長按選單收件匣，依規定嚴禁虛構假清單 | — | **NOT_APPLICABLE** |
| 11 | **Drag & Toss** | — | *(未採用)* | `CodePuzzle` 採嚴格上下行序、`CSSDesigner` 採控制面板且不引入未授權 `InertiaPlugin` | — | **NOT_APPLICABLE** |
| 12 | **Selectable Cards** | `TeacherQuestionBankPanel.tsx`、`.ctk-selection-dock`、`motion.css` | 教師題庫中心 | Click/`Space` / `aria-pressed` + SVG 勾勾 + 底欄 | 滿寬浮動 / `Space`+Checkbox / Reduced 無轉場 / 無衝突 | **PASS** |
| 13 | **下滑關閉全螢幕檢視** | `MasonryAndLightbox.tsx` (`SwipeDownImageLightbox`) | 術科資源中心 | 拖曳 >15% / GSAP `DOMRect` 縮放飛回 | `touchAction: none` / `Escape` 關閉 / Reduced 即關 / 無衝突 | **PASS** |
| 14 | **Audio Waveform** | `AudioWaveformPlayer.tsx` | 學科/術科資源中心、練習頁 | `<audio> play/pause` / GSAP 26 根 SVG `scaleY` | Flex 換行 / 原生控制鈕 / Reduced 靜止波形 / 無衝突 | **PASS** |
| 15 | **Menu Slider Follow** | `Navbar.tsx` (`.ctk-nav-slider`)、`motion.css` | 全站桌面導覽列 | 路由/`pointerenter`/`focus` / CSS `translateX` | `<=1220px` 隱藏 / `onFocus` 同步 / Reduced 無轉場 / 無衝突 | **PASS** |
| 16 | **Modal** | `ConfirmDialog.tsx`、`AuthModal.tsx` 等 6 核心彈窗、`motion.css` | 全站對話框 | 開啟 / CSS 彈性進場（已修復拖曳外放誤關） | `max-h: 90vh` / `Escape`+Focus Trap / Reduced 無動畫 / 無衝突 | **PASS** |
| 17 | **Hamburger Menu** | `Navbar.tsx` (`.ctk-hamburger-btn`)、`motion.css` | `<=1220px` 全站選單 | Click toggle / CSS `clip-path circle` 展開 | 捲動鎖定 / Focus Trap + `Escape` / Reduced 即顯 / 無衝突 | **PASS** |
| 18 | **Bento Grid Expand** | `InteractiveMotions.tsx` (`BentoGridExpandSection`)、`motion.css` | 首頁 | Hover/Focus/Tap / CSS `2.4fr/1.8fr` 展開 | 雙擊展開導覽 / `onFocus` 展開 / Reduced 無轉場 / 無衝突 | **PASS** |
| 19 | **Gentle Fade Up** | `InteractiveMotions.tsx` (`GentleFadeUpGroup`) | 首頁 | `ScrollTrigger once` / GSAP `y:18->0, stagger:0.14` | 同左 / 非互動容器 / Reduced 直顯 / 無衝突 | **PASS** |
| 20 | **Collapsible Sidebar** | `AdminLayout.tsx`、`motion.css` | 管理後台 (`#admin`) | Click toggle / CSS `width: 256px <-> 76px` | `<=960px` 改抽屜 / `aria-label` / Reduced 無轉場 / 本輪實測 PASS | **PASS** |
| 21 | **Step Progress** | `InteractiveMotions.tsx` (`StepProgressBar`)、`motion.css` | 教師申請 (`3` 步)、組卷中心 (`6` 步) | 步驟狀態 / CSS `--step-count` 進度填滿 | `<=640px` 3 欄換行 / `aria-current="step"` / Reduced 靜態 / 無衝突 | **PASS** |
| 22 | **List Row Fill** | `InteractiveMotions.tsx` (`ListRowFillGroup`)、`motion.css` | 教材資源樞紐 | Hover/Focus / CSS `scaleX(0->1)` 掃描填滿 | 全寬鈕 / `focus-visible` / Reduced 無掃動 / 無衝突 | **PASS** |
| 23 | **Accordion FAQ** | `InteractiveMotions.tsx` (`AccordionFaq`)、`motion.css` | 法務與常見問答 (`#faq`) | Click / CSS `grid-template-rows: 0fr->1fr` + 旋轉 | 滿寬摺疊 / `aria-expanded` / Reduced 即開 / 無衝突 | **PASS** |
| 24 | **Empty State** | `EmptyState.tsx`、`motion.css` | 證照、教師、管理後台 | 空資料顯示 / CSS `@keyframes` 開蓋與浮動 `?` | 置中響應式 / `role="status"`+CTA / Reduced 停動畫 / 無衝突 | **PASS** |
| 25 | **Split Doors Reveal** | `InteractiveMotions.tsx` (`SplitDoorsRevealSection`)、`motion.css` | 首頁願景區 | `ScrollTrigger scrub: 0.7` / GSAP 雙門滑開 | 響應式字體 / 雙 CTA `<button>` / Reduced 隱藏門板 / 無衝突 | **PASS** |
| 26 | **Curtain Page Transition** | `InteractiveMotions.tsx` (`CurtainTransitionOverlay`)、`App.tsx` | 全站路由切換 | 路由切換 / GSAP 3 布簾（`1500ms` fail-safe；考中不觸發） | 全視窗非阻塞 / `pointer-events: none` / Reduced 移除 / 無衝突 | **PASS** |
| 27 | **File Drop Upload** | `FileDropUpload.tsx`、`motion.css` | 教師組卷中心附件區 | 拖曳/點擊/鍵盤 / CSS 邊框動畫 + XHR 進度 | 滿寬卡片 / `Enter`/`Space` 觸發選檔 / Reduced 無轉場 / 無衝突 | **PASS** |
| 28 | **Toast Stack** | `ToastProvider.tsx`、`App.tsx`、`motion.css` | 全站共用通知系統 | `showToast()` / CSS 進出場動畫（上限 3 則、`3.4s`） | `min(370px, 100vw-32px)` / 關閉鈕 / Reduced 無滑移 / 無衝突 | **PASS** |
| 29 | **Rotating Gradient Border** | `TeacherDashboardPage.tsx`、`TeacherExamPaperCenterPanel.tsx`、`motion.css` | 教師中心／組卷中心 | `@property --ctk-border-angle` + `@supports` 降級 | 不溢位 / 原生鈕 / Reduced 停止旋轉 / 無衝突 | **PASS** |
| 30 | **Aurora Gradient** | `HomeExtraVisionMotions.tsx` (`HeroAuroraStage`)、`motion.css` | 首頁 Hero 背景 | Mount / CSS 4 顆柔和光暈軌道漂移 | 手機縮減為 2 顆模糊球 / 純裝飾 `aria-hidden` / Reduced 移除 / 無衝突 | **PASS** |
| 31 | **Z-pattern Reveal** | `HomeExtraVisionMotions.tsx` (`HeroAuroraStage`) | 首頁 Hero 首屏 | 初次掛載（`__ctkHeroZRevealed` 鎖一次）/ GSAP stagger | 手機照序直顯 / 保護原 Hero DOM / Reduced 直顯 / 無衝突 | **PASS** |
| 32 | **Morphing Pill Nav** | `Navbar.tsx`、`motion.css` | 全站 (`< 1221px`) | 按鈕切換 / 膠囊導覽＋Focus Trap＋RBAC 過濾 | `<1221px` 啟用且不自動彈開 / `Escape` 還原焦點 / 無衝突 | **PASS** |
| 33 | **Marquee** | `HomeExtraVisionMotions.tsx` (`BrandMarqueeSection`)、`motion.css` | 首頁核心關鍵詞帶 | 持續橫向正反 4 軌跑馬燈 / CSS `translateX(-50%)` | 自動裁剪不水平溢位 / 純展示 `aria-label` / Reduced 停滑動 / 無衝突 | **PASS** |
| 34 | **Image Filled Text** | `HomeExtraVisionMotions.tsx` (`ImageFilledBannerSection`)、`motion.css` | 首頁標語橫幅 | 本地圖 `0301.jpg` `background-clip: text`＋`<img onError>` 漸層保底 | `clamp(32px,8vw,88px)` / 高對比 fallback / Reduced 停縮放 / 無衝突 | **PASS** |

---

## C / D / E / F / G. 後端 API、資料庫、GAS、GitHub 與 Render 環境總覽

1. **後端 API 與安全機制（[app.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/app.ts)）**：
   - 共 **14 個模組路由**（`/api/auth`, `/api/teachers`, `/api/admin`, `/api/admin/email`, `/api/classrooms`, `/api/certifications`, `/api/questions`, `/api/exams`, `/api/wrong-questions`, `/api/practical-tasks`, `/api/practicals`, `/api/student`, `/api/announcements`, `/api/notifications`, `/api/resources`, `/api/ai`, `/api/teacher` + `/api/health`）。
   - 全域掛載 `helmet`、`cors({ credentials: true })`、雙重提交 CSRF 防護（`XSRF-TOKEN` + `x-csrf-token`）、Cookie Session（`code_to_know_session`）、`authenticate` 與 `requireRoles` + IDOR `OwnershipActor` 防護。
2. **Prisma Schema & 資料庫狀態（[schema.prisma](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/schema.prisma)）**：
   - 共 **65 個 Models**、**9 個 Enums**、**13 支增量 Migrations**；本機 PG17 完全同步，並透過 `20261208000000_fix_official_mock_mojibake` 完成試卷亂碼修復。
   - Staging RLS 腳本（[supabase_staging_least_privilege_rls.sql](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_least_privilege_rls.sql)）與自動化備份／滾動腳本（[rollout-supabase-staging.ps1](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/rollout-supabase-staging.ps1)）已完整備妥，待使用者於授權環境執行。
3. **GAS 與郵件系統（[gas/](file:///c:/Users/user/Documents/CODE-TO-KNOW/gas/Main.gs)）**：
   - `gas/appsscript.json`、`Main.gs`、`Security.gs`、`Templates.gs`（8 種白名單範本）、`Mailer.gs` 結構與指定寄件帳號 `codetoknow.notification@gmail.com` / HMAC-SHA256 / 15 分鐘重放鎖已完全就緒；**等待 Google Apps Script OAuth 部署與 Render 環境變數填入（`NEEDS USER ACTION`）**。
4. **GitHub 與 Render 線上實測現況**：
   - **GitHub**：`develop` 已與 `origin/develop` 同步推進，與 `origin/main`（`857ebc8`）實測 `git merge-tree --write-tree` 輸出樹雜湊 `d6174995ad442850b4a57afcf16323c6d12fe31b`、**Exit Code `0`（0 文字衝突）**。
   - **Render 實機探測**：
     - `https://code-to-know-web.onrender.com`：HTTP `200`（舊 `main` 前端 `index-BUeAjfzE.js`）。
     - `https://code-to-know-api.onrender.com/api/health`：**HTTP `404 Not Found`**（正式後端 Web Service 尚未於 Render 建立）。
     - `https://code-to-know-staging-web.onrender.com`：HTTP `200`（舊版 Staging 包 `index-DwgwWxS4.js`）。
     - `https://code-to-know-staging-api.onrender.com/api/health`：25 秒與 65 秒實測均 **Timed out**。

---

## 下一步必須由您完成之雲端核准與部署順序（`NEEDS USER ACTION`）

為確保零資料遺失與零資安外洩，建議依序於您本人有權限的終端／Dashboard 完成下列步驟（通過全部 19 項安全閘門後即可安全對外正式開放）：

1. **憑證輪替與歷史清理**：立即輪替曾出現在本機未暫存檔 `新增 文字文件.txt` 內的所有密碼與金鑰，並自專案移除該檔及清理早期歷史提交 `88f51b40` / `3623de4a`。
2. **GAS Web App 部署（登入 `codetoknow.notification@gmail.com`）**：依 [CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md) 上傳 `gas/` 5 支檔案、設定 Script Properties（含 `CTK_GAS_HMAC_SECRET` 與 `CTK_ENV=staging` 測試通過後再佈 `production`）、取得 Web App `/exec` URL。
3. **Render Staging 修復與 Staging DB（`jgtmtlrckujfkcyoheqy`）驗證**：於 Render 檢查為何 `code-to-know-staging-api` 無法回應，執行 Staging 備份 + `prisma migrate deploy`（13 支 Migrations）+ RLS 同步 + `--probe-gas` 實寄測試信成功。
4. **建立與佈建 Render Production API（`code-to-know-api`）與 Production Supabase（`ypibmyfxfhsyfdwxprpi`）**：
   - 先做 `ypibmyfxfhsyfdwxprpi` 全庫備份並確認可還原，套用 `prisma migrate deploy` 與最小權限 `app_runtime`／RLS。
   - 於 Render 建立 `code-to-know-api` Web Service（Branch: `main`, Root: `backend`），填入正式環境變數並確認 `/api/health` 回傳 `200` 且 `database.status === "connected"`。
5. **合併 PR（`develop -> main`）與 Production Web 更新**：經審核後合併 `develop` 至 `main`，並於 `code-to-know-web` 設定正確的正式 `VITE_API_URL` 重新部署後重跑線上端到端與真實寄信驗收。
