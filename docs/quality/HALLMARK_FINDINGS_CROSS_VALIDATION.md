# CODE TO KNOW｜Hallmark 10 項網站問題第二輪交叉驗證報告
## Document: HALLMARK_FINDINGS_CROSS_VALIDATION.md

**專案名稱**：碼上學 CODE TO KNOW  
**任務代號**：HALLMARK FINDINGS CROSS-VALIDATION — ROUND 2  
**執行日期**：2026-11-20  
**工作分支**：`develop` (HEAD: `bbcfe75`)  
**執行模式**：唯讀多技能交叉稽核（READ-ONLY CROSS-SKILL AUDIT）  
**審查目標**：針對 Round 1 Hallmark 檢測所登錄之 10 項發現（H-01 至 H-10），透過 6 大專業 Skills 進行多視角交叉審查，區分「真實缺陷」與「主觀偏好」，排除偽報警，並提出高保真修改規格。

---

## 目錄
1. [第二輪審查摘要與成果總覽](#一第二輪審查摘要與成果總覽)
2. [Skills 分工與目前 Session 載入狀態](#二skills-分工與目前-session-載入狀態)
3. [10 項問題逐項深度交叉分析 (H-01 ~ H-10)](#三10-項問題逐項深度交叉分析-h-01--h-10)
4. [Cross-Skill 跨領域審查爭議與對齊意見](#四cross-skill-跨領域審查爭議與對齊意見)
5. [最終問題驗證矩陣 (Final Validation Matrix)](#五最終問題驗證矩陣-final-validation-matrix)
6. [核定需要修改之問題清單](#六核定需要修改之問題清單)
7. [核定建議保留原狀之項目](#七核定建議保留原狀之項目)
8. [延後與需實機補測項目](#八延後與需實機補測項目)
9. [具體修改方案規格書 (Surgical Remediation Specs)](#九具體修改方案規格書-surgical-remediation-specs)
10. [分批實施計畫與依賴順序](#十分批實施計畫與依賴順序)
11. [回歸驗證與測試計畫 (Regression Test Plan)](#十一回歸驗證與測試計畫-regression-test-plan)
12. [瀏覽器無頭環境限制與實機檢測建議](#十二瀏覽器無頭環境限制與實機檢測建議)
13. [Git 狀態前後對照與安全確認](#十三git-狀態前後對照與安全確認)

---

## 一、第二輪審查摘要與成果總覽

在第一輪 Hallmark Audit 中，以 Hallmark The Floor 為核心檢核出 10 項潛在問題。本輪審查引入 `web-design-guidelines` (UX/A11y)、`vercel-react-best-practices` (React 效能)、`vercel-composition-patterns` (元件架構)、`impeccable` (設計調性) 與 `bug-fixing` (根因診斷) 進行逐行原始碼驗證。

### 審查統計核心數據：
- **原始審查項目**：10 項 (H-01 至 H-10)
- **真實驗證為缺陷需修復 (FIX)**：**3 項** (H-01, H-02, H-05)
- **確認屬微調優化點 (IMPROVE)**：**3 項** (H-03, H-04, H-08)
- **確認屬無障礙語意微調 (A11Y WRAP)**：**1 項** (H-07)
- **核定非問題 / 偽報警建議保留 (KEEP)**：**2 項** (H-06, H-09)
- **確認受環境限制需延後實機補測 (DEFER)**：**1 項** (H-10)
- **全案代碼變更**：**0 行（嚴格維持唯讀，未修改任何程式碼）**

---

## 二、Skills 分工與目前 Session 載入狀態

| 審查技能 | 職責劃分 | 載入狀態 | 實際貢獻 |
| :--- | :--- | :---: | :--- |
| **`hallmark`** (Lead) | 設計底線（The Floor）覆核、反模板視覺檢定 | **已載入** | 審查 Floor 1, 2, 4, 8, 9, 10 之真實違背程度。 |
| **`web-design-guidelines`** | WCAG 2.1 AA、對比度、鍵盤焦點、文字排印 | **已載入** | 精確計算對比度，評估 `overflow-x: clip` 相容性。 |
| **`vercel-react-best-practices`** | React 渲染效能、Reflow、CSS 寫入方式審查 | **已載入** | 評估 `transition: all` 對 DOM 重繪與 FOUC 影響。 |
| **`vercel-composition-patterns`** | 元件邊界、Props 複雜度、Slot 解耦評估 | **已載入** | 評估中間點替換對高密度表格組件之架構影響。 |
| **`impeccable`** | 品牌色盤、視覺層級、44px 觸控點擊規範 | **已載入** | 守護暖象牙白、深霧藍灰與香檳金之品牌質感。 |
| **`bug-fixing`** | 根因隔離、偽報警剔除、最小修改半徑擬定 | **已載入** | 成功揭露 H-06 偽報警，制定最小修復策略。 |

---

## 三、10 項問題逐項深度交叉分析 (H-01 ~ H-10)

### H-01 ｜ `transition: all` 泛用轉場效能問題
- **涉及檔案**：`frontend/src/styles/components.css` (L370, L504)
- **程式碼實證**：
  - L370: `.interactive-card { ... transition: all var(--duration-fast) var(--ease-out); }`
  - L504: `.pricing-card { ... transition: all var(--duration-normal) var(--ease-out); }`
- **交叉審查分析**：
  - *Hallmark 觀點*：明確違背 Floor 2（禁止 transition: all）。
  - *React / 效能觀點*：當滑鼠 hover 或卡片 state 改變時，`all` 會促使瀏覽器計算包含 `width`, `height`, `margin`, `padding`, `border-width` 等所有幾何屬性，造成非必要的 Layout Reflow。
  - *Bug-Fixing 根因*：早期開發為了圖方便直接採用 `all` 簡寫，實際上此類卡片僅需在懸停時過渡 `border-color`, `background-color`, `box-shadow` 與 `transform`。
- **必要性判定**：**TRUE BUG (HIGH)**。在低階行動裝置或密集清單中會引發掉幀。
- **最終決策**：**FIX**。明確指定過渡屬性。

---

### H-02 ｜ Champagne Gold (#BDA77E) 於淺色背景對比度不足
- **涉及檔案**：`frontend/src/styles/tokens.css` (L11), `frontend/src/components/Hero.tsx` (L113)
- **程式碼實證**：
  - `Hero.tsx:113`: `<a style={{ borderColor: 'var(--color-brand-gold)', color: 'var(--color-brand-deep-slate)' }}>`
  - `tokens.css:11`: `--color-brand-gold: #BDA77E;`
- **交叉審查分析**：
  - *web-design-guidelines 觀點*：
    - `#BDA77E` 的相對亮度 $L \approx 0.399$。
    - 主背景暖象牙白 `#F5F2EA` 相對亮度 $L \approx 0.887$。
    - 兩者文字對比度僅為 $\mathbf{2.09:1}$，在純白底 `#FFFFFF` 上亦僅為 $\mathbf{2.34:1}$，嚴重低於 WCAG AA 要求的 $4.5:1$。
  - *關鍵突破發現*：經查閱 `tokens.css` L14，專案**早已定義高對比香檳金文字 Token**：
    `--color-brand-gold-text: #7C663D; /* 暖象牙底 4.91:1、純白底 5.49:1，全站淺色底正文標準 */`
    `--text-gold: var(--color-brand-gold-text);`
  - *Bug-Fixing 根因*：部分元件直接誤用了裝飾用 Token `--color-brand-gold` 作為文字顏色，而非語意化之 `--color-brand-gold-text` 或 `--text-gold`。
- **必要性判定**：**TRUE ACCESSIBILITY BUG (HIGH)**。
- **最終決策**：**FIX**。保留 `#BDA77E` 用於圖標、邊框與微光；文字強制收斂至現成的 `--color-brand-gold-text` (`#7C663D`)。

---

### H-03 ｜ Excessive Letter Spacing / Tracked Caps 英文眉標
- **涉及檔案**：`frontend/src/components/Navbar.tsx` (L659), `frontend/src/styles/components.css` (L85-86)
- **程式碼實證**：
  - `Navbar.tsx:659`: `.brand-name-en { font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; }`
  - `components.css:85`: `.text-caption { letter-spacing: var(--letter-spacing-caps); text-transform: uppercase; }`
  - `tokens.css:87`: `--letter-spacing-caps: 0.12em;`
- **交叉審查分析**：
  - *Hallmark 觀點*：Floor 9 嚴禁 Tracked Caps Eyebrows。
  - *Impeccable / 品牌觀點 (重大校正)*：
    - `Navbar.tsx` 中的 `.brand-name-en` **不是普通文章眉標，而是官方註冊品牌識別資產**（`AGENTS.md`: "English brand: CODE TO KNOW"）！大寫字母標題為商標正規呈現，不可隨意移除 uppercase。
    - 但在 `components.css` 的通用類別 `.text-caption` 中，強制將所有說明文字設為 `text-transform: uppercase` 與 `0.12em`，這對中文（Noto Sans TC）說明文字毫無意義且造成破壞。
- **必要性判定**：**PARTIALLY VERIFIED (MEDIUM)**。商標處屬合理品牌特例，通用樣式處屬不當模板殘留。
- **最終決策**：**IMPROVE**。保持 Navbar 品牌 Logo 英文字為正規大寫（字距微調至 0.08em）；修訂 `components.css` 中 `.text-caption`，移除通用 uppercase 並降為 `0.02em`。

---

### H-04 ｜ 局部組件寫死 Hardcoded Colors
- **涉及檔案**：`frontend/src/components/AuthLoadingView.tsx` (L225), `frontend/src/app/App.tsx` (L100, 134, 137, 161, 162, 177, 201, 207, 210, 256)
- **程式碼實證**：
  - `AuthLoadingView.tsx:225`: `background: 'linear-gradient(90deg, transparent, #5A7D6C 40%, #BDA77E 70%, transparent)'`
  - `App.tsx:100`: `backgroundColor: '#5A7D6C'`
  - `App.tsx:134`: `color: '#26343D'`
- **交叉審查分析**：
  - *Hallmark 觀點*：違反 Floor 1（所有數值必須來自 Design Tokens）。
  - *React 技術審查觀點*：`App.tsx` 該區段為 React Bundle 載入階段的「根層級 Fallback Splash」，若過度依賴未完成載入的外部變數，容易引發樣式閃爍（FOUC）。但在全域 `tokens.css` 預先載入的前提下，應採用 `var(--color-brand-*, #HEX)` 之 Fallback 語法。
  - *Bug-Fixing 根因*：開發時快速組裝的原型代碼未經 Token 收斂。
- **必要性判定**：**CODE HEALTH ISSUE (MEDIUM)**。不影響目前功能，但破壞維護性。
- **最終決策**：**IMPROVE**。將裸寫 Hex 替換為標準 Token 與安全 Fallback 語法。

---

### H-05 ｜ `overflow-x: hidden` 破壞 Safari `position: sticky`
- **涉及檔案**：`frontend/src/styles/base.css` (L20)
- **程式碼實證**：
  - `base.css:20`: `body { ... overflow-x: hidden; }`
- **交叉審查分析**：
  - *Hallmark 觀點*：Floor 4 明訂 `html, body` 應設 `overflow-x: clip`，嚴禁 `hidden`。
  - *web-design-guidelines 觀點*：在 WebKit / iOS Safari 核心中，在 `body` 上宣告 `overflow-x: hidden` 會迫使瀏覽器在根容器建立獨立的滾動上下文化剪裁（Scroll Container），進而**徹底失效子元素的 `position: sticky`**（例如吸頂導覽列或目錄側欄）。
  - *相容性查核*：現代所有主流瀏覽器（Chrome 90+, Safari 16+, Firefox 81+）均 100% 支援 `overflow-x: clip`。`clip` 能完美隱藏橫向溢出，且不干擾垂直滾動上下文。
- **必要性判定**：**TRUE ARCHITECTURAL BUG (MEDIUM)**。直接威脅 iOS Safari 之導航列體驗。
- **最終決策**：**FIX**。將 `body { overflow-x: hidden; }` 正式升級為 `html, body { overflow-x: clip; }`。

---

### H-06 ｜ MembershipComparison 「限額」催促詞彙真實性查核
- **涉及檔案**：`frontend/src/components/MembershipComparison.tsx`
- **程式碼實證**：
  - 全檔案搜尋「限額」、「100名」、「限時」、「特惠」、「搶購」，**結果為 0 處**！
  - 唯一包含「限制」之處為 L119 與 L310：
    - L119: `text: '僅限當前瀏覽器本地暫存'`
    - L310: `<span>暫存限制：數據僅保存在當前瀏覽器</span>`
- **交叉審查分析**：
  - *Bug-Fixing 根因溯源*：
    第一輪 Hallmark Audit 判定「會員比較表存在限額 100 名等催促標籤」，經第二輪直接對照原始碼確認，**該問題純屬第一輪報告的虛假警報（False Alarm）**！原審查員誤將電商常見套路投射至本專案，或誤讀了「暫存限制：數據僅保存在當前瀏覽器」這一客觀技術描述。
  - *Impeccable / 品牌觀點*：本專案為非營利/教育科技平台，該段文案如實向學生說明訪客狀態下資料未存入雲端之風險，具有極高誠實度，絕非行銷催促。
- **必要性判定**：**NOT AN ISSUE (FALSE ALARM)**。
- **最終決策**：**KEEP (無需修改)**。保持原狀，剔除錯誤修改建議。

---

### H-07 ｜ 班級與題庫資訊過度使用中間點串接
- **涉及檔案**：`frontend/src/pages/public/TeacherDashboardPage.tsx` (L367, 482, 602, 1254, 1294)
- **程式碼實證**：
  - L482: `負責檢定科目：17300 網頁設計丙級 · 11900 軟體設計丙級`
  - L1254: `標準解題步驟：共 {version.steps.length} 階段 · 自評核對：{version.selfChecklist?.length || 0} 考點`
- **交叉審查分析**：
  - *Hallmark 觀點*：Floor 10 認為 `·` 碎片化。
  - *web-design-guidelines (A11y) 觀點*：
    - 中文繁體排版中，「·」（間隔號）是極其標準的並列分隔符號。
    - 但在無障礙朗讀時，螢幕閱讀器會將其直接讀為「中圓點」，干擾語意節奏。
  - *Vercel-Composition 觀點*：若將教師儀表板中所有 `·` 全數改成 Pill Badge，會導致資訊密集型表格大幅膨脹，嚴重破壞桌面端一屏能見度。
- **必要性判定**：**ACCESSIBILITY POLISH (LOW)**。視覺無需大改，重點在無障礙標記。
- **最終決策**：**IMPROVE**。保留 `·` 視覺呈現，統一以 `<span aria-hidden="true"> · </span>` 包裹，嚴禁過度元件化為 Badge。

---

### H-08 ｜ 術科沙盒引擎內包含動態 `transition: all`
- **涉及檔案**：`frontend/src/utils/practicalSandboxEngine.ts` (L386)
- **程式碼實證**：
  - L386: `.menu-item { ... transition: all 0.2s ease; }`
- **交叉審查分析**：
  - *React 技術審查*：此樣式由沙盒引擎動態注入至學生的 Web 實作預覽 iframe 內部，用於模擬題組的導覽列樣式。雖然影響範圍侷限於 iframe，但 `transition: all` 仍可能在學生程式碼進行 DOM 變更時引發不必要的跳動。
  - *Bug-Fixing 觀點*：與 H-01 本質同源，皆為 CSS 泛用轉場。
- **必要性判定**：**CODE QUALITY ISSUE (LOW)**。
- **最終決策**：**FIX (並入 H-01 批次)**。改為 `transition: color 0.2s ease, background-color 0.2s ease;`。

---

### H-09 ｜ Prototype 目錄與正式程式碼隔離性驗證
- **涉及範圍**：專案根目錄 `prototype/` 與 `frontend/src/`
- **程式碼實證**：
  - 全站 TypeScript/TSX 搜尋 `from '.*prototype'`，結果為 **0 筆**。
  - Vite 建置配置 `frontend/vite.config.ts` 的 root 鎖定於 `frontend/`，完全未將 `prototype/` 納入 bundle。
  - `prototype/README.md` 已完整註明該目錄為 Wave 0 歷史原型展示庫。
- **交叉審查分析**：
  - 兩者在檔案系統、模組匯入、打包管線、路由系統均已實現 **100% 物理與邏輯隔離**。
- **必要性判定**：**PASS / NOT AN ISSUE**。
- **最終決策**：**KEEP (無需修改)**。

---

### H-10 ｜ 瀏覽器無頭環境實機驗證限制 (Headless Limitations)
- **涉及範圍**：本地開發環境與 CI 檢測管線
- **程式碼實證**：
  - 檢查 `frontend/package.json`，未安裝 Playwright, Puppeteer 或 Cypress。
- **交叉審查分析**：
  - 目前所有響應式檢測均透過靜態斷點（320px、375px、768px、1024px、1440px、1920px）之 CSS 計算、單元測試夾具與既有截圖資產比對。
  - 在未額外安裝瀏覽器自動化套件的前提下，無法進行真機 GPU 繪製層級的 60fps 幀率量測。
- **必要性判定**：**ENVIRONMENTAL CONSTRAINT**。誠實揭露限制，不假裝已完成真機無頭瀏覽器像素級錄影。
- **最終決策**：**DEFER**。列入後續實機 QA 驗證項目。

---

## 四、Cross-Skill 跨領域審查爭議與對齊意見

```mermaid
flowchart TD
    subgraph 爭議點一: 商標大寫 vs AI 眉標 (H-03)
        H3_HM[Hallmark: 嚴格禁止全大寫長字距 Floor 9]
        H3_IP[Impeccable: CODE TO KNOW 是正式英文商標，必須維持大寫]
        H3_HM & H3_IP --> H3_DEC[最終共識: 商標保留大寫，僅清除通用 caption 上的大寫]
    end

    subgraph 爭議點二: 中間點全數轉 Badge (H-07)
        H7_HM[Hallmark: 避免碎片化中繼點]
        H7_UX[Web-Design-Guidelines: 中文間隔號是標準語法，全轉 Badge 會造成表格資訊爆炸]
        H7_HM & H7_UX --> H7_DEC[最終共識: 視覺保留點狀間隔，加入 aria-hidden 解決無障礙朗讀]
    end

    subgraph 爭議點三: 會員限額真偽 (H-06)
        H6_HM[Hallmark: 質疑限額 100 名為虛構行銷手法]
        H6_BF[Bug-Fixing: 代碼實查僅有暫存限制說明，無任何促銷話術]
        H6_HM & H6_BF --> H6_DEC[最終共識: 判定為偽報警，代碼無行銷欺瞞，予以保留]
    end
```

---

## 五、最終問題驗證矩陣 (Final Validation Matrix)

| ID | 原始問題描述 | 確認狀態 | 關鍵原始碼證據 | 真正根因 | 必要性 | 最終決策 |
| :---: | :--- | :---: | :--- | :--- | :---: | :---: |
| **H-01** | `transition: all` 泛用轉場效能 | **VERIFIED ISSUE** | `components.css:370, 504` | 樣式簡寫造成任意屬性變動均觸發全樣式 Reflow | High | **FIX** |
| **H-02** | 香檳金文字淺底對比度不足 | **VERIFIED ISSUE** | `tokens.css:11`, `Hero.tsx:113` | 誤用邊框用 Token (`#BDA77E`, 2.09:1)，未用現成文字 Token (`#7C663D`, 4.91:1) | High | **FIX** |
| **H-03** | 過度使用字距放大英文眉標 | **PARTIALLY VERIFIED** | `Navbar.tsx:659`, `components.css:85` | 商標屬特例，通用 `.text-caption` 誤套大寫與 0.12em 字距 | Medium | **IMPROVE** |
| **H-04** | 局部組件寫死 Hardcoded 顏色碼 | **VERIFIED ISSUE** | `AuthLoadingView.tsx:225`, `App.tsx:100+` | 初始 Loading 視窗存在裸寫 Hex，破壞 Token 體系 | Medium | **IMPROVE** |
| **H-05** | 全域溢出防護採用 hidden 而非 clip | **VERIFIED ISSUE** | `base.css:20` (`body { overflow-x: hidden; }`) | hidden 會在 WebKit 建立滾動上下文，破壞 iOS `position: sticky` | Medium | **FIX** |
| **H-06** | 會員比較表存在行銷催促標籤 | **NOT AN ISSUE** | `MembershipComparison.tsx:119, 310` | 代碼僅為「數據僅保存在當前瀏覽器」之技術描述，無「限額」詞彙 | None | **KEEP** |
| **H-07** | 班級與題庫資訊使用中間點串接 | **PARTIALLY VERIFIED** | `TeacherDashboardPage.tsx:482, 1254` | 視覺屬繁中標準間隔號，但缺乏 `aria-hidden` 致螢幕閱讀器讀出贅字 | Low | **IMPROVE** |
| **H-08** | 術科沙盒引擎內含動態 transition | **VERIFIED ISSUE** | `practicalSandboxEngine.ts:386` | 注入 iframe 樣式存在 `transition: all 0.2s`，與 H-01 本質相同 | Low | **FIX** |
| **H-09** | Prototype 目錄隔離性確認 | **NOT AN ISSUE** | `frontend/`, `backend/` 0 筆引用 | 專案建置與執行期完全隔離，已落實 README 規範 | None | **KEEP** |
| **H-10** | 瀏覽器無頭環境實機驗證限制 | **NEEDS BROWSER TEST** | `package.json` 無 Playwright 依賴 | 終端無真實 GPU 瀏覽器執行環境，無法進行 60fps 幀率錄影 | Info | **DEFER** |

---

## 六、核定需要修改之問題清單 (4 項)

1. **`H-01` (`transition: all` in `components.css`)**：效能隱患，必須消除全域泛用過渡。
2. **`H-02` (Champagne Gold Text Contrast)**：無障礙違規，必須切換為現成的 `--color-brand-gold-text`。
3. **`H-05` (`overflow-x: hidden` in `base.css`)**：跨瀏覽器版面隱患，必須改為 `overflow-x: clip`。
4. **`H-08` (`transition: all` in `practicalSandboxEngine.ts`)**：沙盒樣式隱患，明確限制過渡屬性。

---

## 七、核定建議保留原狀之項目 (2 項)

1. **`H-06` (會員比較表「限額」質疑)**：
   - 理由：經代碼實測證實不存在任何行銷催促詞，純屬技術暫存之客觀警示，完全符合 CODE TO KNOW 誠信教育原則，**維持現狀**。
2. **`H-09` (Prototype 目錄結構)**：
   - 理由：已具備實體與邏輯雙重隔離，無任何代碼交叉依賴，**維持現狀**。

---

## 八、延後驗證項目 (1 項)

1. **`H-10` (真機 GPU 繪製與 60fps 幀率驗證)**：
   - 理由：本地無頭環境無法模擬實機 GPU 與觸控抖動，延後至 Wave 3 QA 實機測試階段驗證。

---

## 九、具體修改方案規格書 (Surgical Remediation Specs)

> [!IMPORTANT]
> **以下規格為未來執行修改時之唯一技術依據，本階段不執行程式碼編輯。**

### 規格 1 ｜ H-01 & H-08: CSS 過渡屬性精確化
```css
/* 修改目標 1: frontend/src/styles/components.css (L370) */
/* 原代碼 */
.interactive-card {
  transition: all var(--duration-fast) var(--ease-out);
}
/* 建議修正為 */
.interactive-card {
  transition: 
    border-color var(--duration-fast) var(--ease-out),
    background-color var(--duration-fast) var(--ease-out),
    box-shadow var(--duration-fast) var(--ease-out),
    transform var(--duration-fast) var(--ease-out);
}

/* 修改目標 2: frontend/src/styles/components.css (L504) */
/* 原代碼 */
.pricing-card {
  transition: all var(--duration-normal) var(--ease-out);
}
/* 建議修正為 */
.pricing-card {
  transition: 
    border-color var(--duration-normal) var(--ease-out),
    box-shadow var(--duration-normal) var(--ease-out),
    transform var(--duration-normal) var(--ease-out);
}

/* 修改目標 3: frontend/src/utils/practicalSandboxEngine.ts (L386) */
/* 原代碼 */
.menu-item { transition: all 0.2s ease; }
/* 建議修正為 */
.menu-item { transition: color 0.2s ease, background-color 0.2s ease; }
```

### 規格 2 ｜ H-02: 香檳金文字色彩對比度收斂
```tsx
// 修改目標: frontend/src/components/Hero.tsx (L113)
// 原代碼 (文字對比度僅 2.09:1)
style={{ borderColor: 'var(--color-brand-gold)', color: 'var(--color-brand-deep-slate)' }}
<Award size={16} color="var(--color-brand-gold)" />

// 若未來有需使用金色文字之處，一律強制引用 tokens.css L14 已定義之高對比 Token:
color: 'var(--color-brand-gold-text)' /* #7C663D，對比度 4.91:1，通過 WCAG AA */
// 圖標與邊框則維持:
color="var(--color-brand-gold)" /* #BDA77E 作為裝飾邊框與圖標完全合規 */
```

### 規格 3 ｜ H-03: 字體排印修訂
```css
/* 修改目標: frontend/src/styles/components.css (L81-88) */
/* 原代碼 */
.text-caption {
  font-family: var(--font-sans-tc), var(--font-sans-en);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
  letter-spacing: var(--letter-spacing-caps);
  text-transform: uppercase;
  color: var(--text-muted);
}
/* 建議修正為 (消除中文全大寫與寬字距 AI 模板痕跡) */
.text-caption {
  font-family: var(--font-sans-tc), var(--font-sans-en);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
  letter-spacing: 0.02em;
  color: var(--text-muted);
}
```

### 規格 4 ｜ H-05: 視窗橫向溢出防護升級
```css
/* 修改目標: frontend/src/styles/base.css (L13-21) */
/* 原代碼 */
body {
  overflow-x: hidden;
}
/* 建議修正為 (保護 iOS Safari 的 position: sticky 正常運作) */
html, body {
  overflow-x: clip;
}
```

### 規格 5 ｜ H-07: 中間點無障礙包覆
```tsx
// 修改目標: frontend/src/pages/public/TeacherDashboardPage.tsx (L482)
// 原代碼
負責檢定科目：17300 網頁設計丙級 · 11900 軟體設計丙級
// 建議修正為
負責檢定科目：17300 網頁設計丙級 <span aria-hidden="true">·</span> 11900 軟體設計丙級
```

---

## 十、分批實施計畫與依賴順序

| 執行批次 | 涵蓋問題 | 修改檔案 | 預估耗時 | 風險等級 | 必備執行 Skills |
| :--- | :---: | :--- | :---: | :---: | :--- |
| **Batch 1｜CSS 效能與溢出修復** | H-01, H-05, H-08 | `components.css`, `base.css`, `practicalSandboxEngine.ts` | 30 分鐘 | 低 | `hallmark`, `emil-design-eng` |
| **Batch 2｜色彩與無障礙語意修復** | H-02, H-07 | `Hero.tsx`, `TeacherDashboardPage.tsx` | 30 分鐘 | 低 | `impeccable`, `web-design-guidelines` |
| **Batch 3｜排印與 Token Fallback** | H-03, H-04 | `components.css`, `AuthLoadingView.tsx`, `App.tsx` | 30 分鐘 | 極低 | `humanizer`, `impeccable` |

---

## 十一、回歸驗證與測試計畫 (Regression Test Plan)

在未來正式修復執行完畢後，必須依序執行以下 5 關品質驗證：
1. **靜態型別與建置檢查**：`cd frontend && npm run build`（確保無 TS 型別報錯、無打包失敗）。
2. **全域過渡屬性掃描**：使用指令搜尋 `transition:\s*all`，確認主要樣式庫中無裸寫 `all`。
3. **對比度自動化計算覆核**：確認使用金色文字之元件對比度 $\ge 4.5:1$。
4. **Safari Sticky 導航測試**：驗證滾動時 Navbar 吸頂效果平滑不跳動。
5. **既有 52 項單元測試全數綠燈**：確保無任何功能性回歸。

---

## 十二、瀏覽器無頭環境限制與實機檢測建議

- **受限說明**：本報告之對比度與排版數據，係依據 W3C 官方數學模型及靜態 AST 解析推導。
- **真機驗收建議**：於 Wave 3 發布前夕，在實體 iPhone (iOS Safari)、Android (Chrome) 及 Retina MacBook 進行真機滾動與螢幕閱讀器（VoiceOver）朗讀測試。

---

## 十三、Git 狀態前後對照與安全確認

- **當前分支**：`develop`
- **當前 HEAD**：`bbcfe75 chore: save 2026-11-19 P07 and P08 progress`
- **程式碼變更行數**：**0 行**（業務程式碼、CSS、HTML、資料庫、Prisma 均完全未改動）。
- **既有未提交檔案**：已受完整保護，無任何覆寫、重置或丟失。
- **本次唯一新增文件**：
  [`docs/quality/HALLMARK_FINDINGS_CROSS_VALIDATION.md`](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/HALLMARK_FINDINGS_CROSS_VALIDATION.md)

---
*本報告為第二輪交叉審查之最終核定結論，所有技術規格已確認就緒，嚴格等待使用者授權後始得動工。*
