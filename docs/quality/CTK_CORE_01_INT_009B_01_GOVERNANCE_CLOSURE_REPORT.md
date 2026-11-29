# CTK-CORE-01｜INT-009-B-01-GOVERNANCE-CLOSURE
# B-01 獨立驗收後治理文件一致性校正報告

**任務代號：** `CTK-CORE-01-INT-009-B-01-GOVERNANCE-CLOSURE`  
**WAVE：** UNKNOWN（依專案規範嚴禁自行推算或編造）  
**BATCH：** INT-009  
**TASK 階段：** B-01-GOVERNANCE-CLOSURE  
**任務性質：** DOC / GOVERNANCE / READ-ONLY CODE VERIFICATION  
**授權狀態：** AUTHORIZED  
**完成日期：** 2026-11-29  
**核定結論：** **CONSISTENCY VERIFIED & CLOSED**  

---

## 一、目前階段進度基準（嚴格鎖定無變更）

| 指標項目 | 數值 / 狀態 | 治理備註 |
|---|---|---|
| INT-001～007 | 7/7 PASS | 專案正式基準 |
| INT-008-A | DESIGN COMPLETE | 專案正式基準 |
| INT-008-B | PASS | 專案正式基準 |
| INT-008-C | CLOSED / PASS WITH OBSERVATIONS | 專案正式基準 |
| INT-009-A | DESIGN COMPLETE (R2.1 FINAL) | 專案正式基準 |
| INT-009-B-01 | PASS WITH OBSERVATIONS | 獨立稽核正式核定 |
| **本次治理校正** | **PASS / CLOSED** | **治理文件一致性完成校正** |
| INT-009-B-02 | NOT AUTHORIZED | 嚴格維持未授權 |
| INT-009-B-03 | NOT AUTHORIZED | 嚴格維持未授權 |
| CTK-CORE-01 整體加權進度 | UNCALCULATED | 嚴禁自行推算 |
| 原 20 Phase 基準 | 49.166860% LOCKED | 嚴禁更動 |
| P10 階段進度 | 8.00% LOCKED | 嚴禁更動 |
| Master Wave | UNKNOWN | 嚴禁編造 |
| Preview Deployment Batch | UNKNOWN | 嚴禁編造 |
| 最終期限 | 2026-12-13 23:59:59 | 嚴禁更動 |

---

## 二、本次校正目的

依據 `CTK-CORE-01-INT-009-B-01-GOVERNANCE-CLOSURE` 任務書要求，針對 INT-009-B-01 獨立稽核報告及相關交付文件，進行代碼事實與治理記錄之一致性對齊校正：
1. 確保正則長度限制、計算方式與錯誤處理以實際代碼事實為準，絕不擅改程式碼。
2. 清楚界定 500ms 節流冷卻為「提交頻率冷卻」，絕不誤稱為單次執行逾時保護，並明確標記單次執行時間與 CPU/記憶體看門狗限制尚未實作之現況。
3. 校正獨立稽核報告中之稽核項目標題為「七大稽核查核項目」（AUDIT-01 至 AUDIT-07）。
4. 嚴格確認四項 OBSERVATION 完整保留，不因文件對齊而被關閉。
5. 維持 INT-009-B-01 原驗收結論 `PASS WITH OBSERVATIONS`。

---

## 三、程式碼實際限制與行號核對

經對 `frontend/src/utils/staticEvaluationEngine.ts` 進行唯讀代碼查核，關鍵事實如下：

| 項目 | 程式碼實際事實 | 程式碼行號 | 說明與錯誤處理 |
|---|---|---|---|
| **正則模式長度上限** | `MAX_REGEX_PATTERN_LENGTH = 250` | 第 138 行 | `export const MAX_REGEX_PATTERN_LENGTH = 250;` |
| **正則長度計算方式** | `pattern.length` | 第 158 行 | `if (pattern.length > MAX_REGEX_PATTERN_LENGTH)` |
| **正則超長錯誤處理** | 回傳安全失敗物件 | 第 159 行 | `return { isSafe: false, reason: \`正規式長度超出安全上限 (${pattern.length} > ${MAX_REGEX_PATTERN_LENGTH})\` };` |
| **ReDoS 巢狀量詞檢查** | 啟發式黑名單 RegExp 陣列 | 第 163-174 行 | 檢查 `/\([^)]*[+*]\)[+*]/`、`/\([^)]*\{[0-9]+,?[0-9]*\}\)[+*]/`、`/\([^)]*[+*]\)\{[0-9]+,?[0-9]*\}/`、連續量詞等 |
| **500ms 節流機制** | 提交頻率冷卻保護 | 第 137, 742-766, 1008 行 | 於 `finally` 區塊以 `lastEvaluationCompletedTimestamp = Date.now()` 記錄完成時間；新請求判斷 `now - lastEvaluationCompletedTimestamp < throttleWindow`，小於 500ms 即回傳 `ABORTED`（`THROTTLE_ACTIVE`） |
| **單次執行時間限制** | **尚未實作** | N/A | 目前無 Promise.race 逾時強制中斷機制，亦無 Web Worker / 獨立 Process 資源中斷 |
| **CPU / 記憶體限制** | **尚未實作** | N/A | 純靜態主線程解析，除 2MB 輸入大小與 100 規則限制外，無 OS 層級 CPU/記憶體限額 |

---

## 四、修正前後文件差異對照

| 文件名稱 | 修正前描述 | 修正後事實校正描述 | 校正理由 |
|---|---|---|---|
| `docs/quality/CTK_CORE_01_INT_009B_01_IMPLEMENTATION_REPORT.md` | 正則表達式長度上限 200 字元 | 正則表達式長度上限 250 字元 (`MAX_REGEX_PATTERN_LENGTH = 250`)，並加註「啟發式安全子集檢驗，非完全消除所有理論 ReDoS」 | 以代碼第 138 行事實為準 |
| `docs/quality/CTK_CORE_01_INT_009B_01_SECURITY_TEST_REPORT.md` | 超過 200 字元模式 | 超過 250 字元模式 (`MAX_REGEX_PATTERN_LENGTH = 250`) | 與代碼常數對齊 |
| `docs/quality/CTK_CORE_01_INT_009B_01_INDEPENDENT_AUDIT_REPORT.md` | 「二、六大稽核查核項目逐項檢驗」 | 「二、七大稽核查核項目逐項檢驗」 | 完整涵蓋 AUDIT-01 至 AUDIT-07 |
| `docs/quality/CTK_CORE_01_INT_009B_01_INDEPENDENT_AUDIT_REPORT.md` | 500ms 節流冷卻未詳盡標記保護類型 | 清楚備註此為「前端提交頻率冷卻保護」，並明確記錄單次評測執行時間或 CPU/記憶體看門狗中斷機制「尚未實作」 | 杜絕將冷卻誤認為單次執行逾時防護 |
| `docs/quality/CTK_CORE_01_INT_009B_01_ACCEPTANCE_DECISION.md` | 500ms 節流冷卻（未標記冷卻型態） | 500ms 提交頻率節流冷卻（冷卻時間戳鎖定；非單次執行時間或看門狗限制） | 精確界定防禦機制邊界 |

---

## 五、七大稽核查核項目一致性

確認獨立稽核報告完整包含並核對 AUDIT-01 至 AUDIT-07：
- **AUDIT-01：** DOM 解析一致性查核（跨環境 DOMParser / SimpleDocument 抽象、選擇器、未閉合容錯）。
- **AUDIT-02：** 正則安全與 ReDoS 防護查核（250 字元上限、啟發式巢狀量詞檢查、不宣稱完全消除）。
- **AUDIT-03：** 資源限制與抗 DoS 防禦查核（2MB、100 條規則、500ms 提交頻率冷卻、併發鎖原子釋放、標明無執行逾時機制）。
- **AUDIT-04：** 評測結果正確性與狀態機正交性查核（三維解耦、FATAL/CRITICAL 聚合、防假通過）。
- **AUDIT-05：** 零 JavaScript 執行安全驗證（無 eval/new Function，注入 script/onload/onerror 測試全域變數零污染）。
- **AUDIT-06：** 測試與編譯獨立重驗記錄（單元測試 13/13 PASS、離線全量 404/404 PASS、Vite build 成功，Exit Code 均為 0）。
- **AUDIT-07：** Git 與架構治理檢查（develop 分支、零越權 commit/push/merge、零 Schema/Migration 變更、Task Register 一致）。

---

## 六、四項 OBSERVATION 保留確認

確認 `CTK_CORE_01_INT_009B_01_DEFECT_REGISTER.md` 與獨立稽核報告中，四項觀察事項全數維持 **OPEN** 保留狀態，未被擅自關閉：
1. **OBS-009B01-01 (ReDoS 啟發式限制)：** 保持 OPEN。明確記錄啟發式黑名單無法理論上保證 100% 消除未知 ReDoS 模式，B-02 官方題組規則庫必須由官方靜態審定，嚴禁接受外部任意動態正則。
2. **OBS-009B01-02 (SimpleDocument 選取器支援範圍)：** 保持 OPEN。記錄備援解析器支援基礎 CSS 選取器，官方題組規則請維持標準簡潔語法。
3. **OBS-009B01-03 (COMPUTED_STYLE 靜態字串限制)：** 保持 OPEN。記錄第一階段純靜態免腳本解析無法計算繼承樣式與 CSS 優先權。
4. **OBS-009B01-04 (UTF-8 與特殊 Unicode 測試擴充建議)：** 保持 OPEN。記錄後續 B-02/B-03 可持續擴充極限 UTF-8 與特殊萬國碼測試案例。

---

## 七、Git 狀態與治理檢查

1. **Git 分支：** `develop`
2. **Git HEAD：** `d89511b95d84094ff6b9c6b82c8ca35f0a716d66`
3. **未追蹤/修改狀態：** 僅更新相關文件與任務登記簿，未執行任何 `git commit`、`git push` 或分支合併。
4. **未執行事項確認：**
   - 零功能程式碼修改。
   - 零 Prisma Schema 修改與 Migration。
   - 零連線 Supabase 或正式資料庫。
   - 零啟動 INT-009-B-02 或 INT-009-B-03。

---

## 八、最終治理核定

**核定結論：**
- `CTK-CORE-01-INT-009-B-01-GOVERNANCE-CLOSURE`：**PASS / CLOSED**。
- `INT-009-B-01` 原驗收結論維持：**PASS WITH OBSERVATIONS**。
- `INT-009-B-02` 與 `INT-009-B-03` 維持：**PROPOSED / NOT AUTHORIZED**。
- 專案進度維持：**UNCALCULATED**。
