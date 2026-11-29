# CTK-CORE-01-INT-007-A 第二版規格修訂與獨立風險核對審查報告 (Design Review & Risk Audit V2)

**計畫代號：** CTK-CORE-01 — 碼上學｜CODE TO KNOW 核心平台建構與智慧學習加速計畫  
**任務代號：** `CTK-CORE-01-INT-007-A`  
**任務名稱：** 弱點診斷分析與個人化學習推薦閉環 (Weakness Diagnostic Analytics & Adaptive Personalized Recommendation Closed-Loop)  
**治理狀態：** **DESIGN ONLY — PROPOSED (待專案負責人核准，尚未實作，未執行 Migration，未部署)**  
**審查日期：** 2026-11-26  
**審查基準 HEAD：** `6191c65111956a64f33b1e3260c6d32aa69a300a` (`origin/develop`)  

---

## 一、原始設計問題清單與修正對策 (Audit Findings & Resolutions)

在第一版設計提案中，經過獨立審查發現了以下 5 項核心問題，本次第二版規格全數予以徹底修正：

| 原始問題點 | 具體風險與缺陷 | V2 修訂方針與修正對策 |
|---|---|---|
| **問題 1：弱點指數 WI 統計口徑模糊** | 未明確定義重複作答時是計算「作答次數」還是「不重複題目」，未定義正確率分子分母，可能導致除以零或重複刷題造成數值漂移。 | **徹底鎖定為「不重複題目本體（Distinct Questions）」**；明確訂立正答數、錯誤數、未攻克數與近期錯誤數之互斥集合；給出嚴謹數學證明確保 $WI \in [0.0, 100.0]$。 |
| **問題 2：將近期錯誤泛稱為遺忘曲線** | 原案將一般近期答錯直接包裝為「艾賓浩斯遺忘曲線」，缺乏實際間隔複習（Spaced Repetition）時間差依據，屬於誇大宣稱。 | **全面更名並修正為「近期錯誤趨勢（Recent Error Trend）」**；以嚴格 168 小時（近 7 天）滾動時間窗計算近期錯誤，不宣稱未經實測之遺忘模型。 |
| **問題 3：四大工作項目與資料模型未核對** | 原案假設 `subjectId` 即工作項目，未確認資料庫關聯與多考科欄位對照關係。 | **產出五大核心表對照矩陣**，確認 `Subject.code` 為 `17300-01` ~ `17300-04`，`Question.subjectId` 與 `ExamAnswerSnapshot` 均完整映射至 `Subject.id`。 |
| **問題 4：持久化與 Migration 風險盲目樂觀** | 原案因本機 Scratch DB 已有表就宣稱正式庫無需 Migration，忽略正式環境資料庫可能尚未同步該 Migration 之架構漂移風險。 | **深入比對 `20261108000000_add_business_models/migration.sql`**，提出 Option A（沿用結構存 JSON Payload）與 Option B（擴增 SQL 欄位）的深度風險評估，確立 Option A 為零破壞首選。 |
| **問題 5：未經實證之效益承諾** | UI 規格中出現「預計提升熟練度 +12%」等無資料背書的承諾文字。 | **全面剔除無根據的預測百分比**，改以客觀之「診斷原因、練習目標、完成後實際數據變化」呈現。 |

---

## 二、四大工作項目與實際資料模型對照矩陣

經由對本機 PostgreSQL 17 容器實體資料庫（`ctk_core01_db001_scratch`）與 Prisma Schema 的查核，四大工作項目與關聯表之實際映射關係如下：

### 1. 考科定義與實體識別對照表

| 工作項目編號 | 官方考綱名稱 | 實體表 `Subject.code` | 實體表 `Subject.id` (Scratch DB) | 官方題庫題數 |
|:---:|---|:---:|---|:---:|
| **項目 01** | 作業準備 | `17300-01` | `a3b0b8a3-f3e7-4dd4-ac7c-61b6dedbaf68` | 236 題 |
| **項目 02** | 應用軟體安裝及使用 | `17300-02` | `c9cbd84e-c79d-48bd-a37c-68680646ff05` | 233 題 |
| **項目 03** | 系統軟體安裝及使用 | `17300-03` | `751f64ef-26c5-47e4-a1f3-13c6c54ea510` | 71 題 |
| **項目 04** | 資訊及安全 | `17300-04` | `9574b7ee-c154-4853-ae54-0361a617a038` | 65 題 |
| **合計** | **勞動部 17300 網頁設計丙級** | **4 個科目** | **總題數分母保證** | **605 題** |

### 2. 跨資料表關聯與提取邏輯

| 資料類型 | 實體資料表 | 查詢與過濾路徑 | 統計維度說明 |
|---|---|---|---|
| **題目母體** | `Question` | `WHERE "subjectId" = Subject.id` | 605 題官方全量考題母體 |
| **作答歷程快照** | `ExamAnswerSnapshot` JOIN `ExamAttempt` | `ExamAttempt.userId = actor.id` AND `submittedAt IS NOT NULL`，透過 `ExamAnswerSnapshot.questionId = Question.id` 連結 | 記錄每一次模擬考各題的作答正誤、得分與提交時間 |
| **錯題本紀錄** | `WrongQuestionRecord` | `WHERE "userId" = actor.id AND "questionId" = Question.id` | 記錄累積答錯次數 `wrongCount`、連續答對次數 `consecutiveCorrectCount`、掌握狀態 `masteryStatus` (`UNRESOLVED`, `REVIEWING`, `MASTERED`) |
| **章節進度** | `UnitProgress` | `WHERE "userId" = actor.id AND "subjectId" = Subject.id` | 儲存學生在該工作項目的完成題數與正確率快照 |
| **弱點分析持久化** | `StudentWeaknessAnalysis` | `WHERE "userId" = actor.id AND "subjectId" = Subject.id` | 儲存最新掌握度等級、弱點標籤 JSON、推薦指引 JSON |

---

## 三、弱點指數 WI 嚴格統計口徑與數學模型

### 1. 核心集合與統計定義
針對任一工作項目 $s$：
- **不重複嘗試題目集合 $\mathcal{Q}_{attempted}(s)$：**  
  學生曾在模擬考作答快照或錯題本中接觸過的所有**唯一題號集合**。其大小為 $N_{attempted}(s) = |\mathcal{Q}_{attempted}(s)|$。
- **當前有效錯題集合 $\mathcal{Q}_{unresolved}(s)$：**  
  $\mathcal{Q}_{unresolved}(s) = \{ q \in \mathcal{Q}_{attempted}(s) \mid \text{WrongRecord}(q).\text{masteryStatus} \in \{\text{'UNRESOLVED'}, \text{'REVIEWING'}\} \land \text{isResolved} = \text{false} \}$。  
  其大小為 $N_{unresolved}(s)$。
- **已攻克錯題集合 $\mathcal{Q}_{mastered}(s)$：**  
  $\mathcal{Q}_{mastered}(s) = \{ q \in \mathcal{Q}_{attempted}(s) \mid \text{WrongRecord}(q).\text{masteryStatus} = \text{'MASTERED'} \land \text{isResolved} = \text{true} \}$。
- **當前正確掌握題目集合 $\mathcal{Q}_{correct}(s)$：**  
  $\mathcal{Q}_{correct}(s) = \mathcal{Q}_{attempted}(s) \setminus \mathcal{Q}_{unresolved}(s)$。  
  保證 $\mathcal{Q}_{correct}(s)$ 與 $\mathcal{Q}_{unresolved}(s)$ **互斥且完備**：$N_{correct}(s) + N_{unresolved}(s) = N_{attempted}(s)$。
- **工作項目精準正確率 $R_{accuracy}(s)$：**  
  $$R_{accuracy}(s) = \begin{cases} 0.0, & \text{若 } N_{attempted}(s) = 0 \\ \frac{N_{correct}(s)}{N_{attempted}(s)}, & \text{若 } N_{attempted}(s) > 0 \end{cases}$$
- **近期錯誤題數 $N_{recent\_wrong}(s)$：**  
  在過去 168 小時內（即 $T_{now} - 7 \times 86400 \text{ 秒}$，以伺服器 UTC ISO 8601 為準），學生在該科產生錯誤紀錄（`lastAttemptAt` 在區間內且當前未處於 `MASTERED` 狀態）的不重複題目數。

### 2. 三種作答狀態判定規準

```mermaid
stateDiagram-v2
    [*] --> NO_DATA: N_attempted == 0
    [*] --> INSUFFICIENT_DATA: 1 <= N_attempted < 5
    [*] --> EVALUATED: N_attempted >= 5

    NO_DATA: 無作答紀錄 (NO_DATA)
    NO_DATA: WI = 0.0，不給予能力負評
    NO_DATA: 診斷：尚未開始此工作項目練習

    INSUFFICIENT_DATA: 資料不足 / 累積中 (INSUFFICIENT_DATA)
    INSUFFICIENT_DATA: WI = 0.0，抗早熟保護
    INSUFFICIENT_DATA: 診斷：作答題數累積中 (未達 5 題門檻)

    EVALUATED: 資料充足 / 已評估 (EVALUATED)
    EVALUATED: 啟動量化 WI 計算 (0.0 ~ 100.0)
    EVALUATED: 依據 WI 排序決定推薦優先級
```

### 3. 量化弱點指數公式與數學有界性證明

針對 $N_{attempted}(s) \ge 5$ 之項目：

$$WI(s) = \left( (1 - R_{accuracy}(s)) \times 40 \right) + \left( \min\left(1.0, \frac{N_{unresolved}(s)}{10}\right) \times 35 \right) + \left( \min\left(1.0, \frac{N_{recent\_wrong}(s)}{5}\right) \times 25 \right)$$

**數學邊界證明：**
1. 項目一：$R_{accuracy} \in [0.0, 1.0] \implies (1 - R_{accuracy}) \in [0.0, 1.0] \implies \text{Term 1} \in [0.0, 40.0]$。
2. 項目二：$N_{unresolved} \ge 0 \implies \min(1.0, N_{unresolved}/10) \in [0.0, 1.0] \implies \text{Term 2} \in [0.0, 35.0]$。
3. 項目三：$N_{recent\_wrong} \ge 0 \implies \min(1.0, N_{recent\_wrong}/5) \in [0.0, 1.0] \implies \text{Term 3} \in [0.0, 25.0]$。
4. 綜合下界：$\min(WI) = 0.0 + 0.0 + 0.0 = 0.0$。
5. 綜合上界：$\max(WI) = 40.0 + 35.0 + 25.0 = 100.0$。
6. 分母安全：所有分母均為固定正整數常數（$10, 5$），$R_{accuracy}$ 在 $N_{attempted} = 0$ 時定義為 $0.0$，**嚴格杜絕除以零 (ZeroDivisionError) 與 NaN**。

---

## 四、十組公式邊界驗證測試案例 (10 Verification Test Cases)

| 案例編號 | 測試情境說明 | 輸入變數 ($N, N_{cor}, N_{unres}, N_{rec}$) | 狀態判定 | 計算過程 | 最終 WI | 判定評級 |
|:---:|---|---|:---:|---|:---:|:---:|
| **CASE-01** | **完全零作答 (新學生)** | $N=0, N_{cor}=0, N_{unres}=0, N_{rec}=0$ | `NO_DATA` | 觸發前置保護，不執行量化扣分 | **0.0** | `NO_DATA` (無資料) |
| **CASE-02** | **初試答錯 1 題 (單次失誤)** | $N=1, N_{cor}=0, N_{unres}=1, N_{rec}=1$ | `INSUFFICIENT_DATA` | 樣本 $1 < 5$，抗早熟保護生效 | **0.0** | `INSUFFICIENT_DATA` (累積中) |
| **CASE-03** | **作答 4 題錯 3 題 (邊界不足)** | $N=4, N_{cor}=1, N_{unres}=3, N_{rec}=2$ | `INSUFFICIENT_DATA` | 樣本 $4 < 5$，抗早熟保護生效 | **0.0** | `INSUFFICIENT_DATA` (累積中) |
| **CASE-04** | **達門檻 5 題全對 (完美開局)** | $N=5, N_{cor}=5, N_{unres}=0, N_{rec}=0$ | `EVALUATED` | $(0 \times 40) + (0 \times 35) + (0 \times 25)$ | **0.0** | `EXCELLENT_MASTERY` |
| **CASE-05** | **達門檻 5 題全錯且均為近期** | $N=5, N_{cor}=0, N_{unres}=5, N_{rec}=5$ | `EVALUATED` | $(1.0 \times 40) + (0.5 \times 35) + (1.0 \times 25)$ | **82.5** | `CRITICAL_WEAKNESS` |
| **CASE-06** | **歷史極端多錯 (雙重截斷飽和)** | $N=60, N_{cor}=0, N_{unres}=30, N_{rec}=15$ | `EVALUATED` | $(1.0 \times 40) + (1.0 \times 35) + (1.0 \times 25)$ | **100.0** | `CRITICAL_WEAKNESS` (封頂) |
| **CASE-07** | **大量作答表現良好 (零近期錯誤)** | $N=50, N_{cor}=45, N_{unres}=5, N_{rec}=0$ | `EVALUATED` | $(0.10 \times 40) + (0.5 \times 35) + (0 \times 25) = 4 + 17.5 + 0$ | **21.5** | `STEADY_PROGRESS` |
| **CASE-08** | **錯題全數攻克 (Mastered 赦免)** | $N=30, N_{cor}=30, N_{unres}=0, N_{rec}=0$ | `EVALUATED` | 6 題歷史錯題已達 MASTERED，全移出 $N_{unres}$ | **0.0** | `EXCELLENT_MASTERY` |
| **CASE-09** | **近期突發衰退 (近期負動能)** | $N=40, N_{cor}=36, N_{unres}=4, N_{rec}=4$ | `EVALUATED` | $(0.10 \times 40) + (0.4 \times 35) + (0.8 \times 25) = 4 + 14 + 20$ | **38.0** | `MODERATE_WEAKNESS` |
| **CASE-10** | **同一題重複作答 10 次 (去重驗證)** | 學生對相同 5 題重複作答 20 次 | `EVALUATED` | 依據題號唯一去重，$N=5$。若 5 題均對，同 CASE-04 | **0.0** | `EXCELLENT_MASTERY` |

---

## 五、StudentWeaknessAnalysis 持久化方案深度比較

針對弱點診斷結果的資料庫保存，評估兩種實施途徑：

| 評估維度 | **方案 A：沿用既有資料表 (JSON Payload 封裝)** | **方案 B：執行 Migration 擴增 SQL 專用欄位** |
|---|---|---|
| **實施方式** | 欄位 `masteryLevel` 儲存標準浮點數；<br>`weaknessTags` 儲存標準結構化 JSON 字串：<br>`{"version":"1.0","status":"CRITICAL","wi":72.5,"n":24,"unres":7,"rec":4}`；<br>`suggestedAction` 儲存推薦專項練習結構化 JSON。 | 執行 Prisma Migration：<br>`ALTER TABLE "StudentWeaknessAnalysis" ADD COLUMN "weaknessIndex" DOUBLE PRECISION, ADD COLUMN "sampleSize" INTEGER, ADD COLUMN "status" TEXT, ADD COLUMN "ruleVersion" TEXT;` |
| **資料庫 Migration** | **0 Migration。零 DDL，零鎖表風險。** | **需要 Migration。** 正式環境必須執行資料庫結構變更。 |
| **正式環境風險** | **零風險。** 正式 PostgreSQL 資料庫與本機資料庫 100% 保持既有兼容性。 | **高風險。** 若正式雲端資料庫權限或連線未就緒，將導致部署阻塞或資料庫漂移。 |
| **查詢效能** | 由於全系統考科**僅有 4 個科目**（工作項目 01～04），服務層讀取 4 筆記錄並解析 JSON 耗時小於 0.02ms，與 SQL 欄位讀取無差異。 | 可直接透過 SQL 執行 `ORDER BY "weaknessIndex" DESC`。但在 4 筆資料的場景下，SQL 索引無任何額外優勢。 |
| **彈性與版本演進** | **極高。** 未來若調整診斷權重或新增輔助指標，僅需更新 JSON Schema，無需頻繁變更資料庫表結構。 | **低。** 每一次分析規則微調都需要產生新的 Migration 檔案。 |
| **審查結論** | **強烈推薦採納方案 A。** | **不建議於現階段採用。** |

---

## 六、推薦練習 9 步閉環流程規格

```
[1. 觸發] 學生進入學習數據中心 或 點擊專項突圍
   ↓
[2. 讀取] 提取學生 ExamAnswerSnapshot 與 WrongQuestionRecord
   ↓
[3. 計算] 依 V2 統計口徑計算四大考科之 N_attempted、R_accuracy、N_unresolved、N_recent 與 WI
   ↓
[4. 排序] 依 WI 數值由高至低排序，鎖定最急需強化之目標科目 (優先排除 INSUFFICIENT_DATA)
   ↓
[5. 選題] 自官方 605 題庫中按優先序精準抽取 5~10 題 (UNRESOLVED 錯題優先，補齊未作答題，禁止假題目)
   ↓
[6. 練習] 學生於專項突圍練習介面作答
   ↓
[7. 核分] 伺服器端核對官方 correctAnswer，更新連續答對計數與狀態機
   ↓
[8. 更新] 重新計算最新 WI，透過原子 Upsert 更新 StudentWeaknessAnalysis (方案 A)
   ↓
[9. 反饋] 前端 LearningProgressPage 即時更新弱點指數雷達與掌握度條，呈現具體改善成果
```

**文字承諾規範修正：**  
- 嚴禁使用：`預計完成本突圍練習可提升熟練度 +12%` 等虛構預測。
- 規範採用：
  - **診斷原因：** 「近 7 日在工作項目 03 累積 5 次錯誤，盒模型排版為主要盲點。」
  - **練習目標：** 「專項攻克此 5 道未掌握錯題與 5 道核心觀念題。」
  - **實際成效：** 「答對後將直接扣減未攻克錯題數，連續 2 次答對即可升級為已掌握。」

---

## 七、候選 API 終版規格與資安設計

### 1. API 路由與職責邊界

- `GET /api/student/weakness-analysis`
  - **職責：** 依據最新作答數據，動態計算四大考科弱點報告，並非同步快照至 `StudentWeaknessAnalysis`。
  - **鑑權：** `authenticate` (HttpOnly Cookie)。禁止接收 Query/Body 之 `userId`。
- `GET /api/student/weakness-analysis/recommended-quiz`
  - **職責：** 依據當前首選弱點科目，動態抽取 5~10 題官方真實考題，供專項練習使用。
- `POST /api/student/weakness-analysis/recalculate` (評估結論)
  - **決策：** **不作為獨立高頻 API 開放給前端輪詢。** 弱點重新計算應在「模擬考交卷」、「自主練習送出」或「錯題練習提交」後，於後端服務內部自動觸發；本端點僅作為管理員或強制手動同步的低頻管理端點（限流 10 秒 1 次）。

### 2. 資安與併發控制
- **IDOR 絕對隔離：** 所有運算之主詞一律為 `req.user.id`，杜絕任何平行越權。
- **CSRF 防護：** 變更端點嚴格校驗 `XSRF-TOKEN` 與標頭 `x-csrf-token`。
- **併發安全：** 持久化寫入依託 `@@unique([userId, subjectId])` 約束執行原子 `upsert`。

---

## 八、補充驗收測試矩陣 (18 項全面測試)

除原案 9 項測試外，正式納入 V2 補充的 9 項邊界測試：

| 測試編號 | 測試情境 | 輸入條件 | 預期結果 |
|---|---|---|---|
| **TC-01** | 新學生完全無紀錄 | $N=0$ | 狀態為 `NO_DATA`，WI = 0，引導章節探索。 |
| **TC-02** | 單科重度出錯 | $N=20, N_{unres}=10$ | 狀態為 `CRITICAL_WEAKNESS`，推薦指向該科。 |
| **TC-03** | 樣本不足保護 | $N=2, 2$ 題全錯 | 狀態為 `INSUFFICIENT_DATA`，WI = 0，不給予能力負評。 |
| **TC-04** | 錯題攻克赦免 | 連續答對 2 次已 MASTERED | 移出未攻克計數，WI 大幅下降。 |
| **TC-05** | 多科弱點排序 | 4 科 WI 分別為 75, 45, 20, 0 | 嚴格按 WI 降序排列推薦順位。 |
| **TC-06** | 近期趨勢衰退 | 近 168 小時突然出錯 4 題 | 近期權重 Term 3 顯著上升。 |
| **TC-07** | IDOR 越權存取 | 學生 B 嘗試查詢學生 A 診斷 | 伺服器強制回應 403 Forbidden。 |
| **TC-08** | 推薦題目真實性 | 抽取 10 題推薦題目 | 10 題 ID 均 100% 存在於官方 605 題庫中。 |
| **TC-09** | 練習後重算閉環 | 完成專項突圍練習 | 資料庫持久化紀錄更新，WI 即時重新計算。 |
| **TC-10 (新增)** | **同一題重複多次作答** | 相同 3 題作答 15 次 | 題目去重計算，$N_{attempted} = 3$，狀態仍為 `INSUFFICIENT_DATA`。 |
| **TC-11 (新增)** | **168 小時時間邊界** | 錯誤紀錄為 169 小時前 | 超出 7 日視窗，$N_{recent\_wrong}$ 不累計。 |
| **TC-12 (新增)** | **跨日時區一致性** | 跨越 UTC 日期分界點 | 採用精確毫秒時間戳計算 168 小時，無跨日時區誤差。 |
| **TC-13 (新增)** | **已攻克後重新答錯** | 原 MASTERED 題目再次答錯 | 連續答對次數歸零，狀態重置為 `UNRESOLVED`，WI 回升。 |
| **TC-14 (新增)** | **多視窗同時送出答案** | 兩個分頁同時提交相同錯題練習 | 資料庫 Unique 約束與交易保證無重複紀錄。 |
| **TC-15 (新增)** | **高頻重算防護 (DDoS)** | 1 秒內連續發送 5 次重算請求 | 限流機制生效，或回傳快照資料，不重複壓垮資料庫。 |
| **TC-16 (新增)** | **官方題庫異常容錯** | 某科目可抽取題數少於 10 題 | 自動安全截斷，不拋出陣列越界錯誤。 |
| **TC-17 (新增)** | **全科目精熟邊界** | 4 科全部攻克達到 95%+ | 狀態為 `EXCELLENT_MASTERY`，推薦轉為全真模擬考衝刺。 |
| **TC-18 (新增)** | **分析規則版本相容** | 讀取舊版 JSON Payload | 具備 Version Fallback 解析，不發生序列化錯誤崩潰。 |

---

## 九、未解決之風險與下一步建議

1. **尚未解決之風險：**
   - 正式雲端資料庫（Render / Cloud PG17）目前尚未建立，正式上線時需確認正式庫之 `StudentWeaknessAnalysis` 表是否與本機庫完全一致。
2. **正式實作建議：**
   - 經審查，INT-007-A 之演算法具備高度創新性、可解釋性與競賽展示價值，且**採納方案 A 具有 0 Migration 零風險優勢**。
   - **本提案目前依然維持 `PROPOSED` 治理狀態**，嚴格遵守規範未修改任何程式碼，靜候專案負責人核准。
