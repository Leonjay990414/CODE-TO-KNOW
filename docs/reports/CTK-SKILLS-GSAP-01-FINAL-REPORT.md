# CTK-SKILLS-GSAP-01｜CODE TO KNOW 全站 Skills × GSAP 品質審查、功能驗收與發布門檻最終報告

- **專案名稱**：CODE TO KNOW｜碼上學（網頁設計丙級 17300 自主學習與教育科技平台）
- **工作路徑**：`C:\Users\user\Documents\CODE-TO-KNOW`
- **基準分支**：`develop`（審查起點 Commit：`455f513`）
- **報告日期**：2026-12-09
- **整體結論**：
  - **本機功能、排版、13 視口 RWD、HTML/PDF/MP3 串流、師生與管理後台核心閉環、後端 61 支離線測試（646 tests）與前後端 Demo/Prod 建置**：**PASS**
  - **Staging／Production 雲端發布門檻（Stage 8 & Stage 9 Gate）**：**BLOCKED / NEEDS USER ACTION**（因 `https://code-to-know-staging-api.onrender.com/api/health` 超過 15 秒連線逾時未回應，且本工作環境無 Render／Supabase 雲端控制台及 Google Workspace OAuth 授權憑證，依規則嚴禁合併 `main` 或宣告 Production 已上線。）

---

## 一、執行範圍與最高原則遵守狀況

| 原則項目 | 執行與驗證結果 | 狀態 |
|---|---|---|
| 僅於 `develop` 分支修復與驗證，不合併 `main` | 全程僅操作 `develop`，未觸碰 `main` 分支 | PASS |
| 不執行 `git reset --hard`、`git clean` 或強制推送 | 零破壞性 Git 操作；僅暫存並提交本輪明確修復檔案 | PASS |
| 保留使用者既有未提交檔案（7 筆） | `Hero.tsx`、`AIScaffoldingDemo.tsx`、`Navbar.tsx`、`backup-supabase-staging.ps1`、`rollout-supabase-staging.ps1`、`新增 文字文件.txt`、`CTK_AI_01_AUDIT_2026-12-05.md` 全數完整保留且未誤納入提交 | PASS |
| 嚴禁操作 Production 資料庫／部署 Production | 未連線或修改任何 Staging / Production Supabase 與 Render 服務 | PASS |
| 不得捏造雲端／Email／DB 已完成狀態 | 所有無法驗證之雲端項目皆據實標記 `BLOCKED` / `NEEDS USER ACTION` | PASS |
| 不得以關閉 CSP / RBAC / Rate Limit 換取測試通過 | `sandbox` CSP（無 `allow-same-origin`）、Cross-Teacher `403`、Student RBAC `403`、`generalRateLimiter` 全程維持啟用 | PASS |

---

## 二、第一階段：Skills 與 GSAP 完整盤點

### 2.1 全環境實際已安裝 Skills 盤點

經實際掃描本機與專案檔案系統（輸出清冊：`scratch/skills_inventory_raw.json`），共檢出 **174 筆目錄項目（140 個不重複 Skill 名稱，含 34 筆跨作用域重複安裝）**。無法讀取本機檔案系統與 Antigravity 內建清單以外之外部雲端註冊表（標註為系統限制，不將專案目錄推論為全部環境）。

| 掃描位置 | 實際項目數 | 備註 |
|---|---:|---|
| 專案 `.agents/skills/` | 76 | `skills-lock.json` v2 記錄其中 16 筆 GitHub 追蹤來源 |
| 專案 `.claude/skills/` | 1 | `kb-retriever`（與 `.agents/skills/kb-retriever` 重複） |
| 專案 `skills/` | 0 | 空目錄 |
| 專案 `.cursor/` | 0（不存在） | 無 `.cursor/skills` |
| 使用者 `~/.agents/skills/` | 11 | 包含 `brandkit`、`canvas-design`、`find-skills`、`hyperframes*`、`media-use`、`remotion-best-practices`（4.0.534）等 |
| 使用者 `~/.gemini/antigravity/builtin/skills/` | 17 | 平台內建系統技能 |
| 使用者 `~/.gemini/config/skills/` | 37 | 多為 GCP / BigQuery / Spark / GCS 與重複設計技能，含 `logo-design.backup-20261102-193416` |
| 使用者 `~/.gemini/config/plugins/dak/skills/` | 32 | Data Analytics Kit 插件技能（含 `bigquery-sql`、`google-cloud-auth-verification` 等） |
| **環境設定檔**：`CLAUDE.md` / `AGENTS.md` / `DESIGN.md` | `AGENTS.md` 存在、`DESIGN.md` (v2.0) 存在、`CLAUDE.md` 不存在 | 以 `AGENTS.md` 與 `DESIGN.md` 為本專案最高設計與工程規範 |

#### 重點適用與已執行審查 Skills 對照表

| Skill 名稱 | 實際位置 | 版本 | 適用範圍 | 使用狀態 | 本次發現與實修項目 | 結論 |
|---|---|---:|---|---|---|---|
| `hallmark` | `.agents/skills/hallmark` | `2.0.0` | 全站視覺設計、版面層次、對齊與卡片一致性 | 已閱讀規範並套用 | 檢查 Hero、雙欄比較卡、教師／管理後台卡片留白與象牙白／藍灰／香檳金系統，修復 `MembershipComparison` 320px 卡片突破容器邊界問題 | PASS |
| `humanizer` | `.agents/skills/humanizer` | `4.0.0` | 文案去 AI 味、去除空泛口號 | 已閱讀規範並套用 | 移除 `GameAchievementsModal.tsx` 與 `AdminUsersAndStudentsPanel.tsx` 之「全方位」等 AI 浮誇詞彙；保留 `AGENTS.md` 規定品牌定位與 17300 聚焦敘事 | PASS |
| `emil-design-eng` | `.agents/skills/emil-design-eng` | - | 微互動節制、觸控裝置物理手感 | 已閱讀規範並套用 | 配合 `useIsCoarsePointer()` 調整觸控位移與時長，確保無懸停依賴操作障礙 | PASS |
| `vercel-react-best-practices` | `.agents/skills/vercel-react-best-practices` | `1.0.0` | React Effect 清理、狀態韌性、避免阻塞轉場 | 已閱讀規範並套用 | 修復 `StickerPeelBadge.tsx` 缺少 unmount `peelTlRef.kill()` 清理；修復 `AuthContext.tsx` 靜默同步遇 HTTP 429 誤登出狀態；移除高耗能 `blur(8px)` GPU Tween | PASS |
| `vercel-composition-patterns` | `.agents/skills/vercel-composition-patterns` | `1.0.0` | 元件組合與結構隔離 | 已閱讀規範並檢查 | 檢視 `PracticalAnswerPreviewPanel` 與 `IsolatedHtmlPreviewPane` 共用安全預覽架構 | PASS |
| `web-design-guidelines` | `.agents/skills/web-design-guidelines` | `1.0.0` | 響應式安全、無障礙與文字折行 | 已閱讀規範並套用 | 修補 `.text-display` clamp、`.badge` 與 `@media (max-width: 480px) .btn` 自動換行；另發現未動檔 `Navbar.tsx` 桌面版殘留 `role="dialog"` 抽屜，列為待處理觀察項目 | PASS（備註 1 項待使用者同意修 `Navbar.tsx`） |
| `bug-fixing` | `.agents/skills/bug-fixing` | - | 根因定位、回歸驗證 | 已閱讀規範並套用 | 追查出 3 個實質 Bug（`resource.service.ts` `\b` 導致 `null 共同科目`、`MembershipComparison` `minmax(320px)` 溢位、`AuthContext` 429 誤清空登入）並逐一驗證修復 | PASS |
| `release-check` | `.agents/skills/release-check` | - | 建置、測試、資產校驗與發布門檻 | 已閱讀規範並套用 | 執行前後端 Build、646 offline tests、SHA-256 資產比對與 Staging 存活探測，確認 Staging API 逾時未過故確實阻斷正式發布 | PASS（門檻正確阻斷） |
| `supabase` / `supabase-postgres-best-practices` | `.agents/skills/supabase*` | `0.1.2` / `1.1.1` | Prisma／PostgreSQL 模型、Migration 與環境隔離 | 已檢查對應架構 | 核對本機 PG16（71 tables、14 migrations）與 Staging/Prod 嚴格分離檢查腳本（未動雲端） | PASS（本機） / BLOCKED（雲端） |
| `design-taste-frontend`、`frontend-design`、`ui-ux-pro-max`、`logo-design` | 專案／使用者環境 | `4.9.1`（impeccable）等 | UI/UX 補充參考 | 輔助參考 | 僅做不違背 `DESIGN.md` 與 `AGENTS.md` 之調校原則參考，不推翻既有配色 | PASS |
| GCP / BigQuery / Spark / GCS / ADS / Cold-Email / 影音外部工具（其餘 120+ 項） | 專案／使用者環境 | 各異 | 行銷、資料工程、剪輯專用 | `N/A`（不強行套用） | 本任務範疇為 CODE TO KNOW Web 全站品檢，不強行套用非網站範疇技能 | N/A |

---

### 2.2 GSAP 完整盤點與第三階段動畫審查

- **套件實裝版本**：`frontend/node_modules/gsap/package.json` 確認為 **`gsap@3.15.1`**（目錄內附帶 25 個插件 `.js` 檔，包含 `ScrollTrigger`、`Flip`、`Draggable`、`Observer` 等，但前端專案**僅註冊使用 `gsap` 核心與 `ScrollTrigger`**）。
- **全域註冊點**：`frontend/src/utils/motion.ts`（`ensureGsapRegistered()`）。
- **實際引入 GSAP 程式碼檔案（共 7 個檔案）**：

| 檔案路徑 | 涵蓋動畫模組 | 觸發方式與屬性 | 手機／觸控相容 | `prefers-reduced-motion` | 清理機制與本次實修 | 狀態 |
|---|---|---|---|---|---|---|
| `frontend/src/utils/motion.ts` | GSAP + ScrollTrigger 全域註冊、`usePrefersReducedMotion()`、`useIsCoarsePointer()` | 共用基礎設施 | 提供粗指標偵測 | 提供減動偵測 | 確認 `ScrollTrigger.config({ ignoreMobileResize: true })` 避免手機網址列伸縮抖動 | PASS |
| `frontend/src/components/motion/HomeExtraVisionMotions.tsx` | Aurora Hero + Z-Pattern Hero Reveal、4 層跑馬燈、Image-Filled Text 等 | 掛載進場 / CSS Keyframes | 手機端隱藏 3/4 號光暈減少 GPU 負載 | 支援退化靜態 | `gsap.context()` 搭配 `ctx.revert()`；確認 `.ctk-hero-aurora-stage` overflow 正確裁切 | PASS |
| `frontend/src/components/motion/HomeMotionShowcases.tsx` | Staggered Card Reveal、Border Spotlight、Stat Cards Showcase、Bento Wall 等 | ScrollTrigger 進場 / 指標追蹤 | **實修**：粗指標縮短位移距離、時長與 Stagger | 支援直接呈現 | **移除核心卡片高耗能 `filter: 'blur(8px)'` Tween**，改採純 `transform + opacity`；`ctx.revert()` 完整清理 | PASS |
| `frontend/src/components/motion/InteractiveMotions.tsx` | Gentle Fade Up、Accordion FAQ、Collapsible Sidebar、Step Progress、Toast Stack 等 | ScrollTrigger / 狀態切換 | **實修**：粗指標減少位移與 Stagger；點按互動不依賴 hover | 支援直接切換 | **實修**：`AccordionFaq` 展開／收合後延遲 `480ms` 呼叫 `ScrollTrigger.refresh()`，防止下方區塊觸發座標錯位 | PASS |
| `frontend/src/components/motion/StickerPeelBadge.tsx` | Sticker Peel 貼紙撕掀互動 | hover / tap 切換 | 支援點擊切換 | 保留靜態徽章 | **實修**：補充元件 unmount 時呼叫 `peelTlRef.current?.kill()` 清理獨立 Timeline | PASS |
| `frontend/src/components/motion/MasonryAndLightbox.tsx` | Masonry Cascade 與向下滑動關閉 Lightbox | ScrollTrigger / Pointer 拖曳 | 支援手機手勢拖曳 | 減動時停用非必要位移動畫 | `gsap.context()` + `ctx.revert()` 正常 | PASS |
| `frontend/src/components/common/StatCard.tsx` | 數字動態跳表（Count-up）與趨勢線繪製 | ScrollTrigger / 數值變化 | 桌機手機一致 | 直接顯示目標數值 | `gsap.context()` 清理正常 | PASS |

---

## 三、第二階段：全站文字、信箱規範、AI 味清理與實修記錄

| 檢查項目 | 問題發現與修正位置 | 修正內容 | 狀態 |
|---|---|---|---|
| **網站公開聯絡信箱與 GAS 寄件帳號區分** | `frontend/src/components/Footer.tsx`<br>`frontend/src/utils/marketingUtils.ts`<br>`frontend/src/pages/public/UserGuidePage.tsx`<br>`frontend/src/pages/public/LegalNoticePage.tsx` | 統一區分對外網站聯絡信箱為 `contact@codetoknow.edu`，系統通知／驗證碼寄件帳號維持 `codetoknow.notification@gmail.com`，並於頁尾、使用指南、法務聲明與行銷設定檔同步校正 | PASS |
| **隱私權／儲存模式說明真實性** | `frontend/src/pages/public/LegalNoticePage.tsx` | 依 `isDemoMode` 動態誠實說明訪客本機 IndexedDB 暫存與會員 PostgreSQL 持久化差異，更新 FAQ Q5 用語 | PASS |
| **AI 浮誇用語檢查（Humanizer）** | `frontend/src/components/GameAchievementsModal.tsx`<br>`frontend/src/components/admin/AdminUsersAndStudentsPanel.tsx` | 移除「全方位」等模板化 AI 修飾語，維持網頁設計丙級（17300）實戰導向語氣 | PASS |
| **共同科目有聲朗讀標題 `null` 修復** | `backend/src/modules/resources/resource.service.ts` | 原正則 `\b(90006|...)\b` 因 `900060A19.mp3` 緊接 `0A19` 無詞界而回傳 `null`；改為無詞界比對並加安全前綴，`/api/resources/catalog` 實測回傳 `90006 共同科目有聲朗讀 (...)` 且 `audioTitleNoNull: true` | PASS |
| **高頻操作 HTTP 429 誤登出修復** | `frontend/src/context/AuthContext.tsx` | `refreshUser({ silent: true })` 遭遇 `TOO_MANY_REQUESTS`、`RATE_LIMITED`、`TIMEOUT`、`SERVICE_UNAVAILABLE`、`INTERNAL_ERROR` 時不再清空既有登入使用者狀態，實測即使背景 `/api/auth/me` 遇到 429，教師頁仍保持穩定登入與呈現 | PASS |
| **320px 超窄螢幕水平溢位徹底消除** | `frontend/src/styles/components.css`<br>`frontend/src/components/MembershipComparison.tsx`<br>`frontend/src/components/resources/PracticalCodeExplorerPanel.tsx`<br>`frontend/src/components/teacher/TeacherPdfQuestionLinkPanel.tsx`<br>`frontend/src/pages/student/practical/PracticalHomePage.tsx`<br>`frontend/src/pages/public/GameCenterPage.tsx` | 1. 修正 `minmax(320px/300px, 1fr)` 為 `minmax(min(100%, 320px/300px), 1fr)`。<br>2. 修正 `.text-display` `clamp` 與 `.badge` 窄螢幕換行。<br>3. 新增 `@media (max-width: 480px)` 下 `.btn` 自動換行保護（解決長檔名 `.zip` 下載鈕撐破 320px 版面） | PASS |
| **待留意無障礙項目（未動使用者髒檔）** | `frontend/src/components/Navbar.tsx` | 實測發現桌機版（1440px）行動選單抽屜 `.ctk-mobile-drawer-overlay` 常駐 DOM 且帶 `role="dialog"`。因 `Navbar.tsx` 屬使用者既有未提交檔案，依規範不覆蓋，建議使用者後續改為關閉時移除 `role="dialog"` 或條件掛載 | NEEDS USER ACTION |

---

## 四、第四階段：GitHub 資產 SHA-256 盤點與本機資料庫查核

### 4.1 靜態與教學資產盤點（`asset-sha256-audit.mjs` 實測）

| 資產群組 | 檔案數量 | 總容量 | SHA-256 比對／說明 | 狀態 |
|---|---:|---:|---|---|
| 術科原始標準答案 `backend/data/practical-ref/original/set1..5` | 114 | 4.53 MB | 基準標準答案集 | PASS |
| 前端公開預覽副本 `frontend/public/practical/104301..104305/answer` | 120（含 `raw-compare`） | 4.88 MB | 與 `set1..5` 核心 114 檔 SHA-256 一致性比對 **`parityMatched: 114, mismatchCount: 0`** | PASS |
| 術科教學展示檔 `backend/data/practical-ref/teaching` | 13 HTML | 0.03 MB | 包含互動教學範例頁 | PASS |
| 品牌標誌圖檔 `frontend/public/images` | 4 SVG | 0.01 MB | 完整無缺漏 | PASS |
| 題庫 JSON `backend/data/*.json` | 2 | 2.84 MB | 17300 題庫原始主檔完整 | PASS |
| 根目錄官方 PDF 與音檔 | 15（11 PDF + 4 MP3） | 738.37 MB | 因單檔龐大採資源目錄＋安全串流提供 | PASS |
| 前端教材結構與題庫適配資料 `frontend/src/data` | 25 | 5.82 MB | 涵蓋五大題組與學科資料 | PASS |
| Google Apps Script 正式郵件服務 `gas/` | 6 | 0.05 MB | `appsscript.json`、`Main.gs`、`Security.gs`、`Templates.gs`、`Mailer.gs` 等 | PASS |

### 4.2 本機 PostgreSQL 16（`127.0.0.1:5432`）資料庫與離線／整合測試查核

- **資料表與 Migration**：共 **71 張資料表**（70 Prisma Models + `_prisma_migrations`），已套用 **14 筆 Migrations**（最新：`20261208120000_add_ctk_pdf_question_link_and_audio`）。
- **核心種子與業務資料量**：`questions: 605`（對應 `17300`）、`practical_tasks: 5`、`pdf_resources: 21`、`pdf_question_links: 1121`、`audio_pairings: 0`（音檔由資源清單與轉碼 Manifest 暴露）、`roles: 5`（`STUDENT`、`TEACHER`、`ADMIN`、`PLATFORM_ADMIN`、`SYSTEM_OPERATOR`）、`classes: 2`、`exam_papers: 3`、`announcements: 0`、`users: 36`（所有本任務產生的臨時 E2E 帳號與班級／考卷已於收尾清理完畢，`TARGET_EPHEMERAL_USERS: []`）。
- **後端建置與測試結果（最終修改後實測）**：
  - `npm --prefix backend run build` (`tsc`)：**PASS**（Exit 0）
  - `npm --prefix backend run test:offline`：**PASS**（**61 test files / 646 tests 全數通過**，0 failed，0 skipped）
  - `npm --prefix frontend run build:demo`：**PASS**（Exit 0）
  - `npm --prefix frontend run build`：**PASS**（Exit 0）
  - `npm --prefix backend run test:db`：**FAIL / BLOCKED**（`tests/integration.db.test.ts:47` 設計規定須顯式設定指向 `127.0.0.1:5434/code_to_know_test`（`c2k_test_app_runtime`）之 `TEST_DATABASE_URL`，而本機 PG17 容器位於 `5433`，未設定獨立 5434 測試庫故依安全設計拒絕執行。）

---

## 五、第五至七階段：核心功能 E2E、HTML/MP3 預覽與 13 視口實機驗收

以下皆於最終程式碼修改完成後，實際啟動本機後端（`http://localhost:4001`）與 Vite 前端（`http://localhost:3000`），以 Node API Client + 無頭 Microsoft Edge DevTools Protocol (`e2e-full-core-flows.mjs`) 實機驗證通過：

### 5.1 Stage 5：五大題組 HTML 標準答案、CSP 沙盒隔離與媒體串流（`PASS`）

| 檢查項目 | 實測結果 | 狀態 |
|---|---|---|
| 五大題組 HTML 預覽 API＋靜態對照（104301–104305 共 11 支主檔與子頁：`index.html`、`main.html`、`guitar_history.html`、`results/baseball.html`、`park/sheipa.html`、`results/leather1.html`、`album5/album5.html` 等） | API HTTP `200` 且靜態資源 HTTP `200`，無 Render 喚醒畫面 | PASS |
| 安全隔離標頭驗證（`Content-Security-Policy`） | 明確包含 `sandbox`，且**不含 `allow-same-origin`**（Cookie／Token 完全隔離） | PASS |
| CSS (`css/style.css`)、JS (`others/jquery-2.1.4.min.js`)、JPG (`images/0101.jpg`) 載入 | 全數 HTTP `200` | PASS |
| 教學範例頁 `/api/resources/preview/teaching/1/guitar_learning.html` | HTTP `200` | PASS |
| 不存在路徑 `/api/resources/preview/answer/1/hindex.html` | 正確回傳 HTTP `404`（不回落 Render 首頁） | PASS |
| 資源目錄 `/api/resources/catalog` 與共同科目音訊 `Range: bytes=0-1023` | Catalog HTTP `200`、`audioTitleNoNull: true`；MP3 串流 **`HTTP 206`（`audio/mpeg`、`bytes 0-1023/20866031`、`1024 bytes`）** | PASS |

### 5.2 Stage 6：師生、組卷、學習進度與管理員 RBAC 閉環（`PASS`）

| 驗收流程 | 實測證據 | 狀態 |
|---|---|---|
| 教師建立與編輯班級 | `POST /api/classrooms` (`201`) -> `PATCH /api/classrooms/:id` (`200`)，PostgreSQL 真實寫入 | PASS |
| 跨教師越權隔離 | Teacher 2 存取/編輯 Teacher 1 班級皆回傳 **`403`** | PASS |
| 學生加入班級＋名單統計 | `POST /api/classrooms/join` 成功 -> `GET /members` 與 `GET /analytics` 皆 HTTP `200` | PASS |
| 教師組卷＋版本產生＋派卷 | `GET /teacher/question-bank` (`200`) -> `POST /exam-papers` (`201`) -> `PATCH` (`200`) -> `POST /versions` (`201`) -> `POST /dispatch` 成功 | PASS |
| 學生 RBAC 權限防護 | 學生呼叫 `/teacher/question-bank` 與 `/admin/overview` 皆回傳 **`403`** | PASS |
| 學生收卷作答＋交卷評分＋教師報表 | `/student/my-assignments` 取得試卷 -> `/exams/generate` -> `/exams/:attemptId/submit` -> 學生 `/report` 與教師 `/analytics` 皆 HTTP `200` | PASS |
| 學生學習中心＋題庫＋PDF＋書籤筆記 | `/student/dashboard`、`GET /questions`、`/pdf-resources`、`PUT /student/bookmarks/:id` 全數 HTTP `200` | PASS |
| 管理員後台全模組讀取 | `/admin/overview`、`users`、`teacher-applications`、`system/health`、`audit-logs`、`classes`、`/announcements` 全數 HTTP `200` | PASS |

### 5.3 Stage 7：13 種裝置視口（`320px` ～ `1920px`）RWD 與實機截圖抽檢（`PASS`）

- **覆蓋視口（13 種）**：`320`、`360`、`375`、`390`、`430`、`540`、`600`、`768`、`820`、`1024`、`1280`、`1440`、`1920` px。
- **測試頁面組合**：`#`、`#user-guide`、`#resources/practical/1`、`#bug-hunter`、`#ai-coach`、`#privacy`、`#teacher`（7 頁 × 13 視口 = 91 組）＋ 管理員 `#admin`（`1440px`、`390px` 2 組）= **共 93 組完整實測**。
- **實機量測結果**：`STAGE7_13VP_RWD_COUNT: 93 ISSUES: []`、`CONSOLE_ERRORS: []`（全數無水平捲軸溢位、無 Console Error）。
- **視覺截圖實際檢視確認**：
  - `320px #`（`e2e_13vp_320_home.png`）：Header、雙徽章與 Hero 主標清晰折行，無任何截斷或溢出。
  - `390px #teacher`（`e2e_13vp_390_teacher.png`）：教師 `E2E Teacher One` 登入後完整顯示「認證教師資格」、「建立新教學班級」、「指派模擬測驗」、數據卡片與「教學檔案」區塊。
  - `820px #resources/practical/1`（`e2e_13vp_820_practical.png`）：平板寬度雙排操作Tab與十步教學進度條清晰平衡。
  - `1440px #admin`（`e2e_13vp_1440_admin.png`）：`PLATFORM_ADMIN` 隔離管理後台側欄、系統健康指標卡與近 7 日統計圖表皆正確讀取資料庫真實計數。

---

## 六、第八階段與第九階段：雲端環境存活探測與正式發布門檻 (`GATE`)

| 環境與端點 | 本輪實測結果 | 狀態 |
|---|---|---|
| Production Frontend (`https://code-to-know-web.onrender.com/`) | HTTP `200` (1121 ms)，目前線上仍為舊版 `main` 建置產物 | 線上可達（待門檻通過後更新） |
| Staging Frontend (`https://code-to-know-staging-web.onrender.com/`) | HTTP `200` (434 ms) | PASS |
| **Staging Backend API** (`https://code-to-know-staging-api.onrender.com/api/health`) | **15,000 ms 連線逾時（`AbortError`）** | **FAIL / BLOCKED** |
| Render Cloud Dashboard / Supabase Cloud (`ypibmyfxfhsyfdwxprpi`、`jgtmtlrckujfkcyoheqy`) / Google Apps Script (`clasp` / OAuth) | 本環境無雲端登入態與部署／資料庫管理憑證 | **NEEDS USER ACTION** |

**需要使用者人工處理的雲端阻塞事項**：
1. 登入 **Render Dashboard** 檢查 `code-to-know-staging-api` 的 Deploy／Application Logs，排除冷啟動或資料庫連線逾時原因，並確認服務恢復 HTTP `200`（`/api/health`）。
2. 於 **Render Staging** 與 **Production** 服務設定正確對應之環境變數（含 Supabase Connection Pooler、Session/CSRF Secret、CORS 網域、GAS Webhook URL 與 HMAC Secret，且兩環境絕對隔離）。
3. 確認 **Production Supabase** 已完成可還原備份並只以 `prisma migrate deploy` 套用未上線之 Migration。
4. 以指定寄件帳號 **`codetoknow.notification@gmail.com`** 於 Google Apps Script 完成授權部署並透過 `npm --prefix backend run verify:email:predeploy -- --probe-gas` 實測寄信為 `SENT`。
5. 上述 Staging 驗收通過後，才於 GitHub 建立並審查 `develop` → `main` Pull Request 進行正式發布。

---

## 七、本次實修並將納入 `develop` 提交的檔案清單

（已嚴格排除 7 筆使用者既有工作區變更）

1. `backend/src/modules/resources/resource.service.ts` — 修正共同科目有聲朗讀 `subjectCode` 比對並消除標題 `null` 前綴。
2. `frontend/src/context/AuthContext.tsx` — 修正背景靜默同步 `/api/auth/me` 遇 HTTP `429`／暫時性異常時誤登出問題。
3. `frontend/src/components/Footer.tsx` — 區分公開聯絡信箱 `contact@codetoknow.edu` 與系統通知信箱 `codetoknow.notification@gmail.com`。
4. `frontend/src/utils/marketingUtils.ts` — 更新 `contactEmail` 為 `contact@codetoknow.edu`。
5. `frontend/src/pages/public/UserGuidePage.tsx` — 同步使用指南內之聯絡信箱與通知信箱說明。
6. `frontend/src/pages/public/LegalNoticePage.tsx` — 更新聯絡信箱、儲存模式動態揭露與 FAQ 用語。
7. `frontend/src/components/GameAchievementsModal.tsx` — 移除「全方位」AI 空泛修飾語。
8. `frontend/src/components/admin/AdminUsersAndStudentsPanel.tsx` — 移除「全方位」AI 空泛修飾語。
9. `frontend/src/components/motion/StickerPeelBadge.tsx` — 補齊卸載時 `peelTlRef.current?.kill()` 清理。
10. `frontend/src/components/motion/HomeMotionShowcases.tsx` — 移除 `blur(8px)` GPU 高耗能動畫，依觸控裝置降低位移與延遲。
11. `frontend/src/components/motion/InteractiveMotions.tsx` — 粗指標微調及 `AccordionFaq` 開闔後呼叫 `ScrollTrigger.refresh()`。
12. `frontend/src/styles/components.css` — 修補 `.text-display` 窄螢幕縮放、`.badge` 與 480px 以下 `.btn` 自動換行保護。
13. `frontend/src/components/MembershipComparison.tsx` — `minmax(320px, 1fr)` 改為 `minmax(min(100%, 320px), 1fr)` 消除 320px 溢出。
14. `frontend/src/components/resources/PracticalCodeExplorerPanel.tsx` — 同上響應式網格保護。
15. `frontend/src/components/teacher/TeacherPdfQuestionLinkPanel.tsx` — 同上響應式網格保護。
16. `frontend/src/pages/student/practical/PracticalHomePage.tsx` — 同上響應式網格保護。
17. `frontend/src/pages/public/GameCenterPage.tsx` — 同上響應式網格保護（300px / 320px 雙處）。
18. `docs/reports/CTK-SKILLS-GSAP-01-FINAL-REPORT.md` — 本最終完整品質與發布門檻報告。

---

## 八、14 項核心驗收問題誠實總結

1. **已實際安裝的 Skills 盤點是否完整？**：**PASS**。已依實際檔案系統精確列出 7 個作用中目錄共 174 筆項目（140 個不重複 Skill 名稱），並誠實聲明無法存取外部 Agent 全域遠端清單。
2. **哪些 Skills 已真正套用於本次檢查與修正？**：**PASS**。`hallmark` v2.0.0、`humanizer` v4.0.0、`emil-design-eng`、`vercel-react-best-practices` v1.0.0、`vercel-composition-patterns` v1.0.0、`web-design-guidelines` v1.0.0、`bug-fixing`、`release-check`、`supabase*`、`DESIGN.md` 已實質指導除錯與修補；無關領域技能已明列 `N/A`。
3. **全站 GSAP 動畫（`gsap@3.15.1`）是否完成清理與減動檢查？**：**PASS**。已查核全站 7 支引入檔案、修補 Timeline 清理與 Accordion ScrollTrigger refresh、移除重度 blur tween，並驗證 `prefers-reduced-motion` 與觸控縮放策略。
4. **公開聯絡信箱與 GAS 寄件帳號是否全數正確分離？**：**PASS**。對外統一 `contact@codetoknow.edu`，系統寄件維持 `codetoknow.notification@gmail.com`。
5. **AI 浮誇用語與不實 AI 能力宣稱是否已清除？**：**PASS**。已移除殘餘 AI 修飾詞與不實儲存敘述，AI 教練維持規則引擎定位，未對 7 筆使用者既有檔案動刀。
6. **17300 題庫（605 專業 + 519 共同科目）與模擬考／解析資料是否就緒？**：**PASS**。本機 PG16 已驗證 `605` 題、`1,121` 筆 PDF 題目定位與隨機抽題／作答／報表閉環。
7. **五大術科 104301–104305 HTML 預覽與相對資源是否 100% 正常？**：**PASS**。114 檔 SHA-256 一致性 zero mismatch，API／靜態 HTML、CSS、JS、圖片皆 `200`，不存在檔 `404`，`sandbox` CSP 無 `allow-same-origin`。
8. **共同科目有聲朗讀 MP3 標題異常與串流是否已修復並通過測試？**：**PASS**。已消除 `null 共同科目有聲朗讀`，實測 Byte-Range `206` 串流正常（`1024 / 20866031 bytes`）。
9. **全站 13 種裝置視口（320px–1920px）是否零水平溢位與零 Console Error？**：**PASS**。93 組跨頁面×視口實機量測達成 `ISSUES: []` 與 `CONSOLE_ERRORS: []`。
10. **教師建立班級、組卷、派卷、跨教師 `403` 與學生 RBAC 防護是否通過？**：**PASS**。全流程經 API、DB、權限與瀏覽器界面實測驗證通過，並無測試殘留資料。
11. **管理後台真實數據讀取與隔離保護是否通過？**：**PASS**。Dashboard 與 7 個治理端點全部 HTTP `200` 讀取本機 PG16 即時聚合數據。
12. **前後端 Build 與後端離線單元測試是否在最後一版程式碼修改後全部通過？**：**PASS**。`backend run build`、`backend run test:offline`（`61/61` files、`646/646` tests）、`frontend run build:demo`、`frontend run build` 皆 Exit 0；僅隔離整合 `test:db` 因設計指向未開啟之 port 5434 維持阻斷 (`BLOCKED`)。
13. **Staging API／DB／GAS 真實線上環境是否已全部驗收通過？**：**BLOCKED / NEEDS USER ACTION**。`code-to-know-staging-api.onrender.com/api/health` 超過 15 秒逾時未通，且本機缺乏 Render／Supabase／OAuth 控制台操作權限。
14. **是否已合併 `main` 並將最新程式碼部署至正式網站 Production？**：**BLOCKED（依門檻安全停止）**。因第 13 項 Staging 門檻尚未通過，依專案安全規定不得將 `develop` 合併 `main` 或宣告 Production 上線。
