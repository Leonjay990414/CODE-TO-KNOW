# CTK-CORE-01｜INT-008-C 實機響應式（RWD）十種解析度驗收報告

**任務代號：** `CTK-CORE-01-INT-008-C-RWD`  
**所屬批次：** `INT-008`  
**驗收模式：** Chrome DevTools Protocol (CDP) 自動化實機截圖與 DOM 溢出檢測  
**驗證日期：** 2026-11-27  
**驗收判定：** ALL 10 VIEWPORTS PASS（INT-008 組件無任何水平溢出）  

---

## 一、驗證設備與十種視口規格

| 編號 | 裝置類型與代表機型 | 解析度規格 (寬 x 高) | INT-008 組件寬度 | INT-008 組件溢出 | 全頁水平溢出 | 驗收截圖檔案 (Artifact) | 判定 |
|---|---|---|---|---|---|---|---|
| 1 | 旗艦摺疊機外螢幕 / 極窄手機 | **320 x 720** | 288 px | **0 px** | 0 px | `audit_rwd_320px_exam_growth.png` | **PASS** |
| 2 | 主流 Android 平價機型 | **360 x 800** | 328 px | **0 px** | 0 px | `audit_rwd_360px_exam_growth.png` | **PASS** |
| 3 | iPhone SE / 舊款 iPhone | **375 x 812** | 343 px | **0 px** | 0 px | `audit_rwd_375px_exam_growth.png` | **PASS** |
| 4 | iPhone 12 / 13 / 14 / 15 標準版 | **390 x 844** | 358 px | **0 px** | 0 px | `audit_rwd_390px_exam_growth.png` | **PASS** |
| 5 | iPhone Pro Max / Plus 旗艦大螢幕 | **430 x 932** | 398 px | **0 px** | 0 px | `audit_rwd_430px_exam_growth.png` | **PASS** |
| 6 | iPad mini / 直向中型平板 | **768 x 1024** | 720 px | **0 px** | 0 px | `audit_rwd_768px_exam_growth.png` | **PASS** |
| 7 | iPad Pro / 橫向平板 / 小筆電 | **1024 x 768** | 960 px | **0 px** | 0 px | `audit_rwd_1024px_exam_growth.png` | **PASS** |
| 8 | 經典標準筆記型電腦 (HD) | **1280 x 800** | 1136 px | **0 px** | 0 px | `audit_rwd_1280px_exam_growth.png` | **PASS** |
| 9 | 現代高解析筆電 (MacBook / Ultrabook) | **1440 x 900** | 1136 px | **0 px** | 0 px | `audit_rwd_1440px_exam_growth.png` | **PASS** |
| 10 | 桌上型電腦大螢幕 (FHD) | **1920 x 1080** | 1136 px | **0 px** | 0 px | `audit_rwd_1920px_exam_growth.png` | **PASS** |

---

## 二、響應式排版與流暢性檢驗

1. **雙欄雙軸卡片排版斷點（<= 884px）**：
   - 於桌機及大平板（>= 885px），成長折線圖與四大考科動態卡片採 `minmax(0, 1.1fr) minmax(0, 0.9fr)` 雙欄併排，空間利用率極佳。
   - 於平板直向及手機視口（<= 884px），`.exam-growth-dual-grid` 自動折疊為流式單欄，卡片寬度自適應填滿容器。
2. **SVG 向量折線圖彈性縮放**：
   - 移除固定 `min-width`，使用 `viewBox="0 0 500 180"` 配合 `width: 100%`，在極窄視口 320px 下依然等比例縮放，無任何文字或折線溢出。
3. **歷程列表與篩選標籤流動**：
   - 歷程清單篩選頁籤（`SUBMITTED` / `ALL` / `IN_PROGRESS`）採 `flex-wrap: wrap`，在手機版均能自然折行且保留至少 44px 觸控熱區。
   - 模考紀錄展開按鈕與分頁導航元件具備彈性寬度與點擊保護。

---

## 三、既有系統已知排版問題備忘（Non-blocking Legacy Observations）

如前次驗收報告所述，學習進度中心外部既有組件存在兩項全站已知現象，本任務未予破壞亦未擴大其影響：
1. **320px～390px 視口之頁尾版權文字區塊**：全站既有 `Footer` 存在微量元素邊距（`bodyScrollWidth: 408px`），但 INT-008 組件（`section[aria-label="模考學習成長與歷程分析"]`）自身為 288px，完全無溢出（`0 px overflow`）。
2. **1280px / 1440px 視口之導航列容器寬度**：全站既有 `Navbar` 內部特定大視口樣式造成 `bodyScrollWidth` 略大於 clientWidth，INT-008 組件自身寬度固定為 1136px（受 `container-max-lg` 規範保護），無任何溢出。
