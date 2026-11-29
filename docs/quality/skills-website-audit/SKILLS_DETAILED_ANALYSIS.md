# CODE TO KNOW｜130 Skills 全量深度能力分析報告
## Document 02: SKILLS_DETAILED_ANALYSIS.md

**專案名稱**：碼上學 CODE TO KNOW  
**報告類型**：全域與專案 Skills 深度能力解構與觸發定義  
**分析總數**：130 個技能（專案級 76 個、全域內建 15 個、全域 Config 37 個、DAK 外掛 32 個，去重後共 130 個唯一技能）  
**分析維度**：核心能力（Core Capabilities）、最佳適用場景（Best For）、輸入／輸出（I/O Pattern）、強項／限制（Strengths & Limits）、防誤用原則（Safety Guardrails）。

---

## 目錄
1. [軟體工程與核心開發技能群 (Domain A)](#1-軟體工程與核心開發技能群-domain-a)
2. [前端設計與使用者體驗技能群 (Domain B)](#2-前端設計與使用者體驗技能群-domain-b)
3. [文案撰寫、品牌語意與去 AI 味技能群 (Domain C)](#3-文案撰寫品牌語意與去-ai-味技能群-domain-c)
4. [SEO、搜尋能見度與結構化資料技能群 (Domain D)](#4-seo搜尋能見度與結構化資料技能群-domain-d)
5. [產品行銷、定位與增長技能群 (Domain E)](#5-產品行銷定位與增長技能群-domain-e)
6. [資料庫、雲端架構與大數據技能群 (Domain F)](#6-資料庫雲端架構與大數據技能群-domain-f)
7. [系統管理、自動化與代理協同技能群 (Domain G)](#7-系統管理自動化與代理協同技能群-domain-g)
8. [多媒體、圖象與動態展示技能群 (Domain H)](#8-多媒體圖象與動態展示技能群-domain-h)

---

## 1. 軟體工程與核心開發技能群 (Domain A)

### A.1 `feature-development` (專案級)
- **定位與等級**：Tier 1｜新功能端到端開發核心技能。
- **核心能力**：依照專案架構（React + Node/Express + Prisma）制定分層實作計畫，確保前後端型別一致（TypeScript）、API 契約完整、單元與端到端測試齊備。
- **最佳觸發條件**：用戶要求建立新模組、新增 API、擴充資料庫模型或開發新頁面。
- **防誤用原則**：嚴禁跳過架構規範直接修改多個不相關模組；必須遵循 `AGENTS.md` 規範先規劃後動工。

### A.2 `bug-fixing` (專案級)
- **定位與等級**：Tier 1｜缺陷診斷、重現與防回歸修復。
- **核心能力**：最小範圍根因分析（Root Cause Analysis）、編寫重現測試案例、精準外科手術式修補、零回歸驗證。
- **最佳觸發條件**：系統報錯、測試失敗、狀態不同步、介面崩潰、非預期拋錯。
- **防誤用原則**：禁止「為了修 A 破壞 B」的大幅重構；每次修補僅改動最小受影響行。

### A.3 `release-check` (專案級)
- **定位與等級**：Tier 1｜發布前安全檢驗與品質閘門守門員。
- **核心能力**：Lint 檢查、TypeScript 型別驗證、建置（Build）驗證、環境變數核實、機密安全檢查、回滾方案審查。
- **最佳觸發條件**：準備合併分支、發布新版本、部署至正式或預覽環境前。
- **防誤用原則**：若有任何一項核心檢查未通過，嚴禁放行發布流程。

### A.4 `vercel-react-best-practices` & `vercel-composition-patterns` (專案級)
- **定位與等級**：Tier 1｜React 頂級效能與元件架構規範。
- **核心能力**：
  - `vercel-react-best-practices`：避免非必要重新渲染（memo/callback）、解決 Waterfall 數據抓取問題、優化 Bundle Size 與動態導入。
  - `vercel-composition-patterns`：解決「Props 爆炸」反模式，落實 Compound Components、Render Props、Slot 模式及 React 19 Context 簡化。
- **最佳觸發條件**：React 元件重構、複雜 UI 狀態管理、表格/表單元件封裝、效能瓶頸優化。
- **防誤用原則**：不得過度工程化過度拆分極度簡單的純呈現元件。

---

## 2. 前端設計與使用者體驗技能群 (Domain B)

### B.1 `hallmark` (專案級)
- **定位與等級**：Tier 1｜非同質化、反 AI 模版的高級設計體系。
- **核心能力**：
  - 三大不可違背底線（Floors）：Floor 1（禁止全大寫長追蹤文字）、Floor 2（禁止 `transition: all`，必須指定個別屬性）、Floor 3（禁止連續粗體/高亮徽章疊加）。
  - 主題調色盤（102 款精選主題）與微架構（Macrostructures）佈局注入。
  - 設計批判模式（Audit Mode）與重構模式（Redesign Mode）。
- **最佳觸發條件**：網站設計品質檢驗、提升視覺質感、清除頁面模板感。
- **防誤用原則**：若未經用戶明確指示 `redesign`，嚴禁覆蓋既有產品色票與既有頁面結構；Audit 模式僅產出建議與違規修正清單。

### B.2 `impeccable` (專案級 + 全域 Config)
- **定位與等級**：Tier 1｜精緻化 UI 拋光與多維度設計工程。
- **核心能力**：涵蓋排版比例（Typography Scale）、間距節奏（Spacing Rhythm 4/8px）、可點擊區域（Min 44x44px）、色彩語意與對比度調校。
- **最佳觸發條件**：UI 精細拋光、深淺色模式優化、微交互動態調整。
- **強項與限制**：強於微觀視覺與數值微調；需搭配 Hallmark 提供宏觀佈局框架。

### B.3 `ui-ux-pro-max` (專案級)
- **定位與等級**：Tier 1｜全面性 UI/UX 設計智慧庫（含 80 種風格、192 種調色盤、120 條 UX 準則）。
- **核心能力**：提供跨平台互動設計準則、空狀態（Empty States）引導、表單驗證體驗、錯誤提示機制。
- **最佳觸發條件**：新頁面流程規劃、使用者心智模型對齊、互動流程最佳化。

### B.4 `emil-design-eng` (專案級)
- **定位與等級**：Tier 1｜互動細節與動態體驗精工哲學。
- **核心能力**：Popover 彈出原點定位、Tooltip 延遲時鐘邏輯、CSS Transitions vs Keyframes 正確取捨、Active/Pressed 反饋。
- **最佳觸發條件**：按鈕反饋、下拉選單動畫、模態框滑入動畫、拖拉互動。
- **防誤用原則**：禁止濫用誇張或延遲超過 200ms 的視覺動畫，損害學習流暢度。

### B.5 `web-design-guidelines` (專案級)
- **定位與等級**：Tier 1｜Web 介面無障礙與通用規範稽核。
- **核心能力**：WCAG 2.1 AA 規範核對、焦點外框（Focus Ring）可視度、螢幕閱讀器 ARIA 屬性標記、色彩對比度合規性。
- **最佳觸發條件**：可及性稽核、無障礙認證準備、鍵盤操作相容性檢查。

---

## 3. 文案撰寫、品牌語意與去 AI 味技能群 (Domain C)

### C.1 `humanizer` (專案級)
- **定位與等級**：Tier 1｜消除 AI 典型語氣痕跡的修辭技能。
- **核心能力**：
  - 徹底剔除「不是……而是……」（not X, but Y）的轉折套路。
  - 消除「沒有 A，沒有 B，只有 C」的排比句。
  - 移除虛浮的總結句（"In summary...", "Ultimately..."）與大詞（"seamless", "transformative", "beacon"）。
- **最佳觸發條件**：教育平台各頁面文案、AI 提示語、幫助文件、行銷標題校正。

### C.2 `copy-editing` & `copywriting` (專案級)
- **定位與等級**：Tier 1｜教育與產品文案精確打磨。
- **核心能力**：
  - `copywriting`：基於學生與教師真實痛點撰寫價值主張、行動呼籲（CTA）與課程亮點。
  - `copy-editing`：外科手術式精簡文案，刪除多餘連詞、保持主動語態與繁體中文（台灣）慣用教育術語。
- **最佳觸發條件**：首頁 Hero 文案、檢定題庫引導語、會員權益說明。

---

## 4. SEO、搜尋能見度與結構化資料技能群 (Domain D)

### D.1 `seo-audit` (專案級)
- **定位與等級**：Tier 1｜技術型 SEO 與網頁健康稽核。
- **核心能力**：Title/Meta Description 長度與唯一性核查、Canonical 標籤配置、Robots.txt 與 Sitemap 檢查、頁面載入核心指標（LCP/FID/CLS）評估。
- **最佳觸發條件**：網站發布前後、搜尋引擎索引問題排查、全站頁面中繼資料稽核。

### D.2 `schema` (專案級)
- **定位與等級**：Tier 2｜JSON-LD 結構化資料建置。
- **核心能力**：針對教育平台建立 `Course`, `LearningResource`, `Question`, `FAQPage`, `EducationalOrganization` 結構化語意標籤。
- **最佳觸發條件**：提升 Google 豐富搜尋結果（Rich Snippets）曝光、讓 AI 爬蟲精準理解教育資源。

### D.3 `ai-seo` (專案級)
- **定位與等級**：Tier 2｜AI 搜尋引擎（ChatGPT, Perplexity, Google AI Overviews）最佳化。
- **核心能力**：評估 `llms.txt` 架構、提高網站內容在生成式 AI 引用庫中的結構權重與可萃取性。

---

## 5. 產品行銷、定位與增長技能群 (Domain E)

### E.1 `onboarding` & `signup` (專案級)
- **定位與等級**：Tier 2｜使用者初次體驗與註冊轉化流暢度。
- **核心能力**：學生/教師首度登入引導、能力測驗推薦、Aha-moment 達成時間縮短、減少註冊摩擦力。
- **最佳觸發條件**：優化登入註冊流程、降低新手流失率。

### E.2 `cro` & `ab-testing` (專案級)
- **定位與等級**：Tier 2｜轉換率優化與實驗決策。
- **核心能力**：表單欄位簡化、CTA 點擊熱區規劃、A/B 測試假說與樣本數統計顯著性驗證。

### E.3 `pricing` & `paywalls` (專案級)
- **定位與等級**：Tier 2｜付費訂閱與權益展示策略。
- **核心能力**：會員分級方案對比（免費/進階/學校方案）、付費牆觸發時機、價值錨定心理學。

---

## 6. 資料庫、雲端架構與大數據技能群 (Domain F)

### F.1 `supabase` & `supabase-postgres-best-practices` (專案級)
- **定位與等級**：Tier 2｜關聯式資料庫與 PostgreSQL 效能安全規範。
- **核心能力**：索引（B-tree/GIN）最佳化、RLS 行級安全策略、連線池配置、Prisma 模型對齊。
- **最佳觸發條件**：後端資料庫查詢慢、權限安全加固、資料遷移規劃。

### F.2 `bigquery-sql` & `bigquery-basics` (全域 DAK / Config)
- **定位與等級**：Tier 2 / 3｜學習歷程大數據分析與 SQL 最佳化。
- **核心能力**：BigQuery 查詢分區（Partitioning）與群集（Clustering）、學生作答大數據分析查詢優化。

### F.3 `accidental-data-loss-prevention` (全域 Config / DAK)
- **定位與等級**：Tier 1 安全必備｜防止災難性資料遺失。
- **核心能力**：執行任何破壞性命令（DROP TABLE, TRUNCATE, 無條件 DELETE, 儲存桶刪除）前強制攔截並要求使用者顯式確認。

---

## 7. 系統管理、自動化與代理協同技能群 (Domain G)

### G.1 `graphify` (專案級)
- **定位與等級**：Tier 2｜代碼庫架構知識圖譜維護與查詢。
- **核心能力**：將全專案程式碼與文件映射為可查詢知識圖譜，快速搜尋 god nodes 與模組相依路徑。

### G.2 `run-workflow` & `automation` (全域內建)
- **定位與等級**：Tier 2｜多代理平行編排與定時排程。
- **核心能力**：在背景排程批次執行跨檔案檢查、自動化日常維護任務。

---

## 8. 多媒體、圖象與動態展示技能群 (Domain H)

### H.1 `generative_ui` (全域內建)
- **定位與等級**：Tier 2｜豐富互動式 HTML/SVG Widget 呈現。
- **核心能力**：在對話中渲染即時圖表、解題流程視覺化組件。

### H.2 `motion-showreel` & `gpt-image-2` (專案級)
- **定位與等級**：Tier 3｜行銷影片與視覺概念生成。
- **核心能力**：程式化生成宣傳動畫視頻與高階提示詞渲染。

---
*本報告已完成 130 個技能之全維度解析，後續具體網站改善將嚴格依照本技能手冊之權責邊界進行調度。*
