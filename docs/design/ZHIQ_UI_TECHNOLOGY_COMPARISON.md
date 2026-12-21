# 知趣 ZHIQ — 開源 React / TypeScript UI 技術選型與授權比較

> **原則**：依官方文件、GitHub、npm 與 LICENSE 查證；查無確切資訊者標示「尚未確認」。不因套件熱門就盲目安裝，**React 18.3.1 相容性**與**無 Tailwind 編譯衝突**為最高篩選條件。

---

## 一、前端基礎相容性限制說明

1. **React 18 vs React 19**：目前 ZHIQ 使用 `react@18.3.1`。部分最新套件（如 Mantine v9+、HeroUI v3+ 部分元件）已轉向以 React 19 為主要目標，導入前必須鎖定支援 React 18 的版本或選擇原生相容 React 18/19 的無頭套件。
2. **Tailwind CSS v4 與現有純 CSS 架構**：ZHIQ 目前**未安裝 Tailwind CSS**，全站採用 `tokens.css` + `base.css` + `components.css` + `motion.css`。若直接引入依賴 Tailwind v4 的套件（如新版 shadcn registry blocks、HeroUI、Detent UI），必須額外維護 Tailwind 編譯器與 CSS 層級衝突，導入成本極高。
3. **SSR 需求**：ZHIQ 為 Vite SPA（無 Next.js SSR），因此不需選用綁定 Next.js RSC 的套件。

---

## 二、A. UI 元件與無障礙底層

| 技術 | 目前版本（查證） | React 18 相容性 | 授權 | 維護狀態 | 優點 | 缺點 | 導入成本 | 建議 |
|---|---|---|---|---|---|---|---|---|
| **Base UI** (`@base-ui-components/react`) | `1.x`（穩定版） | 相容（18 & 19） | MIT | 活躍（MUI 團隊） | 純無頭無樣式、完整 WAI-ARIA 鍵盤與焦點管理、**不綁定 Tailwind**，可直接套用 ZHIQ CSS Tokens | 需自行搭配 CSS（但正好契合 ZHIQ `ZhiqPrimitives`） | 低 | **推薦作為進階浮層／表單無頭底層**（Dialog, Popover, Select, Command） |
| **React Aria Components** (`react-aria-components`) | 持續更新（尚未確認單一精確 patch 版號） | 相容（18 & 19） | Apache-2.0 | 活躍（Adobe） | 企業級無障礙、鍵盤導航與 i18n 最完整，無樣式 | API 概念較多、Bundle 略大於 Base UI | 中 | 備選；若需極端複雜表格／ComboBox 無障礙時採用 |
| **shadcn/ui** | CLI 複製模式（底層可選 Base UI / Radix） | 相容（18 & 19） | MIT | 極活躍 | 程式碼擁有權在自己手上 | **預設深度依賴 Tailwind CSS**，與 ZHIQ 純 CSS 系統不合 | 高（需改寫 Tailwind class） | **不直接安裝 CLI**；可參考其 Radix/Base UI 結構轉為純 CSS |
| **HeroUI** (`@heroui/react`) | v2 / v3 演進中 | v3 偏重 React 19 / Tailwind v4 | Apache-2.0 | 活躍 | 視覺現代、內建動畫 | 綁定 Tailwind v4 與固定視覺語言，會覆蓋 ZHIQ 品牌色與設計系統 | 極高 | **不採用**（與現有 Design System 重複且衝突） |
| **Mantine** (`@mantine/core`) | v9+（最新） | 最新版目標 React 19.2+（React 18 需降版） | MIT | 活躍 | 元件與 Hooks 極完整 | 自帶完整 CSS-in-JS / CSS Modules 主題系統，與 ZHIQ 重複；新版不支援 React 18 | 高 | **不採用** |

---

## 三、B. AI 對話與 Agent UI

> **鐵律**：ZHIQ 已有原生 `ai-gateway`、SSE 串流、`AIChatSession` / `AIChatMessage` 資料模型與權限隔離，**不得**因導入 UI 套件而重寫後端或捨棄現有契約。

| 技術 | 目前版本 | React 18 相容性 | 授權 | 維護狀態 | 優點 | 缺點 | 導入成本 | 建議 |
|---|---|---|---|---|---|---|---|---|
| **ZHIQ 原生 AI UI 擴充**（自建 `AIMessage` + Markdown + Citation） | 現有架構 | 完全相容 | 專案自有 | 主導可控 | 100% 貼合現有 `ai-gateway` SSE、CSRF、多模型切換與資料模型，零外部相依風險 | Inline Citation、Reasoning 折疊、程式碼複製鈕需自行元件化 | 低 | **首選核心路線** |
| **assistant-ui** (`@assistant-ui/react`) | `0.x` / 活躍演進（尚未確認精確版號） | 相容（18 & 19） | MIT（Core；雲端執行緒儲存為商業服務） | 活躍 | Headless Primitives 支援串流、Tool Calling、Reasoning 折疊、Auto-scroll | 預設範例依賴 Vercel AI SDK 與 Tailwind，對接自訂 Express SSE 需寫 Adapter | 中 | **參考設計模式，暫不整套導入** |
| **CopilotKit** (`@copilotkit/react-core`) | 活躍更新（尚未確認精確版號） | 相容 | MIT（Core） | 活躍 | 強項在 Agent 狀態同步與前端 Action | 框架侵入性高，易與 ZHIQ 原生 AI Gateway 架構重疊 | 高 | **不採用** |
| **shadcn/ui AI Elements** | Registry 程式碼 | 相容 | 開源複製（需配 shadcn） | 活躍 | 含現成 Reasoning / Sources / PromptInput 元件 | 高度綁定 Tailwind CSS 與 Vercel AI SDK | 中高 | **僅參考視覺與元件切分結構** |
| **Kokonut UI / Detent UI** | Registry 程式碼 | 偏重現代 Tailwind v4 棧 | 核心 MIT / **Pro 商業付費** | 活躍 | AI Prompt 與卡片動效精緻 | 綁定 Tailwind + Motion，進階區塊需 Pro 授權 | 高 | **不採用** |

---

## 四、C. 圖表、資料視覺化與知識圖譜

| 技術 | 目前版本（查證） | React 18 相容性 | 授權 | 維護狀態 | 適用 ZHIQ 場景 | 缺點 | 導入成本 | 建議 |
|---|---|---|---|---|---|---|---|---|
| **Recharts** (`recharts`) | `3.11.x`（3.x） | 完全相容 | MIT | 活躍 | 學生每週學習趨勢折線圖、答題正確率長條圖、錯題分布、教師班級分數統計 | 超大數據量（萬點以上）效能不如 Canvas | 低 | **採用為標準統計圖表庫**（取代手刻重複 SVG） |
| **Apache ECharts** (`echarts`) | `6.1.0` | 框架無關（React 18 Hook 封裝） | Apache-2.0 | 極活躍 | **學習熱力圖（Calendar Heatmap）、多維能力雷達圖、管理者高密度系統監控儀表板** | 套件體積較大（需按需匯入 `echarts/core`） | 中 | **按需採用**於熱力圖、複雜雷達與管理監控 |
| **XYFlow / React Flow** (`@xyflow/react`) | `12.12.x` | 完全相容 | **MIT（核心）** / Pro（商業進階範例） | 極活躍 | **章節知識結構、知識點關聯圖譜、AI 學習路徑圖** | 需自行搭配排版演算法處理自動佈局 | 中 | **採用為知識圖譜標準引擎**（僅用 MIT 核心） |
| **Dagre** (`@dagrejs/dagre`) | `3.1.4` | 框架無關（純 JS） | MIT | 穩定 | 配合 `@xyflow/react` 自動計算有向知識圖譜階層位置 | 複雜巢狀子圖佈局能力不如 ELK | 低 | **採用為知識圖譜預設自動佈局器** |
| **ELK** (`elkjs`) | `0.13.0` | 框架無關（純 JS） | EPL-2.0 OR GPL-3.0-or-later | 穩定 | 超大型多層級課程知識依賴圖 | 體積較大、設定複雜；EPL-2.0 授權需留意法務相容 | 中高 | 暫不導入，僅於大型樹狀子圖超載時評估 |

---

## 五、D. 筆記、教材與題目編輯器

| 技術 | 目前版本（查證） | React 18 相容性 | 授權（含商業邊界） | 維護狀態 | 適用 ZHIQ 場景 | 導入成本 | 建議 |
|---|---|---|---|---|---|---|---|
| **KaTeX** (`katex`) | 穩定（尚未確認最新單一 patch 版號） | 框架無關（純 JS/CSS） | MIT | 穩定活躍 | 數學／理化／演算法公式渲染（題目、詳解、AI 回覆、教材） | 低 | **建議採用**（速度遠勝 MathJax、體積輕量） |
| **MathJax** | v3/v4 | 框架無關 | Apache-2.0 | 穩定 | 僅當需極端複雜 LaTeX 巨集或盲人讀屏 MathML 深度相容時 | 中 | 不作為預設，以 KaTeX 為主 |
| **Tiptap** (`@tiptap/core`, `@tiptap/react`) | `~3.35.x` | 完全相容 | **MIT（Core / StarterKit）** / **Pro 付費（公式擴充、多人協作、AI 套件）** | 極活躍 | 教師題目題幹／詳解編輯、學生知識卡片富文本、程式碼區塊與自訂填空節點 | 中 | **採用 MIT 核心**（公式節點可自寫輕量 KaTeX NodeView，避開 Pro 付費） |
| **BlockNote** (`@blocknote/core`, `@blocknote/react`) | `~0.57.0` | 完全相容 | **MPL-2.0**（XL AI 等擴充為商業授權） | 活躍 | Notion 風格教材／筆記編輯 | 預設 UI 綁定 Mantine 或 Shadcn，與 ZHIQ 純 CSS 整合成本高 | 高 | **暫不採用**，以 Tiptap MIT 無頭核心為主 |

---

## 六、E. 動畫與微互動

| 技術 | 目前版本 | React 18 相容性 | 授權 | 維護狀態 | 優點 / 適用場景 | 缺點 | 建議 |
|---|---|---|---|---|---|---|---|
| **原生 CSS**（Transitions / Keyframes） | 瀏覽器原生 | 原生 | — | — | 零 JS 負擔、60fps GPU 合成、完美支援 `prefers-reduced-motion`；適用按鈕、Hover、Tab、Drawer | 無法自動計算動態列表重排座標 | **全站預設主力** |
| **Motion** (`motion/react`, 原 `framer-motion`) | 11.x / 12.x（尚未確認精確最新小版） | 完全相容（React 18+） | MIT（Core；Motion+ 為付費） | 極活躍 | 字卡 3D 翻轉、Modal/Bottom Sheet 彈簧阻尼、頁面局部轉場 | 增加 JS Bundle（約 30KB+ gzip） | **僅於必要手勢／字卡翻轉時按需評估** |
| **AutoAnimate** (`@formkit/auto-animate`) | 0.8.x（尚未確認最新 patch） | 完全相容 | MIT | 穩定 | 一行 Hook 實現列表排序、新增／刪除候選題過渡（約 3KB） | 無法做複雜時間軸編排 | **輕量推薦**（候選題審核列表、錯題列表） |
| **GSAP**（現已安裝 `^3.15.1`） | `3.15.1` | 相容 | 標準免費授權（部分外掛商業授權） | 活躍 | 已存在於專案中 | 體積較重，日常 UI 互動過度殺雞用牛刀 | 保留現有使用處，新 UI 互動改用原生 CSS |
| **Rive / Lottie** | `@rive-app/react-canvas` / `lottie-react` | 完全相容 | MIT（Runtime） | 活躍 | 成就解鎖徽章動畫、學習吉祥物「知趣」互動狀態 | 需額外設計產出 `.riv` / `.json` 素材 | 僅於里程碑成就動畫按需引入 |

---

## 七、F. 圖示系統統一規範

| 技術 | 目前版本 | React 18 相容性 | 授權 | 維護狀態 | 評估 | 建議 |
|---|---|---|---|---|---|---|
| **Lucide React** (`lucide-react`) | **已安裝 `^0.460.0`** | 完全相容 | ISC（商業友善開源） | 極活躍 | Tree-shakable、1.5px/2px 線條在 `14px–24px` 皆清晰、全站已全面採用 | **維持唯一標準圖示庫** |
| **Phosphor Icons** (`@phosphor-icons/react`) | `2.x` | 完全相容 | MIT | 活躍 | 支援 Fill / Duotone 多字重 | 與 `lucide-react` 重複，雙圖示庫會造成視覺筆觸不一致 | **不導入** |
| **Master Icons** | MIT / 社群套件 | 尚未確認全部獨立 React 包裝 | MIT | 活躍 | 語彙優秀但與現有 Lucide 筆觸不同 | **不導入**（特殊品牌／吉祥物圖形改以自訂 SVG 繪製） |
