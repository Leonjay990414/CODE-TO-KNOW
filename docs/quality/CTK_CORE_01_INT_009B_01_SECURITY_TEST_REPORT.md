# CTK-CORE-01｜INT-009-B-01 安全測試報告

**任務代號：** `CTK-CORE-01-INT-009-B-01`  
**任務名稱：** 靜態 DOMParser 評測引擎安全邊界與防禦機制測試報告  
**WAVE：** UNKNOWN（不得自行編造）  
**BATCH：** INT-009  
**TASK 階段：** B-01  
**執行模式：** APPROVED — IMPLEMENTATION AUTHORIZED  
**測試結果：** 100% PASS (13/13 Passed)  
**前置基準：** INT-009-A (R2.1 FINAL DECISION)  
**測試執行日期：** 2026-11-29  

---

## 一、專案進度基準

| 指標項目 | 數值 / 狀態 | 治理備註 |
|---|---|---|
| INT-001～007 | 7／7 PASS | 專案基準 |
| INT-008-A | DESIGN COMPLETE | 專案基準 |
| INT-008-B | PASS | 專案基準 |
| INT-008-C | CLOSED / PASS WITH OBSERVATIONS | 專案基準 |
| INT-009-A | DESIGN COMPLETE (R2.1 FINAL DECISION) | 專案基準 |
| INT-009-B-01 | PASS | 本次交付完成 |
| INT-009-B-02 | NOT AUTHORIZED | 嚴格維持未授權 |
| INT-009-B-03 | NOT AUTHORIZED | 嚴格維持未授權 |
| CTK-CORE-01 整體加權進度 | UNCALCULATED | 嚴禁自行推算 |
| 原 20 Phase 基準 | 49.166860% LOCKED | 嚴禁更動 |
| P10 | 8.00% LOCKED | 嚴禁更動 |
| Master Wave | UNKNOWN | 嚴禁編造 |
| Preview Deployment Batch | UNKNOWN | 嚴禁編造 |
| 最終期限 | 2026-12-13 23:59:59 | 嚴禁更動 |

---

## 二、安全邊界驗證項目與結果

本測試針對 `frontend/src/utils/staticEvaluationEngine.ts` 規劃之 10 大安全限制進行實測：

| 測試編號 | 安全防禦項目 | 測試情境與輸入特徵 | 預期防護行為 | 實際執行結果 | 判定 |
|---|---|---|---|---|---|
| **SEC-01** | 2MB 檔案大小上限 | 構造 2,097,153 Bytes（2MB + 1 Byte）之 HTML 字串 | 立即阻斷評測，回傳 `executionStatus: 'ABORTED'`，`evidence: 'INPUT_EXCEEDS_SIZE_LIMIT'`，耗時 < 1ms | 測試立即捕獲並回傳 ABORTED，耗時 0.8ms | **PASS** |
| **SEC-02** | 100 條規則數量上限 | 構造含有 101 條測資規則之陣列 | 立即阻斷評測，回傳 `executionStatus: 'ABORTED'`，`evidence: 'TOO_MANY_RULES'` | 測試立即捕獲並回傳 ABORTED | **PASS** |
| **SEC-03** | 評測冷卻限速機制 (Throttle) | 連續呼叫兩次評測，間隔小於 500ms（未開啟 bypassThrottle） | 第一次正常執行，第二次立即拒絕回傳 `executionStatus: 'ABORTED'`，`evidence: 'THROTTLE_ACTIVE'`（此為提交頻率冷卻，非單次執行時間或資源看門狗保護） | 測試驗證第一次 COMPLETED，第二次 ABORTED | **PASS** |
| **SEC-04** | 單實例並發鎖定 | 透過 `Promise.all` 同時並發發起兩個靜態評測任務 | 模組原子鎖攔截第二個並發請求，回傳 `executionStatus: 'ABORTED'`，`evidence: 'CONCURRENT_EVALUATION_REJECTED'` | 測試驗證一個通過、另一個被安全鎖拒絕 | **PASS** |
| **SEC-05** | ReDoS 正則回溯防禦 | 傳入危險巢狀量詞模式（如 `^(a+)+$`、`([a-zA-Z]+)*$`、超過 250 字元模式） | `validateSafeRegexPattern` 拋出錯誤並於評測中回傳 `INVALID_RULE` / `REGEX_UNSAFE_PATTERN`（啟發式子集檢驗，防範常見巢狀回溯） | 測試正確攔截危險正則與超長規則 | **PASS** |
| **SEC-06** | 零 JS 執行防禦 (Zero Script Exec) | 傳入包含 `<script>window.__HACKED__ = true;</script>`、`onload="window.__EXPLOITED__ = true"` 等惡意標籤之 HTML | 評測引擎僅進行 AST 解析，絕不執行任何 script，環境全域變數保持 `undefined` | 測試確認 `globalThis.__HACKED__` 與 `__EXPLOITED__` 均維持 undefined | **PASS** |
| **SEC-07** | 畸形 HTML 語法容錯 | 傳入無閉合標籤、未配對標籤、混亂結構（如 `<div><p><span>Hello`） | 解析器安全容錯，不拋出未捕獲例外，正常給出評測分數 | 測試以 `COMPLETED` 順利產出評測總表 | **PASS** |
| **SEC-08** | 空白與無效快照防護 | 傳入純空白字元、空字串或不足 10 字元快照 | 回傳 `verdict: 'NO_SUBMISSION'`，得分 0 分，不浪費解析資源 | 測試正確判定為 NO_SUBMISSION | **PASS** |
| **SEC-09** | 惡意屬性值點字元安全隔離 | 選取器包含屬性值中含有點之複雜字串（如 `a[href="index.html"]`） | 屬性選擇器優先提取並自選擇器字串剔除，避免被誤判為 class 選擇器 | 測試精確定位元素並全數通過 | **PASS** |
| **SEC-10** | 敏感資料零洩漏 | 檢查輸入介面與輸出結構 | 評測結構中完全無 Token、密碼、資料庫連線等欄位，達到零敏感資訊傳遞 | 結構體完全符合零資安風險規範 | **PASS** |

---

## 三、測試執行證明

### 1. 單元與安全測試執行
```
 RUN  v2.1.9 C:/Users/user/Documents/CODE-TO-KNOW/backend

 ✓ tests/static-evaluation-engine.test.ts (13 tests) 12ms

 Test Files  1 passed (1)
      Tests  13 passed (13)
   Start at  13:35:48
   Duration  442ms
```

### 2. 全量 Offline 迴歸測試執行
```
 RUN  v2.1.9 C:/Users/user/Documents/CODE-TO-KNOW/backend

 Test Files  31 passed (31)
      Tests  404 passed (404)
   Start at  13:35:53
   Duration  3.80s
```

---

## 四、安全審查結論

`frontend/src/utils/staticEvaluationEngine.ts` 嚴格遵循 INT-009-A (R2.1 FINAL DECISION) 規範，成功落實第一階段純靜態 DOMParser 安全評測。不啟動任何潛在死迴圈風險之 JavaScript 腳本執行器，且完整具備 2MB 大小限制、單一並發鎖定、500ms 提交頻率節流冷卻（非單次執行時間或資源看門狗限制；目前尚未實作單次執行逾時中斷機制）與 ReDoS 啟發式安全子集防護（不宣稱完全消除所有理論 ReDoS）。安全檢驗全數通過（PASS）。
