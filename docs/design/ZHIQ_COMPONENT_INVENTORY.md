# 知趣 ZHIQ — 元件庫盤點與 2.0 元件規範

> 本文件定義 ZHIQ Design System 2.0 全站 27 類元件的使用情境、尺寸、變體、狀態、響應式行為與無障礙需求，並標記「既有已實作」與「2.0 新增／補強」。

---

## 一、基礎與表單元件（對應 `ZhiqPrimitives.tsx`）

| 元件分類 | 現況 | 尺寸 / 變體 | 狀態定義 | 響應式行為 | 無障礙需求（a11y） |
|---|---|---|---|---|---|
| **Typography** | 既有（`.type-*`） | `display`, `h1`–`h4`, `body-lg`, `body`, `body-sm`, `caption`, `label` | — | `clamp()` 流體縮放；長文限寬 `68ch` | 正確 `h1`–`h4` 階層不跳級；文字對比 ≥ 4.5:1 |
| **Buttons** | 既有（`Button`, `IconButton`） | `sm (36px)`, `md (44px)`, `lg (48px)`；`primary`, `secondary`, `tertiary`, `destructive` | `default`, `hover`, `active`, `focus-visible`, `disabled`, `loading` | 手機端觸控熱區 ≥ `44×44px` | `aria-busy`、`IconButton` 必備 `aria-label` |
| **Inputs / Selects** | 既有（`Input`, `Select`, `Textarea`） | `sm`, `md`, `lg`；Inset Well 表面 | `default`, `focus`, `error`, `disabled`, `readOnly` | 手機端字級 ≥ `15px` 防 iOS 自動縮放；全寬 `100%` | 關聯 `<label for>`、錯誤訊息 `aria-describedby` + `role="alert"` |
| **File Upload** | 既有（`FileDropUpload.tsx`） | 拖曳區 / 精簡按鈕列 | `idle`, `drag-over`, `uploading`, `parsed`, `error` | 手機端隱藏拖曳提示文案改為點擊選擇 | `aria-label` 說明支援格式與 `700 KB`／檔案大小上限 |

---

## 二、結構、導覽與回饋元件

| 元件分類 | 現況 | 尺寸 / 變體 | 狀態定義 | 響應式行為 | 無障礙需求（a11y） |
|---|---|---|---|---|---|
| **Cards** | 既有（`Card`） | `default`（Raised）, `elevated`（Warm）, `muted`（Inset） | `static`, `interactive`（Hover 輕微浮起） | 手機 Padding 由 `24px` 收斂至 `16px`；支援 `@container` | 可點擊整張卡片使用語意 `<button>` 或連結代理 |
| **Badges** | 既有（`Badge`） | `neutral`, `primary`, `gold`, `success`, `warning`, `error` | 靜態 / 可移除（Tag） | 長標籤 `max-width` 截斷加 `title` | 狀態不可僅靠顏色，須有文字標籤 |
| **Alerts** | 既有（`Alert`） | `info`, `success`, `warning`, `error` | 常駐 / 可關閉 | 手機端圖示與行動按鈕垂直堆疊 | `role="alert"`（錯誤）或 `role="status"`（提示） |
| **Dialogs / Drawers** | Dialog 既有；Drawer 需補強 | `sm (420px)`, `md (600px)`, `lg (840px)`；Drawer `right` / `bottom-sheet` | `open`, `closing`, `closed` | 手機端 Dialog／Drawer 自動轉為 **Bottom Sheet** | Focus Trap、`Escape` 關閉、關閉後焦點還原觸發鈕、`aria-modal="true"` |
| **Tabs** | 既有（`Tabs`） | `underline`, `pill` | `active`, `hover`, `disabled` | 手機端可橫向平順捲動（不換行擠壓） | `role="tablist"`, `role="tab"`, `aria-selected`, 左右鍵切換 |
| **Tables** | 既有（`.zhiq-table`） | `compact`（後台）, `comfortable`（一般） | `hover-row`, `selected`, `sortable` | **≤ 767px 自動轉為垂直摘要卡**或附明確橫向捲動提示 | `<th scope="col">`, `aria-sort` |
| **Navigation** | 既有（`Navbar` + `AdminLayout`） | 頂部導覽、可收合側邊欄、Navigation Rail、底部導覽 | `active`, `collapsed`, `expanded` | `1440px` 側欄展開、`768px` Rail、`390px` 底部 4–5 項導覽 | `<nav aria-label>`, `aria-current="page"` |
| **Tooltips / Dropdowns** | 既有基礎 | `top/bottom/left/right` | `open`, `closed` | 手機端 Dropdown 改為底部選單或全寬 Popover | `Escape` 關閉、方向鍵導覽、避免 Tooltip 遮擋按鈕 |
| **Command Palette** | **2.0 新增** | `Ctrl+K` / `⌘+K` 置中浮層（`640px`） | `searching`, `empty`, `keyboard-selected` | 手機端頂部搜尋觸發全螢幕搜尋層 | `role="combobox"`, `aria-activedescendant`, 上下鍵選取 |
| **Progress** | 既有（`Progress`） | 線性進度條、環形進度 | `determinate`, `indeterminate` | 隨容器自適應 | `role="progressbar"`, `aria-valuenow/min/max` |
| **Empty / Loading / Error State** | 既有 | 內嵌區塊 / 全頁置中 | `loading`（Skeleton 優先於純 Spinner）、`empty`、`error`（含重試 CTA） | 置中對齊、行動按鈕全寬 | `aria-live="polite"` |

---

## 三、AI 與智慧學習專屬元件（ZHIQ 核心差異化）

| 元件分類 | 現況 | 使用情境與變體 | 狀態定義 | 響應式行為 | 無障礙需求（a11y） |
|---|---|---|---|---|---|
| **Charts** | 手刻 SVG（待整合 Recharts / ECharts） | 折線趨勢、雷達圖、熱力圖、知識圖譜（`@xyflow/react`） | `loading`, `empty`, `hover-tooltip`, `point-selected` | 容器自適應寬度；手機簡化 X 軸標籤 | 提供 `<figcaption>` 或隱藏式數據摘要表供讀屏使用 |
| **AI Messages** | 既有簡版（需升級） | `user`、`assistant`、`system-notice`；支援 Markdown、程式碼複製鈕、KaTeX 公式、Reasoning 折疊 | `streaming`, `completed`, `aborted`, `error` | 氣泡寬度桌面 `82%`、手機 `94%` | `aria-live="polite"` 節流播報；停止／複製／重新生成具清晰 `aria-label` |
| **Citation** | **2.0 新增** | 行內角標 `[1]`（點擊高亮對應來源並打開原文定位） | `default`, `hover`, `active-source` | 手機點擊角標開啟底部「來源檢視 Sheet」 | `<button aria-describedby>` 說明來源名稱與頁碼 |
| **Source Card** | **2.0 新增** | NotebookLM / Perplexity 風格來源卡片（PDF／DOCX／題庫片段） | `selected`, `unselected`, `previewing` | 手機端橫向可滑動卡片列（Snap Scroll） | `aria-pressed`（勾選納入 AI 上下文時） |
| **Learning Card** | **2.0 新增** | 每日任務卡、單元進度卡、複習字卡（正反面翻轉） | `front`, `flipped`, `mastered`, `needs-review` | 手機支援左右滑動切換與單指翻面 | 空白鍵／Enter 翻卡，提供文字狀態標籤 |
| **Question Card** | 既有（散落各練習頁，待統一） | 單選、複選、填空、簡答；分「專注作答模式」與「解析複習模式」 | `unanswered`, `selected`, `correct`, `incorrect`, `bookmarked` | 手機端選項高度 ≥ `48px`、一指好點 | `role="radiogroup"` / `checkbox`，正誤不僅靠紅綠須附圖示 |
| **Knowledge Card** | **2.0 新增** | Heptabase 風格原子化知識卡片（概念標題、摘要、公式、關聯標籤、來源） | `compact`, `expanded`, `editing` | 網格於手機改為單欄堆疊 | 完整標題與標籤連結語意 |
