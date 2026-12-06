# WAVE CTK-ADMIN-01｜管理後台 API 規格與資料契約參考

- **Base Path**：`/api/admin`
- **共同前置防護**：全數端點須經過 `authenticate`（HttpOnly Cookie `code_to_know_session`）、寫入類請求（`POST`/`PATCH`/`PUT`/`DELETE`）須經過 `requireCsrf`（Header `x-csrf-token` 與 Cookie 比對）、且全部經過端點級 `requireRoles(...)`。
- **回傳格式規範**：統一封裝 `{ success: true, data: ... }` 或 `{ success: false, error: { code, message } }`。

---

## 1. 新增與強化之治理／遙測 API 清單

### 1.1 `GET /api/admin/dashboard?range=7|30`
- **權限**：`ADMIN` / `PLATFORM_ADMIN`
- **查詢參數**：`range`（僅允許 `7` 或 `30`，預設 `7`）
- **回傳核心欄位**：
  - `generatedAt`: ISO 時間字串
  - `rangeDays`: `7 | 30`
  - `summary`: `studentsTotal`, `teachersTotal`, `adminsTotal`, `systemOperatorsTotal`, `pendingTeacherApplications`, `approvedTeacherApplications`, `rejectedTeacherApplications`, `newUsersToday`, `dailyLoginsToday`, `learningActivitiesToday`, `theoryPracticeEventsCount`, `mockExamsCompletedCount`, `practicalPracticesCount`, `apiHealthStatus`, `databaseStatus`, `databaseLatencyMs`, `gasServiceState`, `pendingSystemAlertsCount`
  - `trends`: `hasUserGrowthData`, `hasLearningTrendData`, `hasTeacherTrendData`, `hasErrorTrendData` 及逐日陣列（`userGrowth`, `learningActivity`, `teacherApplications`, `systemErrors`）

### 1.2 `GET /api/admin/users/:userId`
- **權限**：`ADMIN` / `PLATFORM_ADMIN`
- **回傳**：單一使用者詳細資訊（不含 `passwordHash`）、`roles`、`teacherProfile`、`teacherApplications`、`createdClasses`、`classEnrollments`、最近 `AuditLog` 與 `SecurityEvent`。

### 1.3 `GET /api/admin/students`
- **權限**：`ADMIN` / `PLATFORM_ADMIN`
- **查詢參數**：`search`, `page`, `limit`
- **回傳**：`{ students, pagination }`（僅含具備 `STUDENT` 角色之帳號，附帶選修班級數、錯題數、模擬考次數／平均分與實作進度數）。

### 1.4 `GET /api/admin/classes` & `GET /api/admin/classes/:classId`
- **權限**：`ADMIN` / `PLATFORM_ADMIN`
- **查詢參數**：`search`, `status`, `page`, `limit`
- **回傳**：列表包含授課教師 `teacher`、認證科目 `certification`、`studentCount`、`assignmentCount`；明細頁另包含班級 `assignments`、逐一學生學習表現與 `wrongHotspots`（未解決錯題熱點）。

### 1.5 `GET /api/admin/learning-analytics`
- **權限**：`ADMIN` / `PLATFORM_ADMIN`
- **回傳**：
  - `theory.subjects`: 學科代碼、題數、練習次與平均正確率 + `theory.topWrongHotspots`
  - `mockExam`: `totalAttemptsStarted`, `totalCompleted`, `completionRatePct`, `averageScore`, `scoreBands`（`under60`, `s60to69`, `s70to79`, `s80to89`, `s90to100`）
  - `practical`: `totalStudySeconds`, `studySessionCount`, `groups`（固定回傳 `taskNumber: 1..5`，`groupLabel`: `題組一`～`題組五`）與 `bottleneckSteps`

### 1.6 `GET /api/admin/ai-status`
- **權限**：`ADMIN` / `PLATFORM_ADMIN` / `SYSTEM_OPERATOR`
- **回傳**：`providerMode` (`'OFFLINE_RULES' | 'DISABLED'`), `externalProviderConnected` (`false`), `usage` (`aiCoachSessions`, `aiCoachMessages`, `weaknessDiagnosesCount`, `tokenUsage: null`, `estimatedCostUsd: null`, `averageLatencyMs: null`), `transparencyNotice`

### 1.7 `GET /api/admin/system/health`
- **權限**：`ADMIN` / `PLATFORM_ADMIN` / `SYSTEM_OPERATOR`
- **回傳**：
  - `api`: `status`, `environment`, `uptimeSeconds`, `highSeveritySecurityEvents24h`
  - `database`: `status`, `latencyMs`, `totalTablesCount`, `requiredTablesStatus`（檢查 9 張核心資料表）, `migrationsApplied`（來自 `_prisma_migrations`）
  - `render`: `source` (`'RENDER_ENV' | 'UNAVAILABLE_WITHOUT_RENDER_API'`), `serviceName`, `deployedGitSha`, `frontendUrl`, `note`
  - `storage`: `configured`, `status` (`'AVAILABLE' | 'DEGRADED' | 'NOT_CONFIGURED' | 'BLOCKED_PROD'`), `buckets`, `note`
  - `gas`: `configured`, `environment`, `status` (`'HEALTHY' | 'UNCONFIGURED' | 'ERROR'`), `detail`

### 1.8 `GET /api/admin/system/alerts` & `PATCH /api/admin/system/alerts/:id`
- **權限**：`ADMIN` / `PLATFORM_ADMIN` / `SYSTEM_OPERATOR`
- **查詢／Body**：`GET` 支援 `status` (`OPEN|ACKNOWLEDGED|RESOLVED`), `category`, `page`, `limit`；`PATCH` 接受 `{ status, resolutionNote? }` 並自動寫入 `AuditLog`（`SYSTEM_ALERT_STATUS_UPDATED`）。

### 1.9 `GET /api/admin/security-events`
- **權限**：`ADMIN` / `PLATFORM_ADMIN` / `SYSTEM_OPERATOR`
- **查詢參數**：`eventType`, `severity`, `search`, `from`, `to`, `page`, `limit`
- **回傳**：遮罩後安全事件紀錄列表與分頁資訊。

### 1.10 `GET /api/admin/audit-logs`
- **權限**：`ADMIN` / `PLATFORM_ADMIN`（`SYSTEM_OPERATOR` 回傳 `403`）
- **查詢參數**：`action`, `search`, `from`, `to`, `page`, `limit`

### 1.11 `GET /api/admin/roles`
- **權限**：`ADMIN` / `PLATFORM_ADMIN`
- **回傳**：5 大角色即時人數統計 (`memberCount`)、允許權限 (`permissions`) 與禁止限制 (`restrictions`)。

### 1.12 `GET /api/admin/settings` & `PATCH /api/admin/settings/:key`
- **權限**：`ADMIN` / `PLATFORM_ADMIN`
- **允許更新鍵值白名單**：`ai_service_mode`、`security_retention_days`、`teacher_doc_retention_days`、`maintenance_notice`
- **安全強制拒絕**：若 `key` 或 `valueJson` 符合密鑰特徵正則 `/(secret|password|token|service_key|hmac|credential|private_key)/i` 或不在白名單內，後端直接回傳 HTTP `400`。每次更新皆留下 `AuditLog`（`SYSTEM_SETTING_UPDATED`）與 `SecurityEvent`（`SENSITIVE_ADMIN_ACTION`）。
