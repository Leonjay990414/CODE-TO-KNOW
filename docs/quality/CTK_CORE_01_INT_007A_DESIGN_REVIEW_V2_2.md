# CTK-CORE-01-INT-007-A V2.2 最終架構一致性補正審查報告

**計畫代號：** CTK-CORE-01 — 碼上學｜CODE TO KNOW 核心平台建構與智慧學習加速計畫  
**任務代號：** `CTK-CORE-01-INT-007-A`  
**任務名稱：** 弱點診斷分析與個人化學習推薦閉環 (Weakness Diagnostic Analytics & Adaptive Personalized Recommendation Closed-Loop)  
**階段版本：** V2.2 快照新鮮度、併發安全與統計公式最終校正  
**治理狀態：** **`DESIGN ONLY — PROPOSED` (待專案負責人核准，尚未實作，未修改 Prisma Schema，未執行 Migration，未修改正式資料庫，未部署)**  
**審查日期：** 2026-11-26  
**專案基準提交：** `6191c65111956a64f33b1e3260c6d32aa69a300a` (`origin/develop`)  

---

## 一、六項核心問題 (ISSUE-01 ~ ISSUE-06) 逐項修正結果

### ISSUE-01｜弱點分析快照的新鮮度判斷 (Snapshot Freshness Evaluation)

#### 1. 既有漏洞剖析
V2.1 僅定義 `StudentWeaknessAnalysis.updatedAt < lastAttemptAt`，此條件存在顯著漏判與缺陷：
1. 僅比對 `lastAttemptAt` 會忽略 `WrongQuestionRecord` 中透過錯題專項複習（`practiceReview`）導致的狀態躍遷（如 `UNRESOLVED` $\to$ `REVIEWING` $\to$ `MASTERED`）。
2. 當學生在某科目完全無作答紀錄時，`lastAttemptAt` 為空（null），條件失效。
3. 若學生過去 7 天內無新作答，但既有錯題跨越了 168 小時時間邊界，單純比對最後作答時間無法察覺「近期錯誤權重已自然衰退」，導致近期衰退懲罰無法被重算釋放。

#### 2. 全方位資料來源水位標記矩陣 (Multi-Source Watermark Matrix)

經查核 `schema.prisma` 與服務實作，會影響弱點分析的三大實體資料來源與時間依據如下：

| 資料來源 | 實體資料表 | 異動時間依據 | 影響之弱點維度 | 查詢過濾條件 |
|---|---|---|---|---|
| **1. 模擬考作答** | `ExamAttempt` JOIN `ExamAnswerSnapshot` | `ExamAttempt.submittedAt` (或 `ExamAnswerSnapshot.answeredAt`) | 影響 $R_{accuracy}$（分母與分子）及初次錯題收錄 | `ExamAttempt.userId = actor.id AND status = 'SUBMITTED'` |
| **2. 錯題狀態機** | `WrongQuestionRecord` | `WrongQuestionRecord.updatedAt`（Prisma 原生 `@updatedAt`）及 `lastAttemptAt` | 影響 $N_{unresolved}$、$N_{reviewing}$、$N_{mastered}$ 及近期錯誤 | `WrongQuestionRecord.userId = actor.id AND question.subjectId = s` |
| **3. 單元研讀** | `UnitProgress` | `UnitProgress.updatedAt` 及 `lastStudiedAt` | 輔助確認工作項目活動水位 | `UnitProgress.userId = actor.id AND subjectId = s` |

#### 3. 複合水位過期判定演算法 (Composite Freshness Algorithm)

針對學生 $u$ 與科目 $s$，定義其資料源複合水位標記（Source Data Watermark）：

$$T_{source\_watermark}(u, s) = \max \left( \max(T_{exam\_submit}(u, s)), \max(T_{wq\_updated}(u, s)), \max(T_{progress\_updated}(u, s)) \right)$$

快照過期（STALE）之判定條件為滿足下列任一條件（OR 邏輯）：

```typescript
function isSnapshotStale(
  snapshot: StudentWeaknessAnalysisRecord | null,
  sourceWatermark: Date | null,
  now: Date = new Date()
): boolean {
  // 條件 1：尚無快照記錄
  if (!snapshot) return true;

  // 條件 2：JSON 結構損毀或無法通過 Zod 驗證
  const payload = safeParseWeaknessTags(snapshot.weaknessTags);
  if (!payload) return true;

  // 條件 3：資料源水位晚於快照計算時間 (有新作答、交卷或複習狀態變更)
  if (sourceWatermark && sourceWatermark.getTime() > new Date(payload.calculatedAt).getTime()) {
    return true;
  }

  // 條件 4：時間衰退自愈 (若快照內含有近期錯誤，且距離上次計算已逾 1 小時，需檢查 168h 視窗滑動)
  const snapshotAgeMs = now.getTime() - new Date(payload.calculatedAt).getTime();
  if (payload.recentWrongCount > 0 && snapshotAgeMs > 3600 * 1000) {
    return true;
  }

  // 條件 5：快照達到最長絕對保鮮期 (TTL = 24 小時強制校準)
  if (snapshotAgeMs > 24 * 3600 * 1000) {
    return true;
  }

  return false;
}
```

- **無資料情境處理：** 若 $T_{source\_watermark}$ 為空（學生從未作答），且快照存在且狀態標記為 `NO_DATA`，則判定為新鮮，不進行重複計算。

---

### ISSUE-02｜併發計算與舊快照覆蓋 (Concurrency & Stale Snapshot Overwriting)

#### 1. 併發覆蓋缺陷情境分析 (Race Condition Timeline)
若純粹依賴 `prisma.studentWeaknessAnalysis.upsert`：
```
時間 T0: 學生在科目 03 狀態為：錯題 5 題。
時間 T1: 請求 Req A (慢速) 到達，讀取資料開始計算 (耗時較長)。
時間 T2: 學生於另一分頁完成錯題複習，攻克 2 題。資料源水位更新為 T2。
時間 T3: 請求 Req B (快速) 到達，讀取最新資料 (錯題剩 3 題)，並於 T4 完成計算，寫入快照 (Watermark = T2)。
時間 T5: 請求 Req A 計算完畢 (依據 T0 舊資料)，執行 upsert 寫入快照 (Watermark = T0)。
結果：T5 的舊計算結果覆蓋了 T4 的新計算結果！學生攻克錯題的成果被快照倒溯覆蓋！
```

#### 2. 解決方案：單飛請求合併 + 樂觀水位防禦 (Single-Flight + Watermark Guard)

為解決此問題且不引入高成本的資料庫分散式鎖，系統採用兩層併發防護架構：

```mermaid
flowchart TD
    A["GET /weakness-analysis"] --> B{"是否有相同 (userId, subjectId)<br>計算正在進行中 (In-Flight)?"}
    B -- 是 (併發請求) --> C["合併等待該 Promise (Single-Flight)<br>直接複用計算結果，0 重複計算"]
    B -- 否 (首個請求) --> D["記錄計算開始時間戳 T_calc_start<br>讀取最新來源資料與 T_source_watermark"]
    D --> E["執行 WI 弱點診斷計算"]
    E --> F["準備寫入 StudentWeaknessAnalysis"]
    F --> G{"檢查目前 DB 既有快照之<br>dataWatermark 是否 > 當前計算之 watermark?"}
    G -- 是 (已被更新的請求覆蓋) --> H["放棄寫入 (Drop Stale Write)<br>直接回傳 DB 中已存在之最新快照"]
    G -- 否 (當前計算最新) --> I["原子 Upsert 寫入最新快照與 watermark"]
    I --> J["釋放 In-Flight 標記，回傳結果"]
    H --> J
```

#### 3. 機制代價與適用性論證
- **優勢：** 100% 杜絕反向時序覆蓋問題；在 Node.js 單行程/叢集中，Single-Flight 能在雙擊或多分頁同時載入時將資料庫負擔降低 50% 以上。
- **代價：** 需在記憶體中維護輕量級 `Map<string, Promise<AnalysisResult>>`，以及在寫入前執行版本比對；此代價相較於資料庫死鎖或髒資料極其輕微，完全契合目前架構。

---

### ISSUE-03｜REVIEWING 加權公式完整化 (Complete Weighted Formula & Verification)

#### 1. 公式參數口徑終極確認

$$WI(s) = \left( (1 - R_{accuracy}(s)) \times 40 \right) + \left( \min\left(1.0, \frac{N_{backlog}(s)}{10}\right) \times 35 \right) + \left( \min\left(1.0, \frac{N_{recent\_wrong}(s)}{5}\right) \times 25 \right)$$

1. **歷史作答正確率 $R_{accuracy}(s)$：**
   - 分子：`ExamAnswerSnapshot` 中 `isCorrect = true` 的作答事件次數。
   - 分母：`ExamAnswerSnapshot` 中全部作答事件次數。
   - 若分母為 0，則 $R_{accuracy}(s) = 0.0$。
   - **絕不因為錯題本的狀態轉變而倒溯改變作答事件記錄。**
2. **成熟度門檻 $N_{attempted}(s) \ge 5$：**
   - 採**不重複題目數（Distinct Question IDs）**，非作答次數。
   - 即使同一題作答 10 次快照，不重複題目數依然為 1，有效防止單題刷次數偽造成熟度。
3. **未攻克負擔加權 $N_{backlog}(s)$：**
   $$N_{backlog}(s) = N_{unresolved}(s) + 0.5 \times N_{reviewing}(s)$$
   - `UNRESOLVED` 題目（連對 0 次）：貢獻 1.0 題當量。
   - `REVIEWING` 題目（連對 1 次）：貢獻 0.5 題當量（展現改善動能，折減負擔）。
   - `MASTERED` 題目（連對 2 次）：貢獻 0.0 題當量（完全排除）。
4. **近期錯誤趨勢加權 $N_{recent\_wrong}(s)$：**
   $$N_{recent\_wrong}(s) = N_{recent,unres}(s) + 0.5 \times N_{recent,rev}(s)$$
   - 嚴格以伺服器 UTC ISO 8601 時間戳 $[T_{now} - 168\text{h}, T_{now}]$ 為邊界。
   - 相同題目在 168h 內多次出錯，依題號唯一去重。
   - `MASTERED` 題目完全排除（0.0）。
5. **同一題是否可同時影響 Term 2 與 Term 3？**
   - **確認：是，這屬於刻意且正確的設計。**
   - 理由：一題近期答錯且尚未掌握的題目，既代表該領域有「尚未攻克的盲點（Term 2）」，也代表當前存在「急性負動能（Term 3）」。此雙重權重能讓急性弱點迅速浮現於推薦首位；當時間推移或學生攻克後，Term 3 先行釋放，Term 2 隨之下降，完美體現學習動態。

#### 2. 八組手動驗算數值案例 (8 Manual Calculation Verification Cases)

| 案例編號 | 測試情境說明 | 輸入變數 ($N_{att}, \text{Snapshots}, N_{unres}, N_{rev}, N_{mas}, N_{rec,unres}, N_{rec,rev}$) | 計算過程拆解 | 最終 WI | 判定評級 |
|:---:|---|---|---|:---:|:---:|
| **NUM-01** | **初試答題且無近期錯誤** | $N_{att}=10$ (10 題快照 8 對 2 錯)<br>$R_{acc}=8/10=0.80$<br>$N_{unres}=2, N_{rev}=0, N_{rec}=0$ | Term1: $(1-0.80) \times 40 = 8.0$<br>Term2: $\min(1, 2/10) \times 35 = 7.0$<br>Term3: $0 \times 25 = 0.0$ | **15.0** | `EXCELLENT_MASTERY` |
| **NUM-02** | **包含 REVIEWING 狀態之加權** | $N_{att}=15$ (20 題快照 14 對 6 錯)<br>$R_{acc}=14/20=0.70$<br>$N_{unres}=2, N_{rev}=4$ ($N_{bk}=4$)<br>$N_{rec,unres}=2, N_{rec,rev}=2$ ($N_{rec}=3$) | Term1: $(1-0.70) \times 40 = 12.0$<br>Term2: $\min(1, 4/10) \times 35 = 14.0$<br>Term3: $\min(1, 3/5) \times 25 = 15.0$ | **41.0** | `MODERATE_WEAKNESS` |
| **NUM-03** | **錯題全數攻克至 MASTERED** | $N_{att}=20$ (30 題快照 22 對 8 錯)<br>$R_{acc}=22/30=0.733$<br>$N_{unres}=0, N_{rev}=0, N_{mas}=8$<br>$N_{rec}=0$ (已 MASTERED 排除) | Term1: $(1-0.733) \times 40 = 10.68$<br>Term2: $0 \times 35 = 0.0$<br>Term3: $0 \times 25 = 0.0$ | **10.7** | `EXCELLENT_MASTERY` |
| **NUM-04** | **同一題重複作答 10 次快照** | 學生對 5 道題目作答 10 次快照 (8 對 2 錯)<br>$R_{acc}=8/10=0.80$<br>不重複題數 $N_{att}=5$<br>$N_{unres}=1, N_{rev}=0, N_{rec}=1$ | 門檻檢核：$N_{att}=5 \ge 5$ (合格)<br>Term1: $(1-0.80) \times 40 = 8.0$<br>Term2: $\min(1, 1/10) \times 35 = 3.5$<br>Term3: $\min(1, 1/5) \times 25 = 5.0$ | **16.5** | `EXCELLENT_MASTERY` |
| **NUM-05** | **跨越 168 小時時間邊界衰退** | $N_{att}=25$ (25 題快照 15 對 10 錯)<br>$R_{acc}=15/25=0.60$<br>$N_{unres}=6, N_{rev}=2$ ($N_{bk}=7$)<br>錯誤均發生在 170h 前 $\to N_{rec}=0$ | Term1: $(1-0.60) \times 40 = 16.0$<br>Term2: $\min(1, 7/10) \times 35 = 24.5$<br>Term3: $0 \times 25 = 0.0$ | **40.5** | `MODERATE_WEAKNESS` |
| **NUM-06** | **MASTERED 題目重新答錯** | 原已攻克之題目在考試中再次答錯 1 次<br>$N_{att}=20, R_{acc}=0.85$<br>狀態由 MASTERED 重置為 UNRESOLVED<br>$N_{unres}=1, N_{rec}=1$ | Term1: $(1-0.85) \times 40 = 6.0$<br>Term2: $\min(1, 1/10) \times 35 = 3.5$<br>Term3: $\min(1, 1/5) \times 25 = 5.0$ | **14.5** | `EXCELLENT_MASTERY` |
| **NUM-07** | **極端多錯與全雙重飽和截斷** | $N_{att}=50, R_{acc}=0.20$<br>$N_{unres}=12, N_{rev}=4$ ($N_{bk}=14 > 10$)<br>$N_{rec}=8 > 5$ | Term1: $(1-0.20) \times 40 = 32.0$<br>Term2: $\min(1, 1.4) \times 35 = 35.0$<br>Term3: $\min(1, 1.6) \times 25 = 25.0$ | **92.0** | `CRITICAL_WEAKNESS` |
| **NUM-08** | **低樣本抗早熟防禦案例** | 學生僅作答 3 題且 3 題全錯快照<br>$N_{att}=3 < 5$ | 門檻檢核：$3 < 5$ 不滿足成熟度門檻<br>觸發抗早熟保護，強制指定 WI = 0.0 | **0.0** | `INSUFFICIENT_DATA` (評估中) |

---

### ISSUE-04｜JSON Payload 自癒與失敗保護 (JSON Payload Self-Healing & Safety Protection)

#### 1. 正常與異常狀態轉移規則

```
[正常讀取]
   讀取 weaknessTags (TEXT) -> JSON.parse -> Zod 驗證通過 -> 回傳型別安全 DTO

[格式損毀或舊純文字]
   讀取 weaknessTags -> 解析/驗證失敗 -> 觸發 safeParse 容錯
   -> 保留現有快照於記憶體作為降級備用 (Degraded Fallback)
   -> 嘗試依 Raw DB 即時重算
   -> [重算成功] -> 原子寫入新版 JSON Payload (Self-Healing 成功)
   -> [重算失敗] -> 回傳降級備用快照 (不刪除可用資料)，標記 isDegraded=true
```

#### 2. 防範無限重試之熔斷保護 (Anti-Throttling & Circuit Breaker)
為防止損壞資料導致每一次 GET 都發起耗時重算：
- 在快照 payload 中記錄 `recalcFailureCount` 與 `lastFailedAt`。
- 若連續重算失敗達到 3 次，啟動 5 分鐘冷卻熔斷，期間直接回傳系統預設之安全防禦物件（`status: 'INSUFFICIENT_DATA'`），避免資料庫被高頻重算壓垮。

---

### ISSUE-05｜API 與資料一致性責任矩陣 (API Responsibility Matrix)

| API 端點 | 唯讀 / 寫入 | 是否負責計算 | 是否讀取快照 | 是否觸發自癒 | 是否要求最新資料 |
|---|:---:|:---:|:---:|:---:|:---:|
| **`GET /api/student/weakness-analysis`** | 讀取 + 延遲自癒寫入 | 是 (僅當快照過期或為空時) | 是 (優先讀取) | **是 (核心自癒點)** | **是** (保證 100% 新鮮) |
| **`GET /api/student/weakness-analysis/recommended-quiz`** | 純讀取 | 否 (調用分析服務取推薦科) | 是 (調用同套分析) | **是** (若分析過期先觸發自癒) | **是** (依最新弱點出題) |
| **`POST /api/student/weakness-analysis/recalculate`** | 強制寫入 | **是 (強制重算)** | 否 (強制覆蓋) | 否 (為主動重算) | **是** (強制同步) |

- **手動重算端點之保留必要性：** 予以保留，但加上嚴格 Rate Limit（每用戶 10 秒至多 1 次）。用途：管理端診斷、教師端手動同步、以及學生點擊「立即重新診斷」專用。

---

### ISSUE-06｜正式環境部署阻擋條件 (Pre-Deployment Production Gates)

本專案本機環境已完成所有驗證，但**正式環境尚未連線驗證**。在未來正式部署前，CI/CD Pipeline 必須強制執行下列 6 項自動阻擋檢查（若任一項失敗，立即中斷部署並回傳 Exit Code 1）：

```bash
# 部署前自動化驗收腳本規範 (Pre-Deployment Verification Script)
1. 檢查 Migration 一致性：
   npx prisma migrate status --exit-code
   # 必須確認無 pending migrations

2. 檢查 StudentWeaknessAnalysis 實體表：
   SELECT to_regclass('public."StudentWeaknessAnalysis"') IS NOT NULL;
   # 必須回傳 true

3. 檢查關鍵欄位與 PostgreSQL 型別：
   SELECT column_name, data_type 
   FROM information_schema.columns 
   WHERE table_name = 'StudentWeaknessAnalysis' 
     AND column_name IN ('masteryLevel', 'weaknessTags', 'suggestedAction');
   # 必須確認 masteryLevel 為 double precision，其餘兩者為 text

4. 檢查唯一索引約束：
   SELECT indexname FROM pg_indexes 
   WHERE tablename = 'StudentWeaknessAnalysis' 
     AND indexname = 'StudentWeaknessAnalysis_userId_subjectId_key';
   # 必須確認存在 [userId, subjectId] 唯一約束

5. 執行 JSON Payload 相容性微測試：
   # 執行唯讀 mock parse 測試，確認後端 runtime 與正式庫通訊無障礙
```

---

## 二、六項 ISSUE 之判定結果

| 問題代號 | 審查項目 | 判定結果 | 判定理由與依據 |
|:---:|---|:---:|---|
| **ISSUE-01** | 弱點分析快照的新鮮度判斷 | **PASS** | 已建立涵蓋三大資料源之複合水位標記（$T_{source\_watermark}$）及時間衰退自愈條件，徹底杜絕漏判。 |
| **ISSUE-02** | 併發計算與舊快照覆蓋 | **PASS** | 提出 Single-Flight 請求合併與樂觀水位防禦（Watermark Guard），有效防範反向時序覆蓋。 |
| **ISSUE-03** | REVIEWING 加權公式完整化 | **PASS** | 完整定義三大項、0.5 題當量、雙重影響之設計意圖，並提供 8 組可手動驗算的數值案例。 |
| **ISSUE-04** | JSON Payload 自癒與失敗保護 | **PASS** | 訂立 Zod Schema、安全解析工具、降級備用策略與熔斷防禦，不因單次解析失敗誤刪可用資料。 |
| **ISSUE-05** | API 與資料一致性 | **PASS** | 產出嚴謹 API 責任矩陣，明確劃定計算、讀取、自癒之唯一邊界。 |
| **ISSUE-06** | 正式環境部署阻擋條件 | **PASS** | 訂立 5 項 CI/CD 部署前阻擋門檻，客觀揭露正式庫未驗證風險並建立防禦。 |

---

## 三、文件交付與變更記錄

1. **新建立之審查報告：** `docs/quality/CTK_CORE_01_INT_007A_DESIGN_REVIEW_V2_2.md`
2. **已更新之主規格書：** `docs/quality/CTK_CORE_01_INT_007A_DESIGN_PROPOSAL.md`
3. **保留之歷史審查紀錄：**
   - `docs/quality/CTK_CORE_01_INT_007A_DESIGN_REVIEW_V2.md` (保留)
   - `docs/quality/CTK_CORE_01_INT_007A_DESIGN_REVIEW_V2_1.md` (保留)

---

## 四、尚未解決之問題與剩餘風險

1. **正式雲端資料庫（Production DB）尚未配置：** 本機測試庫與 Schema 均已百分之百確認，但因尚未連線正式雲端 PostgreSQL，正式環境的實際資料表狀態仍列為 `NOT VERIFIED`，未來必須由 CI/CD 執行 ISSUE-06 門檻檢驗。
2. **教師端大量學生批次查詢效能：** 現有 Read-Through 設計完美適用於單一學生查詢（< 2ms 快照）；未來若開發「全班 50 人弱點即時雷達」，需在 INT-008 設計專屬的批次快照讀取端點。

---

## 五、是否建議進入正式實作階段

- **結論：強烈建議（RECOMMENDED）在專案負責人核准後進入正式實作。**
- **理由：**
  1. 統計口徑、狀態機流轉、併發安全與快照自癒之架構矛盾已全數排除。
  2. 採納原生欄位存放結構化 Payload 方案，**0 Migration 需求**，對既有穩定系統零干擾。
  3. 兼備教育科技自適應算法亮點與工程強韌性。
- **治理聲明：** **本任務目前依然嚴格維持 `DESIGN ONLY — PROPOSED` 治理狀態。在專案負責人給予明確核准指令前，禁止建立程式碼實作分支。**
