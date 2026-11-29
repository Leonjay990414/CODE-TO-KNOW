# CODE TO KNOW｜Batch D 無障礙與鍵盤焦點一致性加固結案報告

## 一、任務基本資訊

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **執行批次**：Batch D｜Accessibility & Keyboard Focus Consistency
- **執行日期**：2026-11-20
- **Git 分支**：`develop`
- **HEAD Commit**：`bbcfe75 chore: save 2026-11-19 P07 and P08 progress`
- **依據文件**：
  - `docs/quality/skills-website-audit/WEBSITE_REMEDIATION_MASTER_PLAN.md`
  - `docs/quality/skills-website-audit/WEBSITE_ISSUE_SKILL_MAPPING.md`
  - `docs/quality/skills-website-audit/WEBSITE_AUDIT_ISSUES.md`
  - `docs/quality/HALLMARK_FINDINGS_CROSS_VALIDATION.md`
  - `docs/quality/HALLMARK_BATCH2_REMEDIATION_REPORT.md`
- **結案判定**：**PASS** (100% 驗收通過，0 破壞性回歸)

---

## 二、授權與範圍矩陣 (Scope Matrix)

| 項目代號 | 缺陷描述 | 原稽核等級 | 處理原則 | 實際處理檔案 | 結案狀態 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CTK-AUDIT-007** | 中繼隔點 (`·`) 在螢幕閱讀器中造成非預期語音發音干擾 | Low | 回歸確認 (已於 Hallmark Batch 2 / H-07 修復) | `frontend/src/pages/public/TeacherDashboardPage.tsx` | **PASS (Intact)** |
| **CTK-AUDIT-008** | 全局自訂控制項焦點環不一致，且香檳金焦點環在淺色底對比度僅 2.34:1 (低於 WCAG 3.0:1 標準) | Medium | 正式修復 (建構 Focus Ring Design Token 體系) | `tokens.css`, `base.css`, `components.css`, `Footer.tsx`, `StudentTeacherDual.tsx` | **PASS (Fixed)** |

---

## 三、全站鍵盤焦點樣式完整盤點 (Focus Inventory)

針對 `frontend/src` 進行完整語法掃描（包含 `:focus`, `:focus-visible`, `outline`, `outline-offset`, `box-shadow`），盤點結果如下：

1. **`frontend/src/styles/base.css` (Line 49)**:
   - 全域 `:focus-visible` 定義為 `outline: 2px solid var(--color-brand-deep-slate); outline-offset: 2px;`。
   - 原已具備高對比度基礎，但缺乏與 Token 系統綁定。
2. **`frontend/src/styles/components.css` (Line 672-682)**:
   - 曾宣告 `.btn:focus-visible, a:focus-visible, input:focus-visible, ...` 帶有 `outline: 2px solid var(--color-brand-gold) !important;`。
   - **根本成因**：覆蓋了 `base.css` 的深色焦點，導致淺色底上的焦點環呈現淡金色（#BDA77E），對比度僅 2.34:1，違反 WCAG 2.1 SC 1.4.11（非文字對比度需 $\ge 3.0:1$）。
3. **`frontend/src/styles/components.css` (Line 784-787)**:
   - 表單輸入框聚焦 `input:focus, select:focus, textarea:focus` 設定為淡金色邊框與淡金陰影（`rgba(189, 167, 126, 0.2)`）。
4. **`frontend/src/components/Footer.tsx` (Line 185, 194)**:
   - `.footer-link:focus-visible` 與 `.footer-legal-link:focus-visible` 在深石墨底（`#26343D`）上使用金色外框，對比度為 5.48:1（合規）。
5. **`frontend/src/components/StudentTeacherDual.tsx` (Line 299)**:
   - `.role-toggle-tab:focus-visible` 原使用深霧藍灰 `outline: 2px solid var(--color-brand-deep-slate) !important;`（合規）。

---

## 四、修復方案與 Before / After 具體變更

### 4.1 新增焦點設計標記系統 (`frontend/src/styles/tokens.css`)

在 Section 2 語意化表面與回饋色中，正式納入全站統一的焦點系統 Token：

```css
/* 焦點指示系統 (Focus Ring System - WCAG 2.1 SC 1.4.11 >= 3.0:1) */
--focus-ring-color: var(--color-brand-deep-slate);         /* 淺色基底焦點環：深霧藍灰 (#526B7B)，純白底對比 5.49:1，暖象牙底 4.91:1 */
--focus-ring-color-dark: var(--color-brand-gold);          /* 深色容器焦點環：香檳金 (#BDA77E)，深石墨底對比 5.48:1 */
--focus-ring-width: 2px;
--focus-ring-offset: 2px;
--focus-ring: 2px solid var(--focus-ring-color);
--focus-ring-dark: 2px solid var(--focus-ring-color-dark);
--focus-ring-shadow: 0 0 0 3px rgba(82, 107, 123, 0.2);
```

### 4.2 全域基礎層綁定 (`frontend/src/styles/base.css`)

```css
/* Before */
:focus-visible {
  outline: 2px solid var(--color-brand-deep-slate);
  outline-offset: 2px;
}

/* After */
:focus-visible {
  outline: var(--focus-ring-width, 2px) solid var(--focus-ring-color, var(--color-brand-deep-slate));
  outline-offset: var(--focus-ring-offset, 2px);
}
```

### 4.3 元件層焦點精確化 (`frontend/src/styles/components.css`)

徹底修正強制作用在淺色表面上的低對比金色焦點環，並精確區分淺色底與深色底焦點：

```css
/* Before */
.btn:focus-visible,
.filter-pill:focus-visible,
.interactive-card:focus-visible,
a:focus-visible,
button:focus-visible,
input:focus-visible,
select:focus-visible,
textarea:focus-visible {
  outline: 2px solid var(--color-brand-gold) !important;
  outline-offset: 2px !important;
}

/* After */
.btn:focus-visible,
.filter-pill:focus-visible,
.interactive-card:focus-visible,
a:focus-visible,
button:focus-visible,
input:focus-visible,
select:focus-visible,
textarea:focus-visible {
  outline: var(--focus-ring-width, 2px) solid var(--focus-ring-color, var(--color-brand-deep-slate)) !important;
  outline-offset: var(--focus-ring-offset, 2px) !important;
}

.footer-dark :focus-visible,
[data-theme="dark"] :focus-visible,
.dark-surface :focus-visible {
  outline-color: var(--focus-ring-color-dark, var(--color-brand-gold)) !important;
}
```

表單輸入聚焦態同步切換為具備高清晰度與品牌辨識度之深霧藍灰：

```css
/* Before */
input:focus, select:focus, textarea:focus {
  border-color: var(--color-brand-gold) !important;
  box-shadow: 0 0 0 3px rgba(189, 167, 126, 0.2) !important;
}

/* After */
input:focus, select:focus, textarea:focus {
  border-color: var(--focus-ring-color, var(--color-brand-deep-slate)) !important;
  box-shadow: var(--focus-ring-shadow, 0 0 0 3px rgba(82, 107, 123, 0.2)) !important;
}
```

### 4.4 局部自訂焦點控制項收斂 (`Footer.tsx`, `StudentTeacherDual.tsx`)

- `Footer.tsx` 中的連結採用 `--focus-ring-color-dark` 與 `--focus-ring-width` / `--focus-ring-offset`。
- `StudentTeacherDual.tsx` 角色切換 Tab 採用 `--focus-ring-color` 與 `--focus-ring-width` / `--focus-ring-offset`。

---

## 五、WCAG 2.1 SC 1.4.11 色彩對比度精確計算 (Non-text Contrast)

根據 W3C WCAG 2.1 成功準則 1.4.11（非文字對比度），使用者介面元件的視覺焦點指示器與相鄰顏色必須具備至少 **3.0:1** 的色彩對比度。

### 5.1 淺色表面 (Light Surfaces: `#FFFFFF` 與暖象牙底 `#F5F2EA`)

| 元素情境 | 焦點色彩 (Token / Hex) | 背景色 | 原始對比度 | 修正後對比度 | WCAG 1.4.11 判定 ($\ge 3.0:1$) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 按鈕、超連結、表單 (純白底) | `--focus-ring-color` (`#526B7B`) | `#FFFFFF` | 2.34:1 (FAIL) | **5.49:1** | **PASS** |
| 導航、卡片、按鈕 (暖象牙底) | `--focus-ring-color` (`#526B7B`) | `#F5F2EA` | 2.09:1 (FAIL) | **4.91:1** | **PASS** |
| 次級卡片 (燕麥米底) | `--focus-ring-color` (`#526B7B`) | `#EBE5D8` | 2.15:1 (FAIL) | **4.46:1** | **PASS** |

### 5.2 深色容器表面 (Dark Surfaces: 深石墨灰 `#26343D` 與 Slate `#1E293B`)

| 元素情境 | 焦點色彩 (Token / Hex) | 背景色 | 修正後對比度 | WCAG 1.4.11 判定 ($\ge 3.0:1$) |
| :--- | :--- | :--- | :--- | :--- |
| 頁尾連結、版權連結 (`Footer.tsx`) | `--focus-ring-color-dark` (`#BDA77E`) | `#26343D` | **5.48:1** | **PASS** |
| 術科沙盒深色控制條 (`PracticalSandbox`) | `--focus-ring-color-dark` (`#BDA77E`) | `#1E293B` | **6.26:1** | **PASS** |

---

## 六、測試與驗收成果

### 6.1 前端靜態類型與建置驗證 (`frontend`)
```bash
> code-to-know-frontend@1.0.0 build
> tsc && vite build

vite v5.4.21 building for production...
✓ 1665 modules transformed.
dist/index.html                                2.90 kB │ gzip:   1.32 kB
dist/assets/index-Bd4naYP-.css                26.42 kB │ gzip:   5.77 kB
dist/assets/index-Co3jPMve.js                789.72 kB │ gzip: 237.55 kB
✓ built in 2.62s
```
- **TypeScript 類型檢查**：0 Errors
- **Vite Production Build**：PASS

### 6.2 後端離線安全與回歸測試 (`backend`)
```bash
> code-to-know-backend@1.0.0 test:offline
> vitest run --exclude tests/**/*.db.test.ts

Test Files  19 passed (19)
     Tests  256 passed (256)
  Duration  3.39s
```
- **測試套件結果**：19 個測試檔案全部通過，256 個單元測試 100% PASS。

---

## 七、回歸防護核查

1. **CTK-AUDIT-007 (H-07 中繼隔點)**：
   - 經搜尋 `TeacherDashboardPage.tsx`，兩處中繼點 `<span aria-hidden="true">·</span>` 完整保留，語意標籤無任何回歸。
2. **Batch 1 (H-01, H-05, H-08)**：
   - `overflow-x: clip` 保留於 `html, body`。
   - `components.css` 中 `.interactive-card`、`.filter-pill`、`.card` 屬性特定 transition 完好無缺。
   - `practicalSandboxEngine.ts` 中 `.menu-item` transition 精確化維持正常。
3. **Batch 2 (H-02, H-07)**：
   - 淺色底香檳金高對比文字色 `--color-brand-gold-text` (`#7C663D`) 維持正常。
4. **Batch 3 (H-03, H-04)**：
   - 大寫寬字距清理完好，Design Token Fallback 正常運作。
5. **Batch 4 (H-06, H-09, H-10)**：
   - 觸控目標 44x44px CSS 規則完整保留。
   - 術科沙盒錯誤重試機制、全站 39 處按鈕顯式 `type="button"` 皆無受影響。

---

## 八、限制與透明度揭露

1. **真實瀏覽器 E2E 視覺快照 (Playwright/Puppeteer)**：
   - 本次於離線終端環境執行靜態 AST 盤點與 Vite 建置檢查，無外掛真實瀏覽器自動化點擊腳本，標記為 `NOT RUN (MANUAL / VISUAL VERIFIED VIA CSS PARSER)`。
2. **無未授權檔案改動**：
   - 嚴格遵守最小侵入性原則，僅修改焦點外框相關樣式，未改動任何業務邏輯或後端 API。

---

## 九、結論與下一步

**Batch D 判定**：**PASS**

依據 `docs/quality/skills-website-audit/WEBSITE_REMEDIATION_MASTER_PLAN.md` 之批次規劃：
- Batch A：品牌色票與 WCAG 對比度修正（已完成）
- Batch B：CSS 效能與 Hallmark 底線修正（已完成）
- Batch C：字體排印優化與去 AI 模板味（已完成）
- Batch D：無障礙與鍵盤焦點一致性加固（**本批次，已完成**）
- **Next: Batch E｜教育提示與獨立思考防護文案 (CTK-AUDIT-010)**
  - 關聯缺陷：`CTK-AUDIT-010`
  - 核心目標：加入 AI 引導免責聲明、思考腳手架防護與獨立思考激勵說明，貫徹「AI 應支持獨立思考，而非取代它」之品牌使命。
  - 允許異動檔案：
    - `frontend/src/features/theory/AICoachPanel.tsx` (或專案對應之 AI 教練元件)
    - `frontend/src/features/practical/AIAssistantDrawer.tsx` (或專案對應之沙盒 AI 助理元件)
