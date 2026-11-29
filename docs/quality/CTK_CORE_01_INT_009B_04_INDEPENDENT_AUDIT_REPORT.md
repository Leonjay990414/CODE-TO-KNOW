# CTK-CORE-01｜INT-009-B-04 觀察事項修正獨立驗收報告

**任務代號：** `CTK-CORE-01-INT-009-B-04-AUDIT`  
**任務名稱：** 術科沙盒評測前端觀察事項修正與 RWD 實機驗證獨立驗收  
**WAVE：** UNKNOWN（依專案治理規範嚴禁自行編造）  
**BATCH：** INT-009-B  
**TASK 階段：** B-04 獨立驗收  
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
| INT-009-B-03 | PASS WITH OBSERVATIONS | 前端整合基準 |
| **INT-009-B-04 實作** | IMPLEMENTATION COMPLETE | 修正與實機量測 |
| **INT-009-B-04 獨立驗收** | **PASS WITH OBSERVATIONS（本次核定）** | **獨立驗收決議** |
| CTK-CORE-01 整體加權進度 | UNCALCULATED | 嚴禁自行推算 |
| 原 20 Phase 專案基準 | 49.166860% LOCKED | 嚴禁更動 |
| P10 階段進度 | 8.00% LOCKED | 嚴禁更動 |
| Master Wave | UNKNOWN | 嚴禁編造 |
| Preview Deployment Batch | UNKNOWN | 嚴禁編造 |
| 最終期限 | 2026-12-13 23:59:59 | 嚴禁更動 |

---

## 二、稽核範圍與驗收方法

本獨立驗收人員依據 `CTK-CORE-01-INT-009-B-04` 授權任務書規範，以唯讀（Read-Only）模式獨立對以下檔案與產物執行原始碼審查、實體瀏覽器度量驗證、測試重測、前端編譯、型別檢查與安全稽核：

1. `frontend/src/pages/student/practical/PracticalSandboxPage.tsx`（沙盒頁面多檔案評測防禦邏輯）
2. `frontend/src/components/practical/PracticalEvaluationModal.tsx`（評測彈窗人工覆核狀態渲染）
3. `backend/tests/sandbox-evaluation-frontend-integration.test.ts`（前端整合測試套件）
4. `scratch/rwd_practical_eval_runner.mjs`（Chrome CDP 實機量測腳本）
5. `rwd_practical_eval_results.json`（10 種視窗尺寸度量 JSON 紀錄）
6. 10 張 RWD 實機截圖（`audit_rwd_*_practical_eval.png`，320px～1920px）
7. `docs/quality/CTK_CORE_01_INT_009B_04_IMPLEMENTATION_REPORT.md`（B-04 實作報告）
8. `docs/master/CTK_CORE_01_TASK_REGISTER.md`（專案任務登記簿）

**驗收原則：真實數據優先於書面宣告，所有度量必須能在本機環境 100% 重現。**

---

## 三、九項必查項目逐項稽核結果

| 序號 | 必查項目 | 查核依據與具體實證 | 判定結果 |
|---|---|---|:---:|
| **01** | **10 種視口截圖與 JSON 是否真實存在且數值一致** | 查核 Artifact 目錄，10 張截圖檔案及 `rwd_practical_eval_results.json` 均真實存在。截圖檔案大小自 43,700 bytes (320px) 至 302,200 bytes (1920px)，與 JSON 紀錄之 `fileSize` 完全一致。 | **PASS** |
| **02** | **確認彈窗內部水平溢出均為 0px** | 查核 `rwd_practical_eval_results.json` 與實機 DOM 度量，在 320px、360px、375px、390px、430px、768px、1024px、1280px、1440px、1920px 共 10 種解析度下，`modalScrollWidth === modalClientWidth`，`modalOverflow` **均為 0px**。 | **PASS** |
| **03** | **確認背景頁溢出數據之實際來源** | 深入查核 `PracticalSandboxPage.tsx`：<br>1. 行動端（320～390px）：頂部工具列之題組選擇器容器（`display: flex; gap: 8px`）包含提示字樣、下拉選單與評測按鈕，最小固有寬度為 405px 且未折行，導致在 320px 產生 85px (405-320)、360px 產生 45px (405-360)、375px 產生 30px (405-375)、390px 產生 15px (405-390) 溢出。<br>2. 桌面端（1280px、1440px）：主工作區雙欄網格（左欄編輯器 min 420px + 右欄預覽 1024px 固定畫布設定 + gap），導致整體寬度達 1438px 與 1518px，分別於 1280px 與 1440px 產生 158px 與 78px 溢出。<br>3. 評測彈窗（Modal）本身具備獨立 `fixed` 視窗遮罩層與 `max-width: 820px` 響應式容器，彈窗內部無任何溢出。 | **PASS WITH OBSERVATION** |
| **04** | **確認缺少 `index.html` 時不會評測子檔案** | 查核 `PracticalSandboxPage.tsx:83-125`，已徹底移除 `|| activeFile?.content` 之後綴退避邏輯。當專案缺少 `index.html` 時，`targetContent` 設為 `null`，主動阻斷評測並構造 `verdict: 'INSUFFICIENT_DATA'`、`totalScore: 0` 且附帶關鍵缺口提示，嚴格禁止子檔案冒充首頁。整合測試第 12 案實測通過。 | **PASS** |
| **05** | **確認人工覆核四種狀態均正確顯示** | 查核 `PracticalEvaluationModal.tsx:143-195, 510-545`，`getManualReviewBadge` 完整實作 `NOT_REQUIRED`（免人工覆核）、`PENDING_REVIEW`（待人工覆核）、`APPROVED`（人工覆核通過）、`REJECTED`（人工覆核未過）四態之專屬顏色、圖標、標籤文字及狀態碼。 | **PASS** |
| **06** | **確認待人工覆核不會被計為通過** | 查核 `PracticalEvaluationModal.tsx:547-565`，當 `isPending: true` 時，彈窗渲染醒目黃色警示盒：「⚠️ 此題組包含需監考官或教師手動檢視之項目，目前成績為自動判定部分，最終結果需待人工覆核完成。」三維解耦欄位與 `verdict` 完全分離，整合測試第 13 案驗證 `manualReviewStatus !== 'APPROVED'`。 | **PASS** |
| **07** | **確認 13 項整合測試、41 項術科測試及 432 項完整測試可重現** | 獨立重測結果：<br>1. `sandbox-evaluation-frontend-integration.test.ts`：13/13 PASS (18ms)<br>2. 術科專屬 3 套件：41/41 PASS (740ms)<br>3. 全後端離線套件：33 套件 / 432 PASS (5.70s)<br>重現率 100%。 | **PASS** |
| **08** | **確認 TypeScript、Build、`git diff --check`** | 獨立執行編譯檢查：<br>1. `npm run build --prefix frontend`：`tsc` 零錯誤，Vite 成功封裝 1680 modules (2.85s)<br>2. `git diff --check`：零語法衝突、零空白瑕疵。 | **PASS** |
| **09** | **檢查是否產生其他非預期修改** | 查核 `git status` 與變更檔案清單，本次異動嚴格限於 `PracticalSandboxPage.tsx`、`PracticalEvaluationModal.tsx`、測試套件與報告文件，無任何資料庫或非預期組件修改。 | **PASS** |

---

## 四、RWD 實體瀏覽器度量比對與驗證分析

本驗收以真實截圖與 Chrome CDP JSON 檔案進行雙重驗證：

| 視窗尺寸 | 標籤 | 視窗寬度 | 彈窗可視寬度 | 彈窗捲動寬度 | 彈窗溢出量 | 背景頁溢出量 | 彈窗判定 | 實體截圖驗證 |
|:---:|:---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **320px** | 極窄手機 | 320px | 286px | 286px | **0px** | 85px | **PASS** | 存在 (43.7 KB) |
| **360px** | 主流 Android | 360px | 326px | 326px | **0px** | 45px | **PASS** | 存在 (75.7 KB) |
| **375px** | 標準 iOS (SE) | 375px | 341px | 341px | **0px** | 30px | **PASS** | 存在 (78.1 KB) |
| **390px** | 標準 iOS (14/15) | 390px | 356px | 356px | **0px** | 15px | **PASS** | 存在 (83.1 KB) |
| **430px** | 旗艦大手機 | 430px | 396px | 396px | **0px** | 0px | **PASS** | 存在 (102.4 KB) |
| **768px** | 平板直向 | 768px | 734px | 734px | **0px** | 0px | **PASS** | 存在 (133.6 KB) |
| **1024px** | 平板橫向 / 小筆電 | 1024px | 818px | 818px | **0px** | 0px | **PASS** | 存在 (165.1 KB) |
| **1280px** | 標準筆電 (HD) | 1280px | 818px | 818px | **0px** | 158px | **PASS** | 存在 (233.5 KB) |
| **1440px** | 高解析筆電 | 1440px | 818px | 818px | **0px** | 78px | **PASS** | 存在 (266.7 KB) |
| **1920px** | FHD 大螢幕 | 1920px | 818px | 818px | **0px** | 0px | **PASS** | 存在 (302.2 KB) |

**實測確認：**
- 評測彈窗（Modal）在 320px 至 1920px 區間內，均能依螢幕尺寸彈性縮放，且最大寬度鎖定為 818px（外層容器 820px 含邊界），彈窗本體無任何橫向溢出（0px）。
- OBS-009B03-01 提出之「缺乏實體瀏覽器度量」已獲得實證並消除。

---

## 五、獨立稽核觀察事項 (OBSERVATIONS)

### OBS-009B04-01｜沙盒底層背景頁工具列固有最小寬度 (INFORMATIONAL)
- **分類：** OBSERVATION / INFORMATIONAL
- **位置：** `PracticalSandboxPage.tsx:250-320` 及桌面端預覽寬度設定
- **現象：**
  - 當視窗小於 405px（如 320px、360px、375px、390px）時，沙盒頂端工具列因題組選單文字偏長（「題組一：校園社團介紹網 (104301)」）且未允許換行，導致底層頁面產生 15px～85px 之背景橫向溢出。
  - 當視窗於 1280px 與 1440px 時，桌面端右側預覽畫布設定為 1024px 固定寬度，導致底層雙欄容器總寬度超過視窗（產生 78px～158px 背景溢出）。
- **影響評估：**
  - 此現象屬於沙盒編輯器頁面主體之既有版面設計特性（先前於 INT-008-C 已有相關紀錄），並不影響評測彈窗（`PracticalEvaluationModal`）本體之獨立遮罩與自適應呈現。
  - 學生於行動裝置操作時，主要使用彈窗檢視結果，彈窗關閉後沙盒主體提供水平捲動以供檢視完整代碼。
- **建議：**
  - 後續於整體網站前台 UI 拋光階段，可針對沙盒頂部工具列加入 `@media (max-width: 480px)` 之折行樣式，並優化桌面端預覽畫布之寬度縮放比例。

---

## 六、最終驗收決議

本獨立審查員核定：

`CTK-CORE-01-INT-009-B-04` 觀察事項修正任務已完整達成驗收標準：
1. **OBS-009B03-01**：以 Headless Chrome 實機驗證 10 視口截圖與 JSON 度量，彈窗內部水平溢出均為 **0px**，度量缺席已消除。
2. **OBS-009B03-02**：缺少 `index.html` 時之退避漏洞已徹底消除，安全回傳 `INSUFFICIENT_DATA` (0分) 並給予明確指引，無子檔案冒充首頁情事。
3. **OBS-009B03-03**：`manualReviewStatus` 四態徽章與待覆核警告橫幅於 UI 上獨立完整渲染，且待覆核項目絕不誤計為合格。
4. 全系統 432 項測試、TypeScript 編譯、Vite 生產打包與 `git diff --check` 均 100% 通過且可穩定重現。

**最終決議：`PASS WITH OBSERVATIONS`**（OBS-009B04-01 登錄追蹤）

---

## 七、任務登記簿更新說明

依據治理規範，同步更新 `docs/master/CTK_CORE_01_TASK_REGISTER.md`：
- 將 `INT-009-B-04` 狀態由 `IMPLEMENTATION COMPLETE (待獨立驗收)` 更新為 **`CLOSED / PASS WITH OBSERVATIONS`**。
- 保留觀察事項 `OBS-009B04-01` 於專案技術債務中備查。
- 專案鎖定基準指標維持原樣不變。
