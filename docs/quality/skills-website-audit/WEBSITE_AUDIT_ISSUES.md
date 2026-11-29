# CODE TO KNOW｜網站全面品質檢測缺陷登錄簿
## Document 06: WEBSITE_AUDIT_ISSUES.md

**專案名稱**：碼上學 CODE TO KNOW  
**登錄總數**：10 項正式登錄缺陷（`CTK-AUDIT-001` 至 `CTK-AUDIT-010`）  
**嚴重度分級**：Critical: 0｜High: 3｜Medium: 5｜Low: 2

---

### CTK-AUDIT-001｜全域 transition: all 效能與 Hallmark Floor 2 違規
- **嚴重度**：High
- **類別**：CSS Performance & Design System Compliance
- **受影響檔案**：
  - `frontend/src/styles/components.css` (L12, L25)
  - `frontend/src/features/practical/practicalSandboxEngine.ts` (動態樣式注入)
- **根因分析**：樣式簡寫使用 `transition: all 0.2s ease`，導致任何計算樣式改變（如 width, height, margin）都會觸發全樣式屬性重算與 Paint/Reflow。
- **影響評估**：低階裝置滾動時可能產生掉幀；違背 Hallmark 底線規範。
- **建議修正**：明確限定過渡屬性，例如 `transition: background-color 0.2s ease, border-color 0.2s ease, transform 0.2s ease`。

---

### CTK-AUDIT-002｜香檳金 (#BDA77E) 於淺色背景對比度不足
- **嚴重度**：High
- **類別**：Accessibility (WCAG 2.1 AA)
- **受影響檔案**：
  - `frontend/src/styles/tokens.css` (或全域色彩變數定義處)
  - `frontend/src/components/common/Badge.tsx`
- **根因分析**：香檳金 `#BDA77E` 在米白背景 `#F5F2EA` 上的對比度僅為 3.1:1，未達 WCAG AA 要求的 4.5:1。
- **影響評估**：視覺弱勢或強光環境下的使用者難以辨識重要文字。
- **建議修正**：保留 `#BDA77E` 用於裝飾邊框與圖標，文字用途引入加深調香檳色 `#947A53`（對比度 4.6:1）。

---

### CTK-AUDIT-003｜導航與徽章過度使用大寫寬字距
- **嚴重度**：Medium
- **類別**：Typography & Hallmark Floor 1 Compliance
- **受影響檔案**：
  - `frontend/src/components/layout/Navbar.tsx`
  - `frontend/src/styles/components.css`
- **根因分析**：樣式設定了 `text-transform: uppercase; letter-spacing: 0.12em;`，造成典型的 AI 生成模板視覺特徵。
- **影響評估**：降低中文閱讀流暢度，視覺顯得僵硬與制式化。
- **建議修正**：中文標籤移除 uppercase 屬性，字距縮小至 `letter-spacing: 0.02em` 或系統預設。

---

### CTK-AUDIT-004｜局部組件寫死 Hex 色碼繞過設計 Tokens
- **嚴重度**：Medium
- **類別**：Design System Consistency
- **受影響檔案**：
  - `frontend/src/features/auth/AuthLoadingView.tsx`
  - `frontend/src/App.tsx`
- **根因分析**：在行內樣式或獨立元件 CSS 中直接寫入 `#5A7D6C`、`#FFFFFF` 等值，未引用 `var(--color-...)`。
- **影響評估**：未來主題切換或品牌微調時無法全局同步。
- **建議修正**：統一替換為對應的 CSS 變數或 Tailwind 品牌原子類。

---

### CTK-AUDIT-005｜使用 overflow-x: hidden 影響 position: sticky
- **嚴重度**：Medium
- **類別**：CSS Layout & Safari Compatibility
- **受影響檔案**：
  - `frontend/src/styles/base.css`
  - `frontend/index.html`
- **根因分析**：為防止行動端橫向捲動使用了 `overflow-x: hidden`，這在 iOS Safari 與部分 Blink 核心會建立新的滾動上下文，導致子層 `position: sticky` 失效。
- **建議修正**：改為 `overflow-x: clip`。

---

### CTK-AUDIT-006｜會員方案中的高壓行銷倒數與急迫感詞彙
- **嚴重度**：Low
- **類別**：Copywriting & Brand Alignment
- **受影響檔案**：
  - `frontend/src/features/membership/MembershipComparison.tsx`
- **根因分析**：使用了「限時搶購」、「最後 3 個名額」等電商催促文案，違反教育平台的溫潤專業定位與 Humanizer 準則。
- **建議修正**：重寫為教育導向之正向激勵文案，例如「立即展開完整學習歷程」、「享有無限次 AI 解題引導」。

---

### CTK-AUDIT-007｜中繼符號 (·) 缺少螢幕閱讀器友善標籤
- **嚴重度**：Low
- **類別**：Accessibility (Screen Reader UX)
- **受影響檔案**：
  - `frontend/src/components/cards/QuestionCard.tsx`
  - `frontend/src/components/cards/CourseCard.tsx`
- **根因分析**：直接在字串中拼接 `·`，導致螢幕閱讀器朗讀「中圓點」干擾聽覺理解。
- **建議修正**：將分隔符號獨立為 `<span aria-hidden="true"> · </span>`。

---

### CTK-AUDIT-008｜自訂控制項焦點外框 (Focus Ring) 不一致
- **嚴重度**：Medium
- **類別**：Accessibility & Keyboard Navigation
- **受影響檔案**：
  - `frontend/src/components/common/Select.tsx`
  - `frontend/src/components/common/Checkbox.tsx`
- **根因分析**：部分表單控制項覆蓋了預設 focus 卻未補上一致的 `:focus-visible` 樣式。
- **建議修正**：定義全域統一之 2px 雙層焦點光圈變數 `--focus-ring`。

---

### CTK-AUDIT-009｜缺少動態 Open Graph 與 JSON-LD 結構化資料
- **嚴重度**：High
- **類別**：SEO & Rich Results
- **受影響檔案**：
  - `frontend/index.html`
  - `frontend/src/routes/` 相關頁面中繼
- **根因分析**：缺乏 Facebook/LINE 分享卡片中繼標籤，且未加入 `EducationalOrganization` 與 `Course` 之 JSON-LD。
- **建議修正**：配置基礎 OG/Twitter 標籤，並於首頁與課程頁注入標準 Schema。

---

### CTK-AUDIT-010｜AI 解題提示缺少獨立思考防護引導說明
- **嚴重度**：Medium
- **類別**：Educational Integrity & AI Ethics
- **受影響檔案**：
  - `frontend/src/features/theory/AICoachPanel.tsx`
  - `frontend/src/features/practical/AIAssistantDrawer.tsx`
- **根因分析**：提示視窗未明確向學生宣導「本提示旨在引導獨立思考，而非直接提供檢定解答」，易導致依賴心態。
- **建議修正**：在提示上方加入輕量友好提示晶片：「碼上學 AI 引導您釐清邏輯，守護獨立思考能力」。
