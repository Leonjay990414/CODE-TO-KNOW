# CODE TO KNOW 2.0｜資訊架構規劃（Information Architecture）

> **規劃目標**：在保留既有 17300 網頁設計丙級與共同科目完整學習資產的前提下，消除公開/會員頁重複、重整 14 個核心模組邊界，並統一跨裝置導覽體驗。  
> **實作原則**：所有 2.0 路由變動必須保留舊 Hash 相容轉址（Backward-compatible Hash Aliases），不可讓現有書籤、教材連結或外部導向失效。

---

## 1. 全站 14 大核心頁面定位矩陣

| # | 頁面 / 模組 | 核心目的 | 主要使用者 | 主要內容 | 次要內容 | 主要操作 | 導覽位置 | 與其他頁面關聯 | 消除重複策略 |
|---|---|---|---|---|---|---|---|---|---|
| **1** | **首頁** (`#hero`) | 品牌定位、平台能力價值主張與快速進入學習 | 訪客、學生、教師 | Hero 精簡故事與快速入口、核心能力 4 象限、真實平台統計（非硬編碼）、體驗預覽卡片、雙身分價值與 CTA | 系統公告條、常見問答入口、合法申明頁尾 | 開始免費學習（開註冊/進學習）、閱讀使用指南、切換身份視角 | 頂部 Logo / 主導覽「首頁」 | 連結至學習中心、題庫、術科、使用指南與 AuthModal | 移除首頁與體驗/AI 展示的重複跑馬燈與遺留 Banner；收斂首頁長度為 7 個聚焦區段 |
| **2** | **學習中心** (`#learn` / `#student`) | 整合學生每日學習進度、班級任務與個人化入口 | 已登入學生（訪客顯示引導預覽態） | 待辦任務（班級指派模擬考/術科）、近期學習延續卡、學科熟練度與錯題待複習數 | 班級公告、每日任務、學習時數統計 | 繼續上次練習、加入班級、前往弱點複習 | 主導覽「學習中心」＋頭像膠囊 | 串聯 `#theory`、`#mock-exam`、`#practical`、`#progress`、`#games` | **移除 `StudentDashboardPage` 硬編碼假統計（`275/605` 等）**；未載入完畢時顯示真實骨架或 0 狀態 |
| **3** | **學科題庫** (`#theory`) | 1,124 道官方學科與共同科目題庫練習、錯題本與解析 | 學生、訪客（試用受限）、備考者 | 分級分章題組篩選（173003 / 90006–90011）、作答區、即時對錯與 8 段結構化解析 | 個人筆記、書籤、錯題再練清單、配對音訊快速播放 | 選章節作答、收藏錯題、叫出 AI 深度解說、跳轉 PDF 原題位置 | 主導覽「學科題庫」 | 連結 `#resources/theory`、`#resources/pdf`、`#ai-coach` | 專注「做題＋複習」；將重型 PDF/音訊長時閱讀保留給 `#resources/theory` 避免介面過重 |
| **4** | **模擬考** (`#mock-exam`) | 仿真實考場 80 題計時模擬測驗與診斷成績單 | 學生、訪客（單機模擬）、教師指派班級學生 | 題目隨機種子打散（保留選項正解語意）、倒數計時、F5 重整續考恢復 | 交卷二段滑動確認、成績雷達與錯題自動寫入 | 選擇考試模式/教師試卷、作答標記、交卷、匯出 PDF 成績單 | 主導覽「模擬考」 | 成績寫入 `#progress` 成長圖與 `#theory` 錯題本；支援班級作業 `#teacher` | 將題號盤重構為裝置自適應展開抽屜，取代手機版被壓扁的 `8` 欄矩陣 |
| **5** | **五大術科** (`#practical` & `#student/practical`) | 17300-104301～104305 題組教學導引、步驟解析與自我檢核 | 訪客（規格預覽）、學生（步驟進度） | 五大題組規格總覽、版面結構熱點圖、原題/教學版差異比較、分步驟指引 | 考場扣分紅線摘要、檢核表入口、範例資源包 | 切換 5 大題組、完成步驟檢查、開啟步驟對應沙盒 | 主導覽「五大術科」 | 步驟直接帶入 `#code-editor?task=N&step=M` 與 `#resources/practical/:n/checklist` | **解決 `#practical` 與 `#student/practical` 重複問題**：統一視圖容器，訪客顯示「公開導讀＋唯讀預覽」，登入解鎖跨裝置步驟進度與寫入沙盒 |
| **6** | **程式沙盒** (`#code-editor`) | 多檔案虛擬檔案系統實作練習與 35 項考場靜態查核 | 學生、訪客（單頁試寫） | 多頁模式（104301–104305 完整資料夾樹與圖片資產）＋單頁 3 欄編輯器 | `IsolatedHtmlPreviewPane` (`null-origin`) 即時預覽與放大全螢幕預覽按鈕 | 編輯 HTML/CSS/JS、執行 35 項靜態查核、開啟獨立預覽 | 工具下拉「程式沙盒」／五大術科捷徑 | 與 `#practical`、`#resources/practical`、`#ai-coach`（程式碼除錯）互通 | 與術科教學頁面職責分離：`#practical` 重「理解步驟與規格」，`#code-editor` 重「專注寫碼＋即時預覽＋查核」 |
| **7** | **教材中心** (`#resources`) | 數位教材統一彙整、原音 MP3/Web MP3 音訊與實作解答資源庫 | 學生、訪客、教師 | 分流為學科資源 (`#resources/theory`)、術科資源 (`#resources/practical`)、檢核表 (`checklist`) | 訪客 IndexedDB 合併提示條、版本異動說明、素材燈箱牆 | 下載/串流音訊、探索五大題組程式碼樹、比較標準答案差異 | 主導覽「教材中心」 | 為 `#pdf-reader`、`#theory`、`#practical` 提供檔案目錄來源 | 將「單題刷題」留在 `#theory`，`#resources/theory` 聚焦「章節 PDF 講義＋長音訊播放器＋題目對照」 |
| **8** | **PDF 閱讀器** (`#resources/pdf`) | 統一智慧 PDF 閱讀、繪圖批註、雲端書籤與 PDF×題庫雙向定位 | 學生、教師（框選題目）、訪客（本機 IndexedDB） | 虛擬捲動預覽、TextLayer、繪圖批註工具欄、個人筆記、匯出含批註 PDF | 教師題目框選連動面板、附屬配對音訊條、個人 PDF 上傳區（25MB） | 翻頁/跳轉指定題頁、書籤收藏、繪圖儲存、匯出成品 | 教材中心卡片入口／題庫「看原卷 PDF」按鈕 | 接收 `#theory` 與 `#resources` 的 `?page=X&questionId=Y` 深層定位 | 修補 Navbar `#resources` 高亮邏輯並補全 SEO route title |
| **9** | **AI 學習** (`#ai-coach`) | 4 階段蘇格拉底式引導思考、錯題分析與術科除錯提示（不直接代寫答案） | 學生（登入使用對話 API）、訪客（情境示範） | 技術領域分類、17300 常見迷思引導範本、分段提示階段切換 | HTML/CSS 語法初檢、個人歷史對話清單 | 送出提問、逐步解鎖 Prompt 提示層級、檢視思考導引 | 工具下拉「AI 教練」 | 接收 `#theory` 錯題與 `#code-editor` 卡關上下文 | 收斂首頁展示用 `AIScaffoldingDemo` 與獨立 AI 教練頁之分工，確保不暴露金鑰且安全過濾提示詞 |
| **10** | **遊戲學習** (`#games`) | 透過 5 款網頁設計互動遊戲強化語法直覺、除錯與速度 | 學生、訪客 | 遊戲中心總覽（`Code Puzzle`、`CSS Designer`、`Bug Hunter`、`Quiz Rush`、`Web Builder`）與每日任務 | 個人弱點推薦遊戲、連勝徽章、歷史成績榜 | 啟動遊戲關卡、完成每日挑戰、查看成績解鎖 | 工具下拉「互動遊戲」／學習中心 | `Quiz Rush` 直接抽 605 官方題庫並回饋錯題本；弱點雷達推薦對應遊戲 | 統一遊戲啟動 Briefing Modal 與結算寫回介面，修復低對比文字 |
| **11** | **證照資訊** (`#certifications`) | 提供 17300 及相關檢定考試架構、及格門檻與法規依據說明 | 訪客、考生、教師 | 證照總覽目錄、單一證照詳細頁（`17300` 檢定規範）與 17300 專題互動 Demo | 認證路線與資源對應圖 | 篩選檢定類別、查看簡章規格與前導練習 | 主導覽「證照資訊」 | 導向 `#theory`、`#practical`、`#mock-exam` | 明確區分「考情規格文件 (`#certifications`)」與「操作說明 (`#user-guide`)」 |
| **12** | **使用指南** (`#user-guide`) | 零門檻引導訪客、學生與教師了解平台 10 大模組、邊界與操作順序 | 新訪客、新生、申請教師 | GSAP Editorial 頁首、10 章節操作指南、各身分權限對照 | 手機快速跳轉條、桌機固定目錄、五大術科導覽切換器 | 一鍵前往註冊、證照中心、五大術科教學段落 | 主導覽「使用指南」＋頁尾＋`SpeedDialFab` | 全站導引樞紐，連往所有主要頁面與教師申請彈窗 | 維持唯一指南頁面，確保不與 `#legal/faq` 重複，FAQ 專責帳號／資安／故障排解 |
| **13** | **會員中心** (`#progress` + `ProfileSettingsModal` + `#student`) | 個人學習分析、弱點診斷與帳號安全資料維護 | 已登入學生／會員 | 弱點雷達圖、科目強弱分析、成長曲線、考試歷史、每日分鐘設定 | 個人檔案編輯（需 OTP 驗證修改敏感欄位）、頭像設定、密碼變更 | 設定每日目標、重算弱點診斷、更新頭像／密碼／Email | 頭像膠囊（進 `#student`）與工具下拉（進 `#progress`） | 匯總來自 `#theory`、`#mock-exam`、`#practical`、`#games` 之紀錄 | 在 `2.0` 統一為清楚雙分頁或並聯入口（學習總覽 `#student` ＋ 進度分析 `#progress` ＋ 個人與安全設定抽屜/分頁） |
| **14** | **管理後台** (`#admin/:section`) | 全平台治理、會員與教師審核、題庫教材維運與系統監控 | `ADMIN`、`PLATFORM_ADMIN`、`SYSTEM_OPERATOR` | 左側可收合側欄對應 13 大機能領域（整合現行 21 個子區段，並吸收原孤立 `SystemOpsDashboardPage`） | 審計追蹤、安全告警、備份紀錄、Email 佇列、Cookie 分析儀表板 | 審核教師證件、調整 RBAC、上下架題庫/HTML 教材、檢視健康度 | Navbar 角色 CTA 按鈕（對一般會員隱藏） | 管理前台所有公開內容資料來源與後端設定 | **移除孤立 `SystemOpsDashboardPage.tsx`**；依使用者「教師中心 (`#teacher`)」與「中央後台 (`#admin`)」嚴格權限分離，維持既有 `authorize.ts` SoD 規則 |

---

## 2. 導覽結構 2.0 調整規劃（Navbar & Footer）

### 2.1 頂部導覽列（`Navbar.tsx`）減負方案
1. **分層原則（桌機版 `>= 1280px`）**：
   - 左區：品牌標誌 Lockup（點擊回 `#hero`）
   - 中區主膠囊（**最多 6 項一級入口**）：`首頁`、`證照資訊`、`學科題庫`、`五大術科`、`教材中心`、`使用指南`
   - 「學習工具」Mega Dropdown：收斂 `模擬考`、`程式沙盒`、`AI 教練`、`互動遊戲`、`學習進度`（附帶簡短用途說明）
   - 右區動作區：**移除重複 `<ExpandingSearch />`**，僅保留單一高效搜尋觸發鈕（開啟 `CommandPalette` `⌘K`）、通知鈴鐺（含高對比 Badge 與未遮擋視窗定位）、單一會員膠囊／角色跳轉（`學習中心` / `教師中心` / `管理後台` 依實際角色精簡顯示，避免 `1221–1460px` 擠壓斷行）。
2. **中斷點（`768px–1279px` 平板／摺疊機展開）**：
   - 主列僅保留核心 4 入口＋「更多與工具」下拉＋單一快捷搜尋鈕＋會員抽屜按鈕，避免過度擁擠。
3. **行動版（`< 768px` 手機／摺疊機外螢幕 `280–340px`）**：
   - 頂部保持緊湊高度（含安全區頂距），Logo 自動切換精簡標誌＋文字保護不溢位；右側收斂為「搜尋鈕 ＋ 通知鈕（登入後）＋ 漢堡選單按鈕（`44×44px`）」。
   - **底部快捷導覽列（行動端可選/學習頁常駐）**：快速切換 `首頁`、`題庫`、`術科`、`教材`、`我的`，降低單手長距滑動負擔。

### 2.2 頁尾（`Footer.tsx`）調整方案
- 修正跨頁錨點點擊：點選 `#story` / `#experience` / `#ai-learning` / `#dual-audience` 時，若目前不在首頁，於掛載完成後自動 `scrollIntoView` 至目標 ID。
- 頁尾聯絡資訊：**全面替換 `contact@codetoknow.edu` 為唯一指定官方信箱 `codetoknow.notification@gmail.com`**，同步更新 `frontend/src/utils/marketingUtils.ts` 及所有法遵／使用指南條款引用。

---

## 3. 原始碼目錄結構 2.0 重整映射（預計於 Phase 2 執行）

目前 `frontend/src/pages/public/` 混雜受保護的學生/教師/管理員頁面，且存在 6 個空 `README.md` 目錄。2.0 將依職責重組（保留 `NavigationContext` Hash 相容）：
- `pages/public/`：僅留真正公開頁面（`HomePage`, `CertificationsPage`, `CertificationDetailPage`, `WebDesignCDemoPage`, `UserGuidePage`, `LegalNoticePage`, `HtmlMaterialViewerPage`）
- `pages/learning/`（或 `pages/student/`）：`StudentDashboardPage`, `LearningProgressPage`, `TheoryPracticePage`, `MockExamPage`, `CodeEditorPage`, `AICoachPage`, `PracticalLearningPage` + `practical/*` + `games/*` + `resources/*`（`ResourceCenterHubPage`, `TheoryResourcesCenterPage`, `PracticalResourcesCenterPage`, `PracticalChecklistPage`, `PdfReaderHubPage`）
- `pages/teacher/`：`TeacherDashboardPage`（拆分為獨立子元件，降低單檔 3,368 行維護難度）
- `pages/admin/`：`AdminDashboardPage`（整合 `SystemOpsDashboardPage` 功能後移除舊孤立檔，並納管 `QuestionBankImportSystemPage`）
