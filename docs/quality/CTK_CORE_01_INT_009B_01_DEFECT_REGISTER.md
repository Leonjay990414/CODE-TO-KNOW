# CTK-CORE-01｜INT-009-B-01 缺陷與觀察登記簿
## INT-009-B-01 Defect Register & Audit Observations

**任務代號：** `CTK-CORE-01-INT-009-B-01-IA`  
**稽核對象：** INT-009-B-01 靜態評測引擎實作 (`staticEvaluationEngine.ts` 及相關測試與文件)  
**稽核日期：** 2026-11-29  
**分級體系：** BLOCKER / CRITICAL / MAJOR / MINOR / OBSERVATION  

---

## 一、缺陷與觀察匯總表

| 項目編號 | 分級 | 領域 | 摘要說明 | 狀態 | 修正建議與後續指引 |
|---|:---:|---|---|:---:|---|
| **OBS-009B01-01** | `OBSERVATION` | 正則安全 (ReDoS) | `validateSafeRegexPattern` 採用啟發式黑名單檢驗，有效阻擋常見巢狀量詞，但理論上正則 ReDoS 模式無法單靠黑名單完全消除 | OPEN | 後續 INT-009-B-02 制定官方規則庫時，所有 `regexPattern` 均應由官方團隊靜態審定，嚴禁在正式環境中接受外部未受信任之動態正則表達式。 |
| **OBS-009B01-02** | `OBSERVATION` | DOM 解析器一致性 | `SimpleDocument` 乃為 Node.js 測試設計之輕量 AST 備援，支援常用的 Tag/Class/ID/Attribute 與基本層級（`>`, 空格），但不具備完整 CSS3/CSS4 複雜選取器語法解析能力 | OPEN | 正式前端沙盒環境會優先走原生 `window.DOMParser`；建議後續官方題組規則編寫時，選取器維持明確的標準語法（如 `tag[attr="val"]`、`parent > child`、`.class`）。 |
| **OBS-009B01-03** | `OBSERVATION` | 樣式提取 | `COMPUTED_STYLE` 策略採用靜態 inline style 及 `<style>` 區塊正規式抓取，無法計算繼承樣式與 CSS 優先權（Specificity） | OPEN | 符合第一階段純靜態免腳本評測範圍。如試題需驗證動態計算樣式（如繼承字型、動態寬高），需留待後續沙盒執行階段以只讀 `getComputedStyle` 處理。 |
| **OBS-009B01-04** | `OBSERVATION` | 測試覆蓋補充 | 單元測試套件已有 13 項測試，覆蓋所有主要路徑與安全限制；建議後續 B-02/B-03 可補充多位元組 UTF-8（如 Emoji、特殊萬國碼）與複雜巢狀標籤的極限測試 | OPEN | 目前已採用 `new TextEncoder().encode(rawHtml).length` 計算精確位元組長度，基礎機制健全。 |

---

## 二、缺陷統計

- **BLOCKER：** 0 項
- **CRITICAL：** 0 項
- **MAJOR：** 0 項
- **MINOR：** 0 項
- **OBSERVATION：** 4 項

---

## 三、稽核結論

本次稽核確認無任何阻礙驗收之 BLOCKER、CRITICAL 或 MAJOR 缺陷。4 項 OBSERVATION 皆屬架構設計已知邊界與後續規則整合時的注意事項，不影響核心引擎之安全性與正確性。
