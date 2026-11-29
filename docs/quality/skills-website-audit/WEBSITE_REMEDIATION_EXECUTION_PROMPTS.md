# CODE TO KNOW｜網站修復批次執行指令集 (Prompt Templates)
## Document 09: WEBSITE_REMEDIATION_EXECUTION_PROMPTS.md

**專案名稱**：碼上學 CODE TO KNOW  
**使用方式**：當用戶準備好開始進行修復時，可逐一複製下方對應 Batch 的「完整 Prompt」直接傳送給 Antigravity IDE。每個 Prompt 均已包含嚴格的安全邊界、白名單路徑與驗收要求。

---

## Prompt 1: 執行 Batch A（品牌色票與 WCAG 對比度修正）

```markdown
# CODE TO KNOW｜Batch A 執行指令：品牌色票與 WCAG 對比度修正

請在 Antigravity IDE 中執行 CODE TO KNOW 網站品質優化 Batch A。

## 一、任務目標與範圍
修復 `docs/quality/skills-website-audit/WEBSITE_AUDIT_ISSUES.md` 中記錄的缺陷：
1. CTK-AUDIT-002: 香檳金 (#BDA77E) 於淺色背景對比度不足（文字需達 4.5:1）。
2. CTK-AUDIT-004: 局部組件寫死 Hex 色碼繞過設計 Tokens。

## 二、指定啟用技能
- 主修復技能：impeccable
- 輔助驗證技能：web-design-guidelines

## 三、白名單允許修改檔案
- `frontend/src/styles/tokens.css`
- `frontend/src/features/auth/AuthLoadingView.tsx`
- `frontend/src/App.tsx`
- `frontend/src/components/common/Badge.tsx`

嚴禁修改其他任何檔案（特別是 backend/, prisma/, prototype/）。

## 四、具體修改要求
1. 在 tokens.css 中保留 `--color-champagne: #BDA77E` 用於邊框/裝飾，新增 `--color-champagne-text: #947A53` 用於文字，確保其在 `--color-warm-ivory` (#F5F2EA) 上的對比度 >= 4.5:1。
2. 將 `AuthLoadingView.tsx` 與 `App.tsx` 中的寫死色碼替換為對應的 CSS 變數（如 `var(--color-...)`）。

## 五、完成後驗證
1. 執行 `git diff` 核實僅改動白名單檔案。
2. 進行色彩對比度算式覆核。
```

---

## Prompt 2: 執行 Batch B（CSS 效能與 Hallmark 底線修正）

```markdown
# CODE TO KNOW｜Batch B 執行指令：CSS 效能與 Hallmark 底線修正

請在 Antigravity IDE 中執行 CODE TO KNOW 網站品質優化 Batch B。

## 一、任務目標與範圍
修復 `docs/quality/skills-website-audit/WEBSITE_AUDIT_ISSUES.md` 中記錄的缺陷：
1. CTK-AUDIT-001: 全域 transition: all 效能與 Hallmark Floor 2 違規。
2. CTK-AUDIT-005: overflow-x: hidden 影響 position: sticky 佈局。

## 二、指定啟用技能
- 主修復技能：hallmark, emil-design-eng
- 輔助驗證技能：bug-fixing

## 三、白名單允許修改檔案
- `frontend/src/styles/components.css`
- `frontend/src/styles/base.css`
- `frontend/src/features/practical/practicalSandboxEngine.ts`
- `frontend/index.html`

## 四、具體修改要求
1. 清除 `components.css` 與 `practicalSandboxEngine.ts` 中的 `transition: all`，明確列出需要過渡的具體屬性（例如 `background-color`, `border-color`, `transform`, `opacity`），過渡時間維持 150ms～200ms。
2. 將 `base.css` 與 `index.html` 內的 `overflow-x: hidden` 調整為現代標準 `overflow-x: clip`，確保在 iOS Safari 與 Chrome 行動端不阻斷 `sticky` 導覽定位。

## 五、完成後驗證
執行搜尋確保專案主要樣式檔無裸寫 `transition: all`。
```

---

## Prompt 3: 執行 Batch C（字體排印優化與去 AI 模板味）

```markdown
# CODE TO KNOW｜Batch C 執行指令：字體排印優化與去 AI 模板味

請在 Antigravity IDE 中執行 CODE TO KNOW 網站品質優化 Batch C。

## 一、任務目標與範圍
修復 `docs/quality/skills-website-audit/WEBSITE_AUDIT_ISSUES.md` 中記錄的缺陷：
1. CTK-AUDIT-003: 導航與徽章過度使用大寫寬字距（Hallmark Floor 1 違規）。
2. CTK-AUDIT-006: 會員方案中的高壓行銷促銷詞彙。

## 二、指定啟用技能
- 主修復技能：hallmark, humanizer
- 輔助驗證技能：copy-editing

## 三、白名單允許修改檔案
- `frontend/src/components/layout/Navbar.tsx`
- `frontend/src/styles/components.css`
- `frontend/src/features/membership/MembershipComparison.tsx`

## 四、具體修改要求
1. 移除中英文混排導航按鈕上的 `text-transform: uppercase` 與 `letter-spacing: 0.12em`，回歸舒適微字距 `0.02em`。
2. 透過 `humanizer` 重構會員頁面促銷文案，消除電商急迫感話術，替換為教育深度價值描述。
```

---

## Prompt 4: 執行 Batch D（無障礙與鍵盤焦點一致性加固）

```markdown
# CODE TO KNOW｜Batch D 執行指令：無障礙與鍵盤焦點一致性加固

請在 Antigravity IDE 中執行 CODE TO KNOW 網站品質優化 Batch D。

## 一、任務目標與範圍
修復 `docs/quality/skills-website-audit/WEBSITE_AUDIT_ISSUES.md` 中記錄的缺陷：
1. CTK-AUDIT-007: 中繼符號 (·) 缺少螢幕閱讀器標籤。
2. CTK-AUDIT-008: 自訂控制項焦點外框 (Focus Ring) 不一致。

## 二、指定啟用技能
- 主修復技能：web-design-guidelines
- 輔助驗證技能：impeccable

## 三、白名單允許修改檔案
- `frontend/src/components/cards/QuestionCard.tsx`
- `frontend/src/components/cards/CourseCard.tsx`
- `frontend/src/components/common/Select.tsx`
- `frontend/src/components/common/Checkbox.tsx`
- `frontend/src/styles/base.css`

## 四、具體修改要求
1. 卡片內部中圓點符號一律改寫為 `<span aria-hidden="true"> · </span>`。
2. 在 base.css 統一定義 `--focus-ring-outline`，讓自訂 Select 與 Checkbox 具備清晰一致的 `:focus-visible` 2px 外框。
```

---

## Prompt 5: 執行 Batch E（教育提示與獨立思考防護文案）

```markdown
# CODE TO KNOW｜Batch E 執行指令：教育提示與獨立思考防護文案

請在 Antigravity IDE 中執行 CODE TO KNOW 網站品質優化 Batch E。

## 一、任務目標與範圍
修復 `docs/quality/skills-website-audit/WEBSITE_AUDIT_ISSUES.md` 中記錄的缺陷：
1. CTK-AUDIT-010: AI 解題提示缺少獨立思考防護引導說明。

## 二、指定啟用技能
- 主修復技能：humanizer, feature-development
- 輔助驗證技能：copywriting

## 三、白名單允許修改檔案
- `frontend/src/features/theory/AICoachPanel.tsx`
- `frontend/src/features/practical/AIAssistantDrawer.tsx`

## 四、具體修改要求
在 AI 導師視窗頂部加入教育專屬指引徽章：「碼上學 AI 引導您釐清邏輯，守護獨立思考能力」，並嚴禁在提示中洩漏技檢歷屆試題完整標準解答代碼。
```

---

## Prompt 6: 執行 Batch F（全站 SEO、OG 與 Schema 結構化資料）

```markdown
# CODE TO KNOW｜Batch F 執行指令：全站 SEO、OG 與 Schema 結構化資料

請在 Antigravity IDE 中執行 CODE TO KNOW 網站品質優化 Batch F。

## 一、任務目標與範圍
修復 `docs/quality/skills-website-audit/WEBSITE_AUDIT_ISSUES.md` 中記錄的缺陷：
1. CTK-AUDIT-009: 缺少動態 Open Graph 與 JSON-LD 結構化資料。

## 二、指定啟用技能
- 主修復技能：schema, seo-audit
- 輔助驗證技能：ai-seo

## 三、白名單允許修改檔案
- `frontend/index.html`
- `frontend/src/components/seo/MetaTags.tsx` (若需要)

## 四、具體修改要求
1. 配置合規的 `og:title`, `og:description`, `og:image`, `twitter:card`。
2. 注入符合 schema.org 規範的 `EducationalOrganization` 與 `Course` 之 JSON-LD Script 標籤。
```

---

## Prompt 7: 執行 Batch G（全站整合驗收與發布守門）

```markdown
# CODE TO KNOW｜Batch G 執行指令：全站整合驗收與發布守門

請在 Antigravity IDE 中執行 CODE TO KNOW 最終驗收與安全檢查。

## 一、任務目標
在所有批次修復完成後，執行全套整合測試與發布前品質閘門。

## 二、指定啟用技能
- 主修復技能：release-check, bug-fixing
- 輔助驗證技能：accidental-data-loss-prevention

## 三、檢查命令清單
1. `npm run lint` 驗證全站無語法錯誤。
2. `npm run build` (或對應 Vite build) 驗證打包成功。
3. `git status --short` 檢查變更檔案，確保無意外洩漏或非預期異動。
```
