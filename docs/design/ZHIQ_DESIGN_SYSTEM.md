# 知趣 ZHIQ Design System

> **品牌名稱**：知趣 ZHIQ  
> **品牌標語**：問題有去處，學習更知趣。  
> **設計定位**：活潑、精緻、現代、親和、易讀、易操作且具有一致品牌識別的 AI 教育科技平台（非制式企業後台，亦非幼兒教育網站）。

---

## 1. 色彩 Token（Color Tokens）

定義於 [tokens.css](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/tokens.css)。

### 1.1 品牌核心色
| Token | 色值 | 用途 | 對比基準 |
|---|---|---|---|
| `--color-brand-ivory` / `--bg` | `#F5F2EA` | 全站主背景、呼吸留白 | 基底色 |
| `--color-brand-charcoal` / `--text-primary` | `#26343D` | 主標題、正文、最高對比文字 | ≥ 11:1（白底）／ ≥ 9.8:1（米白底） |
| `--color-brand-deep-slate` / `--primary` | `#526B7B` | 主按鈕、導航強調、次級標題 | 5.49:1（純白字） |
| `--primary-hover` | `#425866` | 主按鈕 Hover | ≥ 6.8:1 |
| `--primary-active` | `#344753` | 主按鈕 Active | ≥ 8.5:1 |
| `--color-brand-slate` | `#8FA9B8` | 次要邊框、輔助引導圖形 | 裝飾／邊框 |
| `--color-brand-ice-slate` / `--secondary` | `#D9E2EA` | 次要區塊、容器邊框、柔和分隔線 | 邊框／襯底 |
| `--color-brand-gold-text` / `--accent` | `#7C663D` | 品牌金重點文字（淺色底專用） | 5.49:1（純白底）／ 4.91:1（米白底） |
| `--color-brand-gold` | `#BDA77E` | 深色底高對比金字（5.48:1）與邊框點綴 | 5.48:1（深石墨底） |
| `--surface` | `#FFFFFF` | 卡片、輸入框、對話框表面 | 表面色 |
| `--surface-elevated` | `#FAF8F2` | 閱讀卡片與表格 Hover 表面 | 表面色 |
| `--text-muted` | `#566875` | 輔助與標籤文字 | ≥ 4.8:1（白底） |

### 1.2 狀態色（絕不單靠顏色傳達，一律搭配圖示與文字）
| 語意 | 文字／主色 Token | 背景 Token |
|---|---|---|
| 成功（Success） | `--status-success: #3E7B62` | `--status-success-bg: #EAF3EF` |
| 提醒（Warning） | `--status-warning: #B38634` | `--status-warning-bg: #FAF5EB` |
| 錯誤（Error） | `--status-error: #A24B46` | `--status-error-bg: #F8EFEF` |
| 資訊（Info） | `--status-info: #526B7B` | `--status-info-bg: #EDF3F7` |

---

## 2. 字體與文字層級（Typography System）

定義於 [tokens.css](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/tokens.css) 與 [base.css](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/base.css)。

- **統一字體族（`--font-family-base`）**：`"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`
- **程式碼等寬字體（`--font-mono`）**：`"JetBrains Mono", "Fira Code", Consolas, monospace`

| 層級 Class | Token | 桌面 ↔ 手機（`clamp`） | 字重 | 行高 |
|---|---|---|---|---|
| `.type-display` | `--type-display` | `34px → 48px` | `700 (Bold)` | `1.20` |
| `.type-h1` | `--type-h1` | `30px → 36px` | `700 (Bold)` | `1.25` |
| `.type-h2` | `--type-h2` | `22px → 26px` | `600 (Semibold)` | `1.30` |
| `.type-h3` | `--type-h3` | `18px → 20px` | `600 (Semibold)` | `1.35` |
| `.type-h4` | `--type-h4` | `16px → 17px` | `600 (Semibold)` | `1.40` |
| `.type-body-lg` | `--type-body-lg` | `16px → 17px` | `400 (Regular)` | `1.70` |
| `.type-body` | `--type-body` | `15px → 16px` | `400 (Regular)` | `1.65` |
| `.type-body-sm` | `--type-body-sm` | `14px` | `400 (Regular)` | `1.60` |
| `.type-caption` | `--type-caption` | `13px` | `500 (Medium)` | `1.50` |
| `.type-label` | `--type-label` | `13px` | `500 (Medium)` | `1.40` |

---

## 3. 間距、圓角與陰影（Spacing, Radius & Shadows）

- **間距系統（4px 基準）**：`--space-1 (4px)`、`--space-2 (8px)`、`--space-3 (12px)`、`--space-4 (16px)`、`--space-6 (24px)`、`--space-8 (32px)`、`--space-12 (48px)`、`--space-16 (64px)`
- **圓角系統**：`--radius-xs (4px)`、`--radius-sm (6px)`、`--radius-md (10px)`、`--radius-card (16px)`、`--radius-dialog (24px)`、`--radius-full (9999px)`
- **陰影系統**：僅在需要區分層次時使用 `--shadow-subtle`、`--shadow-sm`、`--shadow-md`、`--shadow-lg`、`--shadow-xl`

---

## 4. 共用元件規範（Shared UI Primitives）

統一匯出於 [index.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/common/index.ts) 與 [ZhiqPrimitives.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/common/ZhiqPrimitives.tsx)：

- **按鈕（`Button` / `IconButton`）**：支援 `primary`、`secondary`、`tertiary`、`destructive` 四種語意變體與 `sm (36px)`、`md (44px)`、`lg (48px)` 尺寸，內建 `disabled` 與 `loading`（`aria-busy` + spinner）狀態。
- **表單（`FormField` / `Input` / `Select` / `Textarea` / `Checkbox` / `Radio`）**：支援必填標記 `*`、欄位下方行內錯誤（`role="alert"` + 圖示）與 `aria-invalid`。
- **卡片與表格（`Card` / `Table`）**：`Card` 區分 `default`、`elevated`、`muted`；資料密集頁面（題庫中心、教師中心、管理後台）優先採用 `.zhiq-table` 響應式水平捲動表格。
- **狀態與導覽（`Badge` / `Alert` / `Progress` / `LoadingState` / `ErrorState` / `EmptyState` / `Tabs` / `Breadcrumb` / `Pagination` / `Dialog` / `Tooltip` / `Dropdown`）**：`Dialog` 支援 `Escape` 關閉與 `aria-modal="true"`。

---

## 5. 響應式與動畫規範（RWD & Motion）

- **檢查斷點**：`360px`、`390px`、`768px`、`1024px`、`1440px`；`.hero-grid` 於 `<= 960px` 自動切換單欄置中，`overflow-x: clip` 防止橫向溢出。
- **動態節制與無障礙**：首頁 Hero 移除干擾閱讀的粒子網格與液態焦散動畫；全域遵循 `@media (prefers-reduced-motion: reduce)` 降至 `0.01ms`。
