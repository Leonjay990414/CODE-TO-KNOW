# 知趣 ZHIQ — 全站設計研究與專案現況盤點

> **階段**：ZHIQ Phase 22（只研究、盤點、比較、規劃，不更動現有架構與程式碼）  
> **品牌定位**：知趣 ZHIQ｜問題有去處，學習更知趣。  
> **分支基準**：`deploy/zhiq-staging`  
> **技術棧實測**：React `18.3.1` + TypeScript `5.6.3` + Vite `5.4.10` + 原生 CSS（無 Tailwind、無 CSS Modules、無 Sass）+ Express + Prisma PostgreSQL。

---

## 一、專案技術現況盤點表

| 項目 | 目前狀態 | 使用技術 | 已完成程度 | 問題 | 建議 |
|---|---|---|---|---|---|
| **前端核心框架** | 運作中 | React `18.3.1` + ReactDOM `18.3.1` + Vite `5.4.10` + TypeScript `5.6.3` | 高（可 Build） | 使用 React 18，導入僅支援 React 19 的套件會衝突 | 嚴格篩選相容 React 18 的套件，不為 UI 套件強升 React 19 |
| **樣式架構** | 運作中 | 原生 CSS（`tokens.css`, `base.css`, `components.css`, `motion.css`）+ 頁面內聯 `style` | 中高 | 頁面內聯 `style` 偶爾覆蓋 CSS `@media` 斷點；尚無 CSS `@layer` 分層 | 導入 `@layer tokens, base, components, utilities`，逐步抽離內聯樣式 |
| **Tailwind CSS** | 未安裝 | 無（`package.json` 與設定檔皆無 Tailwind） | 0% | 若直接導入 shadcn/ui 或 HeroUI 會強制引入 Tailwind v3/v4 編譯鏈 | 不直接引入 Tailwind 全家桶；保留 CSS-first 設計並借鏡 Base UI / Radix 無頭元件 |
| **UI 基礎元件** | 已建立 | `ZhiqPrimitives.tsx`、`GlassSurface.tsx`、`PageHeader.tsx` 等 | 中 | 缺少 Command Palette（`Ctrl+K`）、Drawers、Toast/Popover 無障礙焦點陷阱一致化 | 以 `ZhiqPrimitives` 為核心擴充，高互動浮層評估引入 `@base-ui-components/react` 或 `react-aria-components` |
| **圖示系統** | 已統一 | `lucide-react` `^0.460.0` | 高 | 部分功能缺少實心／雙色狀態區分 | 維持 `lucide-react` 單一圖示庫，不重複導入 Phosphor/Master Icons |
| **動畫系統** | 已建立 | 原生 CSS（`motion.css`）+ `gsap` `^3.15.1` + `@media (prefers-reduced-motion)` | 中 | `gsap`（體積較大）僅用於部分動畫；字卡翻轉、列表重排缺少統一微互動規範 | 保留 CSS Transitions 為預設；複雜手勢／翻轉可評估輕量 `motion` 或純 CSS |
| **圖表與知識圖譜** | 部分自製 | 手刻 SVG（`ExamGrowthChart.tsx`, `WeaknessRadarChart.tsx`） | 中 | 缺少學習熱力圖、知識點關聯圖譜、教師班級分布圖；手刻 SVG 維護成本高 | 趨勢／統計圖導入 `recharts` 或 `echarts`；知識圖譜導入 `@xyflow/react` + `@dagrejs/dagre` |
| **PDF 與教材閱讀** | 已建立 | `pdfjs-dist` `^6.5.438`、`IsolatedHtmlPreviewPane`、`material-parser.ts` | 中高 | PDF 標註與知識卡片連結尚未打通；缺少 LaTeX 公式與 Block 筆記編輯器 | 補充 `katex` 渲染公式，教師出題／學生筆記評估 `tiptap`（MIT 核心） |
| **AI Gateway 與聊天** | 已建立（Phase 21/21.1） | 原生 `ai-gateway`（Ollama `qwen3:1.7b` / Gemini / OpenAI）+ SSE + `AiChatCenterPage.tsx` | 高 | AI 助教尚未全面嵌入題目解析、教材反白、錯題引導與來源高亮跳轉 | 保留現有 AI Gateway 與資料庫契約，打造跨頁情境式 AI Drawer 與 Citation 元件 |
| **路由與權限** | 已建立 | `NavigationContext.tsx`（Hash/State 路由，32 頁 + 21 個管理子頁）+ Cookie Session + CSRF + RBAC | 高 | 無 URL Path 深度連結與麵包屑自動同步；行動端導覽缺少獨立 Bottom Nav / Rail 系統化設計 | 維持現有 RBAC 與路由穩定性，逐步補齊桌面可收合側欄與行動端底部導覽 |
| **測試覆蓋** | 已建立 | Vitest（後端 97 支、前端 63 支測試檔） | 中高 | 瀏覽器 E2E 依賴本機 Chrome DevTools，缺無頭自動化驗證 | 持續補齊元件無障礙與響應式單元測試 |

---

## 二、全站路由與功能完整盤點（32 主頁 + 21 管理子頁）

### 2.1 前台與公開學習頁面（`AppPage`）
| 路由 ID | 頁面元件 | 角色定位 | 現況與建議 |
|---|---|---|---|
| `home` | `HomePage` | 公開首頁 | 已具品牌識別，需強化「教材匯入→AI出題→練習→知識圖譜」核心學習閉環引導 |
| `certifications` / `certification-detail` | 認證／學科目錄頁 | 公開／學生 | 已通用化，可依學科語意色票區分分類卡片 |
| `resource-hub` / `theory-resources` / `practical-resources` / `practical-checklist` | `ResourceCenterHubPage` 等 | 學生／教師 | 支援多格式教材上傳，需銜接 NotebookLM 式「來源清單→AI 摘要／出題」工作流 |
| `pdf-reader` | `PdfReaderHubPage` | 學生／教師 | 支援文字層擷取，建議加入「反白段落→問 AI／轉知識卡」浮動工具列 |
| `html-viewer` | `HtmlMaterialViewerPage` | 學生／教師 | 透過 `IsolatedHtmlPreviewPane` 安全沙盒顯示互動教材 |
| `theory-practice` | `TheoryPracticePage` | 學生 | 單題練習與詳解；應補齊「專注模式」與使用者主動觸發的 AI 提示按鈕 |
| `mock-exam` | `MockExamPage` | 學生 | 計時模擬考；需強化考後錯題直接串接 AI 弱點診斷與間隔複習計畫 |
| `learning-progress` | `LearningProgressPage` | 學生 | 含 `ExamGrowthChart` 與 `WeaknessRadarChart`；建議補齊熱力圖與知識弱點樹 |
| `ai-chat` | `AiChatCenterPage` | 登入會員 | Phase 21.1 已補齊重命名、響應式、附件上限；後續可加入 Inline Citation 與來源預覽 |
| `ai-coach` | `AICoachPage` | 學生 | 學習教練與任務引導，應與 `ai-chat` 共用底層 `AIMessage` 與 `Citation` 元件 |
| `ai-studio` | `AiImageStudioPage` | 學生／教師 | AI 圖像生成工作區，須確保未配置金鑰時誠實顯示 `NEEDS_USER_ACTION` |
| `import-system` | `QuestionBankImportSystemPage` | 學生／教師 | 通用題庫匯入與 AI 候選題審核工作區（`GenericQuestionBankWorkspace`） |
| `student-dashboard` | `StudentDashboardPage` | 學生 | 個人學習中心；建議改為 Bento Grid 今日複習任務、錯題追蹤與快捷入口 |
| `teacher-dashboard` | `TeacherDashboardPage` | 教師 | 含班級、教材、題庫、試卷中心、PDF 題目關聯；需補強從錯誤率圖表直接派發補強作業 |
| `admin-dashboard` | `AdminDashboardPage` | 管理者 | 含 21 個治理分頁（見下表），高密度資料表需強化手機端摘要卡與篩選列 |
| `system-ops` | `SystemOpsDashboardPage` | 系統維運 | 監控服務、資料庫與雲端狀態（`/api/admin/cloud-status`） |
| `game-center` / `code-puzzle` / `css-designer` / `bug-hunter` / `quiz-rush` / `web-builder` | 遊戲化學習頁面 | 學生 | 維持既有遊戲引擎與通用題庫適配，統一成就彈窗與返回專注導覽 |
| `code-editor` / `web-design-demo` / `practical-learning` / `student-practical` | 實作與沙盒頁面 | 學生 | 維持程式編輯與預覽隔離安全 |
| `user-guide` / `legal` | 指南與法務頁 | 公開 | 維持閱讀版寬（`container-prose`）與清晰排版 |

### 2.2 管理後台 21 個子頁（`AdminSectionKey`）
`overview`（總覽）、`users`（使用者）、`teachers`（教師）、`students`（學生）、`classes`（班級）、`questions`（題庫）、`learning`（學習紀錄）、`ai`（AI 治理）、`email`（郵件紀錄）、`system`（系統設定）、`database`（資料庫狀態）、`security`（資安事件）、`audit-logs`（稽核日誌）、`settings`（平台設定）、`roles`（RBAC 權限）、`announcements`（公告）、`game-configs`（遊戲設定）、`standards`（審核標準）、`html-materials`（HTML 教材）、`pdf-links`（PDF 關聯）、`analytics`（數據分析）。

---

## 三、Master UI（`ui.master.co`）深度研究結果

透過官方文件與 GitHub 研究 Master UI（MIT License，建構於 Master CSS 之上），提煉以下 10 項核心設計語彙並評估 ZHIQ 轉化策略：

1. **Moonstone / Obsidian 材質語言**：Moonstone（淺色）以微細輪廓線、由上而下的柔和光源陰影創造「溫潤珍珠層次」；Obsidian（深色）並非單純反白，而是以多階低飽和深灰填色與克制高光取代刺眼純黑。**ZHIQ 轉化**：以現有 `#F5F2EA`（暖象牙白）＋ `#FFFFFF` ＋ `#FAF8F2` 深化為「ZHIQ Warm Paper（淺色）」與「ZHIQ Slate Ink（深色）」雙材質，避免過度玻璃擬態。
2. **Raised Sheet 與 Inset Well 深度層次**：浮起卡片（Raised）搭配 `1px` 低對比邊框與細微上緣高光；凹陷輸入槽／程式碼區／搜尋欄（Inset Well）使用較深一階底色與內陰影，不用厚重外框即可區分可互動區域。
3. **細緻輪廓線與狀態回饋**：每個互動元件明確定義 `hover`、`active`（輕微下沉或色階加深）、`focus-visible`（高對比雙環）、`disabled`、`loading`（`aria-busy`），避免無狀態跳動。
4. **CSS Cascade Layers（`@layer`）**：透過 `@layer reset, tokens, base, components, utilities` 徹底消除特異性衝突與 `!important` 濫用，極適合 ZHIQ 目前純 CSS 架構導入。
5. **Container Queries（`@container`）**：讓學習卡片、題目卡片依據所屬容器寬度（側欄 vs 主欄）自動切換直排或橫排，而非只依賴全域 Viewport。
6. **`:has()` 與語意化 HTML-first**：善用原生 `<dialog>`、`<details>`、`popover` 與 CSS `:has(input:invalid)` 減少不必要的 JS 狀態管理，保留原生鍵盤無障礙與表單語意。
7. **Component Contracts（元件契約）**：Master UI 為每個元件建立結構化契約（合法狀態、公開 CSS 變數、ARIA 規則），ZHIQ 應將此模式導入 `ZhiqPrimitives` 文件與測試中。
8. **學習場景專屬模式（Citation / Waveform / Transcript / Editor）**：Master UI 的 Data Display 與 Media 區塊展示清晰的「內嵌引用角標」、「音訊波形與逐字稿同步高亮」、「結構化文件大綱」，可直接對應 ZHIQ 的 PDF／MP3 教材與 AI 來源引用。

> **結論**：ZHIQ **不直接安裝 Master CSS**（避免與現有純 CSS 語法及設計系統衝突），而是**吸收其 CSS-first、Cascade Layers、Moonstone/Obsidian 材質層次與 HTML-first 語意規範**，強化既有 `tokens.css` 與 `ZhiqPrimitives.tsx`。

---

## 四、五大產品視覺與互動標竿比較

| 產品 | 值得借鏡的互動 | 適用 ZHIQ 場景 | 不應照搬的部分 |
|---|---|---|---|
| **NotebookLM** | 左側多來源教材清單勾選、中央 AI 對話、右側產出面板（摘要／題目／學習指南）；回覆附帶可點擊來源角標，點擊直接定位原文；一鍵將 AI 回覆存成筆記 | **教材閱讀器 + AI 助教工作區**：學生勾選多份 PDF/DOCX 教材，由 AI 生成重點摘要或候選題並可轉存個人知識卡 | 過度佔滿全螢幕的三欄強制佈局（手機與小筆電需改為 Drawer / Tab 切換）；禁止未經使用者觸發就自動傳送全部教材 |
| **Brilliant** | 分步式互動拆解、答錯時不直接給答案而是先給概念提示、視覺化微調控制項、低壓力進度條與連續學習回饋 | **理論練習、錯題引導、數理／程式概念學習**：答錯後由使用者點擊「給我一個提示」「換個例子」「出類似題」 | 過度插畫化或單題強制鎖死跳題（ZHIQ 亦支援考前大量刷題與模擬考速度感） |
| **Heptabase / Craft** | 原子化知識卡片（Knowledge Card）、雙向連結與關聯預覽、白板／圖譜與文件並排整理 | **知識點整理、錯題歸納、知識圖譜中心**：將 AI 解釋或教材段落轉為可複習的知識卡，並串聯 `@xyflow/react` 關聯圖 | 過於複雜的自由畫布縮放手勢（須優先確保題庫與教材主流程順暢，知識圖譜以清晰結構導向為主） |
| **Linear / Raycast** | 極致清晰的資訊層級、`Ctrl+K` 命令面板、全域快速搜尋、鍵盤快捷鍵操作列表與篩選 | **全站快速導航、教師題庫批次管理、管理者 21 個治理分頁**：按下 `Ctrl+K` 直接跳轉課程、題庫、開啟 AI 或搜尋歷史對話 | 過於冷峻的純工程師黑灰調（ZHIQ 須保留教育溫度與暖象牙白品牌感） |
| **Perplexity** | 行內引用編號 `[1][2]`、回答頂部橫向來源卡片（Source Cards）、底部延伸追問建議（Follow-up Chips）、清楚標示資料出處 | **知趣知識庫問答模式（`ZHIQ_KB_QA`）**：AI 回答明確附上引用教材名稱、頁碼片段與「延伸追問」建議 | 開放聯網搜尋式的不可控來源（ZHIQ 知識庫模式須嚴格錨定使用者教材與核准題庫） |
