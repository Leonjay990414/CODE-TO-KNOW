# CTK-CORE-01｜INT-008-C 缺陷與觀察登錄簿
## Defect & Observation Register

**任務代號：** `CTK-CORE-01-INT-008-C-DEFECTS`  
**審查日期：** 2026-11-27  
**審查性質：** 獨立唯讀驗收審查  

---

## 一、缺陷統計彙整

| 等級 (Severity) | 數量 (Count) | 狀態 (Status) |
|---|---|---|
| **BLOCKER** | 0 | 無 |
| **CRITICAL** | 0 | 無 |
| **MAJOR** | 0 | 無 |
| **MINOR** | 0 | 無 |
| **OBSERVATION** | 3 | 記錄供後續維護參考 |

---

## 二、觀察清單 (Observations)

### [OBS-008C-01] 既有全站 Footer 於極窄視口之橫向捲動微量殘留
- **檔案位置：** `frontend/src/components/Footer.tsx` (全站共用組件)
- **影響範圍：** 320px ~ 390px 視口下的整體 `document.body` 寬度（約 408px）。
- **實測行為：** `section[aria-label="模考學習成長與歷程分析"]` 與 `ExamGrowthChart.tsx`、`ExamHistoryList.tsx` 本身完全吻合 320px 容器（自身寬度 288px，溢出 0px）。但因既有全站頁尾中英品牌聲明排版有最小字串寬度，導致全站 body 有輕微外擴。
- **改善建議：** 建議於全站性 UI 拋光批次中，對 `Footer` 的宣告文字加入 `overflow-wrap: break-word` 與適當的 mobile padding，此項非 INT-008 組件瑕疵，不阻礙本次驗收。

### [OBS-008C-02] 模考折線圖 SVG 坐標點位高對比提示文字支援
- **檔案位置：** `frontend/src/components/exam-history/ExamGrowthChart.tsx`
- **影響範圍：** 無障礙閱讀輔助與鍵盤焦點互動。
- **實測行為：** 原生 SVG 採用平滑折線與圓形點位（帶分數 Badge），視覺清晰。若使用者依賴無障礙螢幕閱讀器逐點瀏覽時，可進一步為 `<circle>` 增加 `<title>` 與 `tabIndex={0}`。
- **改善建議：** 可於後續 a11y 強化階段為折線圖點位增加可聚焦標籤與懸浮 Tooltip。

### [OBS-008C-03] 分頁器快速跳頁保護
- **檔案位置：** `frontend/src/components/exam-history/ExamHistoryList.tsx`
- **影響範圍：** 模考紀錄大量累積（超過 10 頁以上）之連續快速點擊體驗。
- **實測行為：** 目前分頁器在 `loading === true` 時已自動對按鈕附加 `opacity: 0.5` 與 `cursor: not-allowed`，可有效防止連點。若未來歷史紀錄超過數百筆，可考慮加入直接輸入頁碼跳轉之跳頁輸入框。
- **改善建議：** 供未來學生端功能迭代優化參考。
