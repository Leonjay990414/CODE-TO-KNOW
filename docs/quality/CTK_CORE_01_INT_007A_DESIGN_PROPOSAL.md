# CTK-CORE-01-INT-007-A 弱點診斷分析與個人化學習推薦閉環規格設計提案 (V2.2 終版校正)

**計畫代號：** CTK-CORE-01 — 碼上學｜CODE TO KNOW 核心平台建構與智慧學習加速計畫  
**候選任務代號：** `CTK-CORE-01-INT-007-A`  
**候選任務名稱：** 弱點診斷分析與個人化學習推薦閉環 (Weakness Diagnostic Analytics & Adaptive Personalized Recommendation Closed-Loop)  
**階段版本：** V2.2 終版架構校正（複合資料水位新鮮度判斷、Single-Flight 併發防禦、完整加權公式與 8 組手動驗算、JSON 自癒熔斷、正式環境阻擋門檻）  
**治理狀態：** **`DESIGN ONLY — PROPOSED` (待專案負責人核准，尚未實作，未修改 Prisma Schema，未執行 Migration，未修改正式資料庫，未部署)**  
**優先級建議：** P1 — High (接續 INT-006 學習數據中心之核心自適應演算法閉環)  
**規格修訂日期：** 2026-11-26  
**專案基準提交：** `6191c65111956a64f33b1e3260c6d32aa69a300a` (`origin/develop`)  

---

## 一、設計背景與目標

在 `INT-006` 圓滿交付後，CODE TO KNOW 平台已具備：
1. 學生研讀時長真實追蹤（`StudyTimeLog`、`useStudyTimer`）。
2. 官方四大工作項目動態進度（`17300-01` ~ `17300-04`，全量 605 題）。
3. 錯題本收錄與狀態機二連對攻克閉環（`WrongQuestionRecord`：`UNRESOLVED` → `REVIEWING` → `MASTERED`）。
4. 學習歷程數據儀表板（`LearningProgressPage.tsx`）。

**INT-007-A V2.2 之核心設計目標：**
1. **全方位資料水位新鮮度判斷（Composite Freshness Watermark）：** 結合 `ExamAttempt`（交卷）、`WrongQuestionRecord`（複習躍遷）與 `UnitProgress`（進度）三大資料來源的最新異動時間戳，加上時間衰退自動檢測，杜絕快照漏判過期。
2. **端對端併發安全（Concurrency & Stale Write Guard）：** 引入 Single-Flight（請求合併）與樂觀水位標記（Watermark Guard），徹底防止慢速舊運算覆蓋新快照的反向時序問題。
3. **完全數學化 WI 診斷模型（Deterministic WI Model）：** 精確定義歷史作答事件正確率、0.5 題當量之 `REVIEWING` 改善權重、及雙重影響（未攻克負擔與近期負動能）之設計意圖，提供 8 組可手動驗算之數值案例。
4. **型別安全與防禦型自癒（Type-Safe Zod with Fallback & Circuit Breaker）：** 沿用 PostgreSQL 原生 `text` 欄位（`weaknessTags`, `suggestedAction`），提供結構化解析、舊版純文字相容、快照損毀自癒及失敗熔斷防護，**0 新增 Migration**。
5. **部署相容性防禦（Pre-Deployment CI/CD Gates）：** 訂立自動化腳本查驗正式資料庫實體結構，確保零未授權風險。

---

## 二、四大工作項目與實際資料模型對照矩陣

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
| **作答歷程快照** | `ExamAnswerSnapshot` JOIN `ExamAttempt` | `ExamAttempt.userId = actor.id` AND `submittedAt IS NOT NULL`，透過 `ExamAnswerSnapshot.questionId = Question.id` 連結 | 記錄每一次模擬考各題的作答正誤、得分與提交時間（不可篡改客觀歷程） |
| **錯題本紀錄** | `WrongQuestionRecord` | `WHERE "userId" = actor.id AND "questionId" = Question.id` | 記錄累積答錯次數 `wrongCount`、連續答對次數 `consecutiveCorrectCount`、掌握狀態 `masteryStatus` (`UNRESOLVED`, `REVIEWING`, `MASTERED`) |
| **章節進度** | `UnitProgress` | `WHERE "userId" = actor.id AND "subjectId" = Subject.id` | 儲存學生在該工作項目的完成題數與正確率快照 |
| **弱點分析持久化** | `StudentWeaknessAnalysis` | `WHERE "userId" = actor.id AND "subjectId" = Subject.id` | 儲存最新掌握度等級、弱點標籤 JSON、推薦指引 JSON（唯一鍵 `[userId, subjectId]`） |

---

## 三、弱點分析快照新鮮度判定與併發安全機制

### 1. 複合資料水位過期判定 (Composite Watermark Evaluation)

定義某科目 $s$ 的資料源最新水位：
$$T_{source\_watermark}(u, s) = \max \left( \max(T_{exam\_submit}(u, s)), \max(T_{wq\_updated}(u, s)), \max(T_{progress\_updated}(u, s)) \right)$$

快照過期（STALE）之判定條件為滿足下列任一條件：
1. **無快照：** 資料庫中尚無 `StudentWeaknessAnalysis` 記錄。
2. **結構無效：** `weaknessTags` 損毀或無法通過 Zod 驗證。
3. **資料變更：** $T_{source\_watermark} > \text{snapshot.calculatedAt}$（有新作答快照、交卷、或錯題複習狀態躍遷）。
4. **時間衰退：** 快照內含近期錯誤數 $> 0$，且距離上次計算時間已逾 1 小時（需滑動檢查 168h 邊界）。
5. **最大保鮮 TTL：** 快照計算時間已逾 24 小時強制校準。

### 2. 併發防禦架構：Single-Flight + 樂觀水位防禦

```mermaid
flowchart TD
    A["GET /api/student/weakness-analysis"] --> B{"相同 (userId, subjectId)<br>計算是否進行中 (In-Flight)?"}
    B -- 是 --> C["合併等待該 Promise (Single-Flight)<br>直接複用計算結果"]
    B -- 否 --> D["記錄計算開始時間戳<br>讀取最新來源資料與 T_source_watermark"]
    D --> E["執行 WI 弱點診斷計算"]
    E --> F{"檢查 DB 現有快照之<br>dataWatermark 是否 > 當前計算之 watermark?"}
    F -- 是 (已被較新請求寫入) --> G["放棄寫入 (Drop Stale Calculation)<br>直接回傳 DB 中已存在之最新快照"]
    F -- 否 --> H["原子 Upsert 寫入最新快照與 watermark"]
    H --> I["釋放 In-Flight 標記，回傳 DTO"]
    G --> I
```

---

## 四、四大核心指標統計口徑與弱點指數公式

### 1. 四大核心指標口徑定義

#### A. 歷史作答正確率 ($R_{accuracy}(s)$)
- **統計主體：** 已提交之模擬考作答快照（`ExamAnswerSnapshot`）。
- **計算公式：**
  $$R_{accuracy}(s) = \begin{cases} 0.0, & \text{若 } N_{responses}(s) = 0 \\ \frac{N_{correct\_responses}(s)}{N_{responses}(s)}, & \text{若 } N_{responses}(s) > 0 \end{cases}$$
- **特性：** 反映長期作答事件穩定度。同一題多次考試作答均累計快照，絕不因日後錯題本達到 `MASTERED` 就倒溯篡改歷史事件。

#### B. 錯題掌握狀態機 (Mastery Status)
- `UNRESOLVED`：未攻克，連續答對 = 0，當前盲點。
- `REVIEWING`：複習中，連續答對 = 1，展現初步改善，但不等於攻克。
- `MASTERED`：已攻克，連續答對 $\ge 2$，已達成移出錯題本條件，但非歷史全對。

#### C. 加權未攻克負擔 ($N_{backlog}(s)$)
$$N_{backlog}(s) = N_{unresolved}(s) + 0.5 \times N_{reviewing}(s)$$
- `UNRESOLVED` 計 1.0 題負擔。
- `REVIEWING` 計 0.5 題折減負擔（風險減半但尚未脫離）。
- `MASTERED` 計 0.0 題負擔。

#### D. 近期錯誤趨勢集合 ($\mathcal{Q}_{recent\_wrong}(s)$)
$$\mathcal{Q}_{recent\_wrong}(s) = \{ q \in (\mathcal{Q}_{unresolved}(s) \cup \mathcal{Q}_{reviewing}(s)) \mid \text{lastWrongAt}(q) \ge T_{now} - 168\text{h} \}$$
- 時間視窗：伺服器 UTC ISO 8601 近 168 小時 $[T_{now} - 168\text{h}, T_{now}]$。
- 去重保證：以題目 ID 唯一去重，同一題多次答錯在集合中僅佔 1 題。
- 排除規則：當前狀態為 `MASTERED` 者**完全排除**。
- 當量計算：$N_{recent\_wrong}(s) = N_{recent,unres}(s) + 0.5 \times N_{recent,rev}(s)$。

### 2. 弱點指數公式 ($WI \in [0.0, 100.0]$)

針對已充分評估（不重複嘗試題數 $N_{attempted}(s) \ge 5$）之科目：

$$WI(s) = \left( (1 - R_{accuracy}(s)) \times 40 \right) + \left( \min\left(1.0, \frac{N_{backlog}(s)}{10}\right) \times 35 \right) + \left( \min\left(1.0, \frac{N_{recent\_wrong}(s)}{5}\right) \times 25 \right)$$

- **Term 1 (40%)：** 長期應試錯誤率。
- **Term 2 (35%)：** 當前未攻克盲點積壓（10 題飽和截斷）。
- **Term 3 (25%)：** 近期負動能衝擊（5 題飽和截斷）。
- **同一題雙重影響確認：** 這是刻意設計。一題近期答錯且尚未攻克的題目，既是長效盲點（Term 2），也是急性負動能（Term 3）。攻克或時間推移後，Term 3 先行釋放，Term 2 隨之下降。

### 3. 八組手動驗算數值案例 (8 Manual Calculation Verification Cases)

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

## 五、兩階段狀態優先級排序演算法

```
第一階段：狀態分組 (State Grouping)
   Group 1: CRITICAL_WEAKNESS   (EVALUATED 且 WI >= 65.0) -> 首要突圍
   Group 2: MODERATE_WEAKNESS   (EVALUATED 且 40.0 <= WI < 65.0) -> 次要強化
   Group 3: NO_DATA              (作答數 = 0) -> 引導章節探索
   Group 4: INSUFFICIENT_DATA    (作答數 1 ~ 4 題) -> 提示累積至 5 題
   Group 5: STEADY_PROGRESS      (EVALUATED 且 20.0 <= WI < 40.0) -> 定期複習
   Group 6: EXCELLENT_MASTERY   (EVALUATED 且 WI < 20.0) -> 維持熟練度

第二階段：組內精細排序 (Intra-Group Ordering)
   Group 1, 2, 5, 6: 依 WI 數值由高至低 (降序) 排列。
   Group 3: 依官方考綱順序 (工作項目 01 -> 04) 排列。
   Group 4: 依已作答題數由多至寡排列。
```

---

## 六、實體資料庫欄位型別與安全 JSON 封裝

### 1. 欄位型別對照表

| 欄位名稱 | Prisma Schema 型別 | PostgreSQL 實體型別 | 能否保存結構資料 | 必要處理與防護規範 |
|---|---|---|:---:|---|
| **`id`** | `String @id @default(uuid())` | `text` (PK) | 是 | 自動產生 UUID |
| **`userId`** | `String` | `text` (FK) | 是 | 關聯至 `User.id` |
| **`subjectId`** | `String` | `text` (FK) | 是 | 關聯至 `Subject.id` |
| **`masteryLevel`** | `Float @default(0.0)` | `double precision` | 是 | 儲存標準浮點數掌握度（$0.00 \sim 1.00$） |
| **`weaknessTags`** | `String? @db.Text` | `text` (Nullable) | **是** | **Prisma 為 String，非 Json。** 寫入前需 `JSON.stringify`，讀取後需 `JSON.parse`。 |
| **`suggestedAction`**| `String? @db.Text` | `text` (Nullable) | **是** | **Prisma 為 String，非 Json。** 寫入前需 `JSON.stringify`，讀取後需 `JSON.parse`。 |
| **`createdAt`** | `DateTime @default(now())` | `timestamp without time zone` | 是 | 自動產生 |
| **`updatedAt`** | `DateTime @updatedAt` | `timestamp without time zone` | 是 | 自動更新 |

### 2. Zod Schema 定義與容錯自癒規格

```typescript
export const WeaknessTagsPayloadSchema = z.object({
  version: z.literal('1.0'),
  status: z.enum(['CRITICAL_WEAKNESS', 'MODERATE_WEAKNESS', 'STEADY_PROGRESS', 'EXCELLENT_MASTERY', 'INSUFFICIENT_DATA', 'NO_DATA']),
  weaknessIndex: z.number().min(0).max(100),
  sampleSize: z.number().int().nonnegative(),
  accuracyRate: z.number().min(0).max(1),
  unresolvedCount: z.number().int().nonnegative(),
  reviewingCount: z.number().int().nonnegative(),
  masteredCount: z.number().int().nonnegative(),
  recentWrongCount: z.number().nonnegative(),
  dataWatermark: z.string().datetime(),
  calculatedAt: z.string().datetime(),
});

export const SuggestedActionPayloadSchema = z.object({
  version: z.literal('1.0'),
  actionType: z.enum(['TARGETED_PRACTICE', 'EXPLORE_CHAPTER', 'GENERAL_REVIEW', 'MOCK_EXAM_SPRINT']),
  targetSubjectCode: z.string(),
  targetQuestionCount: z.number().int().positive(),
  rationaleZh: z.string(),
  objectiveZh: z.string(),
});
```

- **解析防禦：** `safeParseWeaknessTags` 在語法錯誤時回傳 `null`，觸發即時重算自癒。
- **降級與防刪：** 重算失敗時，保留原有舊快照回傳（標記 `isDegraded: true`），**嚴禁刪除仍具備參考價值的舊快照**。
- **熔斷防禦：** 連續重算失敗 3 次啟動 5 分鐘熔斷冷卻，防止無限重試造成 DoS。

---

## 七、API 責任與資料一致性

| API 端點 | 唯讀 / 寫入 | 是否負責計算 | 是否讀取快照 | 是否觸發自癒 | 是否要求最新資料 |
|---|:---:|:---:|:---:|:---:|:---:|
| **`GET /api/student/weakness-analysis`** | 讀取 + 延遲自癒寫入 | 是 (僅當快照過期或為空時) | 是 (優先讀取) | **是 (核心自癒點)** | **是** (保證 100% 新鮮) |
| **`GET /api/student/weakness-analysis/recommended-quiz`** | 純讀取 | 否 (調用分析服務取推薦科) | 是 (調用同套分析) | **是** (若分析過期先觸發自癒) | **是** (依最新弱點出題) |
| **`POST /api/student/weakness-analysis/recalculate`** | 強制寫入 | **是 (強制重算)** | 否 (強制覆蓋) | 否 (為主動重算) | **是** (強制同步) |

---

## 八、正式環境部署阻擋條件 (Pre-Deployment Production Gates)

在未來正式部署 INT-007 前，CI/CD Pipeline 必須強制執行下列 5 項自動阻擋檢查（若任一項失敗，立即中斷部署並回傳 Exit Code 1）：
1. **Migration 一致性：** `npx prisma migrate status --exit-code` 確認無未套用之 migration。
2. **實體表存在性：** 查詢 `SELECT to_regclass('public."StudentWeaknessAnalysis"') IS NOT NULL` 回傳 true。
3. **欄位型別驗證：** 確認 `masteryLevel` 為 `double precision`，`weaknessTags` 與 `suggestedAction` 為 `text`。
4. **唯一索引驗證：** 確認存在 `StudentWeaknessAnalysis_userId_subjectId_key` 唯一索引。
5. **相容性測試：** 執行唯讀 mock parse 測試，確認後端 runtime 與正式庫通訊無障礙。

---

## 九、治理聲明與核准門檻

1. **PROPOSED 狀態嚴格鎖定：** 本文件僅為規格設計提案（**PROPOSED**），未經專案負責人明確授權，嚴禁進入程式碼實作。
2. **零破壞承諾：** 全程維持唯讀狀態，未改動任何功能程式碼、未修改 Prisma Schema、未產生或執行 Migration、未修改正式資料庫。
3. **核准門檻：** 待專案負責人正式核准本 V2.2 提案後，方得建立實作分支並啟動 `CTK-CORE-01-INT-007` 正式開發。
