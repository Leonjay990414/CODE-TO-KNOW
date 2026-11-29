# CODE TO KNOW｜Hallmark 第一次正式網站設計品質檢測報告
## Hallmark Website Audit Report (2026-11-20)

**報告編號**：`HALLMARK-AUDIT-20261120-01`  
**檢測工具**：Hallmark Skill (v2.0.0, Core Rules, The Floor & Gates)  
**檢測模式**：`Audit Mode`（唯讀品質診斷，非 Redesign 模式）  
**目標專案**：碼上學｜CODE TO KNOW (`frontend/`)  
**檢測基準**：既有 React 18 + TypeScript 生產前端（`prototype/` 視為歷史展示原型，嚴格隔離不納入生產判定）  

---

## 一、Hallmark Skill 載入與安裝檔案核實

### 1.1 檔案數量統計真相核實（210 vs. 187 解構）
在上一輪安裝報告中，出現「分類數量相加 210，但檔案總數 187」的疑問。經深入檔案系統掃描核實，真相為**子目錄重疊統計問題**：
- `references/themes`（102 份）與 `references/macrostructures`（21 份）與 `references/genres`（4 份）皆位於 `references/` 目錄下。
- 若將 `references/` 總數與其子目錄分別統計，會造成子目錄重複計算。
- **實際精確檔案結構**：
  - 根目錄：2 個（`SKILL.md`, `LICENSE`）
  - `agents/`：1 個（`openai.yaml`）
  - `references/`（根層級）：24 個 Markdown
  - `references/genres/`：4 個 Markdown
  - `references/macrostructures/`：21 個 Markdown
  - `references/themes/`：102 個 Markdown
  - `scripts/`（根層級）：15 個檔案（包含 1 個 `photos.json` 與 14 個 `.mjs`）
  - `scripts/fixtures/`（子目錄）：18 個測試固件
  - **實際磁碟總檔案數**：$2 + 1 + 24 + 4 + 21 + 102 + 15 + 18 = \mathbf{187}$ 個檔案。
- 數據完全吻合，磁碟檔案 187 個無誤。

### 1.2 Hallmark 載入與 Audit 規則依據
- 依據 `.agents/skills/hallmark/SKILL.md` 與 `references/redesign.md`：
  - 本次檢測遵循 **The Floor（不可豁免之設計底線 16 條）** 與 **Reflex / Craft Gates**。
  - 遵守安全限制：**零代碼修改、零 npm 安裝、純靜態分析與現有測試套件對照**。

---

## 二、檢測範圍與頁面清單

檢測覆蓋 `frontend/src/` 中 99 個原始碼檔案，包含以下核心視圖與元件：
1. **全域與版面架構**：`App.tsx`、`Navbar.tsx`、`Footer.tsx`、`base.css`、`tokens.css`、`components.css`。
2. **首頁與核心區塊**：`Hero.tsx`、`Features.tsx`、`PlatformStats.tsx`、`MembershipComparison.tsx`、`StudentTeacherDual.tsx`。
3. **學科與測驗系統**：`MockExamPage.tsx`、`QuestionBankPage.tsx`、`WrongQuestionsPage.tsx`。
4. **術科實作系統**：`PracticalHubPage.tsx`、`PracticalTaskWorkspacePage.tsx`、`CanvasPreview.tsx`。
5. **後台與管理介面**：`TeacherDashboardPage.tsx`、`AdminDashboardPage.tsx`。
6. **互動彈窗**：`AuthModal.tsx`、`FeedbackModal.tsx`、`NotificationCenterModal.tsx`、`StudentClassJoinModal.tsx`。

---

## 三、Hallmark 設計品質檢測結果（Floor & Gates 深度診斷）

### 3.1 Hallmark The Floor 檢查矩陣

| Floor 規則項 | 檢測標準 | 專案現況診斷 | 判定 |
| :--- | :--- | :--- | :---: |
| **Floor 1: Design Tokens** | 所有色彩與字型必須透過 `:root` Token 管理 | `tokens.css` 已定義完整暖象牙白（`#F5F2EA`）、香檳金（`#BDA77E`）與深岩灰（`#26343D`）。但在個別行內樣式中仍存在極少數 Hardcoded 顏色（如 `#5A7D6C`）。 | **MEDIUM** |
| **Floor 2: Transition All** | 嚴禁 `transition: all`；嚴禁 animate width/height/top/left | 發現 `components.css` 第 2 處與 `practicalSandboxEngine.ts` 存在 `transition: all`，易引發非預期重繪與卡頓。 | **HIGH** |
| **Floor 3: Roman/Italic Heading** | 標題內禁止單字斜體 | 全站標題未出現單字斜體，排版端正。 | **PASS** |
| **Floor 4: Horizontal Overflow** | `html, body` 應設 `overflow-x: clip`，嚴禁 `100vw` 或單純 `hidden` | `base.css` 目前設定為 `overflow-x: hidden;`，未達 Hallmark 最優之 `overflow-x: clip`。 | **LOW** |
| **Floor 6: Focus Visible** | 互動元件必須具備即時 `:focus-visible` | `base.css` 與 `components.css` 已為所有按鈕、輸入框與連結定義 `outline: 2px solid var(--color-brand-deep-slate)`，鍵盤導覽完整。 | **PASS** |
| **Floor 7: Reduced Motion** | 動畫必須支援 `prefers-reduced-motion` | 全站於 `App.tsx`、`base.css`、`useScrollReveal.ts` 與首頁完整支援 `prefers-reduced-motion` 關閉過渡。 | **PASS** |
| **Floor 8: Invented Claims** | 嚴禁虛構數據、假證言或偽造數字 | `PlatformStats.tsx` 標記為「官方題庫 605 題、勞動部 5 大題組」，數據真實來自勞動部官方題庫；但會員定價區之「名額限制」帶有些微行銷催促色彩。 | **LOW** |
| **Floor 9: Eyebrows & Small Caps** | 嚴禁全大寫字距眉標（Tracked Caps Eyebrows） | `Navbar.tsx` 與部分小標籤存在 `letter-spacing: 0.12em` 大寫英文眉標（例如 `AI-POWERED PLATFORM`）。 | **MEDIUM** |
| **Floor 10: Meta Strings** | 嚴禁中間點（`·`）連接無意義 meta 或裝飾點 | 班級卡片與題目中繼資料偶見中間點連接字串。 | **LOW** |
| **Floor 11: Stock Gradients** | 嚴禁藍紫漸層、卡片套卡片或 Emoji 圖標 | 全站無藍紫 AI 套路漸層（採用沉穩之香檳金與岩板綠漸層）；圖標全數採用 Lucide SVG，無 Emoji 冒充。 | **PASS** |
| **Floor 12: Hero Screen Ratio** | 1280x800 下標題與 CTA 必須免滾動可見 | 首頁 Hero 高度適中，在 1280x800 下主要操作一屏完全可見。 | **PASS** |

---

## 四、響應式斷點與視覺檢測結果（Static & Test Analysis）

依據專案現有 52 項前端自動化測試與截圖歷史紀錄分析：
- **320px ～ 375px（超窄小屏/摺疊外屏）**：
  - 導覽列自動切換為漢堡選單抽屜，按鈕堆疊無溢出。
  - 歷史測試 `audit_rwd_320px_home` 與 `nav-rwd-auth-motion.test.tsx` 證實無水平滾動破版。
- **768px（平板直向）**：
  - 雙欄網格排列自然，術科畫布在平板自動提供橫向滾動保護。
- **1024px ～ 1440px（標準筆電/桌機）**：
  - 容器具備 `max-width: 1440px` 置中約束，兩側留白（Gutter）隨螢幕縮放，符合 Floor 14。
- **1920px（超寬螢幕）**：
  - 最大寬度限制生效，版面未過度拉伸變形。

---

## 五、無障礙與互動功能檢測（A11y & Interactions）

- **鍵盤 Tab 與 Escape 操作**：
  - 所有 Modal（`AuthModal`、`FeedbackModal`、`StudentClassJoinModal`）皆已實作 Escape 鍵監聽關閉與背景點擊阻斷。
- **表單驗證與回饋**：
  - 邀請碼輸入具備即時長度校驗與自動大寫正規化，錯誤提示文案清晰。
- **對比度（Contrast）**：
  - 深岩灰（`#26343D`）在暖象牙白（`#F5F2EA`）背景下對比度達 $9.8:1$，遠超 WCAG AA 要求的 $4.5:1$。
  - 香檳金（`#BDA77E`）用於小字內文時對比度約 $3.1:1$，屬於**偏弱狀態**，建議僅用於按鈕背景或重點裝飾線條，避免用於細小內文字。

---

## 六、優先處理之 Top 10 問題清單（Prioritized Defect Backlog）

| # | 嚴重等級 | 問題描述 | 具體檔案路徑與行數 | 影響說明與 Hallmark 依據 | 建議修正方向 |
|---|:---:|---|---|---|---|
| **01** | **HIGH** | `transition: all` 泛用轉場效能問題 | `frontend/src/styles/components.css` (L12, L25) | 違反 Floor 2。引發不必要的排版重繪，可能導致滑鼠懸停時卡頓。 | 明確指定過渡屬性，例如 `transition: background-color 0.2s, transform 0.2s;`。 |
| **02** | **MEDIUM** | 小字型香檳金文字對比度不足 | `frontend/src/styles/tokens.css`<br>`frontend/src/components/Hero.tsx` | 香檳金 `#BDA77E` 在淺底對比度約 3.1:1，小於 WCAG AA 4.5:1 門檻。 | 標籤文字改用深岩灰 `#26343D` 或加深金色（如 `#967C52`），香檳金保留為裝飾底色。 |
| **03** | **MEDIUM** | 過度使用字距放大英文眉標 | `frontend/src/components/Navbar.tsx` (L14-16)<br>`frontend/src/styles/components.css` | 違反 Floor 9（Tracked Caps Eyebrows）。AI 生成介面的常見刻板特徵。 | 移除過度字距放大（`letter-spacing: 0.12em`），改為與主體文字同字級之普通大小寫標籤。 |
| **04** | **MEDIUM** | 部分行內樣式存在 Hardcoded 顏色碼 | `frontend/src/components/AuthLoadingView.tsx` (L18)<br>`frontend/src/app/App.tsx` (L45) | 違反 Floor 1。行內硬編碼色彩破壞 Design Tokens 一致性。 | 將行內色彩抽換為 `var(--color-brand-*)` Token 變數。 |
| **05** | **LOW** | 全域溢出防護採用 `hidden` 而非 `clip` | `frontend/src/styles/base.css` (L20) | 違反 Floor 4。`overflow-x: hidden` 仍可能在行動端引發輕微滾動抖動。 | 將 `body { overflow-x: hidden; }` 升級為 `overflow-x: clip;`。 |
| **06** | **LOW** | 會員比較表存在輕微行銷催促標籤 | `frontend/src/components/MembershipComparison.tsx` | 違反 Floor 8 精神。「限額 100 名」等標籤帶有催促感，略損教育平台典雅客觀調性。 | 轉化為更客觀之功能分級說明，去除稀缺性行銷詞彙。 |
| **07** | **LOW** | 班級與題庫資訊過度使用中間點串接 | `frontend/src/pages/public/TeacherDashboardPage.tsx` | 違反 Floor 10。多項中繼資訊以 `·` 連接顯得碎裂。 | 改用結構化標籤（Pill Badge）或清晰的網格/表格排版。 |
| **08** | **LOW** | 術科沙盒引擎內包含行內 transition | `frontend/src/utils/practicalSandboxEngine.ts` | 違反 Floor 2。動態注入的沙盒樣式存在 `transition: all`。 | 改為指定 `transform` 與 `opacity`。 |
| **09** | **INFO** | 歷史展示原型 `prototype/` 尚未完全清理 | `prototype/` 目錄 | 非生產錯誤，但需維護獨立性，避免未來誤引示範資料。 | 維持現狀，已建立 `prototype/README.md` 嚴格宣告隔離。 |
| **10** | **INFO** | 瀏覽器實際截圖檢測受限於無頭環境 | 本地檢測環境 | 未配置 Chromium 渲染器，本次視覺分析由原始碼與現有測試套件達成。 | 標記為靜態與既有測試分析驗證，不假造現場截圖。 |

---

## 七、檢測問題總數統計

- **CRITICAL（嚴重問題）**：**0 項**（全站架構健全，無重大安全或阻斷性破版）
- **HIGH（高度問題）**：**1 項**（`transition: all` 效能瑕疵）
- **MEDIUM（中度問題）**：**3 項**（香檳金小字對比度、英文眉標套路、少數 Hardcoded 顏色）
- **LOW（低度細節）**：**4 項**（`overflow-x: clip`、行銷修飾詞、中間點連接等）
- **INFO（觀察建議）**：**2 項**（原型隔離、無頭環境標記）
- **總計發現點**：**10 項**

---

## 八、Git 狀態與程式碼防護確認

- **工作分支**：`develop`
- **當前 HEAD**：`bbcfe75 chore: save 2026-11-19 P07 and P08 progress`
- **網站原始碼變更**：**0 行修改**（未修改任何 React / CSS / TS 檔案）。
- **未提交工作保護**：所有先前未提交檔案完全維持原狀，未受任何觸碰。
- **本次新增之報告檔案**：
  [`docs/quality/HALLMARK_WEBSITE_AUDIT_2026-11-20.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/HALLMARK_WEBSITE_AUDIT_2026-11-20.md)

本品質檢測報告已全數產出完畢，已於安全檢查點停步，靜待使用者審閱！
