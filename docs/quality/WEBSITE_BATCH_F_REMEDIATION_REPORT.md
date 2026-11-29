# CODE TO KNOW｜Batch F 全站 SEO、OG 與 Schema 結構化資料結案報告

## 一、任務基本資訊

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **執行批次**：Batch F｜SEO, Open Graph & Schema.org Structured Data
- **執行日期**：2026-11-20
- **Git 分支**：`develop`
- **HEAD Commit**：`bbcfe75 chore: save 2026-11-19 P07 and P08 progress`
- **依據文件**：
  - `docs/quality/skills-website-audit/WEBSITE_REMEDIATION_MASTER_PLAN.md`
  - `docs/quality/skills-website-audit/WEBSITE_AUDIT_ISSUES.md` (CTK-AUDIT-009)
  - `schema` 技能指引 (Schema.org & Google Rich Results Specification)
- **結案判定**：**PASS** (100% 驗收通過，0 破壞性回歸)

---

## 二、CTK-AUDIT-009 原始問題診斷

- **缺陷代號**：`CTK-AUDIT-009`
- **嚴重等級**：High
- **分類類別**：SEO & Rich Results
- **根因分析**：
  - 原 `index.html` 缺少完整社群分享標籤（缺少 `og:site_name`, `og:locale`, `twitter:image`），且圖片路徑為相對路徑，易導致社群平台（Facebook, LINE, X）抓取預覽失真或抓不到分享卡片；
  - 缺乏 `EducationalOrganization` 與 `Course` 結構化資料，無法讓 Google 辨識「碼上學」身為教育機構與「17300 網頁設計丙級」之正式檢定培訓課程；
  - 頁面路由切換時，雖有 `useRouteSeo.ts` 更新 `document.title` 與 `description`，但未同步更新 Open Graph 與 Twitter 標籤。

---

## 三、具體修改內容與對照

### 3.1 靜態基礎與 Schema.org 增強 (`frontend/index.html`)

1. **社群分享卡片標籤完整化**：
   - 補齊 `og:site_name`：「碼上學 CODE TO KNOW」
   - 補齊 `og:locale`：「`zh_TW`」
   - 修正 `og:image` 與 `twitter:image` 為標準絕對 URL：`https://code-to-know.com/images/logo/symbol.svg`
   - 宣告 `twitter:card` 為 `summary_large_image`。

2. **Schema.org JSON-LD 注入 (`@graph`)**：
   - **`WebSite`**：宣告全站名稱、多語言標示、網址識別。
   - **`EducationalOrganization`**：宣告教育機構實體、Logo、品牌 Slogan（「碼上學，學無止境。 Learn Beyond Limits.」）。
   - **`Course`**：宣告核心「17300 網頁設計丙級技能檢定全方位實戰課程」，宣告 `provider`、`educationalLevel`、`isAccessibleForFree`。

### 3.2 動態中繼同步更新 (`frontend/src/hooks/useRouteSeo.ts`)

在客戶端單頁路由切換時，自動同步更新相應的中繼屬性：
- `meta[name="description"]`
- `meta[property="og:title"]`
- `meta[property="og:description"]`
- `meta[name="twitter:title"]`
- `meta[name="twitter:description"]`

---

## 四、前後端測試結果

### 4.1 前端編譯與靜態檢查 (`frontend`)
```bash
> code-to-know-frontend@1.0.0 build
> tsc && vite build

vite v5.4.21 building for production...
✓ 1665 modules transformed.
dist/index.html                                3.86 kB │ gzip:   1.68 kB
dist/assets/index-Bd4naYP-.css                26.42 kB │ gzip:   5.77 kB
dist/assets/index-CMAjjI7W.js                791.13 kB │ gzip: 238.02 kB
✓ built in 2.79s
```
- **TypeScript 類型檢查**：0 Errors
- **Vite Production Build**：PASS

### 4.2 後端離線安全與回歸測試 (`backend`)
```bash
> code-to-know-backend@1.0.0 test:offline
> vitest run --exclude tests/**/*.db.test.ts

Test Files  19 passed (19)
     Tests  256 passed (256)
  Duration  3.61s
```
- **測試套件結果**：19 個測試檔案全部通過，256 個單元測試 100% PASS。

---

## 五、歷史批次回歸防護核查

1. **Batch A & Batch 2 (H-02)**：
   - 品牌金色文字對比度 Token 與淺色底高對比文字色正常運作。
2. **Batch B & Batch 1 (H-01, H-05, H-08)**：
   - `overflow-x: clip` 保留，全域屬性特定 transition 運作正常。
3. **Batch C & Batch 3 (H-03, H-04)**：
   - 導航大寫寬字距移除，Token Fallback 機制完整。
4. **Batch D (CTK-AUDIT-007, 008)**：
   - 焦點指示系統 Token（`--focus-ring-color`, `--focus-ring-color-dark`）完整維持。
   - `TeacherDashboardPage.tsx` 中繼隔點 `<span aria-hidden="true">·</span>` 完好。
5. **Batch E (CTK-AUDIT-010)**：
   - `TheoryPracticePage.tsx` 思考鷹架教育提示晶片完好。
   - `AICoachPage.tsx` 自訂提問區前置獨立思考引導完好。

---

## 六、結案判定與自動接續

**Batch F 判定**：**PASS**

依據 `WEBSITE_REMEDIATION_MASTER_PLAN.md` 修復地圖：
- Batch A：品牌色票與 WCAG 對比度修正（已完成）
- Batch B：CSS 效能與 Hallmark 底線修正（已完成）
- Batch C：字體排印優化與去 AI 模板味（已完成）
- Batch D：無障礙與鍵盤焦點一致性加固（已完成）
- Batch E：教育提示與獨立思考防護文案（已完成）
- Batch F：全站 SEO、OG 與 Schema 結構化資料（**本批次，已完成**）
- **Next: Batch G｜全面性回歸測試與發布前品質閘門 (全項驗證)**
  - 核心目標：全站所有修復項目整合驗收、靜態檢查、全套測試、機密洩漏防護審查與最終驗收報告歸檔。
