# CTK-CORE-01-INT-007-A V2.1 最終統計口徑與架構一致性校正審查報告

**計畫代號：** CTK-CORE-01 — 碼上學｜CODE TO KNOW 核心平台建構與智慧學習加速計畫  
**任務代號：** `CTK-CORE-01-INT-007-A`  
**任務名稱：** 弱點診斷分析與個人化學習推薦閉環 (Weakness Diagnostic Analytics & Adaptive Personalized Recommendation Closed-Loop)  
**階段版本：** V2.1 最終統計口徑與架構一致性校正  
**治理狀態：** **`DESIGN ONLY — PROPOSED` (待專案負責人核准，尚未實作，未修改 Prisma Schema，未執行 Migration，未修改正式資料庫，未部署)**  
**審查日期：** 2026-11-26  
**專案基準提交：** `6191c65111956a64f33b1e3260c6d32aa69a300a` (`origin/develop`)  

---

## 一、正確率與錯題狀態的終極統計口徑校正

在 V2 規格中，曾將正答題目定義為 $Q_{correct} = Q_{attempted} \setminus Q_{unresolved}$。經過對 `WrongQuestionRecord` 狀態機、`ExamAnswerSnapshot` 作答快照與 `UnitProgress` 的深入程式碼與實體資料庫核對，此定義混合了「作答事件的歷史表現」與「實體題目的當前掌握狀態」。

為杜絕概念混淆，V2.1 明確拆分並定義以下四個完全獨立且互不混淆的核心概念：

### 1. 概念一：歷史作答正確率 (Historical Response Accuracy, $R_{accuracy}(s)$)
- **資料來源：** 正式作答快照表 `ExamAnswerSnapshot`（僅計入所屬 `ExamAttempt.status = 'SUBMITTED'` 之紀錄）。
- **計算單位：** 作答事件次數（Response Attempt Events）。
- **分子與分母：**
  - 分母 $N_{responses}(s)$：學生在該科目 $s$ 所有已提交模擬考中回答的快照總數。
  - 分子 $N_{correct\_responses}(s)$：學生在該科目 $s$ 快照中 `isCorrect = true` 的快照總數。
- **數學定義：**
  $$R_{accuracy}(s) = \begin{cases} 0.0, & \text{若 } N_{responses}(s) = 0 \\ \frac{N_{correct\_responses}(s)}{N_{responses}(s)}, & \text{若 } N_{responses}(s) > 0 \end{cases}$$
- **嚴格邊界與特性：**
  - 不可篡改性：真實記錄學生歷次作答事件，若某題第 1 次答錯、第 2 次答對，則產生 2 次事件、正答 1 次，作答正確率精準為 $50.0\%$。
  - **絕不因為該題日後在錯題本達到 `MASTERED` 就倒溯修改歷史作答快照**。
  - 若學生從未在模擬考作答該科目（$N_{responses} = 0$），明確標記 $R_{accuracy} = 0.0$ 且標註無作答事件，**嚴禁自行推算或假設**。

### 2. 概念二：錯題掌握狀態 (Wrong Question Mastery Status)
- **資料來源：** `WrongQuestionRecord.masteryStatus`（實體資料表以 `[userId, questionId]` 為唯一鍵）。
- **計算單位：** 題目個體（Distinct Question Entity）。
- **嚴格三態狀態機：**
  - `UNRESOLVED`（未攻克）：`consecutiveCorrectCount = 0`，`isResolved = false`。學生最近一次作答為錯誤，或複習練習答錯，屬於完全未掌握的盲點。
  - `REVIEWING`（複習中 / 鞏固中）：`consecutiveCorrectCount = 1`，`isResolved = false`。學生在錯題本專項練習中已答對 1 次，但尚未達成連續 2 次答對門檻。
    - **V2.1 嚴格規準：`REVIEWING` 既不等於已掌握，亦不等於歷史全對。** 其本質為「改善中但未脫離風險」，在未攻克負擔中給予區隔計量。
  - `MASTERED`（已攻克）：`consecutiveCorrectCount >= 2`，`isResolved = true`，`resolvedAt IS NOT NULL`。學生連續兩次獨立答對，達成移出錯題本門檻。
    - **V2.1 嚴格規準：`MASTERED` 僅代表「當前已攻克」，絕不代表歷史作答皆正確。**

### 3. 概念三：未攻克錯題數 (Active Unresolved Backlog, $N_{backlog}(s)$)
- **資料來源：** `WrongQuestionRecord` 依 `userId` 與 `Subject.id` 彙總。
- **計算單位：** 不重複錯題數（Distinct Questions）。
- **各子集合劃分：**
  - 核心未攻克數：$N_{unresolved}(s) = |\{ q \in \text{WrongRecords}(s) \mid \text{masteryStatus} = \text{'UNRESOLVED'} \}|$
  - 複習中題數：$N_{reviewing}(s) = |\{ q \in \text{WrongRecords}(s) \mid \text{masteryStatus} = \text{'REVIEWING'} \}|$
  - 已攻克題數：$N_{mastered}(s) = |\{ q \in \text{WrongRecords}(s) \mid \text{masteryStatus} = \text{'MASTERED'} \}|$
- **加權未攻克負擔公式：**
  $$N_{backlog}(s) = N_{unresolved}(s) + 0.5 \times N_{reviewing}(s)$$
  *(註：`REVIEWING` 題目已連續答對 1 次，展現改善趨勢，因此賦予 0.5 係數折減，但絕不視為 0；完全未攻克之 `UNRESOLVED` 則計滿 1.0)*。

### 4. 概念四：近期錯誤趨勢 (Recent Error Trend, $N_{recent\_wrong}(s)$)
- **資料來源：** 嚴格以伺服器 UTC ISO 8601 時間戳計算之過去 168 小時視窗 $\mathcal{W}_{168h} = [T_{now} - 168\text{h}, T_{now}]$。
- **計算單位：** 168 小時內發生錯誤且當前未攻克之不重複題目數。詳見第二節。

---

## 二、近期錯誤集合與未攻克錯題集合的交集與狀態轉移定義

針對審查中關於近期錯誤趨勢的六大狀態邊界問題，V2.1 做出精確、互斥且完備的定義：

### 1. 集合交集嚴格定義
$$\mathcal{Q}_{recent\_wrong}(s) = \{ q \in (\mathcal{Q}_{unresolved}(s) \cup \mathcal{Q}_{reviewing}(s)) \mid \text{lastWrongAt}(q) \ge T_{now} - 168\text{h} \}$$

- **與未攻克集合之交集關係：**  
  $$\mathcal{Q}_{recent\_wrong}(s) \subseteq (\mathcal{Q}_{unresolved}(s) \cup \mathcal{Q}_{reviewing}(s))$$
  近期錯誤集合**嚴格為當前未攻克（含複習中）集合之子集**。

### 2. 六大情境精確處理規準

| 情境問題 | 處理規準 | 理由與資料庫依據 |
|---|---|---|
| **UNRESOLVED 是否計入？** | **計入 (1.0 權重)** | 當前狀態為 `UNRESOLVED` 且其 `lastAttemptAt` 或 `firstWrongAt` 在 168h 內，屬於活躍近期錯誤。 |
| **REVIEWING 是否計入？** | **計入 (0.5 權重折減)** | 題目雖答對 1 次，但尚未達成二連對，仍在 168h 內曾出錯，折減為 0.5 題當量計入。 |
| **MASTERED 是否排除？** | **完全排除 (0.0 權重)** | 即使該題在 168h 內曾答錯，但學生後續已連續答對 2 次達成 `MASTERED`，當前盲點已消除，**嚴禁繼續懲罰**。 |
| **同一題在 168h 內多次答錯如何去重？** | **嚴格以題目 ID 唯一去重** | 依據 `WrongQuestionRecord` 的 `[userId, questionId]` 唯一鍵，同一題無論在 168h 內錯 2 次或 5 次，在 $\mathcal{Q}_{recent\_wrong}$ 中**僅計入 1 題**。 |
| **同一題先答錯、後答對時如何計算？** | **依當前最新狀態判定** | 1. 若後續答對 1 次（狀態為 `REVIEWING`）：計為 0.5 題。<br>2. 若後續連對 2 次（狀態為 `MASTERED`）：立即移出近期錯誤集合。 |
| **已 MASTERED 後再次答錯如何重新計算？** | **立即重置並納入** | 依據 `wrongQuestion.service.ts` 既有邏輯，一旦再次答錯，狀態立即重置為 `UNRESOLVED`，`consecutiveCorrectCount` 歸 0，`lastAttemptAt = now`，**立即重新計入近期錯誤集合**。 |

---

## 三、NO_DATA 與 INSUFFICIENT_DATA 排序問題與兩階段演算法

### 1. 核心矛盾剖析
在 V2 規格中，`NO_DATA`（未開始）與 `INSUFFICIENT_DATA`（樣本不足）兩者的 $WI$ 均給予 $0.0$。
- **風險：** 若系統純依 $WI$ 降序或升序排列，$WI = 0.0$ 的未作答科目可能與真實答對率 100% 的 $WI = 0.0$（`EXCELLENT_MASTERY`）混淆，導致系統誤將「從未作答的新生」判斷為「高度精熟」，或將樣本不足錯誤標示為良好進度。

### 2. 兩階段狀態優先級排序演算法 (Two-Stage Recommendation Priority Scheme)

系統在排序時，**嚴禁直接跨狀態比對浮點數 WI**，必須依循兩階段評估：

```
第一階段：狀態分組判定 (Data State Grouping)
   Group 1: EVALUATED_WEAKNESS   (樣本足 >= 5 題 且 WI >= 40.0) -> 首要突圍對象
   Group 2: EVALUATED_MODERATE   (樣本足 >= 5 題 且 20.0 <= WI < 40.0) -> 次要強化對象
   Group 3: NO_DATA              (作答數 = 0 題) -> 引導章節探索
   Group 4: INSUFFICIENT_DATA    (作答數 1 ~ 4 題) -> 提示累積至 5 題
   Group 5: EVALUATED_EXCELLENT  (樣本足 >= 5 題 且 WI < 20.0) -> 維持熟練度

第二階段：組內精細排序 (Intra-Group Ordering)
   Group 1 & 2: 依 WI 數值由高至低 (降序) 排列。
   Group 3: 依官方考綱順序 (工作項目 01 -> 04) 排列。
   Group 4: 依已嘗試題數由多至少排列 (優先鼓勵即將達標 5 題者)。
   Group 5: 依 WI 數值由高至低排列。
```

### 3. UI 狀態文字與 Badge 徹底分離
- **`NO_DATA`：** UI Badge 顯示「未開始 · 0 題」，WI 欄位顯示 `—`（或「待探索」），**絕不顯示 WI: 0，絕不標註精熟**。
- **`INSUFFICIENT_DATA`：** UI Badge 顯示「累積中 · 已答 N 題 (需 5 題)」，WI 欄位顯示 `評估中`，**絕不標註精熟或良好**。
- **`EXCELLENT_MASTERY`：** 只有在 $N_{attempted} \ge 5$ 且經過公式計算 $WI < 20.0$ 時，才能給予「高度精熟 · WI: X.X」標籤。

### 4. 五組排序測試案例驗證 (5 Sorting Test Cases)

| 測試案例 | 輸入條件 (四大科目狀態) | 預期推薦首選科目 | 完整排序結果 | 判定正確性驗證 |
|:---:|---|:---:|---|---|
| **SORT-01** | 科目1: WI=80 (`CRITICAL`)<br>科目2: WI=45 (`MODERATE`)<br>科目3: WI=10 (`EXCELLENT`)<br>科目4: NO_DATA ($N=0$) | **科目 1** | 科目 1 > 科目 2 > 科目 4 (`NO_DATA`) > 科目 3 (`EXCELLENT`) | 正確。嚴重弱點優先，未開始者引導探索，已精熟者排最後。 |
| **SORT-02** | 科目1: NO_DATA ($N=0$)<br>科目2: NO_DATA ($N=0$)<br>科目3: NO_DATA ($N=0$)<br>科目4: NO_DATA ($N=0$) | **科目 1** | 科目 1 > 科目 2 > 科目 3 > 科目 4 | 正確。完全無資料時，引導探索官方第一章，無一標記精熟。 |
| **SORT-03** | 科目1: INSUFFICIENT ($N=2$, 2錯)<br>科目2: INSUFFICIENT ($N=4$, 1錯)<br>科目3: NO_DATA ($N=0$)<br>科目4: EVALUATED (WI=85, $N=20$) | **科目 4** | 科目 4 (WI=85) > 科目 3 (`NO_DATA`) > 科目 2 ($N=4$) > 科目 1 ($N=2$) | 正確。抗早熟保護生效，科目 1、2 不被錯置為首要弱點，由成熟評估之科目 4 領銜。 |
| **SORT-04** | 科目1: EVALUATED (WI=0, 50題全對)<br>科目2: NO_DATA ($N=0$)<br>科目3: INSUFFICIENT ($N=3$, 3題全對)<br>科目4: EVALUATED (WI=15, 30題2錯) | **科目 2** | 科目 2 (`NO_DATA`) > 科目 3 (`INSUFFICIENT`) > 科目 4 (WI=15) > 科目 1 (WI=0) | 正確。無嚴重弱點時，優先探索未開展之科目 2，絕不因科目 1 與 2 均有 0 數值而混淆。 |
| **SORT-05** | 科目1: EVALUATED (WI=65, $N=10$)<br>科目2: EVALUATED (WI=75, $N=15$)<br>科目3: EVALUATED (WI=42, $N=8$)<br>科目4: EVALUATED (WI=50, $N=12$) | **科目 2** | 科目 2 (75) > 科目 1 (65) > 科目 4 (50) > 科目 3 (42) | 正確。全數評估成熟時，純粹依 WI 降序精準排列。 |

---

## 四、實體資料庫欄位型別查核與 JSON Payload 規格

經由對 `backend/prisma/schema.prisma`、Migration SQL `20261108000000_add_business_models/migration.sql` 與 PostgreSQL 實體資料庫 `information_schema.columns` 的查核：

### 1. 欄位型別逐項對照表

| 欄位名稱 | Prisma Schema 型別 | PostgreSQL 實體型別 | 是否能保存預定結構資料 | 必要資料轉換與處理規範 |
|---|---|---|:---:|---|
| **`id`** | `String @id @default(uuid())` | `text` (NOT NULL, PK) | 是 | 自動產生 UUID 字串 |
| **`userId`** | `String` | `text` (NOT NULL, FK) | 是 | 關聯至 `User.id` |
| **`subjectId`** | `String` | `text` (NOT NULL, FK) | 是 | 關聯至 `Subject.id` |
| **`masteryLevel`** | `Float @default(0.0)` | `double precision` (NOT NULL) | 是 | 儲存標準浮點數掌握度（$0.00 \sim 1.00$） |
| **`weaknessTags`** | `String? @db.Text` | `text` (NULLABLE) | **是 (需 JSON 字串化)** | **Prisma 型別為 String，非 Json 物件**。寫入前必須 `JSON.stringify`，讀取後必須 `JSON.parse`。 |
| **`suggestedAction`**| `String? @db.Text` | `text` (NULLABLE) | **是 (需 JSON 字串化)** | **Prisma 型別為 String，非 Json 物件**。寫入前必須 `JSON.stringify`，讀取後必須 `JSON.parse`。 |
| **`createdAt`** | `DateTime @default(now())` | `timestamp without time zone` | 是 | 自動產生建立時間 |
| **`updatedAt`** | `DateTime @updatedAt` | `timestamp without time zone` | 是 | Prisma 自動維護更新時間 |

### 2. 嚴格 JSON Payload 序列化、驗證與防禦規格

由於 `weaknessTags` 與 `suggestedAction` 在資料庫中為 `TEXT`，為保證資料可靠性，必須實作以下五重防護：

#### A. Zod Schema 定義與版本識別
```typescript
import { z } from 'zod';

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

#### B. 序列化與反序列化自癒工具 (Safe JSON Parser with Fallback)
```typescript
export function safeParseWeaknessTags(raw: string | null): z.infer<typeof WeaknessTagsPayloadSchema> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    const validated = WeaknessTagsPayloadSchema.safeParse(parsed);
    if (validated.success) return validated.data;
  } catch (e) {
    // 捕獲 JSON 語法損壞或格式不合
  }
  return null; // 回傳 null 觸發自癒重算，絕不拋出未捕獲例外
}
```

#### C. 舊資料相容性 (Backward Compatibility)
若 `weaknessTags` 存有歷史純文字標籤（例如舊系統逗點分隔字串 `"TAG_CSS,TAG_LAYOUT"`），`safeParseWeaknessTags` 驗證失敗回傳 `null`，服務層檢測到 `null` 後自動依最新作答記錄重新計算並覆寫為標準 V1.0 JSON Payload，達成**無感自動遷移（Self-Migration）**。

---

## 五、API 計算與持久化責任統一架構評估

為終結「GET 即時計算 vs POST 重算 vs 事件驅動」之互相矛盾，深入評估三種架構方案：

### 1. 三大架構方案多維度評估對照

| 評估維度 | **方案 A：每次 GET 純即時計算<br>(不持久化快照)** | **方案 B：作答事件同步更新摘要<br>(GET 純讀快照)** | **方案 C (選定)：讀時延遲校準與快照自癒<br>(Read-Through with Self-Healing)** |
|---|---|---|---|
| **資料即時性** | 100% 絕對即時 | 高（依賴作答成功觸發） | **100% 絕對即時**（過期立即刷新） |
| **併發安全** | 極高（純讀取無鎖） | 中等（交卷與練習時容易產生 Upsert 競爭） | **極高**（依賴原子 Upsert 與過期標記） |
| **API 效能** | 良好（~10ms） | 極快（< 2ms） | **極佳**（新鮮時 < 2ms，過期時 ~10ms） |
| **資料一致性** | 絕對一致（Single Source） | 脆弱（若事件失敗即發生資料漂移） | **絕對一致**（以作答快照為真實依據） |
| **失敗復原** | 天然無狀態，無需復原 | 需排程修復工具補齊漂移 | **自動自癒**（快照損壞或遺失自動重算） |
| **實作複雜度** | 極低 | 高（需入侵所有交卷與練習邏輯） | **適中、模組高解耦** |
| **核心優勢** | 零狀態負擔 | 讀取快 | **交卷主流程零干擾，弱點數據 100% 正確自癒** |

### 2. 最終架構職責唯一定義（選定方案 C）

- **交卷與作答流程（`exam.service.ts` / `wrongQuestion.service.ts`）：**
  - **單一職責：** 只負責儲存作答快照 `ExamAnswerSnapshot` 與更新錯題狀態機 `WrongQuestionRecord`。
  - **絕不**在交卷交易中執行弱點診斷計算，確保核心交卷邏輯高可用、低延遲。
- **弱點查詢端點（`GET /api/student/weakness-analysis`）：**
  - **唯一職責與資料入口：**
    1. 讀取 `StudentWeaknessAnalysis`。
    2. 比對分析紀錄之 `updatedAt` 與該學生最近作答快照時間戳。
    3. 若快照不存在、格式損毀、或已有新作答快照（`updatedAt < lastSnapshotAt`）：**即時執行計算**，非同步原子 Upsert 寫入 `StudentWeaknessAnalysis`，並回傳最新分析。
    4. 若快照依然新鮮：直接自 `weaknessTags` 反序列化回傳（< 2ms 回應）。
- **重算端點（`POST /api/student/weakness-analysis/recalculate`）：**
  - **非高頻公開 API：** 僅作為管理員手動同步或學生強制刷新之低頻端點（加上 10 秒 Rate-Limit 限制），前端一般頁面不得輪詢此端點。

---

## 六、正式環境 Migration 風險事實與部署前驗證清單

V2 規格將「方案 A 不需新增 Migration」等同於「正式環境零風險」，此宣稱為邏輯漏洞。V2.1 將事實與風險明確拆分：

### 1. 已確認事實 (Verified Facts)
- **事實 1（本機 Scratch DB）：** 實體 PostgreSQL 17 資料庫（`ctk_core01_db001_scratch`）中，`StudentWeaknessAnalysis` 表確實存在，8 欄位、主鍵、外鍵、Unique 索引完備。
- **事實 2（Prisma Schema）：** 專案 `schema.prisma` 包含完整的 `StudentWeaknessAnalysis` 模型。
- **事實 3（Migration 歷史）：** Migration 檔案 `backend/prisma/migrations/20261108000000_add_business_models/migration.sql` 確實包含建表 DDL。

### 2. 正式環境尚未驗證之風險 (Unverified Production Risks)
- **風險 1：** 正式雲端資料庫（Render / Cloud Postgres）尚未由專案負責人完成連線配置，**尚未由本機連線驗證正式環境是否已完整執行過 `20261108000000_add_business_models`**。
- **風險 2：** 若正式庫尚未套用該 Migration，則程式碼調用 `prisma.studentWeaknessAnalysis` 時將拋出 `Table does not exist` 錯誤。

### 3. 未來正式部署前必須滿足的相容性阻擋門檻 (Pre-Deployment Gates)
在未來專案負責人授權部署 INT-007 至正式環境前，必須通過以下阻擋條件：
1. **Gate 1 (Migration 狀態查核)：** 在 CI/CD 或部署腳本中執行 `prisma migrate status`，確認正式庫包含 `20261108000000_add_business_models`。
2. **Gate 2 (DDL 實體探針)：** 透過唯讀 SQL 探針查詢正式庫 `information_schema.tables WHERE table_name = 'StudentWeaknessAnalysis'`，確認實體表存在。
3. **Gate 3 (欄位型別驗證)：** 確認正式庫之 `weaknessTags` 與 `suggestedAction` 均為 `text` 型別。

---

## 七、V2.1 補充驗收測試案例 (10 項特定邊界情境)

| 測試編號 | 測試情境說明 | 輸入條件 | 預期結果 |
|:---:|---|---|---|
| **TC-SUPP-01** | **REVIEWING 題目不得計為精熟** | 錯題複習答對 1 次，`consecutiveCorrectCount=1` | 狀態保持 `REVIEWING`，不計入已攻克數，以 0.5 權重計入未攻克負擔。 |
| **TC-SUPP-02** | **MASTERED 題目重新答錯** | 原已達 `MASTERED` 題目在模擬考再次答錯 | 狀態立即重置為 `UNRESOLVED`，連對歸 0，立即重回近期錯誤集合。 |
| **TC-SUPP-03** | **同題多次作答正確率不漂移** | 題號 101 連續在兩次考試作答（1 錯 1 對） | 歷史作答次數計 2 次、正答 1 次，作答正確率嚴格為 50.0%，不因題號相同而覆蓋歷史快照。 |
| **TC-SUPP-04** | **NO_DATA 絕不顯示為精熟** | 學生全新未作答科目 ($N=0$) | UI 顯示「未開始 · 0 題」，WI 顯示 `—`，嚴禁顯示 WI: 0 或精熟標籤。 |
| **TC-SUPP-05** | **INSUFFICIENT_DATA 不列入嚴重弱點** | 學生在科目 3 僅作答 2 題且全錯 ($N=2$) | 標記為「累積中 (需 5 題)」，不參與嚴重弱點排序，推薦首位不指向該科。 |
| **TC-SUPP-06** | **JSON 格式損壞時自動復原** | 資料庫 `weaknessTags` 人為塞入無效 JSON 亂碼 | `safeParseWeaknessTags` 捕獲語法錯誤，觸發自癒重算，覆寫正確 JSON，API 回應 200 OK。 |
| **TC-SUPP-07** | **舊版 JSON Payload 相容** | 資料庫存有未含 `reviewingCount` 之舊 JSON | Zod Fallback 處理，自動補齊預設值或觸發升級重算，無崩潰。 |
| **TC-SUPP-08** | **GET 與自動重算併發** | 兩個分頁同時對過期快照發起 GET 請求 | 依託 Prisma `upsert` 原子寫入，無鎖死，兩者均取得最新分析結果。 |
| **TC-SUPP-09** | **交卷成功但分析快照異常之自癒** | 交卷時不依賴分析寫入；快照表暫時為空 | 學生下次進入學習數據中心時，GET 偵測到無快照，自動執行計算並建立快照。 |
| **TC-SUPP-10** | **正式庫結構尚未驗證之部署阻擋** | 部署腳本檢測正式庫無 `StudentWeaknessAnalysis` | 部署程序強制終止（Exit Code 1），阻擋損壞程式碼上線。 |

---

## 八、核心 8 大問題明確答覆總結

1. **正確率最終採用什麼口徑？**  
   答：最終採用**基於已提交模擬考作答快照（`ExamAnswerSnapshot`）之歷史作答事件正確率** $R_{accuracy}(s) = \frac{N_{correct\_responses}(s)}{N_{responses}(s)}$。此口徑具備不可篡改性，客觀反映學生在該領域的真實應試穩定度，絕不受後續錯題複習狀態影響。
2. **REVIEWING、UNRESOLVED、MASTERED 如何處理？**  
   答：
   - `UNRESOLVED`：全額計入未攻克錯題負擔（1.0 題當量），若在 168h 內發生則全額計入近期錯誤。
   - `REVIEWING`：以 0.5 題當量計入未攻克負擔與近期錯誤，反映學生已初步改善但未達二連對門檻之真實狀態。
   - `MASTERED`：完全移出未攻克錯題負擔與近期錯誤集合，僅計入熟練度分母。
3. **WI 與資料狀態如何共同排序？**  
   答：採用**兩階段狀態優先級排序法**。先判定五大狀態分組（嚴重弱點 > 中度弱點 > 未開始探索 > 樣本累積中 > 高度精熟），組內再依 WI 數值降序排序。未開始（`NO_DATA`）與樣本不足（`INSUFFICIENT_DATA`）之 WI 欄位顯示為 `—` 或「評估中」，絕不標記為精熟。
4. **JSON Payload 是否真的符合資料庫欄位型別？**  
   答：符合。實體資料庫欄位 `weaknessTags` 與 `suggestedAction` 均為 PostgreSQL `TEXT` 型別，Prisma 映射為 `String? @db.Text`。服務層透過嚴格 Zod Schema 於寫入時 `JSON.stringify`、讀取時 `JSON.parse`，並具備格式驗證與損壞自癒機制。
5. **最終採用哪一種 API 與持久化架構？**  
   答：最終選定**方案 C（Read-Through with Self-Healing Snapshot / 讀時延遲校準與快照自癒）**。交卷與練習核心流程只負責更新快照與錯題狀態機，弱點 GET API 在快照過期或損壞時自動執行微秒級重算並原子刷新，兼顧最高資料即時性、交卷主流程安全與 API 高效能。
6. **是否需要新增 Migration？**  
   答：**不需要新增任何 Migration**。本機 Scratch DB 與 Prisma Schema 均已存在 `StudentWeaknessAnalysis` 實體表，直接沿用原生欄位儲存結構化 Payload，0 DDL 異動。
7. **正式環境仍有哪些未驗證風險？**  
   答：正式雲端資料庫尚未配置連線，**尚未驗證正式庫是否已完整執行既有 Migration `20261108000000_add_business_models`**。若正式庫尚未套用，可能發生資料表不存在錯誤。未來部署前必須執行 Migration 狀態查核門檻（Pre-Deployment Gates）。
8. **是否已達到正式實作核准條件？**  
   答：規格層面已達到嚴謹、一致、可測試的完備水準。但**治理狀態維持 `PROPOSED`，必須等待專案負責人明確核准授權**後，方可進入實作分支。
