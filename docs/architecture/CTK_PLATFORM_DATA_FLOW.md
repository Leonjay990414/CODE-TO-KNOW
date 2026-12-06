# 碼上學｜CODE TO KNOW 全平台資料流與系統串接架構（CTK_PLATFORM_DATA_FLOW）

- **日期**：2026-12-06
- **目標**：梳理五大系統層級間「已打通之真實資料流」與「尚斷裂／僅停留在 `localStorage` 之資料流」，並制定統一的理想閉環方案。

---

## 一、全平台核心資料流向總圖

```mermaid
flowchart LR
  subgraph S["Layer 2｜學生端"]
    S_Exam["80 題模擬考 / 練習"]
    S_Prac["術科步驟 & 資源預覽"]
    S_Tools["筆記/收藏/遊戲 (目前多為 localStorage)"]
    S_AI["AI Coach (目前前端規則引擎)"]
  end

  subgraph BE["Backend REST API + Security Guards"]
    ExamAPI["/api/exams & /wrong-questions"]
    StuAPI["/api/student/* (dashboard / study-time / weakness-analysis)"]
    ResAPI["/api/resources/* (catalog / content / preview CSP)"]
    ClsAPI["/api/classrooms/*"]
    MailQ["PersistentEmailService + EmailQueue"]
    SecEv["SecurityEvent & AuditLog (Append-Only)"]
  end

  subgraph DB[("PostgreSQL (50 Models)")]
    T_Learn["ExamAttempt / ExamAnswerSnapshot / WrongQuestionRecord / PracticalProgress / StudyTimeLog / StudentWeaknessAnalysis"]
    T_Teach["Class / ClassEnrollment / ClassAssignment / TeacherApplication* / ResourceAudioPairing"]
    T_Ops["AuditLog / SecurityEvent / SystemAlert / SystemSetting / EmailQueue / EmailDeliveryLog"]
  end

  subgraph T["Layer 3｜教師端"]
    T_Dash["教師儀表板：名冊/作業/繳交/音訊複核"]
    T_Gap["待打通：班級錯題熱區圖 / 自訂試卷 / 即時監考"]
  end

  subgraph A["Layer 4 & Layer 5｜管理 & 營運端"]
    L4["平台管理：總覽 / 使用者 / 教師審核 / 全域學習 / 稽核"]
    L5["系統營運：Health / DB & Migrations / SecurityEvent / SystemAlert / AI Telemetry / Email"]
  end

  EXT_GAS["GAS Mail Relay (codetoknow.notification@gmail.com)"]
  EXT_STG["Supabase Staging Private Storage (teacher-verification-docs / learning-resources)"]

  S_Exam --> ExamAPI --> T_Learn
  S_Prac --> ResAPI --> T_Teach
  T_Learn --> StuAPI --> T_Dash
  T_Learn --> L4
  T_Teach --> ClsAPI --> S_Exam
  ClsAPI --> T_Dash
  ExamAPI & ClsAPI & MailQ --> SecEv --> T_Ops --> L5
  MailQ -->|"HMAC-SHA256 + LockService + Allowlist"| EXT_GAS
  ResAPI & T_Dash -->|"Signed URL <= 120s"| EXT_STG
```

---

## 二、五大關鍵業務資料流實況與串接規劃

### 2.1 學生學習 → 弱點診斷 → 教師儀表板資料流
1. **已通鏈路**：
   - 學生於 `MockExamPage` 交卷 → `POST /api/exams/:id/submit` → 伺服器核分產生 `ExamAttempt`、`ExamAnswerSnapshot`（含正確率）與 `WrongQuestionRecord`（錯題預設 `UNRESOLVED`）。
   - 學生於 `LearningProgressPage` 複習錯題 → `POST /api/wrong-questions/:id/practice` → 單題連續答對兩次升級 `MASTERED`。
   - `GET /api/student/weakness-analysis`（`WeaknessDiagnosisService`）讀取上述三張真實表與 `UnitProgress`，計算 4 大工作項目之 Weakness Index 并持久化至 `StudentWeaknessAnalysis`。
   - 教師開啟班級名冊 → `GET /api/classrooms/:id/analytics` 與 `GET /api/classrooms/:id/students/:studentId/progress` 直接聚合該班 `ClassEnrollment` 學員之上述紀錄。
2. **斷裂與理想補強**：
   - 補強 `TheoryPracticePage` 直接呼叫 `wrongQuestionApi.practiceReview`，消除僅存 `localStorage` 的半套寫入。
   - 新增 `GET /api/classrooms/:id/hotspots`（自 `AdminGovernanceService` 複用分組邏輯並限縮該班 `ClassEnrollment` 學員），讓教師取得真正即時的班級錯題卡點，替代目前靜態全國基準卡。
   - 新增 `/api/student/study-tools/*`（筆記、收藏題目 `QuestionBookmark`、教材收藏）與 `/api/games/*`（`GameProfile`, `GameScore`, `AchievementUnlock`），使「個人學習管理」與「遊戲化」資料確實跨裝置同步並回饋至教師儀表板。

### 2.2 教材資源與術科題組雙版對照流（CTK-RESOURCE-01）
1. **已通鏈路**：
   - `GET /api/resources/catalog`（公開去敏目錄）提供 `ctkResourceCatalog` + DB `ResourceAudioPairing` 狀態。
   - `GET /api/resources/assets/:assetKey/content`（需登入）支援 `Range: bytes=0-`（`206 Partial Content`）串流 MP3 與 PDF，並寫入 `ResourceAccessLog`。
   - `GET /api/resources/preview/:edition/:taskNumber/*` 以嚴格 CSP `sandbox`（禁止 `allow-same-origin`）安全呈現原版與修正教學版 HTML/CSS/JS。
   - `PATCH /api/resources/pairings/:pairingKey`（`TEACHER` / `ADMIN`）核定音訊與 PDF 配對並寫入 `AuditLog`。
2. **待收斂統一**：合併 `#practical` 與 `#student/practical` 對步驟來源檔（`13 步` vs `45+26=71 步`）之分歧，統一對接 `/api/practical-tasks/:taskId` 持久化步驟進度與沙盒 `savedHtmlCode`/`savedCssCode`/`savedJsCode`。

### 2.3 AI 服務雙軌與未來演進資料流
1. **目前狀態**：確定性弱點診斷走後端 API；AI 教練對話僅為前端規則原型（`aiFallbackEngine.ts`），後端無 `/api/ai*` 路由。
2. **理想設計架構**：
   - 建置後端 `/api/ai/sessions`、`POST /api/ai/sessions/:id/messages`（對應既有 `AIChatSession`、`AIChatMessage` 表）：
     1. 強制經過 `aiSafetyFilter`（防代寫意圖攔截＋台灣個資脫敏）。
     2. 由後端自動注入唯讀學習上下文（所選題目 `Question`、最近錯題 `WrongQuestionRecord`、沙盒靜態評測缺失項 `codeLintRuleEngine`／35 條規則）。
     3. 先支援無費率風險之 **進階離線規則模式 (`OFFLINE_RULES`)**（結合資料庫題目解析與規則提示），並透過可插拔 `AIProvider` 介面預留未來連接授權外部 LLM API，同時記錄每次請求延遲、成功率與 Token/費用遙測供 **Layer 5 `#admin/ai`** 監控。

### 2.4 官方郵件事件驅動資料流（CTK-EMAIL-01）
- **統一門面**：所有系統模組（`auth.service.ts` 驗證信／密碼重設、`teacher.service.ts` / `admin.service.ts` 教師審核結果、`announcement.service.ts` 重大公告、`SystemAlert` 高危系統告警）**統一且強制**呼叫 `PersistentEmailService.notifySafely()`（已硬編碼禁止降級至舊 `EmailService`）：
  1. `sanitizeNotificationPayload()` 清除明文 Token／URL。
  2. 檢查 `NotificationPreference`（必填安全／驗證類強制繞過退訂）。
  3. 檢查 `dedupeKey` 冪等防重送＋`EMAIL_DAILY_SOFT_LIMIT`（保留 15 封給必寄信）＋Staging 白名單 Fail-Closed 保護。
  4. 寫入 `EmailNotification` + `EmailQueue` → `GasEmailProvider` 以 HMAC-SHA256 `v1` 簽章送往 GAS → GAS 以 `LockService` + `CacheService` 讀後驗證防止重放，驗證帳號為 `codetoknow.notification@gmail.com` → 結果寫入 Append-Only `EmailDeliveryLog`。

### 2.5 管理治理與營運監控資料流（L4 vs L5）
- **事件產生源**：每次認證成敗 (`LOGIN_SUCCESS`/`LOGIN_FAILED`)、CSRF 攔截 (`CSRF_FAILED`)、越權阻斷 (`RBAC_FORBIDDEN`)、系統設定／角色異動 (`SENSITIVE_ADMIN_ACTION`) 自動透過非阻塞 `recordSecurityEventSafely()` 寫入 `SecurityEvent`；所有業務增刪改核定皆寫入 `AuditLog`。
- **分離消費路徑**：L4 業務管理員經 `/api/admin/dashboard|users|teacher-applications|audit-logs` 管理教學秩序與證件；L5 維運工程師經 `/api/admin/system/health|alerts` 與 `/api/admin/security-events` 排障與監控，完全不觸及教師證明或學生學習明文個資。
