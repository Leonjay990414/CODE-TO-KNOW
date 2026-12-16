# CODE TO KNOW 2.0｜Design System 與跨裝置排版規範

> **美學定位**：Premium EdTech｜Light-First 溫潤專業學術調性｜低視覺疲勞｜完整保留 CODE TO KNOW 品牌識別  
> **嚴格限制**：不得將網站改為全部暗色系的科技／電競風格；所有前景色與表面色必須滿足 **WCAG 2.1 AA 對比度（正文 `>= 4.5:1`，大字／UI 圖示 `>= 3.0:1`）**。

---

## 1. 色彩系統（Color Tokens）

繼承並校正 `frontend/src/styles/tokens.css` 既有變數，針對實際盤點發現的低對比前景色（`#8FA9B8`、`#94A3B8`、`#BDA77E` 置於淺底）訂立強制使用邊界：

### 1.1 品牌核心色票
| Token 名稱 | 色碼 | 角色定位 | 使用規則與對比度限制 |
|---|---|---|---|
| `--color-brand-ivory` | `#F5F2EA` | Warm Ivory 主畫布底色 | 全站淺色基調主背景，柔和不刺眼 |
| `--surface-raised` / `--color-brand-cream` | `#FFFFFF` / `#FAF8F2` | 卡片與工作區抬升表面 | 搭配 `1px solid rgba(38, 52, 61, 0.08)` 微邊框建立層次 |
| `--color-brand-ice-slate` | `#D9E2EA` | Misty Blue Gray 柔和底紋 | 標籤底色、分隔區塊背景、表單外框輔助 |
| `--color-brand-slate` | `#8FA9B8` | Muted Blue Gray 裝飾／邊框 | **禁止作為淺底（`#FFFFFF`/`#F5F2EA`）文字前景色**（對比度僅 ~2.4:1）；僅限圖示線條、進度軌底色或深底文字 |
| `--color-brand-deep-slate` | `#526B7B` | Deep Slate 輔助文字色 | 淺底可達 5.5:1+，取代原先誤用之 `#8FA9B8`／`#94A3B8` |
| `--color-brand-sand` | `#D9D2C4` | Natural Neutral 邊界線與暖底 | 次級徽章底、時間軸/分隔線 |
| `--color-brand-pink` | `#E8DCD8` | Muted Nude Pink 點綴背景 | 教師/教學溫馨提示卡微底 |
| `--color-brand-gold` | `#BDA77E` | Champagne Gold 品牌金色 | **禁止直接作為淺底小字前景**（僅 ~2.1:1）；限用於主要 CTA 背景、邊框發光、徽章裝飾 |
| `--color-brand-gold-text` | `#7C663D` | 深香檳金文字色 | 專門用於淺底上的金色重點字與標籤（對比度達 WCAG AA） |
| `--color-brand-charcoal` | `#26343D` | 主文字與深色容器底 | 標題、`FinalCTA`、暗底展示卡（對比 >12:1） |

### 1.2 三層視覺架構與 3D 圓弧玻璃質感（Three-Layer Spatial Glassmorphism）
參考 iPhone 精緻玻璃材質與空間深度，全站區分三個明確層次，沿用 Warm Ivory / Misty Blue Gray / Champagne Gold 既有色票：
1. **背景層（Background Layer）**：乾淨明亮的暖象牙白 `#F5F2EA` 基底，搭配極低對比度的柔霧藍與暖金環境光暈，保留空間呼吸感。
2. **玻璃介面層（Glass Interface Layer）**：統一圓弧邊角（`--radius-glass-sm: 14px`、`--radius-glass-md: 20px`、`--radius-glass-lg: 26px`、`--radius-glass-xl: 32px`、`--radius-glass-pill: 999px`），搭配 `backdrop-filter: blur(14px) saturate(1.18)`、半透明奶油底、`inset 0 1px 0 rgba(255,255,255,0.9)` 邊緣折射高光與多層柔和 3D 陰影；行動裝置（`<= 767px`）自動降載模糊半徑至 `6px–8px` 維持 60fps 流暢與低耗電。
3. **互動內容層（Interactive Content Layer）**：所有文字、圖示與數據皆位於高可讀基底或高對比前景色（`#26343D` / `#526B7B` / `#7C663D`），嚴格保證 WCAG AA `>= 4.5:1`，不因玻璃透明而模糊難讀。

- **標準化可重用元件與類別**：`GlassSurface`（`.ctk-glass-surface`）、`GlassCard`（`.ctk-glass-card` 含桌機游標聚光反射與輕微 3D 浮起）、`GlassPanel`（`.ctk-glass-panel` 浮動選單／抽屜／側欄／彈窗）、`GlassButton`（`.ctk-glass-button` 膠囊按壓回饋與頂緣反光）。

---

## 2. 字體排印與防斷行品質系統（Typography & Line-Wrap System）

### 2.1 字型家族
- **繁體中文**：`"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif`
- **英文／數字**：`"Inter", -apple-system, BlinkMacSystemFont, sans-serif`（數字卡片與模擬考計時器全面啟用 `font-variant-numeric: tabular-nums` 防止數字跳動）
- **程式碼／考場規範**：`"JetBrains Mono", "Fira Code", monospace`

### 2.2 字級尺度與行高規範
| 層級 | 建議尺度 (`clamp`) | 字重 | 行高 | 斷行與對齊強制規範 |
|---|---|---|---|---|
| Display / Hero H1 | `clamp(1.85rem, 3.8vw, 3.1rem)` | `700` | `1.22` | `text-wrap: balance; word-break: keep-all;`（短語意塊以 `.guide-nowrap` 保護不拆字） |
| Section H2 | `clamp(1.45rem, 2.5vw, 2.15rem)` | `700` | `1.3` | `text-wrap: balance;`；長文段落引導區左對齊 |
| Card H3 / Title | `clamp(1.05rem, 1.4vw, 1.28rem)` | `600`–`700` | `1.38` | `overflow-wrap: break-word;` 禁止在窄欄被固定高度截斷 |
| Body Copy | `15px–16.5px`（題庫長文可切 `16–18px`） | `400`–`500` | `1.75` | **強制左對齊**（禁止大段文字整段置中），加上 `text-wrap: pretty;` 減少中文「孤兒行」最後一行剩 1 字 |
| Caption / Badge | `12px–13px` | `600` | `1.4` | 英數技術標籤使用 `white-space: nowrap`；說明徽章長文字允許折行 |

### 2.3 排版防錯強制原則（對應 2.0 驗收門檻）
1. **按鈕文字不溢位也不誤截斷**：移除將 `.btn-nowrap` 壓在 `@media (max-width: 480px)` 之後的衝突覆寫，改於 `< 480px` 允許按鈕雙行自然換行（`white-space: normal; text-align: center;`）。
2. **禁止無意義固定高度**：所有文章卡、題目卡、公告卡移除固定 `height`，改用 `min-height` 與彈性 Padding，避免切換字級或窄螢幕時文字遭裁切。
3. **程式碼／英文單詞保護**：英文名詞（如 `CODE TO KNOW`、`iframe`、`17300-104301`）以不可拆行保護或 `overflow-wrap: anywhere`（僅針對超長 URL/檔名）處理，防止單字攔腰切斷。

---

## 3. 跨裝置 6 階響應式規格矩陣（Cross-Device RWD Matrix）

不得用「桌面版直接縮小」替代手機、平板或摺疊機排版，6 個標準驗收寬度如下：

| 裝置分級 | 代表寬度 | 導覽呈現 | 版面欄數規則 | 觸控與安全區規則 |
|---|---|---|---|---|
| **1. 摺疊機外螢幕／超窄手機** | `280px–374px`（含 `320px` / `360px`） | 精簡 Logo + 單一搜尋鈕 + 漢堡鈕；移除冗餘副徽章 | **一律單欄（`1fr`）**，Hero 按鈕全寬垂直堆疊，模擬考題號盤改為可折疊抽屜或 `repeat(5, 1fr)` | 觸控目標 `>= 44×44px`；表單欄位與表格包覆 `overflow-x: auto`；左右 Padding `14px` |
| **2. 標準／大手機（直向）** | `375px–479px`（含 `390px` / `430px`） | 漢堡選單＋推入抽屜＋行動端底部快捷條（學習頁） | 單欄為主，短統計數據卡最多 `2` 欄（`minmax(0, 1fr)`）；PDF 閱讀器改為上下雙層抽屜 | 支援 `env(safe-area-inset-top/bottom)` 閃避動態島／Home bar |
| **3. 手機橫向／小平板** | `480px–767px`（含 `640px`） | 橫向緊湊頂列，抽屜支援兩欄格網 | 功能卡片升為 **2 欄 (`repeat(2, minmax(0, 1fr))`)**，對話彈窗採全寬 Sheet | 橫向高度受限時，Hero 與 Modal 減少垂直 Padding 確保首屏可捲動 |
| **4. 平板直向／摺疊機展開態** | `768px–1023px`（含 `768px` / `820px`） | 主導覽精簡群組顯示＋更多下拉；**不可維持手機窄條** | **全面善用雙欄配置**（題庫主區＋輔助側欄、Bento 2 欄、使用指南目錄抽屜或窄側欄）；確保跨螢幕摺痕中心不放置微小切換按鈕 | 支援直橫向即時重算 GSAP ScrollTrigger 與 PDF 容器寬度（`ResizeObserver`） |
| **5. 平板橫向／筆電常見解析度** | `1024px–1279px`（含 `1024px` / `1280px`） | 精簡一級膠囊導覽＋工具下拉；解決現行 `1221–1279px` 擁擠 | 雙欄與 3 欄展示卡片並用，題庫／沙盒顯示完整左右對照工作台 | 容器最大寬度 `1140px`，避免側邊欄擠壓主編輯區 |
| **6. 桌面寬螢幕** | `1280px–1920px+`（含 `1440px`） | 完整膠囊導覽＋單一 `⌘K` 搜尋＋通知＋會員入口 | 長篇閱讀文寬度限制 `max-width: 72ch–880px` 防止過寬疲勞；管理後台採 240px 可收合側欄＋多欄數據區 | `overflow-x: clip` 鎖定 `html`/`body`（保留 `position: sticky` 正常運作） |

---

## 4. 既定卡片與元件共用樣式治理（Phase 2 清整目標）

1. **統整重複類別**：合併 `components.css` 內重複定義的 `.btn`、`.card`、`.interactive-card` 與 `.fade-in-section`，刪除廢棄 `.toast-container`／`.toast-item`。
2. **集中建立 RWD 工具類**：將目前分散在 `MockExamPage`、`ProfileSettingsModal`、`StudentDashboardPage`、`TeacherDashboardPage`、`AuthModal`、`Hero` 等檔案裡的 15+ 個手寫 inline `gridTemplateColumns: '1fr 1fr' / 'repeat(3, 1fr)' / 'repeat(8, 1fr)'`，替換為語意化 CSS Grid 響應式類別（`.ctk-grid-2-responsive`、`.ctk-grid-3-responsive`、`.ctk-exam-palette-grid`），確保全面使用 `minmax(0, 1fr)` 防止子元素撐爆容器。
3. **補齊關鍵影格**：在 `base.css` 定義標準 `@keyframes spin`（或統一改為 `ctk-spin`），修復後台與受保護頁載入圈靜止問題。
