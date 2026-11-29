# CODE TO KNOW｜Skills 協同相容性與使用策略矩陣
## Skills Compatibility, Overlap & Usage Strategy Matrix

**文件編號**：`CTK-SKILL-COMPAT-20261120`  
**核心目的**：解析全系統 Skills 之互補、重複、衝突與協同分工模式，制定精準任務執行策略  

---

## 一、高重疊領域 Skills 差異化分析與主輔分工

### 1. 前端視覺設計與審美打磨（Hallmark vs. Impeccable vs. Frontend-Design vs. Emil-Design-Eng）
| Skill 名稱 | 核心哲學與專長 | 擅長階段 | 禁忌與邊界 | 建議主輔搭配角色 |
| :--- | :--- | :--- | :--- | :--- |
| **`hallmark`** | 嚴格防範「AI 生成感」與套路版型，建立 16 條硬性設計底線（The Floor） | **整體視覺 Audit 與宏觀審查** | 不可機械式強制要求將所有既有功能推翻；不可強制重塑成熟品牌定位 | **主分析 Skill**（發掘視覺破綻與套路） |
| **`impeccable`** | 介面無障礙（A11y）、細節打磨、設計 Token 規範、色彩對比度與微動效 | **元件層級設計、A11y 強化** | 避免過度裝飾增加 DOM 負擔 | **主執行 Skill**（落實元件打磨與 A11y） |
| **`emil-design-eng`** | 按鍵按壓反饋、浮動面板起點（Popover origin）、Tooltip 出現時機、硬體加速動效 | **微互動（Micro-interactions）與按鍵回饋** | 嚴禁全域泛用 `transition: all`，必須針對具體屬性過渡 | **輔助執行 Skill**（加強觸覺與流暢度） |
| **`frontend-design`** | 獨特視覺方向、字體層級排印與現代感佈局 | **首頁與 Hero 視覺概念探索** | 必須尊重既有暖象牙白與香檳金品牌規範 | **輔助分析 Skill**（提供排印靈感） |

### 2. React 架構與效能優化（Vercel Best Practices vs. Vercel Composition Patterns）
| Skill 名稱 | 核心專長 | 最佳應用場景 | 搭配 Skill |
| :--- | :--- | :--- | :--- |
| **`vercel-react-best-practices`** | 避免不必要重繪（useCallback/useMemo）、清理計時器與事件監聽、Bundle Code-splitting | 全站元件效能排查與 Vite Build 瘦身 | 搭配 `bug-fixing` 修復 Memory Leak |
| **`vercel-composition-patterns`** | 複合元件架構（Compound Components）、Render Props、消除 Boolean Prop 地獄 | 題庫選項卡片、複雜 Modal、彈窗群組重構 | 搭配 `feature-development` 模組化組件 |

### 3. 文案與繁體中文在地化（Copywriting vs. Copy-editing vs. Humanizer）
| Skill 名稱 | 核心專長 | 工作順序與搭配 |
| :--- | :--- | :--- |
| **`copywriting`** | 提煉產品真實價值、建立清晰且具說服力的功能說明（反對空泛口號） | Step 1：撰寫或重構首頁與主要功能價值說明 |
| **`copy-editing`** | 逐字微調、剔除「它不是 X，而是 Y」等 AI 語病、確保繁體中文道地流暢 | Step 2：針對現有頁面文字進行點對點潤飾 |
| **`humanizer`** | 消除生硬機械感，增加教育科技產品之親切感與獨立思考啟發性 | Step 3：潤飾教師叮嚀、AI 教練引言與提示語 |

---

## 二、專案典型任務之「黃金 Skill 組合」（Golden Recipes）

針對 CODE TO KNOW 核心情境，制定以下標準協同團隊：

```mermaid
flowchart TD
    subgraph Recipe1["視覺與無障礙品質優化 (UI/Visual Polish)"]
        H[hallmark: 找出視覺套路與底線缺陷] --> I[impeccable: 訂定 Token 與 A11y 規格]
        I --> E[emil-design-eng: 實現流暢微互動]
        E --> W[web-design-guidelines: 執行無障礙合規驗證]
    end

    subgraph Recipe2["前端架構與效能重構 (React Performance)"]
        VP[vercel-react-best-practices: 診斷 Rerender 與效能瓶頸] --> VC[vercel-composition-patterns: 拆解龐大組件為複合元件]
        VC --> BF[bug-fixing: 保證單元測試與功能無回歸]
    end

    subgraph Recipe3["教育產品使用者旅程優化 (Learning UX)"]
        OB[onboarding: 優化首次入班與試題體驗] --> CR[customer-research: 檢驗技職學生答題心智模型]
        CR --> MP[marketing-psychology: 注入正向學習激勵反饋]
        MP --> CE[copy-editing: 潤飾繁中引導文案]
    end
```

### 組合 1｜網站視覺與 RWD 破版修復
1. **主分析 Skill**：`hallmark`（檢驗排版底線、抓出套路）
2. **主執行 Skill**：`impeccable`（調整 RWD 斷點、按鍵間距、色彩變數）
3. **輔助檢驗 Skill**：`web-design-guidelines`（確認 WCAG AA 對比度與焦點可見度）
4. **驗收方式**：320px～1920px 斷點無水平溢出、Focus 狀態無跳動。

### 2. 組合 2｜React 元件過大與效能卡頓排查
1. **主分析 Skill**：`vercel-react-best-practices`（掃描無效 Rerender 與未清理 Effect）
2. **主執行 Skill**：`vercel-composition-patterns`（將 2,000 行之儀表板依功能拆分為獨立子元件）
3. **輔助驗證 Skill**：`bug-fixing`（執行既有 44 套前端測試，保證無任何功能損壞）
4. **驗收方式**：`npm --prefix frontend run build` 成功、無記憶體洩漏警告。

### 3. 組合 3｜學生註冊與入班流程加固
1. **主設計 Skill**：`onboarding`（簡化第一步操作阻力）
2. **安全輔助 Skill**：`signup` + `accidental-data-loss-prevention`（防重複選課、防誤刪個人紀錄）
3. **文案潤飾 Skill**：`humanizer`（提供友善且清晰的錯誤提示文字）
4. **驗收方式**：8 碼邀請碼入班流程平順，錯誤提示清晰易懂。

---

## 三、衝突避免與邊界限制原則（Conflict Prevention）

1. **嚴禁風格衝突**：`hallmark` 偏向克制、冷靜、極簡；而 `ui-ux-pro-max` 包含部分豐富多彩風格。在 CODE TO KNOW 專案中，**一律以專案既有之「Warm Ivory / Champagne Gold / Slate Dark」沉穩教育品牌規範為最終收斂標準**，禁止任意引入不相容的霓虹或高飽和色彩。
2. **嚴禁破壞正式題組（P09/P10 隔離）**：任何 Skill 在進行介面或文案改善時，**絕對禁止改動 17300 網頁設計丙級五大官方題組（104301～104305）的題幹、步驟、代碼或標準答案**。
3. **嚴禁越界重構後端**：在執行前端 UI 或效能修復時，不可越界修改已通過驗收之 Session 認證、CSRF 與 RBAC 安全中間件。
