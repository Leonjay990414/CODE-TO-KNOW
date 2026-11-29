# CODE TO KNOW｜網站缺陷與 Skills 解決方案映射矩陣
## Document 07: WEBSITE_ISSUE_SKILL_MAPPING.md

**專案名稱**：碼上學 CODE TO KNOW  
**映射目標**：將 10 項登錄缺陷（`CTK-AUDIT-001` ~ `CTK-AUDIT-010`）與 130 個技能庫精準對接。

---

## 缺陷與技能映射對照表

| 缺陷編號 | 缺陷簡述 | 主修復技能 (Primary) | 輔助協同技能 (Supporting) | 驗證與守門技能 (Verification) |
| :--- | :--- | :--- | :--- | :--- |
| **CTK-AUDIT-001** | 全域 `transition: all` 效能與 Floor 2 違規 | `hallmark` | `emil-design-eng`, `ui-ux-pro-max` | `web-design-guidelines` |
| **CTK-AUDIT-002** | 香檳金 (`#BDA77E`) 淺底對比度不足 | `impeccable` | `ui-ux-pro-max` | `web-design-guidelines` |
| **CTK-AUDIT-003** | 導航與徽章過度使用大寫寬字距 | `hallmark` | `impeccable` | `copy-editing` |
| **CTK-AUDIT-004** | 局部組件寫死 Hex 色碼 | `impeccable` | `vercel-react-best-practices` | `bug-fixing` |
| **CTK-AUDIT-005** | `overflow-x: hidden` 影響 sticky 佈局 | `web-design-engineer` | `impeccable` | `bug-fixing` |
| **CTK-AUDIT-006** | 會員方案高壓促銷文案 | `humanizer` | `copywriting`, `copy-editing` | `marketing-psychology` |
| **CTK-AUDIT-007** | 中繼符號 (·) 缺少螢幕閱讀器標籤 | `web-design-guidelines` | `vercel-react-best-practices` | `bug-fixing` |
| **CTK-AUDIT-008** | 自訂控制項焦點外框 (Focus Ring) 不一致 | `impeccable` | `web-design-guidelines` | `bug-fixing` |
| **CTK-AUDIT-009** | 缺少動態 OG 與 JSON-LD 結構化資料 | `schema` | `seo-audit`, `ai-seo` | `release-check` |
| **CTK-AUDIT-010** | AI 解題提示缺少獨立思考引導說明 | `humanizer` | `copywriting` | `feature-development` |

---

## 協同執行模式說明

1. **視覺與動態優化組** (`CTK-AUDIT-001`, `003`, `005`)：  
   由 `hallmark` 主導刪除反模式與模板感，搭配 `emil-design-eng` 規範具體過渡屬性與彈性物理時間。
2. **無障礙與色盤加固組** (`CTK-AUDIT-002`, `004`, `007`, `008`)：  
   由 `impeccable` 配合 `web-design-guidelines` 計算 WCAG 4.5:1 對比度，並統一宣告 `:focus-visible`。
3. **文案與教育理念組** (`CTK-AUDIT-006`, `010`)：  
   由 `humanizer` 嚴格剔除行銷壓迫感與 AI 模版腔調，確保語言自然且具備啟發性。
4. **搜尋引擎與結構化數據組** (`CTK-AUDIT-009`)：  
   由 `schema` 主筆 JSON-LD 規格，`seo-audit` 檢查爬蟲與中繼標籤完整性。
