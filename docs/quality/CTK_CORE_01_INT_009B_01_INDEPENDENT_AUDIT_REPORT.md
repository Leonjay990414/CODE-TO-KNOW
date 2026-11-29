# CTK-CORE-01｜INT-009-B-01 獨立驗收與安全稽核報告
## Independent Read-Only Acceptance & Security Audit Report

**任務代號：** `CTK-CORE-01-INT-009-B-01-IA`  
**WAVE：** UNKNOWN（依專案規範嚴禁自行推算或編造）  
**BATCH：** INT-009  
**TASK：** Independent Read-Only Audit  
**驗收模式：** READ-ONLY AUDIT ONLY  
**驗收對象：** INT-009-B-01 靜態 DOMParser 評測引擎實作  
**前置任務：** INT-009-B-01 實作完成回報  
**稽核日期：** 2026-11-29  
**稽核結論：** **PASS WITH OBSERVATIONS**

---

## 一、專案核心進度基準（嚴格鎖定無變更）

| 指標項目 | 數值 / 狀態 | 治理備註 |
|---|---|---|
| INT-001～007 | 7／7 PASS | 專案正式基準 |
| INT-008-A | DESIGN COMPLETE | 專案正式基準 |
| INT-008-B | PASS | 專案正式基準 |
| INT-008-C | CLOSED / PASS WITH OBSERVATIONS | 專案正式基準 |
| INT-009-A | DESIGN COMPLETE (R2.1 FINAL DECISION) | 專案正式基準 |
| **INT-009-B-01** | **PASS WITH OBSERVATIONS** | **本次獨立唯讀稽核通過** |
| INT-009-B-02 | NOT AUTHORIZED | 嚴格未授權，等待 PO 核准 |
| INT-009-B-03 | NOT AUTHORIZED | 嚴格未授權，等待 PO 核准 |
| CTK-CORE-01 整體加權進度 | UNCALCULATED | 嚴禁自行推算 |
| 原 20 Phase 基準 | 49.166860% LOCKED | 嚴禁更動 |
| P10 階段進度 | 8.00% LOCKED | 嚴禁更動 |
| Master Wave | UNKNOWN | 嚴禁編造 |
| Preview Deployment Batch | UNKNOWN | 嚴禁編造 |
| 最終期限 | 2026-12-13 23:59:59 | 嚴禁更動 |

---

## 二、七大稽核查核項目逐項檢驗

### AUDIT-01：DOM 解析一致性查核
1. **跨環境解析抽象：**
   - 瀏覽器環境中优先調用原生 `window.DOMParser`，使用標準瀏覽器 C++ 底層解析器，兼具高效能與標準 HTML5 相容性。
   - 在 Node.js / Vitest 測試環境中，模組內建輕量化 `SimpleDocument` 與 `SimpleElement`（由 `parseHtmlToSimpleDoc` 生成），無外部重型依賴（如 jsdom）。
2. **標籤結構與語法容錯：**
   - 支援空標籤（Void Tags，如 `img`, `iframe`, `br`, `hr`, `input` 等）之自閉合機制。
   - 未閉合標籤（如 `<div><p><span>文字</div>`）能自動依據層級閉合，不引發例外中斷。
   - 標籤內部多屬性提取採用正則比對，正確處理雙引號、單引號與無引號屬性值。
3. **選擇器實作：**
   - 支援 Tag 選擇器、ID 選擇器（`#id`）、Class 選擇器（`.class`）與多種屬性選取器（`[attr="value"]`, `[attr*="value"]`, `[attr^="value"]`, `[attr$="value"]`, `[attr]`）。
   - 支援父子層級選取器（`header > img`）與後代選取器（`nav a`）。
   - 特別針對屬性值中含有點符號之選取器（如 `a[href="index.html"]`）進行了優先抽離屬性選擇器再清除之機制，避免被錯誤識別為 `.html` class 選擇器。
4. **解析失敗或不支援策略防禦：**
   - 若解析發生例外，頂層捕獲並回傳 `executionStatus: 'ABORTED'`，`verdict: 'EVALUATION_ERROR'`，絕對不會將解析失敗誤判為 PASS。

### AUDIT-02：正則安全與 ReDoS 防護查核
1. **`validateSafeRegexPattern` 實作：**
   - 限制模式長度上限為 `MAX_REGEX_PATTERN_LENGTH = 250` 字元。
   - 檢測危險的巢狀量詞模式（例如 `\([^)]*[+*]\)[+*]`、`\([^)]*\{[0-9]+,?[0-9]*\}\)[+*]`、連續重複量詞等）。
   - 測試確認成功攔截 `(a+)+`、`(.*)*`、`([a-zA-Z]+)+`、`a{1,5}{1,5}`。
2. **安全邊界界定：**
   - 報告中未宣稱「完全消除 ReDoS」，而是明確載明為「防範常見巢狀量詞與過長表達式之安全子集檢驗」。
   - 在後續 INT-009-B-02 官方規則庫制定中，所有規則均應經過靜態審定，不接受學生端任意自訂的動態正則表達式。

### AUDIT-03：資源限制與抗 DoS 防禦查核
1. **2MB 大小上限：**
   - 使用標準 `TextEncoder().encode(rawHtml).length` 計算精準 UTF-8 位元組大小，對於多位元組中文字元與 Emoji 計算無失真。超過 2MB 立即在 0.8ms 內阻斷並回傳 `ABORTED`（`INPUT_EXCEEDS_SIZE_LIMIT`）。
2. **100 條規則上限：**
   - `input.rules.length > maxRules`（預設 100）立即阻斷並回傳 `ABORTED`。
3. **500ms 節流冷卻 (Throttle Cooling)：**
   - 每次評測完成後記錄 `lastEvaluationCompletedTimestamp = Date.now()`。
   - 在小於 500ms 內再次提交會被立即拒絕，回傳 `ABORTED`（`THROTTLE_ACTIVE`），並在 diagnosticReport 中附帶剩餘等待毫秒數。測試提供 `{ bypassThrottle: true }` 僅供快速單元測試。
   - 治理查核確認：此機制為「前端提交頻率冷卻保護」，並非單次評測執行時間上限，亦非 CPU 或記憶體看門狗保護；目前系統尚未實作單次評測執行時間或 CPU/記憶體看門狗中斷機制，此已知限制已明確登錄。
4. **單一評測並發鎖定 (Concurrency Lock)：**
   - 使用模組級變數 `activeEvaluationCount`，超過 1 時立即拒絕回傳 `ABORTED`。
   - 關鍵：鎖定釋放置於 `finally` 區塊（`activeEvaluationCount = Math.max(0, activeEvaluationCount - 1)`），確保在成功、驗證失敗或任何非預期例外路徑均必定原子釋放，無死鎖風險。

### AUDIT-04：評測結果正確性與狀態機正交性查核
1. **三維狀態完全解耦：**
   - `executionStatus`：生命週期狀態，正常完成為 `COMPLETED`，被資源或防禦阻斷時為 `ABORTED`。
   - `verdict`：自動評分判定，全對為 `ALL_PASSED`、及格且無致命缺陷為 `PARTIALLY_PASSED`、未達標或有 FATAL 缺陷為 `FAILED`、超限或異常為 `EVALUATION_ERROR`、輸入不足為 `INSUFFICIENT_DATA`。
   - `manualReviewStatus`：維持獨立維度，不因自動評測通過而自動變更為 APPROVED。
2. **嚴重度與診斷報告：**
   - 規則嚴重度 `FATAL` 失敗時，強制總結果不得為 `PARTIALLY_PASSED`（即使總分 >= 60），並聚合為 `【重大缺陷】`。
   - `CRITICAL` 失敗聚合為 `【嚴重扣分】`。
3. **邊界防假通過：**
   - 空白輸入（少於 15 字元或無 HTML 標籤）自動回傳 `INSUFFICIENT_DATA`，得分為 0，零假通過。
   - 無效規則（缺少 ruleId 或 strategy）自動阻斷回傳 `ABORTED` / `EVALUATION_ERROR`，得分為 0。

### AUDIT-05：零 JavaScript 執行安全驗證
1. **無動態執行機制：**
   - 程式碼中完全未引入 `eval()`、`new Function()` 或 DOM `onclick` 事件調度。
   - `parseHtmlToSimpleDoc` 與 `parseDocument` 僅建構 AST 或 Document 物件，不掛載到瀏覽器中具備執行權限的 Active Window / Frame。
2. **實測防護證明：**
   - 測試用例中注入 `<script>globalThis.__pwned_marker__ = 'ATTACK_SUCCESSFUL';</script>`、`<body onload="...">`、`<img onerror="...">`。
   - 評測執行後斷言驗證 `globalThis.__pwned_marker__` 與 `globalThis.__xss_marker__` 均嚴格維持 `undefined`，確認零腳本執行危害。

### AUDIT-06：測試與編譯獨立重驗記錄

| 檢驗命令 | 預期標準 | 實際獨立執行結果 | 退出碼 | 判定 |
|---|---|---|:---:|:---:|
| `npm run test --prefix backend -- tests/static-evaluation-engine.test.ts` | 13 項測試全數 PASS | 13 passed (13), 耗時 11ms | `0` | **PASS** |
| `npm run test:offline --prefix backend` | 全量無回歸 (31 檔案, 404 測試) | 31 passed (31), 404 passed (404), 耗時 4.06s | `0` | **PASS** |
| `npm run build --prefix frontend` | 0 TypeScript Error, Vite 打包成功 | 0 錯誤, built in 2.34s | `0` | **PASS** |

### AUDIT-07：Git 與架構治理檢查
1. **Git 分支與 HEAD 檢驗：**
   - 分支為 `develop`，HEAD 指向 `d89511b95d84094ff6b9c6b82c8ca35f0a716d66`。
2. **零越權提交：**
   - 本次作業完全未執行 `git commit`、`git push` 或 `git merge`。
3. **Option A 零 Schema 變更：**
   - 未修改 `prisma/schema.prisma`，未新增任何 migration 檔案，未連線或寫入 Supabase 生產庫。
4. **Task Register 一致性：**
   - `docs/master/CTK_CORE_01_TASK_REGISTER.md` 正確登錄 `INT-009-B-01` 為 PASS，`INT-009-B-02` 與 `INT-009-B-03` 保持 `NOT AUTHORIZED`。

---

## 三、缺陷與觀察項彙整

- **BLOCKER：** 0 項
- **CRITICAL：** 0 項
- **MAJOR：** 0 項
- **MINOR：** 0 項
- **OBSERVATION：** 4 項（詳見 `CTK_CORE_01_INT_009B_01_DEFECT_REGISTER.md`）
  - OBS-009B01-01：ReDoS 採用啟發式安全黑名單，後續 B-02 官方規則庫應由官方審定，嚴禁接受外部任意動態正則。
  - OBS-009B01-02：`SimpleDocument` 備援解析器支援基礎 CSS 選取器，官方題組規則請維持標準簡潔語法。
  - OBS-009B01-03：`COMPUTED_STYLE` 為第一階段靜態樣式字串抓取，無法計算動態繼承樣式，符合第一階段規格。
  - OBS-009B01-04：後續 B-02 整合時可持續擴充極限 UTF-8 與特殊萬國碼測試案例。

---

## 四、最終驗收決策

**決策：** **PASS WITH OBSERVATIONS**  
所有強制安全限制、三維狀態正交性、零腳本執行及單元測試均 100% 驗證通過。4 項觀察事項已完整登錄並提供後續整合指引，無任何阻礙驗收之重大缺陷。
