# CODE TO KNOW｜網站修復全案實施計畫
## Document 08: WEBSITE_REMEDIATION_MASTER_PLAN.md

**專案名稱**：碼上學 CODE TO KNOW  
**修復策略**：分批、小步快跑、外科手術式修補（Batch A 至 Batch G）  
**安全原則**：每次僅改動單一責任範疇，嚴禁混合重構；實作前須經由用戶明確指令授權。

---

## 一、修復批次總表

```mermaid
flowchart LR
    BatchA[Batch A: 品牌色票與對比度] --> BatchB[Batch B: CSS 效能與 Hallmark 底線]
    BatchB --> BatchC[Batch C: 字體排印與去 AI 味]
    BatchC --> BatchD[Batch D: 無障礙與焦點導航]
    BatchD --> BatchE[Batch E: 教育引導與 AI 倫理]
    BatchE --> BatchF[Batch F: SEO 與結構化資料]
    BatchF --> BatchG[Batch G: 全站整合驗收與發布守門]
```

| 批次代號 | 批次名稱 | 關聯缺陷編號 | 預估工時 | 風險等級 | 主責技能 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Batch A** | 品牌色票與 WCAG 對比度修正 | `CTK-AUDIT-002`, `004` | 0.5 天 | 低 | `impeccable` |
| **Batch B** | CSS 效能與 Hallmark 底線修正 | `CTK-AUDIT-001`, `005` | 0.5 天 | 中 | `hallmark`, `emil-design-eng` |
| **Batch C** | 字體排印優化與去 AI 模板味 | `CTK-AUDIT-003`, `006` | 0.5 天 | 低 | `hallmark`, `humanizer` |
| **Batch D** | 無障礙與鍵盤焦點一致性加固 | `CTK-AUDIT-007`, `008` | 0.5 天 | 低 | `web-design-guidelines` |
| **Batch E** | 教育提示與獨立思考防護文案 | `CTK-AUDIT-010` | 0.5 天 | 低 | `humanizer`, `feature-development` |
| **Batch F** | 全站 SEO、OG 與 Schema 結構化資料 | `CTK-AUDIT-009` | 1.0 天 | 低 | `schema`, `seo-audit` |
| **Batch G** | 全面性回歸測試與發布前品質閘門 | 全項驗證 | 0.5 天 | 低 | `release-check`, `bug-fixing` |

---

## 二、批次詳細工作包定義

### Batch A｜品牌色票與 WCAG 對比度修正
- **目標**：解決香檳金在淺色背景對比度不足（`CTK-AUDIT-002`）與全站寫死 Hex 色碼（`CTK-AUDIT-004`）。
- **允許異動檔案**：
  - `frontend/src/styles/tokens.css`
  - `frontend/src/features/auth/AuthLoadingView.tsx`
  - `frontend/src/App.tsx`
  - `frontend/src/components/common/Badge.tsx`
- **驗收標準**：
  - 香檳金文字色彩對比度達到 WCAG AA 標準（>= 4.5:1）。
  - `AuthLoadingView` 內部無直接寫死 `#5A7D6C` 等 Raw Hex。

### Batch B｜CSS 效能與 Hallmark 底線修正
- **目標**：清除全域 `transition: all`（`CTK-AUDIT-001`）並將 `overflow-x: hidden` 轉為 `clip`（`CTK-AUDIT-005`）。
- **允許異動檔案**：
  - `frontend/src/styles/components.css`
  - `frontend/src/styles/base.css`
  - `frontend/src/features/practical/practicalSandboxEngine.ts`
  - `frontend/index.html`
- **驗收標準**：
  - 全站 CSS 搜尋無裸寫 `transition: all`。
  - iOS 與現代瀏覽器中 sticky header 捲動不抖動、不失效。

### Batch C｜字體排印優化與去 AI 模板味
- **目標**：清除大寫寬字距（`CTK-AUDIT-003`）與高壓催促促銷詞（`CTK-AUDIT-006`）。
- **允許異動檔案**：
  - `frontend/src/components/layout/Navbar.tsx`
  - `frontend/src/styles/components.css`
  - `frontend/src/features/membership/MembershipComparison.tsx`
- **驗收標準**：
  - 中文導航文字回復自然排版字距。
  - 會員頁面呈現純粹之教育價值主張，無促購壓迫字眼。

### Batch D｜無障礙與鍵盤焦點一致性加固
- **目標**：補充 `aria-hidden` 中繼隔點（`CTK-AUDIT-007`）與統一 `:focus-visible`（`CTK-AUDIT-008`）。
- **允許異動檔案**：
  - `frontend/src/components/cards/QuestionCard.tsx`
  - `frontend/src/components/cards/CourseCard.tsx`
  - `frontend/src/components/common/Select.tsx`
  - `frontend/src/components/common/Checkbox.tsx`
- **驗收標準**：
  - 鍵盤 Tab 鍵輪巡時所有互動控制項皆具備明顯且統一的雙層焦點外框。

### Batch E｜教育提示與獨立思考防護文案
- **目標**：加入 AI 引導免責與獨立思考激勵說明（`CTK-AUDIT-010`）。
- **允許異動檔案**：
  - `frontend/src/features/theory/AICoachPanel.tsx`
  - `frontend/src/features/practical/AIAssistantDrawer.tsx`
- **驗收標準**：
  - 學生向 AI 索取提示時，面板頂部呈現清晰友善之思考引導徽章。

### Batch F｜全站 SEO、OG 與 Schema 結構化資料
- **目標**：注入 Open Graph, Twitter Cards 與 JSON-LD 標記（`CTK-AUDIT-009`）。
- **允許異動檔案**：
  - `frontend/index.html`
  - `frontend/src/components/seo/HeadSEO.tsx` (如存在或新建輕量封裝)
- **驗收標準**：
  - Google 結構化測試工具無 Error，Rich Snippets 欄位宣告齊備。

### Batch G｜全站整合驗收與發布守門
- **目標**：執行完整靜態檢查、TypeScript 編譯、Lint、單元測試、發布前機密檢查。
- **執行指令**：`npm run build`, `npm run lint`, `git status --short`。
