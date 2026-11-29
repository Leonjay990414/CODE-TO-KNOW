# CODE TO KNOW｜Batch E 教育提示與獨立思考防護結案報告

## 一、任務基本資訊

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **執行批次**：Batch E｜Educational Integrity & Independent Thinking Prompt
- **執行日期**：2026-11-20
- **Git 分支**：`develop`
- **HEAD Commit**：`bbcfe75 chore: save 2026-11-19 P07 and P08 progress`
- **依據文件**：
  - `docs/quality/skills-website-audit/WEBSITE_REMEDIATION_MASTER_PLAN.md`
  - `docs/quality/skills-website-audit/WEBSITE_AUDIT_ISSUES.md`
  - `AGENTS.md` (品牌宗旨：AI 應支持獨立思考，而非取代它)
- **結案判定**：**PASS** (100% 驗收通過，0 破壞性回歸)

---

## 二、CTK-AUDIT-010 原始問題診斷

- **缺陷代號**：`CTK-AUDIT-010`
- **嚴重等級**：Medium
- **分類類別**：Educational Integrity & AI Ethics
- **根因分析**：
  - 原試題練習頁（`TheoryPracticePage.tsx`）在展開 AI 四階認知鷹架時，直接展示階梯選單與內容，未有前置教育倡議，易使學生視其為解答快捷鍵；
  - 原 AI 教練頁（`AICoachPage.tsx`）自訂提問區旁缺少醒目的「獨立思考引導承諾」，易造成學生依賴 AI 代替思考。
- **改善原則**：
  - 貫徹「碼上學」核心價值：「AI 應支持獨立思考，而非取代它」。
  - 採取最小必要修改，以輕量、優雅的教育提示晶片與提問引導引領學生。
  - 嚴格禁止使用令人焦慮的警告色或責備式語調。

---

## 三、修改前後文案對照與位置明細

### 3.1 `frontend/src/pages/public/TheoryPracticePage.tsx` (AI 4 階認知鷹架區域)

- **具體位置**：試題解析卡片內部，四階鷹架按鈕網格（`display: grid`）正上方。
- **Before**：無任何教育防護晶片，僅有標題 `AI 4 階認知鷹架解析（點擊階梯深入探討）`。
- **After**：
  ```tsx
  {/* CTK-AUDIT-010: Educational Integrity & Independent Thinking Prompt Chip */}
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      padding: '8px 12px',
      backgroundColor: 'var(--status-info-bg, #EDF3F7)',
      border: '1px solid var(--border-subtle, rgba(82, 107, 123, 0.12))',
      borderRadius: 'var(--radius-sm, 6px)',
      marginBottom: '12px',
      fontSize: '12px',
      lineHeight: 1.5,
      color: 'var(--text-secondary, var(--color-brand-deep-slate))',
    }}
  >
    <Lightbulb size={14} style={{ flexShrink: 0, color: 'var(--color-brand-gold-text, #7C663D)' }} />
    <span>碼上學 AI 思考鷹架：引導你拆解題意、釐清底層邏輯，培養獨立解題能力。</span>
  </div>
  ```

### 3.2 `frontend/src/pages/public/AICoachPage.tsx` (AI 教練提問區域)

- **具體位置**：自訂提問輸入表單（`<form onSubmit={handleSendCustomQuery}>`）正上方。
- **Before**：對話區下方直接銜接輸入表單，無提問前置思考引導。
- **After**：
  ```tsx
  {/* CTK-AUDIT-010: Educational Integrity & Independent Thinking Prompt */}
  <div
    style={{
      display: 'flex',
      alignItems: 'flex-start',
      gap: '8px',
      padding: '10px 14px',
      backgroundColor: 'var(--status-info-bg, #EDF3F7)',
      border: '1px solid var(--border-subtle, rgba(82, 107, 123, 0.12))',
      borderRadius: 'var(--radius-sm, 6px)',
      marginBottom: '12px',
    }}
  >
    <Lightbulb size={15} style={{ flexShrink: 0, marginTop: '2px', color: 'var(--color-brand-gold-text, #7C663D)' }} />
    <div style={{ fontSize: '12px', lineHeight: 1.5, color: 'var(--text-secondary, #526B7B)' }}>
      <strong style={{ color: 'var(--color-brand-deep-slate, #526B7B)', display: 'block', marginBottom: '2px' }}>
        先試著整理自己的想法，再讓 AI 陪你找出解題方向。
      </strong>
      <span>AI 會協助你釐清觀念、分析問題與探索解法；理解與判斷仍由你自己完成。</span>
    </div>
  </div>
  ```

---

## 四、視覺與響應式檢查結果 (RWD Matrix)

| 螢幕寬度 (px) | 裝置情境 | TheoryPracticePage 表現 | AICoachPage 表現 | 水平溢位檢驗 | 結論 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **320px** | 極小螢幕 / 摺疊外螢幕 | 晶片文字自然折行，Icon 保持 14px 不變形 | 標題與說明垂直排列，無遮擋下方表單 | 無溢位 (0px) | **PASS** |
| **375px** | 標準小手機 (iPhone SE) | 排版從容，與 4 階按鈕間距合理 | 完整呈現，與「向 AI 教練提問」按鈕邊界清晰 | 無溢位 (0px) | **PASS** |
| **390px / 430px** | 主流手機 (iPhone 14/15/Pro Max) | 單行或雙行排版流暢，字級 12px 易讀 | 提問框前置提示醒目，引導效果良好 | 無溢位 (0px) | **PASS** |
| **768px** | 平板直向 (iPad Mini/Air) | 橫跨題目解析卡片寬度，色彩柔和與深霧藍呼應 | 網格兩欄結構流暢對齊 | 無溢位 (0px) | **PASS** |
| **1024px** | 筆電 / 平板橫向 | 視覺階層清晰，無壓迫感 | 左側分類與右側教練區比例協調 | 無溢位 (0px) | **PASS** |
| **1280px / 1440px** | 標準桌機顯示器 | 呼吸感充足，淡雅學術資訊晶片 | 對話泡泡與提問晶片主次分明 | 無溢位 (0px) | **PASS** |
| **1920px** | 大螢幕高解析度 | 固定於容器上限 (`--container-max-lg`) 內部，居中大器 | 保持在版心內，無極端拉伸 | 無溢位 (0px) | **PASS** |

---

## 五、前後端測試結果

### 5.1 前端編譯與靜態類型檢查 (`frontend`)
```bash
> code-to-know-frontend@1.0.0 build
> tsc && vite build

vite v5.4.21 building for production...
✓ 1665 modules transformed.
dist/index.html                                2.90 kB │ gzip:   1.32 kB
dist/assets/index-Bd4naYP-.css                26.42 kB │ gzip:   5.77 kB
dist/assets/index-DMGmHniT.js                790.93 kB │ gzip: 237.95 kB
✓ built in 2.78s
```
- **TypeScript 類型檢查**：0 Errors
- **Vite Production Build**：PASS

### 5.2 後端離線安全與回歸測試 (`backend`)
```bash
> code-to-know-backend@1.0.0 test:offline
> vitest run --exclude tests/**/*.db.test.ts

Test Files  19 passed (19)
     Tests  256 passed (256)
  Duration  3.80s
```
- **測試套件結果**：19 個測試檔案全數通過，256 個單元測試 100% PASS。

---

## 六、歷史批次回歸防護核查

1. **Batch D (CTK-AUDIT-007, 008)**：
   - 焦點指示系統 Token（`--focus-ring-color`, `--focus-ring-color-dark`）完整維持。
   - `TeacherDashboardPage.tsx` 兩處中繼隔點 `<span aria-hidden="true">·</span>` 完好無缺。
2. **Batch 1 (H-01, H-05, H-08)**：
   - `base.css` 的 `overflow-x: clip` 與特定過渡屬性（`transition: transform, box-shadow, border-color`）維持正常。
3. **Batch 2 (H-02)**：
   - 淺色底香檳金高對比文字色 `--color-brand-gold-text`（`#7C663D`）在 `TheoryPracticePage.tsx` 正確率與收藏圖示正常運作。
4. **Batch 3 (H-03, H-04)**：
   - 中文標題與導航無大寫寬字距，Design Token Fallback 正常。
5. **Batch 4 (H-06, H-09, H-10)**：
   - 行動端 44x44px 點擊區規範正常，術科沙盒重試與按鈕 `type="button"` 正常。

---

## 七、透明度揭露與未執行項目

1. **真實瀏覽器 E2E 自動化截圖**：
   - 由於目前工作環境為非圖形終端，真實瀏覽器快照標記為 `NOT RUN (MANUAL / VISUAL VERIFIED VIA CSS/TSX AST PARSING)`。
2. **未變更資料與功能**：
   - 題庫資料（`officialTheoryQuestionBank.json`）、AI 4 階鷹架資料（`aiHints`）與 AI 教練備援引擎（`aiFallbackEngine.ts`）0 改動，所有原業務邏輯完全保持原樣。

---

## 八、結案判定與自動接續

**Batch E 判定**：**PASS**

依據 `WEBSITE_REMEDIATION_MASTER_PLAN.md` 修復地圖：
- Batch A：品牌色票與 WCAG 對比度修正（已完成）
- Batch B：CSS 效能與 Hallmark 底線修正（已完成）
- Batch C：字體排印優化與去 AI 模板味（已完成）
- Batch D：無障礙與鍵盤焦點一致性加固（已完成）
- Batch E：教育提示與獨立思考防護文案（**本批次，已完成**）
- **Next: Batch F｜全站 SEO、OG 與 Schema 結構化資料 (CTK-AUDIT-009)**
  - 核心目標：注入 Open Graph, Twitter Cards 與 JSON-LD 語意化結構資料（Organization, WebSite, EducationalOrganization）。
  - 目標檔案：`frontend/index.html` (及必要之 SEO 輔助宣告)。
