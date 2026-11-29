# CTK-CORE-01｜INT-008-A 測試與驗收計畫書
## Test & Acceptance Plan for Mock Exam History & Growth Analytics

- **任務代號：** `CTK-CORE-01-INT-008-A`
- **報告類型：** QUALITY ASSURANCE & ACCEPTANCE TEST PLAN
- **基準分支：** `develop`
- **基準 HEAD：** `d89511b95d84094ff6b9c6b82c8ca35f0a716d66`
- **測試策略：** 分層防禦 (Layered Testing) — 單元測試 + 整合測試 + 資安 IDOR 穿透 + 實機 CDP 跨解析度驗收
- **預定執行階段：** INT-008-B (後端實作) 與 INT-008-C (前端整合與驗收)

---

## 一、測試分層架構與驗收閘門 (Testing Strategy)

```mermaid
flowchart LR
    subgraph Level1["Level 1: 單元測試"]
        T1["算分與考科聚合邏輯"]
        T2["消長狀態判定機 (3態)"]
        T3["分頁與排序純函數"]
    end

    subgraph Level2["Level 2: 資料庫整合測試"]
        T4["80題快照關聯查詢"]
        T5["未完成模考隔離過濾"]
        T6["時間序列折線組裝"]
    end

    subgraph Level3["Level 3: 安全與權限驗證"]
        T7["跨學生 IDOR 存取阻斷"]
        T8["偽造身分欄位拋棄"]
        T9["教師跨班級越權檢查"]
    end

    subgraph Level4["Level 4: 實機瀏覽器與 RWD 驗收"]
        T10["10 種解析度 0px 溢出"]
        T11["空資料與單次提示狀態"]
        T12["圖表互動與無障礙熱區"]
    end

    Level1 --> Level2 --> Level3 --> Level4
```

---

## 二、十二大核心測試案例矩陣 (Test Scenarios Matrix)

| 測試編號 | 測試場景名稱 | 測試層級 | 測試前置資料與輸入條件 | 預期執行結果與驗收標準 | 失敗判定條件 |
|:---:|---|:---:|---|---|---|
| **TC-01** | **無模考紀錄空狀態** | 整合 / 前端 | 註冊新學生帳號，未曾參加任何模擬考 (`records.length = 0`) | API 回傳 `totalRecords = 0`，`timeline = []`，`hasSufficientData = false`；前端呈現引導卡片，不拋出 JavaScript 錯誤 | 前端白屏、圖表崩潰或顯示 `NaN` |
| **TC-02** | **單次模考基準狀態** | 整合 / 前端 | 學生僅完成 1 次模考（得分 70 分） | API 回傳 `sampleCount = 1`，標註為基準次數；前端列表展示該次成績，圖表區友善提示「請再完成 1 次模考以啟用成長趨勢線」 | 試圖繪製單點趨勢折線導致除以零例外 |
| **TC-03** | **多次模考成長曲線** | 整合測試 | 學生依序完成 3 次模考（65分 → 72.5分 → 85分） | API 回傳時間序列正序排列；`scoreDeltaFromBaseline = +20.0`；`overallTrend = 'UPWARD'`；折線圖正確標繪三點 | 排序混亂（如降序排列導致折線圖倒流） |
| **TC-04** | **未完成與放棄模考隔離** | 整合測試 | 資料庫存有 2 筆 `SUBMITTED`、1 筆 `IN_PROGRESS`、1 筆 `ABANDONED` 紀錄 | 成績趨勢 API **完全排除** 未完成與放棄紀錄；歷程列表查詢若帶 `status=SUBMITTED` 僅回傳 2 筆，若帶 `status=ALL` 則回傳 4 筆但標記狀態標籤 | 未完成的進行中紀錄被計算為 0 分並計入趨勢圖 |
| **TC-05** | **各考科成績差異化聚合** | 整合測試 | 80 題模考中，考科 01 得分 35/35 (100%)，考科 04 得分 2.5/9 (27.8%) | `sectionBreakdown` 精確核算 4 科個別正確題數與比例；總分吻合單科加總（伺服器唯一核定） | 單科題數加總不等於 80 題，或分數與單題加總有落差 |
| **TC-06** | **考科消長判定 (改善/持平/惡化)** | 單元測試 | 輸入兩次模考考科答對率：<br>• 科目A：60% → 80% (+20%)<br>• 科目B：70% → 72% (+2%)<br>• 科目C：75% → 55% (-20%) | 狀態機精確輸出：<br>• 科目A = `IMPROVED`<br>• 科目B = `STEADY`<br>• 科目C = `REGRESSED`<br>並為科目C 產出針對性行動建議 | 閾值判定模糊，將微小波動判定為大幅進步 |
| **TC-07** | **不同 WI 規則版本相容** | 單元測試 | 輸入帶有 `algorithmVersion: "V2.2"` 之弱點資料與既有標記 | API 與前端圖表於元數據 (Meta) 中明確標示演算法版本，嚴禁無標籤混用 | 歷史演算法變更造成新舊資料直接混淆而無提示 |
| **TC-08** | **跨學生 IDOR 存取阻斷** | 安全性測試 | 學生 A 試圖呼叫 `/api/student/exam-history?userId=<student_B>` 或存取 `/api/exams/<attempt_B>/report` | 伺服器強制忽略 Query 中的 `userId`（僅取 Session）；單卷端點回傳 `403 Forbidden`，並記錄稽核日誌 | 學生 A 能藉由竄改 ID 讀取學生 B 的模考卷或分數 |
| **TC-09** | **分頁與邊界排序校驗** | 整合測試 | 學生累積 25 筆模考，請求 `page=2&pageSize=10` 與 `sortBy=score&sortOrder=asc` | 正確回傳第 11~20 筆資料，且成績依升序嚴格排列；邊界參數如 `page=0` 或 `pageSize=100` 自動拋出 `400 Bad Request` | 分頁索引越界或全量查詢引發慢查詢 (DoS) |
| **TC-10** | **API 伺服器連線失敗降級** | 前端測試 | 後端模擬回傳 500 錯誤或網路離線 | 前端進入 Graceful Degradation 錯誤狀態，展示「暫時無法取得歷史紀錄」卡片與重試按鈕，不阻斷其他功能 | 整個學習進度頁面崩潰或卡死 |
| **TC-11** | **手機 RWD 跨視口實機驗收** | 瀏覽器 CDP | 使用無頭 Chrome 於 320px、375px、430px 解析度實測 | 歷程列表自動轉為單欄縱向 Card；字體無截斷；觸控熱區 $\ge 44\text{px}$；水平滾動軸 0px 溢出 | 產生橫向滾動條（Horizontal Scrollbar）或文字重疊 |
| **TC-12** | **作答快照資料不完整容錯** | 整合測試 | 歷史舊資料中某題題庫已被刪除（`questionId = null`，觸發 `SetNull` 解耦） | 聚合服務正常由快照文字（`questionTextSnapshot`）讀取，考科依預設降級處理，系統不拋出 NullPointer 例外 | 系統因找不到關聯實體而回傳 500 錯誤 |

---

## 三、驗收執行標準與通過門檻 (Definition of Done)

INT-008 後續實作欲宣告 **PASS**，必須達成下列全部硬性指標：

1. **單元與整合測試：**
   - 新增之歷史分析測試案例（含 TC-01 ~ TC-12）100% 通過（Jest / Vitest Exit Code 0）。
   - 現有 29 個既有測試套件（379 項測試）零回歸破壞。
2. **安全性與資料隔離：**
   - 跨學生 IDOR 穿透測試 100% 阻斷，零權限洩漏。
3. **前端建置與 RWD 實機審查：**
   - `npm run build` 零 TypeScript 錯誤。
   - 使用真實 Chrome CDP 於 10 種標準解析度（320px、360px、375px、390px、430px、768px、1024px、1280px、1440px、1920px）進行實機截圖核對，確認全數 0px 橫向溢出。
4. **文檔一致性：**
   - 實作報告與交付內容 100% 吻合，無未驗證之宣稱。

---
**計畫簽核狀態：** READY FOR PO REVIEW  
**建檔日期：** 2026-11-27  
**記錄者：** Antigravity Engine (CTK-CORE-01)
