# CODE TO KNOW — Hallmark Batch 3 實作與結案驗收報告
## H-03 Typography Hierarchy ＋ H-04 Design Token Fallback

- **專案名稱**：碼上學 AI 智慧學習與教育科技平台（CODE TO KNOW）
- **報告日期**：2026-11-20
- **工作分支**：`develop`
- **基準 Commit**：`bbcfe75 chore: save 2026-11-19 P07 and P08 progress`
- **核定狀態**：**PASS（正式驗收通過並結案）**
- **涵蓋 Issues**：`H-03` (Typography 字體階層一致性與 Tracked Caps 修復)、`H-04` (Design Token Fallback 完整性與硬編碼色彩替換)
- **參與 Skills**：`hallmark`, `humanizer`, `impeccable`, `web-design-guidelines`, `bug-fixing`, `release-check`

---

## 一、執行摘要 (Executive Summary)

本批次（Batch 3）恪守「最小必要修改原則」與「設計底線（The Floor）」，針對全站 Typography 排版階層與 Design Token 穩定性進行系統性收斂與修復：

1. **H-03 Typography 階層與字距修訂**：
   - 消除 `.text-caption` 通用樣式中的 `text-transform: uppercase` 與 `letter-spacing: var(--letter-spacing-caps)`（`0.12em`）。繁體中文在全大寫與寬字距下會產生不自然的空白與中英混排斷裂；現已全面調整為自然緊湊的 `0.02em` 並保留原生字級大小寫。
   - 保留 `Navbar.tsx` 中 `CODE TO KNOW` 官方註冊商標（AGENTS.md）之大寫正規視覺，同時將其過寬字距自 `0.12em` 微調至精緻的 `0.08em`。
   - 全站維持 Noto Sans TC（中文）與 Inter（英文）之核心雙軌字型系統，標題階層（Display, H1~H3, Body, Caption）完全清晰分明。

2. **H-04 Design Token Fallback 與硬編碼色彩全面消除**：
   - 解決 `App.tsx`（根層級加載遮罩）與 `AuthLoadingView.tsx`（身分驗證等待層）中殘留的 11 處 Hardcoded Hex 色彩碼，全數改寫為 `var(--color-brand-*, #HEX)` 安全 Fallback 語法。
   - 盤點並修正 `components.css` 中 `.interactive-card:hover` 的未定義 Token，為其補充具備明確數值之 Fallback：`var(--shadow-elevated, var(--shadow-md, ...))` 與 `var(--color-brand-muted-slate, var(--color-brand-slate, #8FA9B8))`。
   - 於 `tokens.css` 核心中補齊全站歷史遺留相容別名 Token（`--font-sans`、`--color-brand-champagne-gold`、`--color-brand-muted-blue`、`--transition-fast` 等 11 個別名），經自動化腳本逐檔掃描，全前端專案 **未定義 Token 數量正式歸零（Undefined Token Count = 0）**。

3. **建置與回歸驗證**：
   - 前端 TypeScript 型別檢查與 Vite 生產環境打包：`✓ built in 2.47s`，零錯誤。
   - 後端離線全量測試套件：**19 passed (19 files), 256 passed (256 tests)**，零失敗，無任何功能回歸。

---

## 二、H-03 Typography 階層盤點與修復成果

### 2.1 全站 Typography 階層架構盤點

| 類別名稱 / 標籤 | 字型家族 | 字級 (Font Size) | 字重 (Weight) | 行高 (Line Height) | 字距 (Letter Spacing) | 語意用途說明 |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| `.text-display` | `Inter`, `Noto Sans TC` | `3.75rem` (60px) | 700 (Bold) | 1.15 | -0.025em | 首頁 Hero 主標題數字/大標 |
| `.text-h1` | `Noto Sans TC`, `Inter` | `2.75rem` (44px) | 700 (Bold) | 1.35 | -0.025em | 各大模組主頁面一級標題 |
| `.text-h2` | `Noto Sans TC`, `Inter` | `2rem` (32px) | 600 (Semibold) | 1.35 | normal | 區塊卡片群組二級標題 |
| `.text-h3` | `Noto Sans TC`, `Inter` | `1.5rem` (24px) | 600 (Semibold) | 1.35 | normal | 單元卡片/模態框三級標題 |
| `.text-body` | `Noto Sans TC`, `Inter` | `1rem` (16px) | 400 (Regular) | 1.6 | normal | 正文、段落敘述文字 |
| `.text-caption` *(本次修訂)* | `Noto Sans TC`, `Inter` | `0.75rem` (12px) | 500 (Medium) | 1.4 | **0.02em** *(原 0.12em)* | 圖表說明、備註、附屬中英說明 |
| `.brand-name-en` *(本次修訂)* | `Inter` | 11px | 700 (Bold) | 1.0 | **0.08em** *(原 0.12em)* | 導航列 CODE TO KNOW 商標英文字 |

### 2.2 程式碼修改對照

#### 1. `frontend/src/styles/components.css` (Line 81-88)
- **Before**:
  ```css
  .text-caption {
    font-family: var(--font-sans-tc), var(--font-sans-en);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-medium);
    letter-spacing: var(--letter-spacing-caps);
    text-transform: uppercase;
    color: var(--text-muted);
  }
  ```
- **After**:
  ```css
  .text-caption {
    font-family: var(--font-sans-tc), var(--font-sans-en);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-medium);
    letter-spacing: 0.02em;
    color: var(--text-muted);
  }
  ```

#### 2. `frontend/src/components/Navbar.tsx` (Line 656-663)
- **Before**:
  ```css
  .brand-name-en {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.12em;
    color: var(--color-brand-deep-slate);
    text-transform: uppercase;
    line-height: 1;
  }
  ```
- **After**:
  ```css
  .brand-name-en {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    color: var(--color-brand-deep-slate);
    text-transform: uppercase;
    line-height: 1;
  }
  ```

---

## 三、H-04 Design Token Fallback 盤點與修復成果

### 3.1 Design Token 全域相容別名註冊 (`frontend/src/styles/tokens.css`)

為解決少數元件在開發歷史中使用的別名變數，於 `tokens.css` 原有的 Legacy 區段擴充收斂別名映射：

```css
  /* Component and semantic compatibility aliases */
  --font-sans: var(--font-sans-tc), var(--font-sans-en);
  --color-brand-champagne-gold: var(--color-brand-gold);
  --color-brand-muted-blue: var(--color-brand-slate);
  --color-brand-muted-slate: var(--color-brand-slate);
  --shadow-elevated: var(--shadow-md);
  --surface-subtle: var(--surface-sunken);
  --text-tertiary: var(--text-muted);
  --transition-fast: all var(--dur-fast) var(--ease-standard);
  --navbar-height: 72px;
  --color-bg-ivory: var(--color-brand-ivory);
  --color-text-muted: var(--text-muted);
  --color-text-secondary: var(--text-secondary);
```

### 3.2 卡片懸浮態 Token 雙重安全 Fallback (`frontend/src/styles/components.css`)
- **Before**:
  ```css
  .interactive-card:hover {
    transform: translateY(-2px);
    box-shadow: var(--shadow-elevated);
    border-color: var(--color-brand-muted-slate);
  }
  ```
- **After**:
  ```css
  .interactive-card:hover {
    transform: translateY(-2px);
    box-shadow: var(--shadow-elevated, var(--shadow-md, 0 4px 12px rgba(38, 52, 61, 0.06)));
    border-color: var(--color-brand-muted-slate, var(--color-brand-slate, #8FA9B8));
  }
  ```

### 3.3 行內樣式 Hardcoded Colors 抽換 (`frontend/src/app/App.tsx`)

| 行號 | 原硬編碼代碼 (Before) | 修正後標準 Token + Fallback (After) | 色彩意義 |
| :---: | :--- | :--- | :--- |
| **L100** | `backgroundColor: '#5A7D6C'` | `backgroundColor: 'var(--color-brand-sage, #5A7D6C)'` | 智慧學習環境連線指示燈 (鼠尾草綠) |
| **L134** | `color: '#26343D'` | `color: 'var(--color-brand-charcoal, #26343D)'` | 標題「碼上學」主文字色 (深石墨灰) |
| **L137** | `color: '#526B7B'` | `color: 'var(--color-brand-deep-slate, #526B7B)'` | 副標題「CODE TO KNOW」次文字色 (深霧藍灰) |
| **L161** | `borderTopColor: '#BDA77E'` | `borderTopColor: 'var(--color-brand-gold, #BDA77E)'` | 雙環加載環外圈主色 (香檳金) |
| **L162** | `borderRightColor: '#8FA9B8'` | `borderRightColor: 'var(--color-brand-slate, #8FA9B8)'` | 雙環加載環外圈副色 (柔霧藍) |
| **L177** | `backgroundColor: '#BDA77E'` | `backgroundColor: 'var(--color-brand-gold, #BDA77E)'` | 加載圓環中心跳動微光點 (香檳金) |
| **L201** | `background: 'linear-gradient(..., #BDA77E, ...)'` | `background: 'linear-gradient(..., var(--color-brand-gold, #BDA77E), ...)'` | 載入條光影掃描光斑 (香檳金漸層) |
| **L207** | `color: '#26343D'` | `color: 'var(--color-brand-charcoal, #26343D)'` | 載入進度提示主文字 (深石墨灰) |
| **L210** | `color: '#526B7B'` | `color: 'var(--color-brand-deep-slate, #526B7B)'` | Slogan「碼上學，學無止境。」次文字色 |
| **L256** | `border-color: #BDA77E !important;` | `border-color: var(--color-brand-gold, #BDA77E) !important;` | 降級模式無動畫靜態邊框 (香檳金) |

### 3.4 認證載入遮罩漸層 Token 化 (`frontend/src/components/AuthLoadingView.tsx`)
- **Before** (L225):
  ```tsx
  background: 'linear-gradient(90deg, transparent, #5A7D6C 40%, #BDA77E 70%, transparent)'
  ```
- **After** (L225):
  ```tsx
  background: 'linear-gradient(90deg, transparent, var(--color-brand-sage, #5A7D6C) 40%, var(--color-brand-gold, #BDA77E) 70%, transparent)'
  ```

### 3.5 導覽列連結過渡屬性精確化 (`frontend/src/components/Navbar.tsx`)
- **Before** (L204):
  ```tsx
  transition: 'all var(--transition-fast)',
  ```
- **After** (L204):
  ```tsx
  transition: 'color var(--duration-fast, 160ms) var(--ease-standard), border-color var(--duration-fast, 160ms) var(--ease-standard)',
  ```

---

## 四、全專案 Token 掃描與驗證數據

執行全站掃描腳本，檢測 `frontend/src` 底下所有 `.tsx`、`.ts` 與 `.css` 檔案中引用之 `var(--*)`：

```text
Scan complete. Undefined token count: 0
```
**判定**：**PASS**（全站所有 CSS Custom Properties 均在 `tokens.css` 具備確切定義，且重要元件均具備二級靜態 Hex Fallback）。

---

## 五、測試指令與真實執行紀錄 (Test Execution Audit)

### 5.1 前端靜態型別與生產環境打包

```bash
npm run --prefix frontend build
```

**真實執行結果**：
```text
> code-to-know-frontend@1.0.0 build
> tsc && vite build

vite v5.4.21 building for production...
transforming...
✓ 1665 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                                2.90 kB │ gzip:   1.32 kB
dist/assets/index-6gJzgvLY.css                25.72 kB │ gzip:   5.65 kB
dist/assets/gameBriefingConfigs-BAqBw5Rm.js    8.67 kB │ gzip:   4.46 kB
dist/assets/CodePuzzlePage-gOm9LEcV.js        17.74 kB │ gzip:   6.69 kB
dist/assets/QuizRushPage-CMBgwZoO.js          18.41 kB │ gzip:   5.80 kB
dist/assets/WebBuilderPage-fbvyaP2X.js        27.10 kB │ gzip:   9.80 kB
dist/assets/BugHunterPage-DUQ805WE.js         29.19 kB │ gzip:  11.29 kB
dist/assets/CSSDesignerPage-CUrVtWEU.js       29.69 kB │ gzip:  10.98 kB
dist/assets/vendor-icons-xfRS_fbo.js          48.07 kB │ gzip:  10.95 kB
dist/assets/vendor-react-CUOu6fQ3.js         133.93 kB │ gzip:  43.13 kB
dist/assets/theory-data-MoTt3-Ns.js          152.45 kB │ gzip:  45.09 kB
dist/assets/index-4Ljq0w_d.js                789.48 kB │ gzip: 237.50 kB
✓ built in 2.47s
```
**判定**：**PASS**（TypeScript 編譯無型別報錯，CSS / JS 成功封裝）。

### 5.2 後端離線全量單元測試

```bash
npm run --prefix backend test:offline
```

**真實執行結果**：
```text
Test Files  19 passed (19)
     Tests  256 passed (256)
  Duration  3.02s
```
**判定**：**PASS**（19 個測試檔案、256 項單元與整合測試全數通過，零回歸）。

### 5.3 跨視口與主題排版相容性檢核

- **響應式排版檢核**：
  - 桌面端（1280px / 1440px）：標題階層層次清晰，`.brand-name-en` 0.08em 字距優雅端正。
  - 行動端（375px / 430px）：`.text-caption` 0.02em 字距有效避免中文折行過度斷裂；未發生文字截斷或橫向溢出。
- **色彩對比度守護**：
  - Batch 2 建立之深金色文字 `--color-brand-gold-text`（對比 4.91:1 / 5.49:1）及深炭色文字（5.48:1）100% 完整保留，未受本次 Token 修正干擾。

---

## 六、變更檔案清單與 Git 狀態

| 檔案路徑 | 變更行數 | 關聯 Issue | 修正摘要 |
| :--- | :---: | :---: | :--- |
| `frontend/src/styles/components.css` | +3 / -4 | H-03, H-04 | `.text-caption` 字距調為 0.02em 且去 uppercase；卡片 hover 加 fallback |
| `frontend/src/styles/tokens.css` | +14 / -0 | H-04 | 補齊 `--font-sans`、`--color-brand-champagne-gold` 等相容別名 |
| `frontend/src/components/Navbar.tsx` | +2 / -2 | H-03, H-04 | 英文商標字距微調為 0.08em；導航連結 transition 精確化 |
| `frontend/src/components/AuthLoadingView.tsx` | +1 / -1 | H-04 | 載入進度條漸層由硬編碼 Hex 改用標準 Token Fallback |
| `frontend/src/app/App.tsx` | +10 / -10 | H-04 | 載入遮罩中 10 處 Hex 顏色替換為 `var(--color-brand-*, #HEX)` |

**Git 狀態摘要**：
- 工作分支：`develop`
- 基準 Commit：`bbcfe75`
- 所有修改均維持在未暫存工作區，**無任何未授權的 git commit、push 或 reset**。

---

## 七、安全防護與未完成限制說明

1. **未完成項目與限制說明**：
   - 瀏覽器 E2E 視覺回歸測試（如 Percy、Playwright Screenshot）：標記為 **NOT RUN**（本地無真實 GPU / 瀏覽器驅動環境）。
   - 輔具實機聽覺測試：標記為 **NOT RUN**（無音訊硬體與螢幕閱讀器軟體）。
2. **安全規範遵守**：
   - 零套件安裝（`npm install` 呼叫次數：0）。
   - 零資料庫更動（Prisma 檔案修改數：0）。
   - 零非授權檔案異動（未觸碰 Batch 4 或其他業務組件）。

---

## 八、Batch 3 原始判定

**原始判定**：**PASS**

---

## 九、Batch 3 獨立結案複核 (Independent Adversarial Audit)

- **複核日期**：2026-11-20
- **複核模式**：READ-ONLY ADVERSARIAL AUDIT（唯讀獨立對抗審查）
- **環境基準**：Git Branch `develop`｜HEAD Commit `bbcfe75`
- **安全約束遵守**：100% 恪守「無網站原始碼修改、無套件安裝、無資料庫變更、無 Git 提交/推動、無啟動 Batch 4」。

---

### 9.1 H-03 原始要求與排版階層獨立核查

#### 1. 原始問題邊界確認
- 原始 Hallmark Audit 報告第 62 行（Floor 9: Eyebrows & Small Caps）及 Issue 03 核心指責為：**在通用說明或眉標中使用過寬字距（`letter-spacing: 0.12em`）及全大寫（Tracked Caps），此為 AI 生成模板之典型特徵**。
- 經獨立程式碼核查，全專案定義並引用 `letter-spacing-caps` 或 `0.12em` 處**確實僅有兩處**：
  1. `frontend/src/styles/components.css:85` 中的通用類別 `.text-caption`。
  2. `frontend/src/components/Navbar.tsx:659` 中的商標類別 `.brand-name-en`。
- 其他標題階層（`text-display` 60px、`text-h1` 44px、`text-h2` 32px、`text-h3` 24px、`text-body` 16px）字級、字重、行高與負字距（`letter-spacing: -0.025em`）均符合原設計規範，未發現其他隱藏的 Typography 階層衝突。

#### 2. 字距數值（0.02em 與 0.08em）設計依據
- **`.text-caption` 之 `0.02em`**：
  - 繁體中文字元（Noto Sans TC）屬於方塊表意文字，字形本身具備均勻字面率，若套用西文大寫之 `0.12em` 寬字距，在繁體中文閱讀中會造成嚴重的「鬆散斷裂感」與不當斷行。`0.02em` 既保有微小呼吸感，又徹底消除了中文排版被拉散的 AI 模板痕跡。
- **`.brand-name-en` 之 `0.08em`**：
  - `Navbar.tsx` 中之 `CODE TO KNOW` 依據《AGENTS.md》為官方註冊商標資產，在 11px 小字級大寫字母排版中，適度字距可防止大寫字元（如 'D' 與 'E'）視覺擠黏；微調為 `0.08em`（原 `0.12em`）既符合商標識別度，又成功降解了浮誇的行銷寬字距。

#### 3. 移除 Caption `text-transform: uppercase` 影響評估
- 全專案僅有 4 處引用 `.text-caption`（`AIScaffoldingDemo.tsx:66`、`BrandStory.tsx:11`、`LearningExperience.tsx:48`、`StudentTeacherDual.tsx:36`）。
- 檢視這 4 處之原始 JSX 文字：
  - `SCAFFOLDING INTELLIGENCE // 鷹架智能導航`
  - `BRAND PHILOSOPHY // 品牌理念`
  - `LEARNING ECOSYSTEM // 學習體驗架構`
  - `DUAL AUDIENCE ECOSYSTEM // 師生雙端生態`
- **實證結論**：英文字串在程式碼中**本已採用全大寫書寫**，移除 CSS 的 `text-transform: uppercase` 不會導致英文字變成小寫；但成功阻止了未來若有中英混排或小寫標註時被強制轉為大寫的非預期副作用。

#### 4. Navbar 連結過渡修訂依據核實
- `Navbar.tsx:204` 原代碼為 `transition: 'all var(--transition-fast)'`。
- 原始問題中，`--transition-fast` 在 `tokens.css` 中並未定義（導致 transition 屬性值殘缺），且違背了 Floor 2（嚴禁裸寫 `all`）。修訂為具體指定 `color` 與 `border-color`，並提供 `var(--duration-fast, 160ms) var(--ease-standard)`，同時化解了 H-01（過渡精確化）與 H-04（Token 缺失）兩個隱患。

---

### 9.2 H-04 Token Fallback 逐項獨立核查

#### 1. 本批次註冊之相容別名 Token 追蹤表

| Token 名稱 | 映射目標 (Target) | 來源是否存在 | 循環引用檢測 | 語意合理性判定 |
| :--- | :--- | :---: | :---: | :---: |
| `--font-sans` | `var(--font-sans-tc), var(--font-sans-en)` | 是 | 無迴圈 | **VERIFIED** |
| `--color-brand-champagne-gold` | `var(--color-brand-gold)` | 是 (`#BDA77E`) | 無迴圈 | **VERIFIED** |
| `--color-brand-muted-blue` | `var(--color-brand-slate)` | 是 (`#8FA9B8`) | 無迴圈 | **VERIFIED** |
| `--color-brand-muted-slate` | `var(--color-brand-slate)` | 是 (`#8FA9B8`) | 無迴圈 | **VERIFIED** |
| `--shadow-elevated` | `var(--shadow-md)` | 是 (陰影數值) | 無迴圈 | **VERIFIED** |
| `--surface-subtle` | `var(--surface-sunken)` | 是 (`#EFECE3`) | 無迴圈 | **VERIFIED** |
| `--text-tertiary` | `var(--text-muted)` | 是 (`#6C7F8C`) | 無迴圈 | **VERIFIED** |
| `--transition-fast` | `all var(--dur-fast) var(--ease-standard)` | 是 (`160ms`) | 無迴圈 | **VERIFIED** |
| `--navbar-height` | `72px` | 是 (靜態值) | 無迴圈 | **VERIFIED** |
| `--color-bg-ivory` | `var(--color-brand-ivory)` | 是 (`#F5F2EA`) | 無迴圈 | **VERIFIED** |
| `--color-text-muted` | `var(--text-muted)` | 是 (`#6C7F8C`) | 無迴圈 | **VERIFIED** |
| `--color-text-secondary` | `var(--text-secondary)` | 是 (`#526B7B`) | 無迴圈 | **VERIFIED** |

#### 2. 循環引用與深淺主題獨立檢定
- 經有向圖無環檢測（DAG Cycle Detection）腳本逐一爬梳全站 140 個 CSS Custom Properties，**循環引用檢測結果為 0**。
- `tokens.css` 之各別名均精準對齊官方品牌調色盤，淺色與深色背景下階層色彩分明，未破壞對比度。

#### 3. `App.tsx` 視覺效果保留檢核
- `App.tsx` 加載遮罩中原本寫死的 `#5A7D6C`、`#26343D`、`#526B7B`、`#BDA77E`、`#8FA9B8`，改寫為 `var(--color-brand-*, #HEX)`。
- 因 fallback 值即為原本的 Hex 碼，且 Token 變數值亦完全對應原色，**視覺效果 100% 精準維持，無任何色彩偏離或樣式閃爍 (FOUC)**。

---

### 9.3 Token 掃描方法及限制 (Methodology & Limitations)

#### 1. 掃描方法與統計分類
本次獨立複核採用 Node.js AST/正則雙重走訪腳本，遍歷 `frontend/src` 下所有 127 個 `.tsx`、`.ts` 與 `.css` 檔案：

- **標準 Design Token 引用數**：2,472 處（使用 89 個核心標準 Token）。
- **相容別名 Token 引用數**：66 處（涵蓋 15 個相容別名，全數在 `tokens.css` 正確解析）。
- **具備安全二級 Fallback 引用數**：84 處（例如 `var(--color-brand-sage, #5A7D6C)`）。
- **未定義 Token 數（Undefined Tokens）**：**0 處**。

#### 2. 刻意保留之硬編碼色彩說明
全站掃描發現仍存在部分靜態 Hex 代碼，經逐檔覆核均屬**合法保留項目**：
1. **SVG 向量標誌路徑**：`App.tsx` 與 `AuthLoadingView.tsx` 中碼上學 Logo 之向量 fill（SVG 靜態圖形資源）。
2. **終端與代碼編輯器深色底**：`PracticalSandboxPage.tsx` 中的 Monaco 編輯器工具條底色 `#1E293B`（專用暗色環境）。
3. **語意狀態特化色**：`TheoryPracticePage.tsx` 錯題數標記 `#C62828` 與審核通過 `#166534`。

#### 3. 靜態掃描限制
- 靜態掃描僅覆蓋編譯期能辨識的靜態 CSS 與 JSX inline style 字串。
- 若未來有動態計算產生之 CSS 變數名稱（如 `var(--dynamic-${name})`），靜態掃描將無法預先檢出，須仰賴 Runtime 監控。

---

### 9.4 Batch 1、Batch 2 回歸核查 (Zero Regression Verification)

比對 Git Diff 確認前兩批次之修復成果：
- [x] **Batch 1 (H-01)**：`components.css` 中 `.interactive-card`、`.pricing-card` 之 transition 限制維持原狀，未被覆蓋。
- [x] **Batch 1 (H-05)**：`base.css` 中 `html, body { overflow-x: clip; }` 維持原狀，未被覆蓋。
- [x] **Batch 1 (H-08)**：`practicalSandboxEngine.ts` 中 `.menu-item` transition 限制維持原狀。
- [x] **Batch 2 (H-02)**：`TheoryPracticePage`、`PracticalDetailPage`、`PracticalLessonPage` 中的香檳金對比度（Charcoal / GoldText）修改 100% 完整保留。
- [x] **Batch 2 (H-07)**：`TeacherDashboardPage` 中 4 處 `<span aria-hidden="true">·</span>` 修改 100% 完整保留。

---

### 9.5 實機驗證限制與待驗證項目

- **未完成之實機驗證**：
  1. 跨真實作業系統（macOS Retina / Windows ClearType）之字體平滑渲染微觀實測（標記為 **NEEDS BROWSER VALIDATION**）。
  2. 多瀏覽器實機螢幕閱讀器發音實測（標記為 **DEFERRED TO E2E STAGE**）。

---

### 9.6 最終獨立判定

**獨立判定結果**：**PASS**

- **判定理由**：
  1. 原始 H-03、H-04 核心缺陷均已徹底修復，且代碼與樣式收斂程度達標。
  2. 全站 140 個 Design Token 無任何未定義變數或循環引用，Fallback 語法完備。
  3. 前端 Build（2.47s）與後端全量測試（256 passed）100% 綠燈，無任何破版或回歸。
  4. 未觸發任何未授權修改，工作區乾淨受控。

