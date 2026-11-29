# CODE TO KNOW 碼上學
# Candidate Wave 4：Phase P09、P10 前置架構盤點與實作準備度稽核報告
# Candidate Wave 4 Pre-flight Audit: Database, Identity, RBAC & Notification Readiness

- **文件編號**：`AUDIT-20261122-CANDIDATE-W4-P09-P10`
- **報告日期**：2026-11-22
- **執行工具**：Antigravity IDE / PowerShell
- **工作目錄**：`C:\Users\user\Documents\CODE-TO-KNOW`
- **任務定位**：**前置唯讀盤點與實作準備度稽核（Candidate Wave 4 尚未正式核定，嚴禁標記為正式 Master Wave）**
- **進度基準**：**`49.166860%`**（嚴格保護，不覆寫）
- **核定狀態**：**`PASS`**

---

## 一、盤點背景與審查範圍

依據最新核定之架構總表與候選規劃文件：
1. `docs/quality/MASTER_ROADMAP_RECONCILIATION_AUDIT.md`（20 Phase / 226 UID / 100% 權重對照）
2. `docs/quality/ADR_P08_PHASE_SCOPE_AND_UID_CONFLICT.md`（P08 衝突架構提案，建議採納方案 A）
3. `docs/quality/MASTER_WAVE_4_PLUS_CANDIDATE_PLAN.md`（候選波次分組，Wave 4 聚焦於 P09 與 P10）

本報告旨在針對 **Candidate Wave 4（涵蓋 P09 資料庫/帳號/權限 與 P10 官方電子郵件/通知，共 22 個 UID，總權重 12.0%）** 進行真實程式碼、資料庫 Schema、API 路由、測試套件與安全邊界的深度唯讀檢驗，明確標示「真正已運作（IMPLEMENTED）」、「部分完成（PARTIAL）」、「展示模擬（MOCK）」、「未開始（NOT STARTED）」與「受阻擋（BLOCKED）」，為後續正式發行 Wave 4 提供高精度的工程事實與任務清單。

---

## 二、Task 06-A｜Phase P09 資料庫、帳號與權限系統現況盤點

### 2.1 P09 十二項核心架構逐項稽核矩陣

| 查核項目 / UID | 核心規範與工作範圍 | 實際程式碼位置與證據 | 現況判定 | 具體缺口與未完成限制 |
| :--- | :--- | :--- | :---: | :--- |
| **1. Prisma Schema 與 Migration**<br>`P09-DBA-012` 部分 | PostgreSQL 29 模型定義與結構遷移腳本 | `backend/prisma/schema.prisma` (702 行)<br>`backend/prisma/migrations/20261103000000_init`<br>`backend/prisma/migrations/20261108000000_add_business_models` | **PARTIAL** | Schema 結構完備，但受 `AUTH-03` 限制，尚未連線真實雲端 PostgreSQL 執行 Migration。 |
| **2. 帳號與角色模型 (RBAC)**<br>`P09-DBA-001` | User, Role, UserRole 多對多關聯、狀態管理 (ACTIVE, SUSPENDED 等) | `backend/prisma/schema.prisma` (lines 13–73)<br>`backend/src/modules/auth/auth.service.ts`<br>`backend/tests/rbac-workflow.test.ts` (7 tests) | **IMPLEMENTED** | 學生/教師/管理員身分隔離已落地，註冊強制 STUDENT，防越權角色篡改。 |
| **3. Session、Cookie 與 CSRF 流程**<br>`P09-DBA-002` 部分 | Opaque Session Token (SHA-256 雜湊儲存)、HttpOnly Cookie、雙重提交 CSRF | `backend/src/middleware/authenticate.ts`<br>`backend/src/middleware/csrf.ts`<br>`backend/tests/auth-lifecycle.test.ts` (14 tests)<br>`backend/tests/csrf-protection.test.ts` (6 tests) | **IMPLEMENTED** | 7 天有效、登出主動撤銷、密碼變更全域撤銷 Session、狀態凍結立即阻斷。 |
| **4. 密碼重設與 Email Token 流程**<br>`P09-DBA-002` 部分 | 32 位元安全隨機 Token、SHA-256 雜湊存庫、1 小時逾期、防帳號列舉 | `backend/src/modules/auth/auth.service.ts` (lines 318–440)<br>`backend/src/utils/tokens.ts`<br>`backend/tests/user-profile-and-password.test.ts` (9 tests) | **IMPLEMENTED** | 交易單次使用作廢（Claim）、安全模糊回傳訊息（防止枚舉）、舊 Session 全面吊銷。 |
| **5. 教師資格申請與審核流程**<br>`P09-DBA-003` | 教師申請表單、資料驗證、管理員審核流、角色授予事務 | `backend/src/modules/teachers/teacher.service.ts`<br>`backend/src/modules/admin/admin.service.ts`<br>`backend/tests/admin-hardening.test.ts` (10 tests) | **IMPLEMENTED** | 原子事務性更新 TeacherApplication 與 UserRole，建立 TeacherProfile，不可重複審核。 |
| **6. AuditLog 資料結構與存取控制**<br>`P09-DBA-011` | 系統操作稽核日誌、敏感資料脫敏、管理端專屬調閱分頁 API | `backend/src/utils/audit.ts`<br>`backend/src/utils/redaction.ts`<br>`backend/src/modules/admin/admin.service.ts` (listAuditLogs)<br>`backend/tests/audit-redaction.test.ts` (8 tests) | **IMPLEMENTED** | 密碼、Token、機密字串嚴格遮罩，僅限 PLATFORM_ADMIN / SYSTEM_OPERATOR 調閱。 |
| **7. 資料庫備份、還原與連線安全**<br>`P09-DBA-012` 部分 | SSL 連線配置、憑證校驗、連線字串驗證 | `backend/src/config/database.ts`<br>`backend/src/config/db-validation.ts`<br>`backend/tests/database-ssl-config.test.ts` (4 tests)<br>`backend/tests/db-config-safety.test.ts` (7 tests) | **PARTIAL** | 生產環境嚴格強制 SSL CA 憑證（rejectUnauthorized: true），但雲端自動備份 SOP 尚未實作。 |
| **8. Production 與 Preview 資料隔離**<br>`P09-DBA-012` 部分 | Preview 嚴格禁止直連 Production DB，編譯期守衛切換 Demo Mode | `frontend/vite.config.ts` (PR Guard: IS_PULL_REQUEST)<br>`frontend/tests/production-api-safety.test.ts` (11 tests) | **IMPLEMENTED** | PR Preview 自動清空 API URL 並強制 Demo Mode，物理級防止預覽站存取正式資料庫。 |
| **9. 業務資料模型與後端 API 缺口**<br>`P09-DBA-004~008` | 題庫 (Question)、考卷 (ExamPaper)、實作歷程 (PracticalProgress)、AI 對話模型 | `backend/prisma/schema.prisma` (lines 220–702)<br>前端本地儲存工具 (`wrongQuestionsStorage.ts` 等) | **PARTIAL / MOCK** | **嚴重缺口**：Prisma 模型已定義，但後端路由未掛載任何 Question/Exam/Practical/AI 相關 API，目前前端全依賴 LocalStorage 與靜態 JSON 運行。 |
| **10. 跨庫同步機制**<br>`P09-DBA-010` | 跨環境資料庫同步與即時抄寫機制 | 無代碼 | **BLOCKED** | 專案尚未配置第二套雲端資料庫，維持官方 BLOCKED 狀態。 |

---

## 三、Task 06-B｜Phase P10 官方電子郵件與通知系統現況盤點

### 3.1 P10 十項核心機制逐項稽核矩陣

| 查核項目 / UID | 核心規範與工作範圍 | 實際程式碼位置與證據 | 現況判定 | 具體缺口與未完成限制 |
| :--- | :--- | :--- | :---: | :--- |
| **1. Email Provider 整合現況**<br>`P10-EML-001`, `007` | 電子郵件傳輸層抽象與服務提供者實現 | `backend/src/services/email.provider.ts`<br>`backend/tests/email-mock-transport.test.ts` (5 tests) | **IMPLEMENTED<br>(MOCK / DISABLED)** | 定義 `EmailProvider` 介面；開發環境為 `ConsoleEmailProvider`（Mock，不輸出機密）；生產環境為 `DisabledEmailProvider`（禁用，回傳 false）。尚未整合第三方 SDK。 |
| **2. Resend / SMTP 服務商規劃**<br>`P10-EML-001` | 商用郵件發送商選型與 API 封裝架構 | `docs/architecture/` 規劃文檔 | **PARTIAL** | 架構評估 Resend 優先（SMTP 備援），但尚未簽署商業合約或取得發送金鑰。 |
| **3. Email Token 安全機制**<br>`P10-EML-004` | 密碼重設與信箱驗證 Token 生成、雜湊與時效 | `backend/src/utils/tokens.ts`<br>`backend/src/modules/auth/auth.service.ts`<br>`backend/tests/auth-lifecycle.test.ts` | **IMPLEMENTED** | 密碼學安全隨機 32 位元、SHA-256 雜湊存庫、驗證信 24h、重設信 1h、使用即作廢。 |
| **4. 業務郵件發送觸發點**<br>`P10-EML-005`, `006` | 註冊、忘記密碼、教師申請結果通知觸發 | `backend/src/modules/auth/auth.service.ts`<br>`backend/src/modules/admin/admin.service.ts` | **PARTIAL** | 註冊與忘記密碼已調用 `emailProvider`；教師審核通過目前僅寫入 DB，尚未主動派發郵件。 |
| **5. 品牌識別郵件模板引擎**<br>`P10-EML-005`, `006` | 雙格式 (Text + HTML)、XSS 轉義、官方品牌調性配色 (#F5F2EA, #526B7B, #BDA77E) | `backend/src/services/email.templates.ts` (317 行)<br>`backend/tests/email-templates.test.ts` (13 tests) | **IMPLEMENTED** | 包含信箱驗證、密碼重設、登入警報、教師審核結果、測驗成績、維護公告等 6 大模板，100% 通過 XSS 轉義測試。 |
| **6. 寄送失敗重試與死信隊列**<br>`P10-EML-008` | 指數退避重試、死信隊列 (DLQ)、錯誤日誌記錄 | `backend/src/services/emailQueueService.ts`<br>`backend/tests/email-queue.test.ts` (8 tests) | **PARTIAL** | 記憶體內佇列已實作指數退避（Backoff factor 2）、最多重試 3 次、死信隊列；**缺口：尚未持久化至 PostgreSQL**。 |
| **7. 速率限制與退訂黑名單**<br>`P10-EML-003`, `008` | 每日配額警戒、退訂名單 (Suppression List)、信箱遮罩 | `backend/src/services/emailQueueService.ts`<br>`backend/tests/email-queue.test.ts` | **PARTIAL** | 每日 1000 封上限、80% 門檻告警、退訂名單過濾、個資脫敏（`s***t@example.com`）已單元驗證；尚未對接持久化設定。 |
| **8. 多環境郵件發送隔離**<br>`P10-EML-007` | 開發、預覽、正式環境防誤發機制 | `backend/src/services/email.provider.ts`<br>`backend/src/config/env.ts` | **IMPLEMENTED** | 開發環境僅 Console 模擬；生產環境預設 Disabled；絕不向真實使用者外發垃圾郵件。 |
| **9. 站內通知中心與即時通訊**<br>`P10-EML-009` | 站內鈴鐺通知、已讀標記、WebSocket 推播 | `frontend/src/components/NotificationCenterModal.tsx` | **PARTIAL / MOCK** | 前端有通知中心 Modal 與本地展示訊息；後端無 `/api/notifications` API，無 WebSocket/SSE 推播服務。 |
| **10. 秘密值安全管理 (Secrets Safety)**<br>`P10-EML-001` | API Key 與 SMTP 密碼管理政策 | `backend/src/config/env.ts`<br>`backend/src/utils/redaction.ts` | **IMPLEMENTED** | 嚴禁硬編碼，僅透過環境變數注入；日誌工具全面過濾包含 `token`、`secret`、`password` 之欄位，**本審查 0 密鑰外洩**。 |

---

## 四、Task 06-C｜實際功能與 Mock / 缺失功能對照表

```
+---------------------------------------------------------------------------------------------------------+
|                                    CODE TO KNOW 後端功能實現現況對照圖                                    |
+---------------------------------------------------------------------------------------------------------+
| [真後端 + 真資料庫 API]         [僅 Prisma Schema / 前端 LocalStorage]         [完全未實作 / BLOCKED]       |
| - /api/auth (註冊/登入/登出)    - /api/questions (題庫查詢/篩選)               - 跨庫同步 (DBA-010, BLOCKED) |
| - /api/auth/me (使用者資料)     - /api/exams (模擬考建立/交卷)                 - 外部商用 SMTP / Resend 外發 |
| - /api/auth/tokens (驗證/重設)  - /api/practical (術科歷程同步)                - WebSocket 即時推播          |
| - /api/teachers/apply (教師申請)- /api/ai/chat (AI 鷹架中繼代理)               - 雲端資料庫 Migration (AUTH-03)|
| - /api/admin/applications (審核)- /api/notifications (站內通知持久化)          - 正式雲端自動備份 SOP        |
| - /api/admin/audit-logs (審計)  - /api/study-time (學習時間紀錄)                                            |
| - /api/classrooms (班級/加碼)   - 郵件發送 (Console Mock & Disabled)                                        |
| - /api/health (連線/延遲探針)                                                                               |
+---------------------------------------------------------------------------------------------------------+
```

### 4.1 核心資料模型及 API 缺口分析
1. **題庫與考卷系統缺口**：
   - 官方 605 題題庫目前以靜態 JSON 檔案（152 kB）存在前端，使用者作答紀錄暫存於瀏覽器 `localStorage`。
   - 後端缺少：`GET /api/certifications/17300/questions`、`POST /api/exams/attempts`、`POST /api/exams/attempts/:id/submit`。
2. **術科實作沙盒缺口**：
   - 五大題組 104301～104305 程式碼編輯與步驟引導目前完全於客戶端 `practicalSandboxEngine.ts` 運行。
   - 後端缺少：`POST /api/practical/progress`（儲存學員客製 HTML/CSS 程式碼與練習計時）。
3. **郵件寄件實體傳輸缺口**：
   - 郵件佇列 `emailQueueService.ts` 運行於 Node.js 記憶體中，伺服器重啟將遺失排程郵件。
   - 缺少實體 SMTP（Nodemailer）或 HTTP API（Resend）Transport 連線實現。

---

## 五、Task 06-C｜相依性拓撲與安全風險清單

### 5.1 跨階段相依性拓撲圖
```mermaid
flowchart TD
    subgraph Candidate_Wave_4 ["Candidate Wave 4 (核心骨幹)"]
        P09_Core["P09 核心: User, Role, Session, AuditLog (已就緒)"]
        P09_Biz["P09 業務: Question, Exam, Practical DB (需持久化)"]
        P10_Queue["P10 郵件佇列持久化 & SMTP 對接"]
        P10_Notif["P10 站內通知中心 API"]
    end

    subgraph Downstream_Wave_5 ["Candidate Wave 5 (學習體驗)"]
        P12_Web["P12 公開網站: 課程大綱展示"]
        P13_Student["P13 學生平台: 605題庫作答 & 104301~05沙盒"]
    end

    subgraph Downstream_Wave_6 ["Candidate Wave 6 (教學與進階)"]
        P11_AI["P11 AI 助教: 讀取題庫與弱點診斷"]
        P14_Game["P14 遊戲化: 題庫答題經驗值與排行榜"]
        P15_Teacher["P15 教師管理: 班級作業派發 (待P08 ADR核定)"]
    end

    P09_Core --> P10_Queue
    P09_Core --> P10_Notif
    P09_Biz --> P13_Student
    P09_Core --> P12_Web
    P13_Student --> P11_AI
    P13_Student --> P14_Game
    P13_Student --> P15_Teacher
    P10_Queue -.->|驗證信/重設信| P09_Core
    P10_Notif -.->|審核結果/作業通知| P15_Teacher
```

### 5.2 安全風險與合規管制清單（Security Risk Registry）
1. **`AUTH-03` 雲端資料庫隔離風險**：
   - **風險描述**：若本機誤填生產環境 `DATABASE_URL` 執行 Migration，可能破壞正式資料庫結構。
   - **防護措施**：`backend/src/config/db-validation.ts` 已內建防護，非生產環境禁止包含 `supabase.co` 或生產主機名；本機開發一律強制使用本地 PostgreSQL 或 SQLite 測試庫。
2. **郵件外發外洩個資與濫發風險**：
   - **風險描述**：在測試或預覽環境發送真實郵件，導致測試 Token 外流或被標記為垃圾郵件網域。
   - **防護措施**：維持環境隔離，Preview 與開發環境強制使用 `ConsoleEmailProvider`，不向公網 SMTP 發送信件。
3. **Session 併發與資料庫連線池耗盡風險**：
   - **風險描述**：高併發操作下，未及時釋放 pg.Pool 連線將導致 API 503 癱瘓。
   - **防護措施**：使用 Prisma Client 與 pg 連線池管理，設置合理的連線池上限與逾時中斷。
4. **P08 ADR 未決策導致之 P15 班級管理代碼衝突**：
   - **風險描述**：若提前在 P09 擴充班級關聯 API，可能與未定案之 P08/P15 發生模型衝突。
   - **防護措施**：Wave 4 嚴格僅聚焦於「資料庫基礎底座」與「通訊通知」，班級業務邏輯維持 `NOT AUTHORIZED` 門禁。

---

## 六、Task 06-D｜Candidate Wave 4 具體實作任務拆解清單

為杜絕「完善資料庫」等模糊空泛敘述，將 Candidate Wave 4 拆解為 6 個高內聚、可獨立驗收的具體工程任務（Tasks）：

```
+---------------------------------------------------------------------------------------------------------+
|                                  Candidate Wave 4 具體工程任務甘特圖                                      |
+---------------------------------------------------------------------------------------------------------+
| Task W4-01: 本地開發 PostgreSQL Docker 容器化與 Prisma 雙向同步驗證 (P09)                                |
| Task W4-02: 題庫與證照模組後端唯讀 API 實作 (P09: Question & Subject)                                    |
| Task W4-03: 學生學科測驗與模擬考提交後端 API 實作 (P09: ExamAttempt & Snapshot)                          |
| Task W4-04: 電子郵件持久化資料表與佇列排程服務 (P10: EmailJob & DB Queue)                                |
| Task W4-05: 官方 SMTP / Resend Transport 連線層與安全沙盒外發控制 (P10: Real Provider)                    |
| Task W4-06: 站內通知中心後端 API 與未讀通知管理 (P10: Notification CRUD)                                  |
+---------------------------------------------------------------------------------------------------------+
```

### Task W4-01：本地開發 PostgreSQL 容器化與 Prisma 雙向同步驗證
- **所屬 Phase**：P09（資料庫底座）
- **具體工作內容**：
  1. 撰寫 `docker-compose.dev.yml` 提供本機隔離之 PostgreSQL 16 執行環境。
  2. 驗證現有 2 個 Migration 腳本（`20261103000000_init`, `20261108000000_add_business_models`）乾淨回放（Prisma migrate deploy）。
  3. 驗證 `prisma/seed.ts` 初始化種子資料（角色、管理員、證照職類大綱）。
- **驗收條件**：
  - 本地全新 PostgreSQL 資料庫可於 10 秒內完成 29 張資料表無錯誤建置。
  - `npm run --prefix backend test:db` 通過真實資料庫整合測試（0 錯誤）。
  - 嚴格未連線任何公網或雲端 Supabase 資料庫。

### Task W4-02：題庫與證照模組後端唯讀 API 實作
- **所屬 Phase**：P09（題庫資料層）
- **具體工作內容**：
  1. 建立 `backend/src/modules/questions/` 模組（Controller, Routes, Service, Schema）。
  2. 實作 `GET /api/certifications`（獲取證照列表）。
  3. 實作 `GET /api/certifications/:id/subjects`（獲取工作項目大綱）。
  4. 實作 `GET /api/subjects/:id/questions`（分頁查詢題庫，支援難度與工作項目篩選）。
  5. 撰寫單元與整合測試，包含 SQL 注入防護與分頁防爆（最大限制 100 筆）。
- **驗收條件**：
  - 完整支援勞動部 17300 網頁設計丙級 605 題資料讀取。
  - 響應時間小於 50ms，敏感答案在非測驗情境依需求適度遮蔽。

### Task W4-03：學生學科測驗與模擬考提交後端 API 實作
- **所屬 Phase**：P09（學生測驗持久化）
- **具體工作內容**：
  1. 建立 `backend/src/modules/exams/` 模組。
  2. 實作 `POST /api/exams/attempts/start`（初始化 80 題隨機模擬考試卷）。
  3. 實作 `POST /api/exams/attempts/:id/submit`（原子事務交卷、自動計分、生成 80 題 `ExamAnswerSnapshot` 快照）。
  4. 實作 `GET /api/exams/attempts/history`（調閱個人歷史成績與雷達圖數據）。
- **驗收條件**：
  - 交卷運算在單一 DB 事務內完成（包含錯題紀錄 `WrongQuestionRecord` 自動累積）。
  - 單次模擬考完整快照生成，不因後續題庫異動影響歷史成績。

### Task W4-04：電子郵件持久化資料表與佇列排程服務
- **所屬 Phase**：P10（通知佇列）
- **具體工作內容**：
  1. 於 Prisma 新增 `EmailDispatchLog` 模型（儲存寄件狀態、重試次數、錯誤訊息、脫敏收件者）。
  2. 將 `emailQueueService.ts` 由純記憶體佇列升級為「DB 佇列 + 記憶體緩存」混合模式。
  3. 實作失敗重試排程器（定期掃描 status='QUEUED' 且 nextRetryTime <= now 之作業）。
- **驗收條件**：
  - 伺服器異常重啟後，未發送成功之信件可自資料庫恢復並接續重試。
  - 超過 3 次重試之信件正確歸入 `DEAD_LETTER` 狀態，不發生死迴圈濫發。

### Task W4-05：官方 SMTP / Resend Transport 連線層與安全沙盒外發控制
- **所屬 Phase**：P10（外部發信服務）
- **具體工作內容**：
  1. 實裝 `ResendEmailProvider` 與 `SmtpEmailProvider` 類別，實作 `EmailProvider` 介面。
  2. 建立郵件沙盒開關：在測試與預覽環境強制攔截，僅允許發送至指定之白名單測試郵箱（如 `dev-sandbox@codetoknow.internal`）。
  3. 整合 `email.templates.ts`，確認信件標頭、SPF/DKIM 寄件身分合規。
- **驗收條件**：
  - 透過環境變數無縫切換 Mock、Resend 與 SMTP。
  - 任何情況下（包含異常拋錯），日誌中 100% 抹除 API Key 與收件者完整明文地址。

### Task W4-06：站內通知中心後端 API 與未讀通知管理
- **所屬 Phase**：P10（站內通知系統）
- **具體工作內容**：
  1. 於 Prisma 新增 `UserNotification` 模型（支援 SYSTEM, EXAM, CLASSROOM 類別）。
  2. 建立 `backend/src/modules/notifications/` 模組。
  3. 實作 `GET /api/notifications`（取得個人通知列表、未讀計數）。
  4. 實作 `PATCH /api/notifications/:id/read` 與 `POST /api/notifications/read-all`。
- **驗收條件**：
  - 前端 `NotificationCenterModal.tsx` 打通真實後端 API，支援一鍵全部已讀與實時未讀數量徽章展示。

---

## 七、尚待專案負責人授權之操作清單（Pending Authorizations）

在正式啟動 Candidate Wave 4 實作前，以下項目必須獲得專案負責人明確授權，嚴格禁止自行操作：

- [ ] **授權 1（實作啟動授權）**：專案負責人審查並核定 Candidate Wave 4 轉為正式 Master Wave 4。
- [ ] **授權 2（P08 ADR 簽核）**：核定 `ADR_P08_PHASE_SCOPE_AND_UID_CONFLICT.md` 採納方案 A，確保 Wave 4 不涉及 P08/P15 爭議業務。
- [ ] **授權 3（本地 Docker 開發資料庫授權）**：授權建立 `docker-compose.dev.yml` 於本機運行隔離之 PostgreSQL 開發測試庫。
- [ ] **授權 4（雲端發信商金鑰配置授權）**：授權提供 Resend 或商用 SMTP 之測試金鑰，並配置於安全環境變數（禁止寫入 Git 倉庫）。
- [ ] **授權 5（雲端 Migration 門禁解除）**：在本地測試 100% 通過前，雲端資料庫 `AUTH-03` 連線門禁**繼續維持鎖定**。

---

## 八、Wave 4 正式啟動前之必要前提條件（Checklist for Launch）

1. [x] **P09、P10 現況盤點 100% 釐清**（本報告完成）。
2. [x] **真實功能與 Mock 缺口完全定義**（本報告第 4 節完成）。
3. [x] **具體 Tasks 拆解完成，杜絕空泛工作描述**（本報告第 6 節完成）。
4. [ ] **專案負責人正式核准 P08 ADR 提案**。
5. [ ] **專案負責人正式發布 Master Wave 4 授權指示**。
6. [ ] **本地 Docker 開發資料庫環境準備就緒**。

---

## 九、稽核結論與判定（Audit Verdict）

- **核定等級**：**`PASS`**
- **判定理由**：
  1. 完整查證 P09 核心已運作功能（RBAC, Session, CSRF, Token, 審核, 審計日誌）與缺失功能（題庫/測驗/實作沙盒 API 尚未掛載），數據客觀精確。
  2. 完整查證 P10 模板與佇列現況，確認當前環境處於安全之 Console Mock 與 Disabled 狀態，無外發外洩風險。
  3. 具體將後續實作拆解為 6 個邊界清晰、可獨立驗收之 Task，並明確標記前置依賴與安全門禁。
  4. 全程嚴格遵守唯讀約束，0 業務代碼變更、0 資料庫連線破壞、0 密鑰讀取或外洩，102 份 C3 文檔持續隔離。
