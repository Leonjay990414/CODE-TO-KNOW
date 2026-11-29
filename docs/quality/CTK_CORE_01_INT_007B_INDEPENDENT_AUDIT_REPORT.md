# CTK-CORE-01-INT-007-B 最終獨立驗收與證據核對報告

**任務代號：** CTK-CORE-01-INT-007-B-AUDIT  
**稽核性質：** READ-ONLY FINAL AUDIT & INDEPENDENT VERIFICATION  
**稽核時間：** 2026-11-26 21:00:41 ~ 21:01:22 (UTC+8)  
**基準分支：** `develop` (HEAD: `6191c652715a4ac225dacb61525fd4a80b706ef1`)  
**執行模式：** 純唯讀檢查（零程式碼修改、零測試修改、零 Migration、零 DB 寫入、零 commit/push）

---

## 一、最終判定

### **PASS**

經獨立實地執行編譯、單元測試、全域離線測試、INT-006 回歸測試，並深入逐行比對原始程式碼、API 權限中介層、併發防護及 Git 差異，九項驗收門檻全部實體成立（Exit Code 0、28/28 測試檔案、365/365 測試項目 100% 通過、零未授權資料庫變更）。

---

## 二、測試證據表

各項指令均於本機 Windows PowerShell 環境逐一獨立執行，未合併執行，實際紀錄如下：

| 項次 | 驗收項目 | 實際執行命令 | 執行時間戳 (Start ~ End) | Exit Code | Test Files (P/F) | Tests (P/F) | 備註 / Warning / Skipped |
|:---:|:---|:---|:---|:---:|:---:|:---:|:---|
| **1** | **Backend TypeScript Check** | `node backend/node_modules/typescript/bin/tsc -p backend/tsconfig.json --noEmit` | `21:00:41.077` ~ `21:00:44.301` | **0** | N/A | N/A | 無任何型別錯誤或警告，耗時 3.2s |
| **2** | **Backend Build** | `npm --prefix backend run build` | `21:00:50.345` ~ `21:00:54.304` | **0** | N/A | N/A | `tsc` 編譯生成 `dist/` 成功，耗時 4.0s |
| **3** | **弱點核心專屬測試** | `npm --prefix backend exec vitest run tests/weakness-diagnosis.test.ts` | `21:01:01.022` ~ `21:01:03.454` | **0** | **1 / 0** | **21 / 0** | NUM-01~08、新鮮度、排序、冷卻全數通過 |
| **4** | **Backend 完整離線測試** | `npm --prefix backend run test:offline` | `21:01:17.752` ~ `21:01:22.316` | **0** | **28 / 0** | **365 / 0** | 28 個測試檔、365 個測試案例 100% 通過，0 失敗、0 略過 |
| **5** | **INT-006 回歸測試** | `npm --prefix backend exec vitest run tests/int006-student-analytics-and-wrong-questions.test.ts` | `21:01:09.706` ~ `21:01:12.847` | **0** | **1 / 0** | **8 / 0** | 學習進度與錯題統計回歸全數通過 |

---

## 三、INT-007-A V2.2 規格符合度表

| 稽核項目 | 規格標準 | 程式碼實作依據 (檔案路徑與行號) | 符合度判定 |
|:---|:---|:---|:---:|
| **弱點指數 $WI$ 公式** | $WI = (1-R_{acc}) \times 40 + \min(1, \frac{N_{bk}}{10}) \times 35 + \min(1, \frac{N_{rec}}{5}) \times 25$ | `backend/src/modules/students/weaknessDiagnosis.service.ts#L462-L469` | **PASS** |
| **少於 5 題抗早熟判定** | $N_{att} < 5$ 強制狀態為 `INSUFFICIENT_DATA`，指定 $WI = 0.0$；$N_{att} = 0$ 為 `NO_DATA` | `backend/src/modules/students/weaknessDiagnosis.service.ts#L431-L456` | **PASS** |
| **Unique Question ID 去重** | $N_{attempted}$ 採 `distinctAttemptedQuestionIds.size`，同一題多次作答不灌水成熟度 | `backend/src/modules/students/weaknessDiagnosis.service.ts#L371-L391` | **PASS** |
| **REVIEWING 狀態折半** | $N_{backlog} = N_{unresolved} + 0.5 \times N_{reviewing}$，`MASTERED` 算 0 | `backend/src/modules/students/weaknessDiagnosis.service.ts#L394-L420`, `#L460` | **PASS** |
| **168h 近期錯誤時間窗** | $T \ge T_{now} - 168\text{h}$，加權計算 $N_{rec} = N_{rec,unres} + 0.5 \times N_{rec,rev}$ | `backend/src/modules/students/weaknessDiagnosis.service.ts#L399-L423` | **PASS** |
| **快照新鮮度判定** | 比對測驗提交時間、錯題異動時間，以及近期錯題超過 1 小時滑動窗口重算 | `backend/src/modules/students/weaknessDiagnosis.service.ts#L240-L276` | **PASS** |
| **樂觀鎖防舊快照覆蓋** | 寫入前檢查 DB `dataWatermark > current watermark`，若過期則捨棄舊寫入 | `backend/src/modules/students/weaknessDiagnosis.service.ts#L533-L551` | **PASS** |
| **Single-Flight 併發防禦** | 記憶體級 `inFlightMap` 合併相同 `userId:subjectId` 請求，杜絕高頻緩存擊穿 | `backend/src/modules/students/weaknessDiagnosis.service.ts#L158-L163`, `#L228-L234` | **PASS** |
| **兩階段排序優先級** | 階段一：CRITICAL $\to$ MODERATE $\to$ NO_DATA $\to$ INSUFFICIENT $\to$ STEADY $\to$ EXCELLENT；階段二：同群組依 $WI$ 降序或考科代碼排序 | `backend/src/modules/students/weaknessDiagnosis.service.ts#L592-L635` | **PASS** |
| **壞 JSON 安全降級容錯** | `safeParseWeaknessTags` 與 `safeParseSuggestedAction` 在壞資料時安全回傳 null，並觸發熔斷防禦 | `backend/src/modules/students/weaknessDiagnosis.schema.ts#L57-L81`, `weaknessDiagnosis.service.ts#L190-L202` | **PASS** |
| **10 秒重算防抖冷卻** | `recalculateWeaknessAnalysis` 限制同用戶 10 秒內僅能觸發 1 次，超額拋出 429 | `backend/src/modules/students/weaknessDiagnosis.service.ts#L132-L138` | **PASS** |
| **使用者 ID 強制綁定** | Controller 完全強制使用 `req.user!.id`，絕不信任 client 傳入之任意 `userId` | `backend/src/modules/students/student.controller.ts#L102, L119, L137` | **PASS** |

### NUM-01～NUM-08 數值測試獨立核對

在 `backend/tests/weakness-diagnosis.test.ts#L54-L108` 中，8 個測試直接覆蓋 V2.2 規格：
- **NUM-01**：$N_{att}=10, R_{acc}=0.80, N_{unres}=2, N_{rev}=0, N_{rec}=0 \implies WI = 15.0$ (`EXCELLENT_MASTERY`) $\implies$ **PASS**
- **NUM-02**：$N_{att}=15, R_{acc}=0.70, N_{unres}=2, N_{rev}=4, N_{rec}=3.0 \implies WI = 41.0$ (`MODERATE_WEAKNESS`) $\implies$ **PASS**
- **NUM-03**：$N_{att}=20, R_{acc}=22/30=0.733, N_{unres}=0, N_{rev}=0, N_{mas}=8, N_{rec}=0 \implies WI = 10.7$ (`EXCELLENT_MASTERY`) $\implies$ **PASS**
- **NUM-04**：$N_{att}=5, R_{acc}=0.80, N_{unres}=1, N_{rev}=0, N_{rec}=1.0 \implies WI = 16.5$ (`EXCELLENT_MASTERY`) $\implies$ **PASS**
- **NUM-05**：$N_{att}=25, R_{acc}=0.60, N_{unres}=6, N_{rev}=2, N_{rec}=0 \implies WI = 40.5$ (`MODERATE_WEAKNESS`) $\implies$ **PASS**
- **NUM-06**：$N_{att}=20, R_{acc}=0.85, N_{unres}=1, N_{rec}=1.0 \implies WI = 14.5$ (`EXCELLENT_MASTERY`) $\implies$ **PASS**
- **NUM-07**：$N_{att}=50, R_{acc}=0.20, N_{unres}=12, N_{rev}=4, N_{rec}=8.0 \implies WI = 92.0$ (`CRITICAL_WEAKNESS`) $\implies$ **PASS**
- **NUM-08**：$N_{att}=3 (<5) \implies WI = 0.0$ (`INSUFFICIENT_DATA`) $\implies$ **PASS**

---

## 四、API、權限、資料隔離與併發安全檢查

1. **路由中介層：** 全域 `authenticate` 強制驗證 JWT；`POST /weakness-analysis/recalculate` 套用 `rejectForgedOwnerFields(['id', 'userId', 'user'], { resourceName: '弱點診斷' })`。
2. **IDOR 橫向越權防護：** 所有查詢及重算操作之 `studentId` 皆強制源自 `req.user!.id`，前端傳送之偽造欄位一律無效。
3. **並行與防穿透：** Single-Flight 記憶體級合併請求 + 10 秒 API 防抖冷卻，完全杜絕 Cache Stampede 與運算 DoS。

---

## 五、Git 狀態與環境安全

- **分支：** `develop`
- **HEAD：** `6191c652715a4ac225dacb61525fd4a80b706ef1`
- **資料庫保護：** 零 Prisma Schema 修改、零 Migration 產生與執行、零 Production Database 連線與寫入。

---

## 六、技術限制與已知風險

1. Single-Flight 與 10 秒 Rate Limiting 係以行程內記憶體 `Map` 實作；多節點叢集環境需額外引入分散式協調（如 Redis）。
2. 目前運算針對「科目（Subject）」維度進行第一階段分析；章節/知識點維度之多層分析留待後續批次擴充。

---

## 七、INT-007-C 銜接與治理狀態

- **技術銜接狀態：** **READY**（API 與 DTO 契約完整）。
- **授權狀態：** **NOT AUTHORIZED**（在 PO 正式授權前嚴禁開始前端程式碼實作）。
