# CTK-CORE-01｜INT-008-A 模考歷程與弱點成長分析設計規格提案
## Mock Exam History & Weakness Growth Analytics Architecture Design Proposal

- **任務代號：** `CTK-CORE-01-INT-008-A`
- **報告類型：** ARCHITECTURE DESIGN SPECIFICATION
- **基準分支：** `develop`
- **基準 HEAD：** `d89511b95d84094ff6b9c6b82c8ca35f0a716d66`
- **設計範圍：**
  - B-1 模考歷程 (Exam History)
  - B-2 學習成長趨勢 (Learning Growth Trends)
  - B-3 歷史弱點比較 (Historical Weakness Comparison)
  - B-4 資料可信度與版本相容性 (Data Integrity & Versioning)
  - 模組安全性與 RBAC/IDOR 邊界 (Security Boundaries)

---

## 一、系統架構與設計策略

基於 [CTK_CORE_01_INT_008A_DATA_READINESS_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_INT_008A_DATA_READINESS_REPORT.md) 之資料庫就緒度檢驗結果，本設計採取**雙軌並行、向下相容**之核心策略：

```mermaid
flowchart TD
    subgraph DataSources["實體資料源 (Physical DB)"]
        A["ExamAttempt (80題模考總體紀錄)"]
        B["ExamAnswerSnapshot (單題作答快照 80筆)"]
        C["StudentWeaknessAnalysis (當前最新WI快照)"]
        D["Question + Subject (官方題庫與4大考科)"]
    end

    subgraph AnalyticsEngine["INT-008 歷史分析聚合引擎 (Read-Through Aggregator)"]
        E["模考歷程分頁服務"]
        F["各考科掌握度推移聚合器"]
        G["成長狀態機 (改善 / 持平 / 惡化)"]
        H["閉環行動建議導航器"]
    end

    subgraph ClientPresentation["前端可視化呈現 (Frontend UI)"]
        I["歷次模考清單 (分頁/狀態/總分)"]
        J["成績成長折線圖 (總分 & 4科掌握度)"]
        K["考科消長矩陣 (進步 vs 退步標籤)"]
        L["當前弱點雷達疊合與下一步指引"]
    end

    A --> E
    A & B & D --> F
    F --> G
    C & G --> H
    E --> I
    F --> J
    G --> K
    H --> L
```

---

## 二、歷史分析核心規格 (Specifications)

### B-1 模考歷程規格 (Exam History Specification)
1. **紀錄展示要素：**
   - **模考識別：** `attemptId` (UUID) 與試卷名稱（如 `17300 網頁設計學科全真模擬試卷`）。
   - **時間資訊：** 開始作答時間 `startedAt`、交卷時間 `submittedAt`、作答費時 `durationSeconds`（換算成 `分:秒`）。
   - **完成狀態：**
     - `SUBMITTED`：正式交卷並經伺服器計分完成。
     - `IN_PROGRESS`：測驗進行中（未交卷）。
     - `ABANDONED`：逾時未交卷或主動放棄。
   - **總體表現：** 伺服器核定總分 `score`（滿分 100 分）、及格判定 `isPassed`（`score >= 60`）、總答對題數 `correctCount`、總答錯題數 `wrongCount`、未作答題數 `unansweredCount`（$80 - (correctCount + wrongCount)$）。
   - **各考科拆解（Section Breakdown）：**
     - 四大工作項目（01 作業準備、02 應用軟體安裝及使用、03 系統軟體安裝及使用、04 資訊及網路安全）。
     - 每一考科列出：該科總題數（31 / 31 / 9 / 9）、答對數、實得分數、答對率（`accuracyRate`）。
2. **歷次比較機制：**
   - 支援與「前一次模考」進行差異比對（`scoreDelta = currentScore - previousScore`）。
   - 若為首次模考，標註為「基準成績（Baseline Attempt）」，不計算 Delta。

### B-2 學習成長趨勢規格 (Learning Growth Trends)
1. **總分時間推移趨勢：**
   - 繪製依時間正序排列之成績折線圖（最近 10 次有效模考）。
   - 基準輔助線：60 分及格紅線、80 分精熟綠線。
2. **考科掌握度變化矩陣：**
   - 將 4 大考科以多軸折線或多色柱狀圖呈現各次模考之答對率（0% ~ 100%）。
   - 追蹤特定考科是否具備持續上升或反覆震盪之趨勢。
3. **樣本不足與防早熟提示：**
   - 若完成模考次數 $< 2$ 次：
     - 圖表區展示友善提示：「目前僅完成 1 次模考，尚無法繪製成長趨勢線，請至少再完成 1 次模擬考以啟用推移分析。」
   - 若完成模考次數 $= 0$ 次：
     - 呈現引導空狀態卡片，提供「立即挑戰 80 題全真模擬考」CTA 按鈕。
4. **未完成模考處理規範：**
   - `IN_PROGRESS` 與 `ABANDONED` 狀態的紀錄**嚴禁**計入成績推移趨勢圖中，避免零分或未交卷污染學習統計曲線。
   - 在歷程列表中，未完成紀錄以灰階樣式標註，並提供「繼續作答」或「放棄並歸檔」之操作。

### B-3 歷史弱點比較與演變判定 (Weakness Evolution Specification)
依據當前資料庫能力，考科演變判定採「**客觀答對率推移法**」，將最近兩次（或最近三次加權）之考科答對率進行分類：
1. **演變三態定義：**
   - **顯著改善 (IMPROVED)：** 該考科最新模考答對率較前次提升 $\ge +10\%$，或連續兩次維持在 $80\%$ 以上。
   - **維持持平 (STEADY)：** 該考科答對率波動幅度在 $\pm 10\%$ 以內。
   - **需要加強 / 惡化 (REGRESSED)：** 該考科最新模考答對率較前次下滑 $\ge -10\%$，或答對率低於 $60\%$ 且未見提升。
2. **閉環推薦聯動：**
   - 針對判定為 `REGRESSED` 或答對率 $< 60\%$ 之考科，主動產出對應行動導向連結（如「前往該科錯題攻克」、「進行 10 題針對性練習」）。

### B-4 資料可信度與版本防禦 (Data Credibility & Versioning)
1. **零分 vs 無資料嚴格解耦：**
   - 無資料（No Data）：學生從未參加該考科作答，指標呈現 `--`，雷達圖該軸為 0 點但標註為灰色虛線。
   - 實質零分（Zero Score）：學生作答全錯，指標明確呈現 `0%`，避免誤判。
2. **未完成 vs 已完成隔離：**
   - 未交卷（`IN_PROGRESS`）的卷子絕對不可呈現預估分數，前端嚴禁自行乘算已答題目之答對率偽裝成全卷分數。
3. **演算法版本隔閡：**
   - 弱點指數相關資料必須附帶 `algorithmVersion: "V2.2"`。若未來演算法升級，歷史記錄應保留原版本標記，嚴禁未經重新校準直接在相同座標軸上混用。

---

## 三、安全性、身分鑑權與權限隔離 (Security & RBAC)

本設計嚴格繼承專案既有的資安準則與 `CTK-CORE-01-SEC-001` IDOR 防護規範：

1. **學生資料所有權強制校驗 (Strict Student Ownership)：**
   - 查詢端點（如 `/api/student/exam-history`）**禁止**由前端傳入 `userId` Query 參數。
   - 伺服器端統一由認證 Session（`req.user.id`）直接提取操作者身分，從架構層面根除 IDOR 越權風險。
2. **單卷詳解查核保護：**
   - 查閱單次模考核分報告（`/api/exams/:id/report`）時，控制器必須調用 `assertResourceOwnership(actor, attempt.userId)`，確保非本人無法刺探他人考卷與作答細節。
3. **教師跨班級查詢權限受控：**
   - 教師若欲檢視特定學生之模考歷程，必須檢核該學生是否隸屬於該教師有效管轄之班級（透過 `ClassEnrollment` 與 `ClassTeacher` 關聯比對），否則一律拋出 `403 Forbidden`。
4. **個資去敏化 (Data Redaction)：**
   - 歷史分析回應結構中，除必要的 `attemptId` 與數值指標外，嚴禁洩露密碼雜湊、Token、內部日誌或其他學生的隱私資料。

---

## 四、前端架構與響應式呈現規劃 (Frontend UX & RWD)

前端規劃將模考歷程整合至現有「學習進度頁面」(`LearningProgressPage.tsx`) 或開闢為專屬頁籤：

1. **頁面區域規劃：**
   - **區域 1：總體模考 KPI 儀表板**（累計模考次數、最佳成績、及格次數、平均作答時間）。
   - **區域 2：成績推移趨勢圖**（原生 SVG 或輕量圖表組件，支援 Tooltip 懸浮提示各次得分）。
   - **區域 3：考科消長矩陣卡片**（4 大工作項目之最新答對率、相較前次消長箭頭、狀態標籤）。
   - **區域 4：歷次模考明細列表**（具備分頁、日期排序、及格/不及格徽章、點擊展開考科拆解或查看試卷詳解）。
2. **多視口響應式設計 (RWD Strategy)：**
   - **桌面端 (1280px ~ 1920px)：** 趨勢圖與消長卡片採左右並列雙欄佈局；明細列表完整展示各欄位。
   - **平板端 (768px ~ 1024px)：** 採上下堆疊單欄佈局，圖表寬度 100% 自適應。
   - **行動裝置 (320px ~ 430px)：**
     - 圖表橫軸支援滑動檢視或僅聚焦最近 5 次紀錄。
     - 歷程列表轉為縱向 Card 佈局，重要分數加粗，隱藏次要秒數資訊。
     - 嚴格遵守 44px 觸控熱區規範，確保 0px 橫向破版溢出。

---
**提案簽核狀態：** READY FOR CONTRACT REVIEW  
**建檔日期：** 2026-11-27  
**記錄者：** Antigravity Engine (CTK-CORE-01)
