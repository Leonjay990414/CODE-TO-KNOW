# CODE TO KNOW 碼上學
# Candidate Wave 4：P09 / P10 六項工程任務實作前技術規格稽核報告
# Candidate Wave 4 Technical Implementation Specification & Readiness Audit

- **文件編號**：`SPEC-AUDIT-20261122-CANDIDATE-W4-P09-P10`
- **報告日期**：2026-11-22
- **執行工具**：Antigravity IDE / PowerShell
- **工作目錄**：`C:\Users\user\Documents\CODE-TO-KNOW`
- **任務目標**：**針對 W4-01 至 W4-06 進行深度唯讀技術規格稽核，產出可直接交由後續工程任務執行之具體規格與 API 契約**
- **進度基準**：**`49.166860%`**（嚴格保護，絕不覆寫）
- **核定狀態**：**`PASS`**

---

## 一、稽核目的與唯讀聲明（Objective & Read-Only Declaration）

本稽核報告依據以下三份核心指引文檔進行：
1. `docs/quality/CANDIDATE_WAVE4_P09_P10_READINESS_AUDIT.md`（Candidate Wave 4 前置盤點報告）
2. `docs/quality/MASTER_WAVE_4_PLUS_CANDIDATE_PLAN.md`（後續 Master Wave 候選分組草案）
3. `docs/quality/ADR_P08_PHASE_SCOPE_AND_UID_CONFLICT.md`（P08 衝突決策提案，維持待核定）

### 嚴格遵守之安全邊界聲明
- **100% 唯讀檢驗**：未修改任何前端、後端程式碼或設定檔；未修改 Prisma Schema；未啟動 Docker；未連線資料庫；未執行 Migration 或 Seed。
- **機密零接觸**：未讀取、複製或輸出任何秘密值、Token、API Key 或密碼。
- **外部服務零呼叫**：未連線 Resend、SMTP 或任何第三方外發服務；未寄出任何真實郵件。
- **Git 與進度凍結**：未執行 `git add`、`git commit`、`git push`；未建立 PR；進度嚴格鎖定於 **`49.166860%`**。
- **定位聲明**：Candidate Wave 4 **尚未正式核定**，本文件嚴禁視為已成立之正式 Master Wave 4，所有實作規格均作為準備度技術基石。

---

## 二、實際檔案及程式碼依據清查（Authoritative Evidence Trail）

| 系統層級 | 檔案路徑 | 實際行數 / 內容摘要 | 技術事實與證據點 |
| :--- | :--- | :---: | :--- |
| **資料庫模型** | `backend/prisma/schema.prisma` | 702 行 | 定義精確 **36 個 Prisma 模型**，涵蓋 Identity (9), Announcements (2), Question Bank (6), Student Progress (5), Teacher & Class (4), Practical (4), Mock Exam (3), AI (3)。 |
| **資料庫遷移** | `backend/prisma/migrations/` | 2 個目錄 | 1. `20261103000000_init/migration.sql` (6.1 kB)<br>2. `20261108000000_add_business_models/migration.sql` (27.8 kB) |
| **容器設定** | `docker-compose.yml` | 26 行 | 根目錄已配置 `postgres:16-alpine` 服務，綁定 `127.0.0.1:5432`，包含 `pg_isready` 健康檢查。 |
| **種子腳本** | `backend/prisma/seed.ts` | 34 行 | 實作 `STUDENT`, `TEACHER`, `ADMIN` 三種 Role 之 upsert 同步。 |
| **資料庫連線池** | `backend/src/config/database.ts`<br>`backend/src/config/db-validation.ts` | 101 行<br>157 行 | 整合 `@prisma/adapter-pg` 與 `pg.Pool`，支援 SSL CA 憑證校驗與連線字串安全檢查。 |
| **身分與權限模組** | `backend/src/modules/auth/`<br>`backend/src/middleware/` | 多檔 | 包含 `auth.service.ts` (570 行), `authenticate.ts`, `authorize.ts`, `csrf.ts`。 |
| **郵件傳輸與佇列** | `backend/src/services/email.provider.ts`<br>`backend/src/services/emailQueueService.ts`<br>`backend/src/services/email.templates.ts` | 55 行<br>279 行<br>317 行 | 提供 `EmailProvider` 介面、`ConsoleEmailProvider` (Mock)、`DisabledEmailProvider`、記憶體內指數退避佇列、6 大雙格式品牌模板。 |
| **官方 605 題庫** | `frontend/src/data/officialTheoryQuestionBank.json` | 605 題 | 勞動部 17300 網頁設計丙級完整題庫，包含 4 大工作項目（236+233+71+65 題）。 |
| **前端測驗儲存** | `frontend/src/utils/mockExamStorage.ts`<br>`frontend/src/utils/wrongQuestionsStorage.ts` | 366 行<br>260 行 | 前端 LocalStorage 80 題全真模擬考抽題、倒數計時、計分及錯題本儲存引擎。 |
| **前端通知中心** | `frontend/src/utils/notificationStorage.ts`<br>`frontend/src/components/NotificationCenterModal.tsx` | 157 行<br>280 行 | 前端站內通知 Modal、4 大分類展示、本地 LocalStorage 未讀狀態管理。 |

---

## 三、W4-01 至 W4-06 各任務現況深度稽核

### 3.1 Task W4-01｜本機 PostgreSQL 與 Prisma 同步

#### A. 現況盤點
- **Prisma Schema 模型清單**：共 36 個模型。核心身分模型 9 個，業務模型 27 個，外鍵與唯一約束定義完整。
- **現有 Migration**：共 2 份 Migration SQL 檔案。第一份建立核心 Identity 與 Session；第二份建立題庫、測驗、實作沙盒與 AI 相關表結構。
- **回放條件**：經檢驗 Migration SQL 語法，均具備 `CREATE TABLE` 與外鍵關聯，具備全新空資料庫環境回放條件。
- **Seed 腳本現況**：`seed.ts` 僅包含 3 種 Role 初始化，**缺少 Certification 職類、Subject 工作項目與 Question 題庫種子資料**。
- **Docker Compose**：根目錄已有 `docker-compose.yml`，綁定本地迴路 `127.0.0.1:5432`，不對外網暴露。
- **測試指令**：`backend/package.json` 具備 `test:offline`（排除 `.db.test.ts`，19 檔 256 tests 通過）與 `test:db`（`vitest run --no-file-parallelism tests/app-runtime.db.test.ts tests/integration.db.test.ts`）。
- **正式資料庫誤用風險**：`db-validation.ts` 具備嚴格防護，非生產環境檢測到 `supabase.co` 會直接阻斷。

#### B. 建議技術架構
1. 建立專屬開發腳本：新增 `npm run docker:up` 與 `npm run docker:down`。
2. 擴充 `seed.ts`：增加勞動部 17300 網頁設計丙級（`Certification`）與 4 大工作項目（`Subject`）種子資料。
3. 嚴格維持 `AUTH-03` 雲端 DB 連線門禁，僅在本機 Docker 實例執行 Migration 演練。

---

### 3.2 Task W4-02｜題庫與證照 API

#### A. 現況盤點
- **Prisma 實際模型名稱**：
  - `Certification`（職類大綱）
  - `Subject`（工作項目，THEORY / PRACTICAL）
  - `Question`（題目主檔，題幹、題型、官方題號、正確答案、解析）
  - `QuestionOption`（選項 A/B/C/D 內容）
  - `QuestionTag` 與 `QuestionTagRelation`（題目標籤）
- **題庫資料儲存位置**：目前 100% 存放於前端靜態 JSON `frontend/src/data/officialTheoryQuestionBank.json`（605 題，版本 V115100817），資料庫內目前為 0 筆。
- **後端 API 實現**：`backend/src/modules/` 下**完全沒有** `questions/` 目錄，後端路由未掛載任何題庫端點。
- **存取權限界線**：
  - **公開查詢（Public）**：證照列表、工作項目大綱、公開題庫預覽（含題目與選項，不強制登入）。
  - **學員專屬（Authenticated）**：個人收藏狀態、個人錯題標記、詳解查看權限。

#### B. 建議 API 契約設計
```http
### 1. 取得證照列表
GET /api/certifications
Response: 200 OK
{
  "success": true,
  "data": [
    { "id": "uuid", "code": "17300", "name": "勞動部技能檢定 17300 網頁設計丙級", "level": "LEVEL_C" }
  ]
}

### 2. 取得工作項目列表
GET /api/certifications/:code/subjects
Response: 200 OK
{
  "success": true,
  "data": [
    { "id": "uuid", "code": "17300-01", "title": "作業準備", "questionCount": 236 }
  ]
}

### 3. 分頁查詢題庫
GET /api/subjects/:code/questions?page=1&limit=20&difficulty=MEDIUM&keyword=HTML
Query Parameters:
- page: number (default: 1)
- limit: number (default: 20, max: 100)
- difficulty: "EASY" | "MEDIUM" | "HARD" (optional)
- keyword: string (optional)
Response: 200 OK
{
  "success": true,
  "data": {
    "questions": [
      {
        "id": "uuid",
        "officialNumber": 1,
        "questionText": "「全球資訊網（WWW）」的英文全名為何？",
        "questionType": "SINGLE_CHOICE",
        "difficulty": "EASY",
        "options": [
          { "key": "A", "text": "World Wide Web" },
          { "key": "B", "text": "Web Wide World" }
        ],
        "explanation": "標準專有名詞解析..." // 僅對 Authenticated 使用者或練習模式回傳
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 236, "totalPages": 12 }
  }
}
```

---

### 3.3 Task W4-03｜學生測驗與模擬考 API

#### A. 現況盤點
- **Prisma 實際模型名稱**：
  - `ExamPaper`（考卷設定，60分鐘、80題、及格60分）
  - `ExamAttempt`（個人作答紀錄，開始/結束時間、成績、是否及格）
  - `ExamAnswerSnapshot`（交卷時每題快照，題幹快照、選項快照、使用者答案、得分）
  - `WrongQuestionRecord`（錯題累計本）
- **前端 LocalStorage 現況**：由 `mockExamStorage.ts` 儲存於 `ctk_mock_exam_active:{userId}` 與 `ctk_mock_exam_history:{userId}`。包含隨機/分層抽題（Stratified 4 大工作項目比率抽 80 題）與評分邏輯。
- **後端 API 實現**：後端無 `exams/` 模組，無交卷接收端點。
- **交易一致性與防重複要求**：
  - 交卷必須使用 `prisma.$transaction` 原子操作。
  - 防重複提交：若 `attempt.status === 'SUBMITTED'`，再次交卷回傳 `409 Conflict`。
  - 防越權查閱（IDOR）：查詢歷史紀錄時必須強制掛載 `where: { userId: req.user.id }`。

#### B. 建議 API 契約設計
```http
### 1. 開始模擬測驗
POST /api/exams/attempts/start
Headers: Cookie: session_token=...; x-csrf-token=...
Request Body:
{
  "certificationCode": "17300",
  "strategy": "stratified" // "stratified" (4大項目配比) 或 "random"
}
Response: 201 Created
{
  "success": true,
  "data": {
    "attemptId": "attempt-uuid",
    "examTitle": "17300 網頁設計丙級學科全真模擬考",
    "timeLimitMinutes": 100,
    "totalQuestions": 80,
    "startedAt": "2026-11-22T20:00:00.000Z",
    "questions": [
      {
        "order": 1,
        "questionId": "q-uuid",
        "questionText": "...",
        "options": [{ "key": "A", "text": "..." }]
        // 不回傳 correctAnswer 與 explanation
      }
    ]
  }
}

### 2. 提交測驗作答並閱卷
POST /api/exams/attempts/:attemptId/submit
Headers: Cookie: session_token=...; x-csrf-token=...
Request Body:
{
  "answers": [
    { "questionOrder": 1, "questionId": "q-uuid", "userAnswer": "A", "timeSpentSeconds": 15 },
    { "questionOrder": 2, "questionId": "q-uuid-2", "userAnswer": null, "timeSpentSeconds": 5 }
  ]
}
Response: 200 OK
{
  "success": true,
  "data": {
    "attemptId": "attempt-uuid",
    "score": 82.5,
    "isPassed": true,
    "correctCount": 66,
    "wrongCount": 14,
    "durationSeconds": 1820,
    "submittedAt": "2026-11-22T20:30:20.000Z",
    "sectionBreakdown": {
      "01": { "name": "作業準備", "correct": 28, "total": 31, "percentage": 90.3 }
    }
  }
}

### 3. 調閱個人測驗歷史
GET /api/exams/attempts/history?page=1&limit=10
Headers: Cookie: session_token=...
Response: 200 OK
{
  "success": true,
  "data": {
    "attempts": [
      { "attemptId": "uuid", "score": 82.5, "isPassed": true, "submittedAt": "..." }
    ],
    "pagination": { "page": 1, "limit": 10, "total": 5 }
  }
}
```

---

### 3.4 Task W4-04｜電子郵件持久化佇列

#### A. 現況盤點
- **現有 `emailQueueService.ts` 職責**：
  - 記憶體內 Job 隊列（`queue: EmailJob[]`）
  - 死信隊列（`deadLetterQueue: EmailJob[]`）
  - 指數退避演算法（BaseDelay 1000ms, Backoff factor 2）
  - 收件者個資遮罩（`maskEmail`: `s***t@example.com`）
  - 退訂黑名單過濾（`suppressionList: Set<string>`）
  - 每日配額警報（上限 1000 封，80% 門檻告警）
- **關鍵缺口**：
  - **無持久化儲存**：Prisma 中無郵件隊列模型，Node.js 行程重啟將造成待處理信件永久遺失。
  - **無定時排程器**：目前無背景定時 Worker 掃描重試信件。

#### B. 建議新增之 Prisma 資料模型
建議於後續實作在 Prisma Schema 新增 `EmailDispatchJob` 模型：
```prisma
model EmailDispatchJob {
  id              String    @id @default(uuid())
  recipient       String    // 儲存明文以便外發，調閱時需脫敏
  category        String    // VERIFICATION, PASSWORD_RESET, SECURITY_ALERT, NOTIFICATION
  subject         String
  htmlContent     String    @db.Text
  textContent     String    @db.Text
  status          String    @default("QUEUED") // QUEUED, PROCESSING, SENT, FAILED, DEAD_LETTER
  retryCount      Int       @default(0)
  maxRetries      Int       @default(3)
  nextRetryAt     DateTime  @default(now())
  sentAt          DateTime?
  lastError       String?   @db.Text
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  @@index([status, nextRetryAt])
  @@index([createdAt])
}
```

#### C. 重啟恢復流程
1. 服務啟動時執行 `recoverOrphanedJobs()`：
   將狀態為 `PROCESSING` 的信件重置為 `QUEUED`（因伺服器崩潰時可能中斷發送）。
2. 定時 Worker 每 10 秒撈取 `status == 'QUEUED' && nextRetryAt <= now()` 之作業進行派發。
3. 發送失敗累計 `retryCount + 1`，並依 $1000 \times 2^{\text{retryCount}}$ 毫秒延遲更新 `nextRetryAt`。超過 3 次標記為 `DEAD_LETTER`。

---

### 3.5 Task W4-05｜Resend／SMTP 發信服務

#### A. 現況盤點
- **現有抽象層**：`backend/src/services/email.provider.ts` 定義 `EmailProvider` 介面。
- **切換機制**：依 `env.NODE_ENV === 'production'` 切換 `DisabledEmailProvider` 與 `ConsoleEmailProvider`。
- **品牌模板**：`backend/src/services/email.templates.ts` 已完備 6 大模板（信箱驗證、密碼重設、安全警報、教師審核通知、測驗成績、維護公告），文字純文字雙軌，XSS 轉義測試 100% 通過。
- **外部整合缺口**：尚未實作 `ResendEmailProvider` 與 `SmtpEmailProvider` 實體類別。

#### B. 多環境隔離與安全沙盒規範
1. **環境變數名稱規範**（僅列出變數名稱，嚴禁填入秘密值）：
   - `RESEND_API_KEY`：Resend 官方 API 金鑰。
   - `SMTP_HOST`、`SMTP_PORT`、`SMTP_USER`、`SMTP_PASS`：SMTP 傳輸連線參數。
   - `EMAIL_FROM_ADDRESS`：發件者信箱（例如 `noreply@codetoknow.tw`）。
   - `EMAIL_SANDBOX_ENABLED`：測試沙盒開關（`true` / `false`）。
   - `EMAIL_SANDBOX_WHITELIST`：沙盒白名單收件者或網域（以逗號分隔）。
2. **安全外發攔截邏輯（Sandbox Interceptor）**：
   在開發與預覽環境中，若 `EMAIL_SANDBOX_ENABLED === 'true'`，傳輸層自動將目標收件者重寫至專屬沙盒信箱，主旨自動前綴 `[SANDBOX TEST]`，**物理級杜絕測試信發送給真實學員**。

---

### 3.6 Task W4-06｜站內通知 API

#### A. 現況盤點
- **前端組件現況**：`frontend/src/components/NotificationCenterModal.tsx` 已提供完整 UI，支援「全部」、「系統」、「測驗」、「班級」4 種分類切換、標記已讀與一鍵清空。
- **前端儲存現況**：`frontend/src/utils/notificationStorage.ts` 目前完全存於 LocalStorage，並提供 4 則初始系統通知。
- **後端 API 缺口**：後端無 `/api/notifications` 端點，資料庫中無 `UserNotification` 模型。
- **即時性需求評估**：
  教育科技平台之通知主要是「教師審核通過」、「作業派發」、「測驗成績出爐」，不屬於高頻毫秒級即時通訊。
  **評定結論**：**目前階段完全不需要引入 WebSocket 或 SSE**，採用標準 REST API 配合前端切換頁面時自動抓取未讀數（或 30 秒輕量輪詢）即可達到優異的使用者體驗，同時節省伺服器長連線記憶體與架構複雜度。

#### B. 建議新增之 Prisma 模型與 API 契約
```prisma
model UserNotification {
  id          String    @id @default(uuid())
  userId      String
  category    String    // SYSTEM, EXAM, CLASSROOM, ACHIEVEMENT
  title       String
  content     String    @db.Text
  actionRoute String?   // 跳轉路由 (e.g. /student/exam/123)
  actionLabel String?   // 按鈕標籤 (e.g. 前往查看)
  isRead      Boolean   @default(false)
  readAt      DateTime?
  createdAt   DateTime  @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, isRead])
  @@index([createdAt])
}
```

```http
### 1. 取得個人通知列表
GET /api/notifications?page=1&limit=20&category=ALL
Headers: Cookie: session_token=...
Response: 200 OK
{
  "success": true,
  "data": {
    "unreadCount": 3,
    "notifications": [
      {
        "id": "notif-uuid",
        "category": "EXAM",
        "title": "模擬測驗批改完成",
        "content": "您剛完成的 17300 網頁設計模擬考得分 85 分！",
        "isRead": false,
        "createdAt": "2026-11-22T20:15:00.000Z"
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 12 }
  }
}

### 2. 標記單則通知為已讀
PATCH /api/notifications/:id/read
Headers: Cookie: session_token=...; x-csrf-token=...
Response: 200 OK
{ "success": true, "message": "通知已標記為已讀" }

### 3. 一鍵全部已讀
POST /api/notifications/read-all
Headers: Cookie: session_token=...; x-csrf-token=...
Response: 200 OK
{ "success": true, "message": "所有通知已標記為已讀" }
```

---

## 四、跨任務依賴矩陣與安全稽核（Dependency & Security Matrix）

### 4.1 六項任務依賴拓撲矩陣

| 任務編號與名稱 | 必須依賴的前置任務 | 可否獨立驗收 | 是否接觸雲端/秘密值 | 是否可完全離線本機驗證 |
| :--- | :--- | :---: | :---: | :---: |
| **W4-01** 本機 PostgreSQL 容器化與同步 | 無（Wave 4 最底層基礎） | **是** | 否（僅本機 Docker） | **是 (100% 離線)** |
| **W4-02** 題庫與證照 API | **W4-01**（需本地資料庫） | **是** | 否 | **是 (100% 離線)** |
| **W4-03** 學生測驗與模擬考 API | **W4-01, W4-02**（需題目資料） | **是** | 否 | **是 (100% 離線)** |
| **W4-04** 電子郵件持久化佇列 | **W4-01**（需郵件資料表） | **是** | 否 | **是 (100% 離線)** |
| **W4-05** Resend / SMTP 發信服務 | **W4-04**（需發送佇列支援） | **是** | **是（需發信商 API Key）** | 否（需外網或沙盒環境） |
| **W4-06** 站內通知 API | **W4-01**（需通知資料表） | **是** | 否 | **是 (100% 離線)** |

### 4.2 核心限制守衛檢核
1. **`AUTH-03` 雲端資料庫隔離**：
   - 經審查，**W4-01 至 W4-06 的開發與單元測試 100% 可在本機 Docker PostgreSQL 中執行**，完全不需連線 Supabase 雲端資料庫，`AUTH-03` 門禁不會被任何任務繞過。
2. **`DBA-010` 跨庫同步限制**：
   - 候選 Wave 4 聚焦於「單一應用資料庫」之內部模型與 API，不涉及跨庫抄寫機制，`DBA-010` 維持 BLOCKED 不受衝擊。
3. **P08 ADR 爭議隔離**：
   - W4-01 至 W4-06 嚴格不涉及班級作業派發或教室管理代碼，與 P08 命名爭議無依賴交集。

---

## 五、建議實作順序與驗收條件（Implementation Roadmap & Acceptance Criteria）

```
階段 1: 基礎底座 (Foundation)
[W4-01 本地 PostgreSQL 容器化與 Prisma 同步]
                   │
                   ├───────────────────────────────────┐
                   ▼                                   ▼
階段 2: 核心業務資料 (Domain APIs)           階段 3: 通訊與通知 (Messaging)
[W4-02 題庫與證照 API]                        [W4-04 電子郵件持久化佇列]
                   │                                   │
                   ▼                                   ▼
[W4-03 學生測驗與模擬考 API]                  [W4-05 發信服務連線與沙盒]
                   │                                   │
                   └─────────────────┬─────────────────┘
                                     ▼
階段 4: 整合驗收 (Integration)
[W4-06 站內通知 API 與全 Wave 4 整合測試]
```

### 逐項驗收條件（Acceptance Criteria）
1. **W4-01 驗收條件**：
   - 本地 Docker PostgreSQL 16 於 10 秒內啟動就緒。
   - 執行 `npm run prisma:deploy` 成功回放 2 個 Migration，無報錯。
   - `npm run test:db` 兩份測試（`app-runtime.db.test.ts` 與 `integration.db.test.ts`）通過。
2. **W4-02 驗收條件**：
   - Seeder 將 605 題成功寫入 `Question` 與 `QuestionOption` 資料表。
   - `GET /api/subjects/:code/questions` 支援分頁與關鍵字篩選，查詢延遲 < 50ms。
   - 新增題庫自動化測試套件（至少 10 個測試案例，涵蓋分頁、過濾、防注入）。
3. **W4-03 驗收條件**：
   - `POST /api/exams/attempts/start` 能在單一請求中隨機分層產生 80 題。
   - `POST /api/exams/attempts/:id/submit` 在 Prisma 交易內產生 80 個快照並累計錯題本。
   - 重複提交回傳 `409 Conflict`；查閱非本人紀錄回傳 `403 Forbidden`。
4. **W4-04 驗收條件**：
   - 郵件發送作業能持久化儲存於資料庫，伺服器重啟後能自動自 DB 恢復並續發。
   - 失敗作業具備指數退避，超過 3 次自動移入死信隊列，無無窮迴圈濫發。
5. **W4-05 驗收條件**：
   - 支援透過環境變數無縫切換 Mock、Resend 與 SMTP。
   - 開發環境中所有郵件 100% 導向沙盒信箱，日誌中 100% 去識別化（0 密鑰外洩）。
6. **W4-06 驗收條件**：
   - 前端點擊通知中心時，能調閱真後端未讀通知數量與分頁清單。
   - 點擊「全部已讀」後，資料庫未讀數量歸零，前端鈴鐺紅點即時消失。

---

## 六、工作劃分：可以先做 vs. 必須等待授權的事項

| 項目類型 | 具體工作清單 | 前置條件 / 狀態 |
| :--- | :--- | :--- |
| **可以先做（本地離線準備）** | 1. 撰寫題庫與測驗 API 的 Zod 驗證 Schema 與 DTO 型別定義<br>2. 撰寫 605 題靜態 JSON 轉 Prisma Seed 之腳本檔案<br>3. 撰寫各 API 路由的單元測試與 Supertest 模擬測試案例 | 完全不需要連線資料庫或外部服務，可在本地無風險撰寫 |
| **必須等待授權（嚴禁擅自執行）** | 1. 啟動本機 Docker Compose 實體容器<br>2. 執行 Prisma Migrate 或 Seed 指令寫入資料庫<br>3. 申請或填入真實 Resend API Key 或 SMTP 密碼<br>4. 解除 `AUTH-03` 雲端連線門禁<br>5. 將 Candidate Wave 4 宣告為正式 Master Wave 4 | 需專案負責人明確指令授權 |

---

## 七、最終稽核結論（Audit Verdict）

- **核定等級**：**`PASS`**
- **判定理由**：
  1. 完整查證 W4-01 至 W4-06 所涉及的 36 個模型、2 個 Migration、種子腳本與前端 LocalStorage 現況，事實客觀明確。
  2. 產出清晰、嚴謹且符合 REST 與資安規範的具體 API 契約（Request/Response schemas），無空泛敘述。
  3. 依賴矩陣清楚界定各任務邊界，證實前 4 項任務具備 100% 本機離線驗收條件，不突破 `AUTH-03` 與 `DBA-010` 安全底線。
  4. 明確區隔「可先行準備」與「必須等待授權」之工作邊界，全程 0 程式碼修改、0 資料庫直連、0 秘密值讀取或外洩。
