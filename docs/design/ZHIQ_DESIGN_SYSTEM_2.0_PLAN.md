# 知趣 ZHIQ — Design System 2.0 整體設計藍圖

> **核心原則**：以現有 [tokens.css](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/tokens.css) 與 [ZHIQ_DESIGN_SYSTEM.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/design/ZHIQ_DESIGN_SYSTEM.md) 為不可動搖的基礎，進行語意深化、材質層次升級與全站一致性強化，絕不刪除重建或引入紫藍霓虹／過度玻璃擬態。

---

## 一、品牌視覺定位與材質演進（借鏡 Moonstone / Obsidian）

- **視覺性格**：現代教育科技感、溫潤可信任、高專注閱讀體驗、有節制的互動活力（不幼稚、不制式 ERP 後台化）。
- **核心保留色（嚴禁任意替換）**：
  - 暖象牙白 `--bg: #F5F2EA`（主背景與大量呼吸留白）
  - 深石墨灰 `--text-primary: #26343D`（高對比閱讀主色）
  - 深霧藍灰 `--primary: #526B7B`（品牌結構主色與主 CTA）
  - 香檳金 `--accent: #7C663D`（淺底文字 5.49:1）／ `--color-brand-gold: #BDA77E`（深底強調 5.48:1 與精緻邊框）
- **雙主題材質規劃（Light / Dark）**：
  - **ZHIQ Warm Paper（淺色預設，轉化自 Moonstone）**：以 `#F5F2EA` 基底搭配 `#FFFFFF` Raised 卡片、`#FAF8F2` 閱讀表面與 `#EFECE3` Inset Well（輸入槽／程式碼底槽／次級篩選區），透過 `1px` 柔邊框與微弱頂部高光建立層次，減少大面積 `backdrop-filter` 霧化負擔。
  - **ZHIQ Slate Ink（深色護眼模式，轉化自 Obsidian，夜間刷題／寫程式專用）**：非單純反白，採低飽和深青灰階層：`--bg: #161E24`、`--surface: #1D272E`、`--surface-elevated: #243039`、`--surface-sunken: #11171C`、`--text-primary: #EEF2F5`、`--accent: #BDA77E`（對比度仍維持 ≥ 4.5:1）。

---

## 二、Design Tokens 2.0 擴充規範

### 2.1 基礎與語意色票（維持 WCAG AA ≥ 4.5:1）
| 類別 | Token 命名 | 淺色模式（Warm Paper） | 深色模式（Slate Ink 規劃） | 用途 |
|---|---|---|---|---|
| **Primary** | `--primary` / `--primary-hover` / `--primary-active` | `#526B7B` / `#425866` / `#344753` | `#7E9EB2` / `#92B0C2` / `#68889C` | 主要操作按鈕、作用中導航 |
| **Accent** | `--accent` / `--accent-surface` | `#7C663D` / `#FAF3E6` | `#BDA77E` / `rgba(189,167,126,0.16)` | 知識重點、AI 引用標記、成就 |
| **Surfaces** | `--bg` / `--surface` / `--surface-elevated` / `--surface-sunken` | `#F5F2EA` / `#FFFFFF` / `#FAF8F2` / `#EFECE3` | `#161E24` / `#1D272E` / `#243039` / `#11171C` | 背景、Raised 卡片、閱讀面、Inset 凹槽 |
| **Text** | `--text-primary` / `--text-secondary` / `--text-muted` | `#26343D` / `#526B7B` / `#566875` | `#EEF2F5` / `#B8C7D1` / `#8FA1AD` | 正文、副標、說明標籤 |
| **Borders** | `--border-subtle` / `--border-default` / `--border-strong` | `rgba(82,107,123,0.12)` / `#D9E2EA` / `#8FA9B8` | `rgba(217,226,234,0.10)` / `#2D3B45` / `#495C69` | 分隔線、卡片框、輸入框 |
| **Feedback** | `--status-success` / `warning` / `error` / `info` | `#3E7B62` / `#B38634` / `#A24B46` / `#526B7B` | `#5FA88A` / `#D6A856` / `#D97873` / `#7E9EB2` | 狀態提示（一律搭配圖示與文字） |

### 2.2 學科語意色票（Subject Semantic Palette）
為支援通用多學科／證照平台且不致彩虹化，限定低飽和學術色票（淺色底配深色字，對比 ≥ 4.5:1）：
- **數理邏輯／演算法**：`--subject-stem: #3D6580`（底 `#EAF1F5`）
- **人文語文／社會**：`--subject-humanities: #7C663D`（底 `#FAF3E6`）
- **自然科學／生醫**：`--subject-science: #3E7B62`（底 `#EAF3EF`）
- **程式／實作技術**：`--subject-tech: #4F5D75`（底 `#EDEFF4`）
- **綜合／跨領域**：`--subject-general: #7A5C61`（底 `#F5EFF0`）

### 2.3 排版、間距、圓角、陰影、Z-Index 與斷點
- **字體**：維持 `Noto Sans TC`（中文）+ `Inter`（英文數字）+ `JetBrains Mono`（程式碼／公式／時間統計 `tabular-nums`）。
- **字級與行高**：沿用現有 `clamp()` 體系（`.type-display` 34–48px 至 `.type-caption` 13px），中文長文閱讀區強制設定 `max-width: 68ch` 與 `line-height: 1.7`。
- **圓角與間距**：4px 基準（`4, 8, 12, 16, 24, 32, 48, 64px`）；卡片 `16px`、按鈕與輸入 `10px`、對話框 `24px`。
- **Z-Index 階層**：`--z-base: 1`、`--z-sticky: 20`、`--z-rail: 30`、`--z-drawer: 40`、`--z-popover: 50`、`--z-modal: 60`、`--z-toast: 70`、`--z-command: 80`。
- **響應式斷點**：`360px`（超小手機）／`390px`（標準手機）／`768px`（平板直向）／`1024px`（平板橫向／小筆電）／`1440px`（寬螢幕工作區）。
- **動畫時間**：`--motion-fast: 140ms`（按鈕、Hover）、`--motion-normal: 220ms`（Drawer、Tab、Card）、`--motion-slow: 360ms`（模態與進度），統一曲線 `cubic-bezier(0.22, 1, 0.36, 1)`，全域受 `prefers-reduced-motion: reduce` 控制。

---

## 三、CSS 架構升級策略（Cascade Layers）

為解決目前頁面內聯 `style` 偶發覆蓋 `@media` 的問題，Phase 23 起於 `main.tsx` 與 `styles/` 導入標準 CSS Cascade Layers：

```css
@layer reset, tokens, base, components, layout, utilities;
```

1. **禁止於響應式佈局使用內聯 `gridTemplateColumns` / `width`**：一律改由 `.zhiq-*` 語意化 Layout Class 搭配 `@media` 或 `@container` 控制。
2. **元件變體以 `data-variant` / `data-size` / `data-state` 屬性驅動**：借鏡 Master UI HTML-first 契約，降低 class 拼裝混亂。
