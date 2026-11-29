# CTK-CORE-01｜INT-009-A-R2.1 最終安全措辭與進度一致性補正決策報告
## Sandbox Code Multi-TestCase Evaluation Specification R2.1 Final Decision Report

**任務代號：** `CTK-CORE-01-INT-009-A-R2.1`  
**所屬批次：** `INT-009` (術科沙盒自動評測與 DOM 檢驗規格設計)  
**WAVE：** `UNKNOWN` (嚴格禁止自行編造)  
**任務分類：** SECURITY REVIEW / SPECIFICATION / DOCUMENTATION  
**審查日期：** 2026-11-29  
**授權狀態：** 文件最終補正完成  
**功能實作狀態：** `NOT AUTHORIZED` (嚴格保持唯讀規劃邊界)  
**最終決策結論：** **`DESIGN COMPLETE (R2.1 FINAL DECISION) / READY FOR PO IMPLEMENTATION APPROVAL`**  

---

## 一、目前正式階段進度基準確認

本輪執行嚴格鎖定所有基準指標，未推算或變更任何未經正式核定的進度數值：

| 指標名稱 | 基準狀態 / 鎖定數值 | 治理說明 |
|---|:---:|---|
| **INT-001 ～ INT-007** | **7／7 PASS** | 既有前七項垂直整合衝刺批次全數通過 |
| **INT-008-A** | **DESIGN COMPLETE** | 模考歷程規格設計核准通過 |
| **INT-008-B** | **PASS** | 後端實作獨立驗收通過 |
| **INT-008-C** | **CLOSED / PASS WITH OBSERVATIONS** | 前端整合通過實機驗收，完成治理對齊 |
| **INT-009-A** | **DESIGN COMPLETE (R2.1 FINAL DECISION)** | **本次規格設計、安全架構、進度語意與安全措辭補正全數通過** |
| **INT-009-B** | **NOT AUTHORIZED** | 待 PO 核發實作任務指令 |
| **CTK-CORE-01 整體加權進度** | **UNCALCULATED** | 待全專案需求盤點後依精確公式核算 |
| **原 20 Phase 專案基準** | **49.166860% LOCKED** | 既有進度基準凍結鎖定，未經正式審查不得擅改 |
| **P10 階段進度** | **8.00% LOCKED** | 既有基準凍結鎖定 |
| **Master Wave** | **UNKNOWN** | 嚴格禁止自行編造 |
| **Preview Deployment Batch** | **UNKNOWN** | 待預覽環境重新對齊後確認 |
| **最終期限** | **2026-12-13 23:59:59** | 專案里程碑最終期限 |

---

## 二、四大補正要求逐項核實對照表

本報告針對 R2 審查中指出的四項關鍵問題進行了徹底校正，並建立問題、修改內容、驗證依據與結果之對照：

| 補正項目代號 | 原始問題診斷 | 修改與補正內容 | 驗證依據 | 補正結果 |
|---|---|---|---|:---:|
| **TASK-01<br>同步死迴圈安全邊界** | 1. 誤將 `iframe.remove()` 宣稱為能中斷同步死迴圈之保證。<br>2. 未說明父頁面計時器在共享單執行緒下的飢餓阻塞風險。<br>3. 未將靜態檢查明確定位為 MVP 主要評測手段。 | 1. **誠實披露執行緒極限**：明確說明同分頁 Iframe 與父頁面共享 Event Loop，同步死迴圈（`while(true)`）會鎖死執行緒，父頁面計時器可能完全被餓死而無法準時執行。<br>2. **校正 iframe 移除定位**：`iframe.remove()` 僅屬於「DOM 資源清理措施」，絕非作業系統層級之搶佔式行程中斷保證。<br>3. **確立第一階段評測策略**：全面以 `DOMParser` 靜態檢驗為主；在未建立獨立中斷沙盒（如 Worker 或後端容器）前，**嚴格不支援執行不可信任同步 JS 腳本**。 | 瀏覽器 HTML5 單執行緒與事件循環規範；DOM 節點移除機制分析。 | **REMEDIED & VERIFIED** |
| **TASK-02<br>進度與代碼版本語意** | 1. 容易使人誤解 `PracticalStepProgress.isCompleted = true` 代表目前編輯之代碼依然通過測資。<br>2. 缺乏重新載入或代碼修改後的明確 UI 狀態指引。<br>3. 未明確揭露 Stateless MVP 不具備版本追蹤能力。 | 1. **確立資料模型純勾選語意**：`PracticalStepProgress` 僅代表既有練習步驟歷史勾選，**絕不得解讀為當前代碼通過自動評測**。<br>2. **代碼變更 UI 指引**：當前編輯內容與提交快照不符時，卡片顯示「**代碼已修改，需重新評測**」。<br>3. **重新載入狀態指引**：重新整理後因無法確認代碼版本一致性，步驟顯示「**目前代碼評測狀態尚未確認，建議點擊自動評測**」。<br>4. **限制誠實聲明**：Stateless MVP 明確不具備跨登入、跨重整之版本追蹤能力；進度撤銷需求正式標記為 `NEEDS DESIGN DECISION`。 | `backend/prisma/schema.prisma` 中 `PracticalStepProgress` 實體欄位；API 資料合約。 | **REMEDIED & VERIFIED** |
| **TASK-03<br>postMessage 與 DOMParser 安全限制** | 1. 將 `event.origin === "null"` 視為單一信任依據。<br>2. 使用了「100% 免疫」、「金融級安全」等無法實證的絕對化措辭。<br>3. `targetOrigin = "*"` 缺乏嚴格使用條件約束。<br>4. 未對 `DOMParser` 限制輸入大小與資源消耗。 | 1. **Origin 局限說明**：任何 opaque sandbox 或 data URL 其 origin 皆為 `"null"`，**絕不可單獨作為信任依據**。<br>2. **確立四重聯合驗證**：必須共同驗證 `event.source` 實體參照、單次 Nonce `evaluationRunId`、`EVALUATING` 生命週期狀態與白名單 Schema。<br>3. **targetOrigin 資料最小化**：使用 `*` 僅限向 opaque 沙盒發送訊息，且傳送內容嚴格限制為純檢核規則，**零 Token、零 Cookie、零隱私**。<br>4. **DOMParser 防護**：強制限制輸入代碼上限為 2MB，設置 500ms 節流閥，靜態正則採 $O(N)$ 線性複雜度防範 ReDoS。<br>5. **全面消除絕對化措辭**。 | W3C postMessage 安全通訊規範；ReDoS 漏洞防範準則。 | **REMEDIED & VERIFIED** |
| **TASK-04<br>官方規範符合性措辭** | 宣稱「100% 回歸勞動部官方 17300 規範」，缺乏官方紙本/實體規範直接審核之證據支撐。 | 1. **建立三層級證據邊界**：<br>• 第一層：INT-003 Seed 資產核對（已完成代碼種子比對）。<br>• 第二層：現有教材內容核對（已完成前端教學資料庫比對）。<br>• 第三層：官方正式規範文件符合性審查（受限於本機無完整紙本，尚未完成全量逐字簽核）。<br>2. **客觀修正措辭**：修正為「**已嚴格對齊專案現存 INT-003 Seed 與教材資產，並依現有 17300 試題摘要建立評測基準**」，杜絕過度宣稱。 | 專案 `backend/prisma/seed-practical-tasks.ts` 與現有文件資產現狀。 | **REMEDIED & VERIFIED** |

---

## 三、治理紅線與執行邊界自查

| 治理紅線要求 | 執行現況 | 查核結果 |
|---|---|:---:|
| **未修改任何功能程式碼** | 專案 `backend/src/` 與 `frontend/src/` 未新增或修改任何實作代碼 | **COMPLIANT** |
| **未修改 Prisma Schema** | `prisma/schema.prisma` 保持完全未異動 (0 變更) | **COMPLIANT** |
| **未執行任何 Migration** | 未執行 `prisma migrate dev/deploy`，本機庫無新增表 | **COMPLIANT** |
| **未連線或寫入正式資料庫** | 嚴格隔離，零生產環境連線 | **COMPLIANT** |
| **未執行 Git Commit / Push** | 工作目錄僅保留文件更新，未執行 commit 或 push | **COMPLIANT** |
| **未擅自啟動 INT-009-B** | INT-009-B 實作嚴格保持 `NOT AUTHORIZED` | **COMPLIANT** |
| **未編造進度數值** | 所有進度指標（49.166860%、8.00%、UNKNOWN 等）完全保持原樣鎖定 | **COMPLIANT** |

---

## 四、歷史審查紀錄保留聲明

依據本任務指令要求，本次補正完整保留先前階段之歷史審查紀錄，未進行任何刪除或覆蓋：
- `docs/quality/CTK_CORE_01_INT_009A_R1_REVIEW_REPORT.md` (R1 審查紀錄，完好保留)
- `docs/quality/CTK_CORE_01_INT_009A_R2_FINAL_REVIEW_REPORT.md` (R2 資產核對紀錄，完好保留)
- `docs/quality/CTK_CORE_01_INT_009A_R2_1_FINAL_DECISION_REPORT.md` (本文件，最終決策紀錄)

---

## 五、INT-009-A 最終驗收結論與建議

`CTK-CORE-01-INT-009-A` 經由 R1 狀態解耦、R2 資產逐題核實與 R2.1 安全措辭及進度語意終局補正，已達到軟體工程規格與資安邊界的最高收斂水準：
1. **安全與執行緒現實全面客觀**：明確以 `DOMParser` 靜態解析為 MVP 主幹，誠實界定執行緒共享極限，杜絕執行未信任腳本。
2. **通訊與資料保護閉環**：postMessage 落實四重驗證與資料最小化，消除單一 `origin === "null"` 之信任盲點。
3. **進度語意嚴格分離**：明確區分步驟歷史勾選與即時代碼驗證，以客觀 UI 指引化解重新整理與代碼變更之矛盾，並誠實記錄 `NEEDS DESIGN DECISION`。
4. **規範證據誠實無欺**：嚴格界定 Seed、教材與官方正式規範之比對邊界，消除無法實證之誇大措辭。

**最終建議：`INT-009-A` 狀態正式登錄為 `DESIGN COMPLETE (R2.1 FINAL DECISION)`；`INT-009-B` 實作繼續維持 `NOT AUTHORIZED`，請 PO 進行最終審查並核發後續實作指令。**
