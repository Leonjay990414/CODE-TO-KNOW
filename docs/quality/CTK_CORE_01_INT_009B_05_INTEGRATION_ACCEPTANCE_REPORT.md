# CTK-CORE-01｜INT-009-B-05 術科沙盒評測系統整體整合驗收報告

**任務代號：** `CTK-CORE-01-INT-009-B-05`  
**任務名稱：** 術科沙盒評測系統整體整合與最終獨立驗收  
**WAVE：** UNKNOWN（依專案治理規範嚴禁自行編造）  
**BATCH：** INT-009-B  
**TASK 階段：** B-05（終審驗收）  
**執行模式：** INTEGRATION VERIFICATION + INDEPENDENT ACCEPTANCE  
**驗收結論：** **`PASS WITH OBSERVATIONS`**（全子任務整合通過，伴隨未關閉觀察事項持續追蹤）  
**驗收日期：** 2026-11-29  

---

## 一、專案指標與進度基準（嚴格鎖定）

| 指標項目 | 數值 / 狀態 | 治理規範說明 |
|---|---|---|
| INT-001～007 | 7／7 PASS | 專案正式基準 |
| INT-008-A | DESIGN COMPLETE | 專案正式基準 |
| INT-008-B | PASS | 專案正式基準 |
| INT-008-C | CLOSED / PASS WITH OBSERVATIONS | 專案正式基準 |
| INT-009-A | DESIGN COMPLETE (R2.1 FINAL DECISION) | 規格基準 |
| INT-009-B-01 | PASS WITH OBSERVATIONS (GOVERNANCE CLOSED) | 引擎基準 |
| INT-009-B-02 | PASS WITH OBSERVATIONS | 規則庫基準 |
| INT-009-B-03 | PASS WITH OBSERVATIONS | 前端整合基準 |
| INT-009-B-04 | CLOSED / PASS WITH OBSERVATIONS | 觀察事項修正與 RWD 實機量測 |
| **INT-009-B-05** | **CLOSED / PASS WITH OBSERVATIONS（本次核定結案）** | **整體整合終審驗收** |
| **INT-009-B 子任務進度** | **5 / 5 (100% 子任務完工)** | 僅代表 INT-009-B 任務數，不代表整體加權完成率 |
| CTK-CORE-01 整體加權進度 | **UNCALCULATED** | 嚴禁自行推算 |
| 原 20 Phase 專案基準 | **49.166860% LOCKED** | 嚴禁更動 |
| P10 階段進度 | **8.00% LOCKED** | 嚴禁更動 |
| Master Wave | **UNKNOWN** | 嚴禁編造 |
| Preview Deployment Batch | **UNKNOWN** | 嚴禁編造 |
| 最終期限 | **2026-12-13 23:59:59** | 嚴禁更動 |

---

## 二、任務目標與交付範疇

本任務為 `CTK-CORE-01-INT-009-B-05`，係對 INT-009-B 批次之四大前置任務：
- `INT-009-B-01`（靜態 DOMParser 核心評測引擎）
- `INT-009-B-02`（官方 35 條術科評測規則庫）
- `INT-009-B-03`（沙盒頁面與評測結果視窗整合）
- `INT-009-B-04`（觀察事項修正、首頁防禦與 Chrome CDP 10 視口實測）

進行全鏈路端到端（End-to-End）整體整合審查與系統級最終獨立驗收。確認評測引擎、規則庫、前端診斷視窗、三維解耦狀態機、安全邊界與 RWD 實機度量在真實環境下具備完整協同性與強韌度。

---

## 三、五大官方題組整合測試與驗證結果

依據技能檢定「網頁設計丙級 (173003B12)」官方公告規範，五大題組 35 條官方規則與端到端評測整合檢驗結果如下：

| 題組代碼 | 官方題組名稱 | 規則數 | 官方滿分 | 骨架正向評測結果 | 負向扣分/阻斷實證 | 題組隔離性校驗 |
|---|---|:---:|:---:|:---:|---|:---:|
| **17300-104301** | 校園社團介紹網 | 7 條 | 100 分 | **ALL_PASSED (100分)** | 缺少 iframe 觸發 FATAL 違規判定 FAILED | 通過 (不誤採其他題組) |
| **17300-104302** | 運動廣場連結網 | 7 條 | 100 分 | **ALL_PASSED (100分)** | 橫幅主標題文字錯誤精確扣分 (15分) | 通過 (低於 50% 相互辨識) |
| **17300-104303** | 國家公園介紹網 | 7 條 | 100 分 | **ALL_PASSED (100分)** | 移除 download 屬性判定 PARTIALLY_PASSED | 通過 |
| **17300-104304** | 網路行銷購物網 | 7 條 | 100 分 | **ALL_PASSED (100分)** | 跑馬燈錯字觸發 CRITICAL 扣分 | 通過 |
| **17300-104305** | 書曼的旅遊相簿 | 7 條 | 100 分 | **ALL_PASSED (100分)** | 移除音訊自動播放觸發規則失敗 | 通過 |

---

## 四、四大核心面向稽核實證

### A. 評測引擎與官方規則
1. **DOMParser 靜態評測：** 瀏覽器原生走 `window.DOMParser` 解析，Node.js 測試走 `SimpleDocument` 備援，全流程純靜態 AST 巡檢。
2. **官方題組精確映射：** `normalizeTaskId` 正確將 1～5 題號對齊 104301～104305，五大題組各自具備獨立評測規則。
3. **多策略支援：** 支援 `DOM_QUERY`（支援逗號選擇器群組）、`TEXT_CONTENT`、`CODE_REGEX`、`COMPUTED_STYLE` 四大檢核策略。
4. **零腳本執行：** 學生代碼中之 `<script>` 標籤一律被當作純文字節點，絕無 `eval`、`new Function` 或實體 DOM 掛載執行。
5. **明確首頁防禦：** `PracticalSandboxPage.tsx` 消除子檔案冒充首頁退避漏洞，缺少 `index.html` 時立即阻斷並回傳 `INSUFFICIENT_DATA` (0分)。

### B. 評測結果與人工覆核
1. **數據一致性：** `totalScore`、`passedCount`、`failedCount`、`totalRules`、`passRate` 數學邏輯完全一致。
2. **判決狀態機：** `ALL_PASSED`、`PARTIALLY_PASSED`、`FAILED`、`INSUFFICIENT_DATA`、`EVALUATION_ERROR` 分流明確。
3. **人工覆核獨立狀態：** `NOT_REQUIRED`、`PENDING_REVIEW`、`APPROVED`、`REJECTED` 四態獨立渲染。
4. **待覆核安全原則：** 當狀態為 `PENDING_REVIEW` 時，顯示黃色警告橫幅，且**絕不被誤計為自動通過**。
5. **繁體中文指引：** 致命缺陷警示盒（`criticalGaps`）、繁體中文改善建議（`improvementHints`）與規則展開面板均正常呈現。

### C. 安全邊界與限制
1. **2MB 上限與 100 條規則限制：** `MAX_HTML_SIZE_BYTES = 2MB`、`MAX_RULES_PER_RUN = 100` 嚴格把關。
2. **500ms 節流冷卻：** 前端與引擎雙層限速，評測結束後 `isEvaluating` 狀態必於 `finally` 區塊釋放。
3. **ReDoS 防禦邊界：** 引擎維持 250 字元上限與啟發式黑名單檢驗，專案嚴格維持「不宣稱理論上 100% 消除未知 ReDoS」之客觀資安邊界。
4. **沙盒 Iframe 隔離：** 預覽沙盒維持 `sandbox="allow-scripts allow-forms"`，標準答案隔離標章持續有效。

### D. RWD 實體瀏覽器度量與索引
經本地 Headless Chrome 158.0.8127.38 CDP 實機度量（資料來源：`rwd_practical_eval_results.json`）：

| 視窗尺寸 | 標籤代表 | 視窗寬度 | 彈窗內部溢出 (`modalOverflow`) | 背景頁溢出 (`pageOverflow`) | 彈窗判定 | 實體截圖產物檔名 |
|:---:|:---|:---:|:---:|:---:|:---:|:---|
| **320px** | 極窄手機 | 320px | **0px** | 85px* | **PASS** | `audit_rwd_320px_practical_eval.png` |
| **360px** | 主流 Android | 360px | **0px** | 45px* | **PASS** | `audit_rwd_360px_practical_eval.png` |
| **375px** | 標準 iOS (iPhone SE) | 375px | **0px** | 30px* | **PASS** | `audit_rwd_375px_practical_eval.png` |
| **390px** | 標準 iOS (iPhone 14/15) | 390px | **0px** | 15px* | **PASS** | `audit_rwd_390px_practical_eval.png` |
| **430px** | 旗艦大手機 | 430px | **0px** | 0px | **PASS** | `audit_rwd_430px_practical_eval.png` |
| **768px** | 平板直向 | 768px | **0px** | 0px | **PASS** | `audit_rwd_768px_practical_eval.png` |
| **1024px** | 平板橫向 / 小筆電 | 1024px | **0px** | 0px | **PASS** | `audit_rwd_1024px_practical_eval.png` |
| **1280px** | 標準筆電 (HD) | 1280px | **0px** | 158px* | **PASS** | `audit_rwd_1280px_practical_eval.png` |
| **1440px** | 高解析筆電 | 1440px | **0px** | 78px* | **PASS** | `audit_rwd_1440px_practical_eval.png` |
| **1920px** | FHD 大螢幕 | 1920px | **0px** | 0px | **PASS** | `audit_rwd_1920px_practical_eval.png` |

> *註：背景頁溢出（`pageOverflow`）係來自底層沙盒編輯器工具列最小固有寬度（405px）及桌面端 1024px 畫布寬度配置，此為底層頁面既有佈局，已被獨立登記為 `OBS-009B04-01` 備查；評測彈窗（Modal）本體於全解析度內部溢出均為 **0px**。

---

## 五、全量測試與建置重測結果

| 測試分類 | 執行命令 | 實際結果 | 耗時 | 質量狀態 |
|---|---|:---:|:---:|:---:|
| **B-01～B-04 術科專屬套件** | `npm run test:offline --prefix backend -- tests/static-evaluation-engine.test.ts tests/official-practical-rules.test.ts tests/sandbox-evaluation-frontend-integration.test.ts` | **3 套件 / 41 PASS** | 545ms | 100% 通過 |
| **全後端離線測試套件** | `npm run test:offline --prefix backend` | **33 套件 / 432 PASS** | 4.04s | 100% 通過 |
| **前端 TypeScript 與 Production Build** | `npm run build --prefix frontend` | **0 errors (1680 modules)** | 2.16s | 成功產出 `dist/` |
| **Git Diff 格式與空白檢驗** | `git diff --check` | **0 errors** | < 1s | 零衝突、零瑕疵 |

---

## 六、全專案未關閉觀察事項清單 (Open Observations Register)

依據治理守則，未經正式實施修復之事項不得擅自標記為 CLOSED。全專案目前登錄並持續追蹤之觀察事項如下：

| 觀察編號 | 來源批次 | 類別 | 觀察內容說明 | 當前狀態 | 處置與追蹤建議 |
|---|---|---|---|:---:|---|
| **OBS-009B01-01** | B-01 | 資安防護 | `validateSafeRegexPattern` 啟發式黑名單無法理論上保證消除未知 ReDoS 模式 | **OPEN** | 官方規則庫必須由官方靜態審定，嚴禁接受外部任意動態正則。 |
| **OBS-009B01-02** | B-01 | DOM 解析 | `SimpleDocument` 備援解析器僅支援基礎 CSS 選取器，不支援複雜 CSS3/CSS4 | **OPEN** | 正式前端環境走原生 DOMParser，題組規則維持標準語法。 |
| **OBS-009B01-03** | B-01 | 樣式提取 | `COMPUTED_STYLE` 靜態字串抓取無法計算繼承樣式與 CSS 優先權 | **OPEN** | 符合第一階段靜態免腳本規格，動態繼承留待未來沙盒動態階段。 |
| **OBS-009B01-04** | B-01 | 測試覆蓋 | 建議後續可補充多位元組 UTF-8（Emoji、特殊萬國碼）測試案例 | **OPEN** | 目前位元組計算健全，列為後續極限測試儲備。 |
| **OBS-B02-01** | B-02 | 規則容錯 | 學生相對路徑寫法容錯建議 (`./guitar_history.html` vs `guitar_history.html`) | **OPEN** | 未來規則庫可評估升級為包含性匹配 (`a[href*="..."]`)。 |
| **OBS-B02-02** | B-02 | DOM 抽象 | 輕量 DOM 選擇器逗號分割邊界（屬性值內含逗號如 `[data-val="a,b"]`） | **OPEN** | 目前 35 條官方規則無此情況，通用化時建議升級正則前瞻切分。 |
| **OBS-B02-03** | B-02 | 資安防護 | ReDoS 防護理論邊界確認（不宣稱完全消除理論風險） | **OPEN** | 客觀資安邊界聲明，持續遵循官方靜態審定原則。 |
| **OBS-B02-04** | B-02 | 評測邊界 | 動態互動行為（輪播計時、滑鼠懸停圖片互換）需依賴第二階段沙盒 | **OPEN** | 靜態評測範圍明確劃分，動態行為留待後續沙盒階段支援。 |
| **OBS-009B04-01** | B-04 | 前台佈局 | 沙盒底層背景頁工具列固有最小寬度 (405px) 導致行動端與桌面雙欄產生底層溢出 | **OPEN** | 彈窗本體 0px 溢出正常；底層頁面留待前台整體 UI 拋光階段優化折行。 |

> **已消除事項備查：**
> - `OBS-009B03-01`（RWD 實測缺席）：已由 B-04 Chrome CDP 10 視口實測消除。
> - `OBS-009B03-02`（多檔案子檔案冒充）：已由 B-04 嚴格首頁防禦消除。
> - `OBS-009B03-03`（人工覆核狀態未渲染）：已由 B-04 四態獨立徽章渲染消除。

---

## 七、最終驗收結論與建議

本獨立審查員依據所有實測證據核定：

`CTK-CORE-01-INT-009-B-05` 術科沙盒評測系統整體整合驗收之五大官方題組規則、DOMParser 靜態評測引擎、沙盒前端整合、評測結果視窗、人工覆核狀態解耦、Chrome CDP 實體瀏覽器 RWD 度量、以及全系統 432 項回歸測試與生產建置**全數通過**。9 項未關閉觀察事項已完整建檔列管追蹤。

**最終決議：`PASS WITH OBSERVATIONS`**

### 後續處置：
1. `INT-009-B` 批次之 5 個子任務（B-01～B-05）已全數達到完成狀態（5/5 完工）。
2. 同步更新 `docs/master/CTK_CORE_01_TASK_REGISTER.md`。
3. 工作區嚴格遵循治理規範，保持零 commit、零 push、零 merge、零生產資料庫變更。
