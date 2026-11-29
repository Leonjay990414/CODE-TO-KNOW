# CTK-CORE-01｜INT-009-B-03 術科沙盒評測前端整合獨立驗收報告

**任務代號：** `CTK-CORE-01-INT-009-B-03-AUDIT`  
**任務名稱：** 術科沙盒評測前端整合獨立驗收與安全稽核  
**WAVE：** UNKNOWN（依專案治理規範嚴禁自行編造）  
**BATCH：** INT-009-B  
**TASK 階段：** B-03 獨立驗收  
**模式：** READ-ONLY INDEPENDENT AUDIT  
**稽核日期：** 2026-11-29  
**驗收結論：** **`PASS WITH OBSERVATIONS`**  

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
| **INT-009-B-03 實作** | IMPLEMENTATION COMPLETE | 前端整合基準 |
| **INT-009-B-03 獨立驗收** | **PASS WITH OBSERVATIONS（本次核定）** | 獨立驗收決議 |
| CTK-CORE-01 整體加權進度 | UNCALCULATED | 嚴禁自行推算 |
| 原 20 Phase 專案基準 | 49.166860% LOCKED | 嚴禁更動 |
| P10 階段進度 | 8.00% LOCKED | 嚴禁更動 |
| Master Wave | UNKNOWN | 嚴禁編造 |
| Preview Deployment Batch | UNKNOWN | 嚴禁編造 |
| 最終期限 | 2026-12-13 23:59:59 | 嚴禁更動 |

---

## 二、稽核範圍與驗收方法

本獨立驗收人員依據 `CTK-CORE-01-INT-009-B-03` 授權任務書規範，獨立對以下檔案與產物執行唯讀原始碼審查、邊界測試重測、前端編譯、型別檢查與安全稽核：

1. `frontend/src/components/practical/PracticalEvaluationModal.tsx`（評測結果視窗組件）
2. `frontend/src/components/practical/index.ts`（組件匯出點）
3. `frontend/src/pages/student/practical/PracticalSandboxPage.tsx`（沙盒頁面整合）
4. `frontend/src/utils/staticEvaluationEngine.ts`（靜態 DOMParser 核心引擎）
5. `frontend/src/data/officialPracticalRules.ts`（官方術科評測規則庫）
6. `backend/tests/sandbox-evaluation-frontend-integration.test.ts`（前端整合測試套件）
7. `docs/quality/CTK_CORE_01_INT_009B_03_IMPLEMENTATION_REPORT.md`（B-03 實作報告）
8. `docs/master/CTK_CORE_01_TASK_REGISTER.md`（專案任務登記簿）

**驗收原則：實際證據優先於實作報告中的自我宣稱。嚴禁未經實測之推論。**

---

## 三、十二項必查項目逐項稽核結果

| 序號 | 稽核項目 | 查核依據與具體實證 | 判定結果 |
|---|---|---|---|
| **01** | **評測按鈕是否呼叫正確引擎** | 查核 `PracticalSandboxPage.tsx:287, 495, 754`，頂部工具列、編輯器工具列及彈窗重新評測均呼叫 `handleStartEvaluation`，內部直接執行 `evaluateTaskHtml(selectedTaskId, targetContent)`，無自造重複引擎。 | **PASS** |
| **02** | **五大官方題組是否使用正確規則** | 查核 `officialPracticalRules.ts:984-998`，`normalizeTaskId` 正確將 1~5 映射至 104301~104305 專屬規則庫；整合測試 1~5 題全數通過且規則 ID 與官方出處精準對應。 | **PASS** |
| **03** | **多檔案題組只評測 `index.html` 是否漏判** | 現有 35 條官方規則檢核重點為首頁版面容器、橫幅 Logo、跑馬燈、導覽列、iframe 宣告、頁尾與標題，均屬首頁主框架範疇。鎖定 `index.html` 不跨檔案拼接避免選擇器污染，並於彈窗明確標註 `targetFileName`（如「首頁主框架」）。極端 edge case 詳見 OBS-009B03-02。 | **PASS WITH OBSERVATION** |
| **04** | **六大狀態是否正確區分** | `PracticalEvaluationModal.tsx:88-138` 明確依 `verdict` 分流為 `ALL_PASSED`、`PARTIALLY_PASSED`、`FAILED`、`INSUFFICIENT_DATA`、`EVALUATION_ERROR`。三維解耦欄位 `manualReviewStatus` 視覺呈現詳見 OBS-009B03-03。 | **PASS WITH OBSERVATION** |
| **05** | **資料不足是否可能被錯誤計入通過** | 查核 `staticEvaluationEngine.ts:809-831`，小於 15 字元或非 HTML 即判定 `INSUFFICIENT_DATA`，`totalScore` 為 0，`passedCount` 為 0；整合測試第 4 節及第 8 節驗證絕不回傳 `ALL_PASSED` 或 `PARTIALLY_PASSED`。 | **PASS** |
| **06** | **500ms 節流及並行鎖是否存在繞過** | 具備雙層防線：前端 `PracticalSandboxPage.tsx:71-77` 依據 `isEvaluating` 與 `lastEvalTimestamp` 攔截；引擎層 `staticEvaluationEngine.ts:771-787` 亦強制校驗 `activeEvaluations` 與 `lastEvaluationTimestamp`。 | **PASS** |
| **07** | **2MB 限制是否作用於評測輸入** | 查核 `staticEvaluationEngine.ts:792-806`，使用 `new TextEncoder().encode(rawHtml).length` 計算精確位元組數；整合測試第 5 節以 2.1MB 輸入驗證成功觸發 `EVALUATION_ERROR`。 | **PASS** |
| **08** | **是否執行學生提交的 JavaScript** | 查核引擎全生命週期僅依賴 `new window.DOMParser().parseFromString(rawHtml, 'text/html')`（瀏覽器原生安全規格下不執行 `<script>`）與純靜態正則/字串比對，零 `eval`，零 DOM 實體掛載。 | **PASS** |
| **09** | **結果視窗狀態、資料與關閉機制** | 查核 `PracticalEvaluationModal.tsx`，點擊遮罩、右上角叉叉及底部關閉鈕均觸發 `onClose`；得分、規則數、耗時及關鍵缺口警示均正常渲染，無資料錯置。 | **PASS** |
| **10** | **RWD 是否有實際瀏覽器驗證證據** | 實測本地 Chrome CDP（127.0.0.1:9222）目前無遠端除錯連線，且本批次未產出專屬 CDP 實機截圖與度量檔案；依任務書指示「無法實測時明確標記 NOT VERIFIED，不得只依 CSS 推測 0px 溢出」。詳見 OBS-009B03-01。 | **NOT VERIFIED (OBSERVATION)** |
| **11** | **評測分數計算與官方規則一致性** | 查核五大題組每題 7 條規則，單題權重總和均恰為 100 分；具備 FATAL 致命違規一票否決機制（凡 FATAL 失敗即強制 verdict 為 FAILED）。 | **PASS** |
| **12** | **未測試錯誤處理與非預期輸入** | 查核非法題號（安全回傳 INSUFFICIENT_DATA）、undefined HTML（空字串容錯）、畸形標籤（DOMParser 容錯解析）、正則長度上限（250 字元截斷防 ReDoS），容錯防禦完整。 | **PASS** |

---

## 四、五大題組官方規則與實際評測核對

| 題組代碼 | 官方題組名稱 | 規則數 | 官方權重總和 | 示範骨架評測結果 | 負向違規扣分攔截 |
|---|---|---|---|---|---|
| **17300-104301** | 校園社團介紹網 | 7 條 | 100 分 | **ALL_PASSED (100分)** | 缺少 iframe 觸發 FATAL 違規並產出 Critical Gap 報告 |
| **17300-104302** | 運動廣場連結網 | 7 條 | 100 分 | **ALL_PASSED (100分)** | 橫幅主標題文字錯誤精準扣分 (15分) 並給予修正建議 |
| **17300-104303** | 國家公園介紹網 | 7 條 | 100 分 | **ALL_PASSED (100分)** | 驗證 park.mp3 背景音樂與 carousel 輪播圖片元素 |
| **17300-104304** | 網路行銷購物網 | 7 條 | 100 分 | **ALL_PASSED (100分)** | 驗證 0401.mp3 背景音樂與精品購物主標題文字 |
| **17300-104305** | 書曼的旅遊相簿 | 7 條 | 100 分 | **ALL_PASSED (100分)** | 驗證 0501.mp3 音樂、marquee 跑馬燈與 album 連結 |

---

## 五、測試執行與質量檢查實證

### 1. B-03 前端整合測試套件 (11 項測試)
- **指令：** `npm run test:offline --prefix backend -- tests/sandbox-evaluation-frontend-integration.test.ts`
- **實測結果：** **1 passed (1)**，**11 passed (11)**，耗時 822ms。

### 2. 全後端離線回歸測試 (33 套件 / 430 測試)
- **指令：** `npm run test:offline --prefix backend`
- **實測結果：** **33 passed (33)** 套件，**430 passed (430)** 測試全數通過，耗時 5.00s。

### 3. 前端 TypeScript 與生產封裝 (Vite Build)
- **指令：** `npm run build --prefix frontend`
- **實測結果：** `tsc` 零型別錯誤，`vite build` 成功轉換 1680 modules，成功產出 `dist/`，耗時 2.52s。

### 4. Git Diff 語法檢查
- **指令：** `git diff --check`
- **實測結果：** 零語法衝突、零空白瑕疵。

### 5. Git 版本庫狀態追蹤
- **Branch：** `develop`
- **HEAD：** `d89511b95d84094ff6b9c6b82c8ca35f0a716d66`
- **Working Tree：** 遵循治理限制，**未執行任何 git commit、push 或 merge**，所有異動均妥善保留於工作區。

---

## 六、獨立稽核觀察事項 (OBSERVATIONS)

### OBS-009B03-01｜RWD 實體瀏覽器度量缺席 (NOT VERIFIED)
- **分類：** OBSERVATION / MAJOR
- **現象：** 實作報告宣稱全解析度 0px 水平溢出，但經查目前本地無 Chrome CDP 遠端連線，且專案尚未建立 B-03 彈窗專屬之 CDP 實機截圖與量測 JSON。
- **影響：** 雖然靜態 CSS 已設定自適應與彈性滾動，但缺乏實體瀏覽器渲染度量證據。依任務書要求，明確標記為 **NOT VERIFIED**。
- **建議：** 後續預覽環境或整體驗收階段，以 Chrome CDP 批次執行彈窗 10 視口截圖與 DOM 溢出量測。

### OBS-009B03-02｜多檔案題組非首頁編輯時的 Fallback 邏輯邊界
- **分類：** OBSERVATION / MINOR
- **檔案：** `PracticalSandboxPage.tsx:86-88`
- **現象：** `project.files['index.html']?.content || activeFile?.content || ''` 當專案不存在 `index.html` 時會退回目前編輯之子檔案，造成以子檔案跑首頁規則。
- **影響：** 現有題組預載皆保證存在 `index.html`，目前不致產生實質 bug，但後續可加強空值防禦。

### OBS-009B03-03｜三維解耦之 `manualReviewStatus` 視覺層未獨立渲染
- **分類：** OBSERVATION / MINOR
- **檔案：** `PracticalEvaluationModal.tsx`
- **現象：** 彈窗狀態徽章目前僅綁定 `summary.verdict`，未獨立呈現 `summary.manualReviewStatus`（如 `PENDING_REVIEW`）。
- **影響：** 目前五大題組 35 條官方規則均為純自動評測規則（`manualReviewRequired` 未啟用），因此不影響當前題組判定；建議未來若導入需人工閱卷之進階題目時，於 UI 補充人工覆核提示標章。

---

## 七、最終驗收決議

本獨立審查員核定：

`CTK-CORE-01-INT-009-B-03` 術科沙盒評測前端整合任務之核心功能、五大題組規則對接、安全防護（零 JS 執行、2MB 上限、500ms 節流冷卻）、資料契約與回歸測試全數通過，3 項觀察事項已完整登錄追蹤。

**最終決議：`PASS WITH OBSERVATIONS`**

---

## 八、任務登記簿更新說明

依據治理規範，同步更新 `docs/master/CTK_CORE_01_TASK_REGISTER.md`：
- 將 `INT-009-B-03` 正式標記為 **`PASS WITH OBSERVATIONS`**（3 項 OBSERVATIONS 登錄追蹤）。
- 所有鎖定進度指標嚴格維持不變。
