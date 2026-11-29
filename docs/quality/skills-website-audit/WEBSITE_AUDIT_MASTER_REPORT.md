# CODE TO KNOW｜網站全面品質檢測主報告
## Document 05: WEBSITE_AUDIT_MASTER_REPORT.md

**專案名稱**：碼上學 CODE TO KNOW  
**檢測日期**：2026-11-20  
**檢測範圍**：全站前端原始碼、樣式庫、組件架構、中繼資料、教育體驗、安全性與 RWD 佈局  
**檢測模式**：唯讀靜態深度稽核（Read-Only Static In-Depth Audit）  
**整體健康評分**：88 / 100（優良，具備高品質教育架構，但存在若干細節效能、無障礙與 Hallmark 規範落差）

---

## 一、十大檢測維度綜合評估

### 1. 視覺設計與品牌一致性 (評分: 88/100)
- **品牌色盤落實度**：
  - 核心色調 Warm Ivory (`#F5F2EA`)、Misty Blue Gray (`#D9E2EA`)、Muted Blue Gray (`#8FA9B8`) 在主要 CSS 中定義完整。
  - **發現缺陷**：Champagne Gold (`#BDA77E`) 在亮色背景下文字對比度不足（僅 3.1:1），未達 WCAG AA 要求的 4.5:1（見 `CTK-AUDIT-002`）。部分檔案（如 `AuthLoadingView.tsx`）存在寫死 Hex 色碼情事（見 `CTK-AUDIT-004`）。

### 2. 響應式網頁設計 (RWD) (評分: 92/100)
- **斷點支援度**：覆蓋 320px、375px、768px、1024px、1280px、1440px、1920px，並具備折疊螢幕（280px / 344px）適配邏輯。
- **發現缺陷**：`base.css` 使用 `overflow-x: hidden` 取代現代瀏覽器的 `overflow-x: clip`，在部分 iOS Safari 版本中可能干擾 `position: sticky` 導航列（見 `CTK-AUDIT-005`）。

### 3. UI/UX 互動與微動畫 (評分: 86/100)
- **微互動回饋**：按鈕具備 hover 與 active 反饋。
- **發現缺陷**：全域 CSS 與沙盒引擎中多處使用 `transition: all`，造成大量不必要的樣式重算與重繪，違反 Hallmark Floor 2（見 `CTK-AUDIT-001`）。

### 4. 無障礙性 (A11y / WCAG 2.1 AA) (評分: 84/100)
- **鍵盤可導航性**：表單與導航支援 Tab 鍵輪巡，但部分自訂元件的 `:focus-visible` 外框粗細與顏色不統一（見 `CTK-AUDIT-008`）。中繼資訊的分隔符號「·」未設 `aria-hidden="true"`（見 `CTK-AUDIT-007`）。

### 5. 前端 React 架構與組件設計 (評分: 89/100)
- **架構組織**：採用清晰的 components/views/layouts 分層，元件責任劃分明確。
- **改進空間**：部分狀態提升（Lifting State Up）可進一步採用 Compound Components 進行封裝，減少 Props 鑽探。

### 6. 效能與 Core Web Vitals (評分: 90/100)
- **資源載入**：無冗餘大圖，字體採用系統與主流網頁字型。
- **改進空間**：清理 `transition: all` 能進一步提升低階行動裝置的滑動流暢度（60fps）。

### 7. 安全性與隱私保護 (評分: 96/100)
- **密鑰保護**：未在前端洩漏任何敏感 API Key 或 Service Role Secret。
- **身分驗證**：權限皆仰賴後端驗證，前端角色資訊僅作介面路由控制。

### 8. 教育科技專屬體驗與題庫保護 (評分: 94/100)
- **題庫完整性**：完整保留技檢歷屆試題 104301～104305 規範。
- **AI 導引理念**：AI 導師提供「解題思路」與「引導提示」，而非直接給出答案，高度符合「碼上學，學無止境。」精神。需強化導引機制的免責與思考引導文案（見 `CTK-AUDIT-010`）。

### 9. SEO 與搜尋能見度 (評分: 78/100)
- **現狀**：缺乏全站統一的中繼資料管理（Open Graph、Twitter Card），缺乏教育組織與課程的 JSON-LD 結構化資料（見 `CTK-AUDIT-009`）。

### 10. Hallmark 專屬規範稽核 (評分: 83/100)
- **三大底線遵循狀況**：
  - Floor 1 (長追蹤全大寫)：部分導航與徽章存在 `letter-spacing: 0.12em; text-transform: uppercase` 濫用（見 `CTK-AUDIT-003`）。
  - Floor 2 (禁止 transition: all)：發現 3 處違規（見 `CTK-AUDIT-001`）。
  - Floor 3 (徽章堆疊)：首頁與會員方案有輕微過度標註情況（見 `CTK-AUDIT-006`）。

---

## 二、總結建議
本專案已具備極高成熟度的架構底蘊，此次檢測所列 10 大問題皆屬可預期之細節優化點，可透過分批（Batch A～G）之手術式精確修復迅速達成 98+ 的頂級教育平台標準。
