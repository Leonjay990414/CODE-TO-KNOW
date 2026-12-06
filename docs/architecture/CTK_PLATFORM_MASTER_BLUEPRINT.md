# 碼上學｜CODE TO KNOW 全平台總體藍圖（CTK_PLATFORM_MASTER_BLUEPRINT）

- **日期**：2026-12-06
- **基準分支／Commit**：`develop`（`7aac39bf1b3b467f5b52c330ce2f8dbeb5efb4dd`；`main` 及 Production 環境保持未變更）
- **文件定位**：統合現有實作（React 18 / TypeScript / Vite + Express / Prisma / PostgreSQL 50 Models / GAS / Render / Supabase Staging）、歷史 20 階段基線與理想教育生態之最高總體架構藍圖。

---

## 一、平台定位、理念與技術基座

- **品牌**：碼上學｜CODE TO KNOW（Slogan：「碼上學，學無止境。」「Learn Beyond Limits.」「學習開新頁，程式玩出新境界。」）
- **核心教育哲學**：AI 作為鷹架引導教練（Hint Ladder）而非代寫或代答機器；以自主學習為核心，形成「學生自主學科／術科 → 教師精準班級診斷與派題 → 平台內容與資格治理 → 系統營運可靠性與資安監控」之雙向閉環。
- **系統分層基座**：
  - **前端**：React 18 + TypeScript + Vite（22 個 `AppPage` 路由鍵 + `#admin/<section>` 18 子路由隔離）
  - **後端**：Express 4 + TypeScript + Zod + Prisma ORM 7.10.1（`50` Prisma Models、`9` Enums、`7` Migrations）
  - **安全模型**：Opaque HttpOnly Cookie (`code_to_know_session` + SHA-256 雜湊)、Double-Submit CSRF (`x-csrf-token`)、後端逐路由 RBAC (`requireRoles`) + IDOR 擁有權守衛 (`assertResourceOwnership`, `rejectForgedOwnerFields`) + Rate Limiting + Append-Only 日誌保護（`AuditLog`, `SecurityEvent`, `EmailDeliveryLog`, `TeacherApplicationReviewLog`, `ResourceAccessLog`）
  - **外部與部署**：PostgreSQL（Supabase Staging `jgtmtlrckujfkcyoheqy`）、Private Storage（`teacher-verification-docs`、`learning-resources`）、GAS Web App Mail Relay（`codetoknow.notification@gmail.com` / `CODE TO KNOW`）、Render Web & API (`develop`)

---

## 二、五大系統層級總架構（嚴格職責分離，不可任意合併）

```mermaid
flowchart TB
  subgraph L1["Layer 1｜公開宣傳網站 Public Website (訪客 / 免登入)"]
    L1P["首頁 HomePage (#hero) · 證照導覽 · 術科樣式預覽 · 系統公告 · 法律條款/AI倫理 · FAQ(規劃中) · 註冊/登入/教師申請入口"]
  end

  subgraph L2["Layer 2｜學生學習平台 Student Learning Platform (Role: STUDENT)"]
    L2D["個人儀表板 (#student) · 個人資料設定 · 班級加入碼"]
    L2T["學科 605 題 + 共同 519 題 (#theory) · 80 題模擬考 (#mock-exam) · 錯題本(2連對MASTERED)"]
    L2P["術科 104301~104305 題組一~五 (#practical-learning / #student/practical) · PDF/MP3/互動圖解/沙盒 (#code-editor)"]
    L2G["學習歷程弱點分析 (#progress) · 個人筆記/收藏 · 遊戲化5關卡 (#games)"]
    L2A["AI 學習助教 (#ai-coach)：目前為離線 4 階規則引擎 (OFFLINE_RULES)"]
  end

  subgraph L3["Layer 3｜教師教學後台 Teacher Teaching Dashboard (Role: TEACHER)"]
    L3C["教師申請追蹤 · 班級管理 & 邀請碼 · 學生名單隔離視圖"]
    L3M["班級公告 · 指派作業 (模考/術科) · 教材 & PDF-MP3 配對複核 (#teacher)"]
    L3E["【待擴充補齊】教師自訂題庫/試卷 · 考試即時監考 · 跨題目卡點熱區圖 · AI 助教班級授權"]
  end

  subgraph L4["Layer 4｜平台管理後台 Platform Administration (ADMIN / PLATFORM_ADMIN)"]
    L4U["AdminLayout 隔離殼層 (#admin)：管理總覽 · 使用者 & 學生 · 班級監控 · 角色與權限矩陣"]
    L4T["教師資格審核 (通過/補件 NEEDS_REVISION/駁回/120s 私有證件/30天清理)"]
    L4C["全域題庫 & 術科內容治理 · 平台公告 · 郵件管理 · 不可變 AuditLog · 系統設定 (#admin/settings)"]
  end

  subgraph L5["Layer 5｜系統營運與監控後台 System Operations & Monitoring (SYSTEM_OPERATOR / ADMIN)"]
    L5H["系統健康 (#admin/system) · DB & Migration 監控 (#admin/database) · Render/Storage/GAS 探測"]
    L5S["資安監控中心 (#admin/security / SecurityEvent) · SystemAlert 開案/確認/結案 · AI 服務真實遙測 (#admin/ai)"]
  end

  API["Express REST API (/api/*) + Session + CSRF + RBAC + IDOR Guards"]
  DB[("PostgreSQL 50 Models + RLS Append-Only")]

  L1 --> API
  L2 --> API
  L3 --> API
  L4 --> API
  L5 --> API
  API --> DB
```

---

## 三、五大層級核心職責與目前架構裁決

### 3.1 第一層：公開宣傳網站（Layer 1）
- **涵蓋頁面**：`HomePage`（`Hero`, `BrandStory`, `LearningExperience`, `AIScaffoldingDemo`, `StudentTeacherDual`, `MembershipComparison`, `FinalCTA`）、`CertificationsPage`、`CertificationDetailPage`、`WebDesignCDemoPage`、`LegalNoticePage`（隱私／服務條款／AI 倫理）、`AnnouncementBanner`（僅回傳 `PUBLISHED` 公告）與全域入口 `AuthModal`、`TeacherApplyModal`。
- **邊界不變量**：一般訪客頁面零任何管理員／系統監控 UI、零學生個資、零教師內部資料（已由 headless Chromium E2E 與單元測試鎖定）。
- **規劃補齊缺口**：補齊獨立 **FAQ 頁面／模組**（目前不存在獨立 FAQ 路由與資料）。

### 3.2 第二層：學生學習平台（Layer 2）
- **學科學習與模擬測驗**：官方 17300 專業科目 **605 題**（工作項目 01:236、02:233、03:71、04:65）＋共同科目 **519 題**（90006:99、90007:100、90008:100、90009:100、90011:120）；`MockExamPage` 呼叫 `/api/exams/generate`（80 題抽題、交卷前遮蔽正解）及 `/api/exams/:id/submit` 核分並寫入 `ExamAnswerSnapshot` 與 `WrongQuestionRecord`（錯題達成 **連續 2 次答對** `MASTERY_CONSECUTIVE_THRESHOLD = 2` 才升級 `MASTERED`）。
- **術科實作學習（題組一～題組五，104301～104305）**：整合「教材講義 PDF + MP3 音訊配對 + 互動版型熱區圖 + 原版與修正教學版安全沙盒雙欄對照 + 173003B13 原始壓縮素材（95 檔）+ 35 條 DOMParser 靜態評測規則」。
  - **必須消弭的既有分裂**：目前同時存在 `#practical` (`PracticalLearningPage`) 與 `#student/practical` (`StudentPracticalHubPage`) 及兩套教材步驟檔（`practicalTeachingModules.ts` 13 步純 `localStorage` vs `unifiedPracticalCurriculumData.ts` 45+26=71 步），加上 `practicalTaskCodeMap.ts` T2–T5 名稱錯誤，理想架構應收斂為**單一權威術科課程與進度服務**（免登入開放第 1 單元試看，完整雲端進度與沙盒代碼儲存透過 `/api/practical-tasks/*` 寫入 PostgreSQL）。
- **個人學習管理與遊戲化**：`StudyTimeLog` 已接通 `/api/student/study-time`；筆記、收藏（Schema 已有 `QuestionBookmark`）、最近瀏覽、5 款遊戲紀錄、成就徽章、連勝與每日任務目前僅在前端 `localStorage`（見差距分析，須以 `/api/student/study-tools/*` 與 `/api/games/*` 逐步雲端化並保留跨裝置同步）。
- **AI 學習助理**：誠實區分為兩部分——(1) **確定性弱點診斷**（`/api/student/weakness-analysis*`，`WeaknessDiagnosisService` + `StudentWeaknessAnalysis`，已接通真實 DB）；(2) **AI 對話教練 UI**（`AICoachPage.tsx`，現況為純前端規則式引擎 `aiFallbackEngine.ts`，無後端 AI API，`aiSafetyFilter.ts` 與 `codeLintRuleEngine.ts` 尚未掛載 UI）。理想架構須實作 `/api/ai/sessions*` 接通 `AIChatSession`/`AIChatMessage` 並掛載 PII 遮罩與上下文（題目/錯題/沙盒程式），維持 `OFFLINE_RULES` 可無縫降級或未來擴接 LLM Provider。

### 3.3 第三層：教師教學後台（Layer 3）
- **既有實作**：`TeacherApplyModal` ＋ `/api/teachers/applications*`（含 5MB 私有檔、`NEEDS_REVISION` 補件、審核歷程 `TeacherApplicationReviewLog`）；`TeacherDashboardPage` ＋ `/api/classrooms*`（開班 6 碼加入碼、名冊、移除學員、作業指派與繳交狀態、單一學生進度、班級總體分析與 `PATCH /api/resources/pairings/:pairingKey` 音訊配對複核）。
- **核心理想整合規劃**：(1) 將教師班級公告與遊戲任務派送從 `localStorage` 升格為班級作用域 PostgreSQL API；(2) 打通 `GET /api/classrooms/:id/hotspots`（僅限授課教師本人班級之錯題熱區圖，取代靜態全國基準卡片）；(3) 新增教師自訂題庫／試卷模組（`Question.creatorId` / `ExamPaper.classId`）；(4) 新增課堂即時測驗進度與異常監視（區別於 L5 系統營運監控）；(5) 新增班級級 AI 助教提示權限與指派控制。

### 3.4 第四層：平台管理後台（Layer 4）與 第五層：系統營運監控後台（Layer 5）
- **隔離架構規範**：
  - 前端均運作於隔離 `<AdminLayout>` (`#admin*`，`AdminDashboardPage.tsx`)，**全面廢棄並整併舊版 `SystemOpsDashboardPage.tsx`（`#ops`）與 `AdminDashboardPage` 內 4 塊無法抵達的遺留 JSX tab**，避免同業務多入口造成權限漏洞（舊 `#ops` 誤允許 `SYSTEM_OPERATOR` 請求 `/api/admin/audit-logs` 導致 403）。
  - L4 (`#admin`, `users`, `teachers`, `students`, `classes`, `questions`, `learning`, `standards`, `email`, `announcements`, `game-configs`, `audit-logs`, `settings`, `roles`) 由 `ADMIN`／`PLATFORM_ADMIN` 負責人員、內容、證件審核與業務稽核。
  - L5 (`#admin/system`, `#admin/database`, `#admin/security`, `#admin/ai`) 專屬技術維運、API/DB/Migration/Render/Storage/GAS 探測、`SystemAlert` 告警閉環、Append-Only `SecurityEvent` 安全事件追蹤與 AI 服務真實狀態監控，開放 `SYSTEM_OPERATOR` 存取並由後端對教育個資／審核證件／設定變更維持 **HTTP 403 SoD 隔離**。

---

## 四、可擴充設計原則（多證照、多領域與跨平台）

依 [MULTI_DOMAIN_EDUCATION_EXPANSION_ROADMAP.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/architecture/MULTI_DOMAIN_EDUCATION_EXPANSION_ROADMAP.md) 與現有 `Certification` -> `Subject` -> `Question`／`PracticalTask` 資料結構：
1. **證照／科目資料驅動化**：所有前端題組列表與側邊導覽須從後端 `/api/certifications`、`/api/resources/catalog` 及通用 Schema 讀取，消除程式碼內寫死 `'17300'` 或固定 5 題組假設，使未來擴充 11900 電腦軟體應用、17200 網路架設或 AI 認證無需重構頁面骨幹。
2. **UI/UX 設計系統一致性**：全五層皆遵循「暖象牙白 `#F5F2EA` ＋ 霧灰藍 `#D9E2EA`／`#526B7B` ＋ 香檳金 `#BDA77E` ＋ Noto Sans TC / Inter」，共用 API Error/Loading/EmptyState 規範。
3. **未來端點演進空間**：Opaque Cookie Session 與嚴格 JSON REST API 可平滑擴展至 Web + Tauri 2.0 電腦教室監考桌面端或行動端。

---

## 五、十三項全平台架構整合問題具體解決方案（Section 8 Design Answers）

| # | 架構整合關鍵問題 | 具體落地設計方案 |
| :---: | :--- | :--- |
| **1** | **五大系統層級應如何串接？** | 以公開靜態入口 (L1) 引導註冊登入，透過唯一 Express REST API (`/api/*`) + DB-backed HttpOnly Session 向內分流至「學生中心 (L2)」、「教師後台 (L3)」、「管理後台 (L4)」與「系統維運 (L5)」；前端採獨立外框（L1–L3 共用公開/學習導覽，L4–L5 隔離於 `<AdminLayout>` 並廢棄重複 `#ops` 頁）。 |
| **2** | **四類角色權限如何真正分離？** | 後端逐路由 `authenticate` → `requireRoles(...)` → `assertResourceOwnership` / `assertClassroomOwnership`，將 `authorize.ts` 改為單向繼承（`PLATFORM_ADMIN` > `ADMIN`，嚴禁反向擴權），並以 `SOD_ROLE_CONFLICT` 與逐端點 HTTP 403 隔離 `SYSTEM_OPERATOR` 與教學／個資端點。 |
| **3** | **學生學習資料如何流向教師儀表板？** | 模擬考 `ExamAttempt`/`ExamAnswerSnapshot`、錯題 `WrongQuestionRecord`、`PracticalProgress`、`StudyTimeLog` 與 `StudentWeaknessAnalysis` 經外鍵關聯至 `User`，教師透過 `/api/classrooms/:id/analytics` 與新增的 `/api/classrooms/:id/hotspots` 僅聚合 `ClassEnrollment` 所屬學生資料。 |
| **4** | **教師教材、題庫與測驗如何與學生整合？** | `ClassAssignment`（派送 80 題模考與術科任務）與 `ResourceAudioPairing` 已直通學生端；下一波透過 `Question.creatorId`、`ExamPaper.classId` 與 `ClassAnnouncement` 將教師自建題庫／自訂考卷／班級公告與遊戲作業直接推播至 `/api/student/my-assignments`。 |
| **5** | **平台管理後台如何管理使用者、內容與教師資格？** | 經由 `/api/admin/users*`（停權／復權／單一授權變更）、`/api/admin/teacher-applications*`（`NEEDS_REVISION`／駁回／`<=120s` Signed URL／30 天自動清理＋待補 `revoke`）、`/api/admin/questions*` 與 `/practicals*`（版本發布／封存），全域異動全進 `AuditLog`。 |
| **6** | **系統監控後台如何掌握 API、DB、AI、GAS、備份與部署？** | 統一於 `/api/admin/system/health`、`alerts`、`security-events`、`ai-status` 與 `/api/admin/email/status`；後續補齊 Express APM 中介層彙總 P95/5xx、429 寫入 `SecurityEvent`、自動化異常巡檢開立 `SystemAlert`，以及 `BackupRecord`/`DeploymentLog` 表。 |
| **7** | **AI 如何分別協助學生、教師與管理人員？** | **對學生**：4 階認知鷹架輔導（接通 `AIChatSession`/`Message`＋`aiSafetyFilter`＋錯題/沙盒評測上下文，維持防代寫原則）；**對教師**：提供確定性 `WeaknessDiagnosisService` 與班級卡關摘要＋AI 提示開關管理；**對維運/管理**：於 L5 誠實呈現服務模式 (`OFFLINE_RULES` vs `LLM`)、成功率、成本與異常紀錄。 |
| **8** | **郵件通知如何整合全站事件？** | 所有模組強制唯一呼叫 `PersistentEmailService.notifySafely()`（禁止降級 `email.service.ts`），依 `NotificationPreference`、`dedupeKey` 冪等、每日配額保留 15 封給必寄信（驗證／重設／安全／教師審核），串接 GAS HMAC Web App（`codetoknow.notification@gmail.com` / `CODE TO KNOW`）。 |
| **9** | **如何確保跨班級、跨教師與跨角色資料隔離？** | 後端對所有 `classroomId` 端點強制檢查 `cls.creatorId === req.user.id`（教師）或 `ClassEnrollment` 有效學籍（學生）；對學生學習 API 強制使用 `req.user.id` 搭配 `rejectForgedOwnerFields()`；對 L5 維運關閉個資與證明檔案檢視。 |
| **10** | **如何避免功能、資料與 API 重複？** | (a) 停用舊 `#ops` 統一於 `#admin/system`；(b) 清理 `AdminDashboardPage` 遺留死碼 tab；(c) 合併術科 13 步與 71 步課程來源並修復 `practicalTaskCodeMap.ts` 錯誤命名；(d) 關閉舊 `email.service.ts` 入口統一 `PersistentEmailService`；(e) 廢除 `localStorage`-only 孤島，轉為線上 DB 主存＋離線快取備援。 |
| **11** | **五大系統層級如何一致設計體驗？** | 共用同一套 Design Tokens（`#F5F2EA`、`#D9E2EA`、`#526B7B`、`#BDA77E`、Noto Sans TC / Inter）與統一 `Loading / EmptyState / ErrorBanner / Modal` 元件；僅外框依身份分流（前台學習導覽 vs 後台側邊欄），所有錯誤訊息經脫敏後人性化提示。 |
| **12** | **如何設計錯誤處理、降級、稽核與復原？** | API 全域錯誤捕手自動隱藏 DB Stack；GAS 缺乏 `GAS_ENVIRONMENT`/白名單或 Cache/Lock 異常時 Fail-Closed（停寄並排程退避重試）；AI 外部未接時平滑降級 `OFFLINE_RULES`；重要操作雙寫 Append-Only `AuditLog`/`SecurityEvent`；Staging 強制 `backup-supabase-staging.ps1` + `pg_restore --list` 驗證先於任何遷移。 |
| **13** | **如何支持未來新增證照、教材與領域？** | 全面由 `Certification` -> `Subject` -> `Question`／`PracticalTask`／`LearningResourceAsset` Schema 驅動所有題組標籤、側邊欄與遊戲題源，解除前端寫死 17300 五題組常數限制，搭配統一 JSON/資源匯入管線 (`seed-resources.ts`) 即可無痛擴展 11900、17200、AI 認證與 Tauri 桌面端。 |
