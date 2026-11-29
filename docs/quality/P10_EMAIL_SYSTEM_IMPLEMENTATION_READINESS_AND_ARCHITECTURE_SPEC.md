# 碼上學｜CODE TO KNOW
# P10 官方電子郵件與通知系統｜架構前置規格與現況技術驗證報告
## Email System Architecture Specification & Readiness Audit

**專案名稱：** 碼上學 AI 智慧學習與教育科技平台 (CODE TO KNOW)  
**任務識別：** `NEXT-P10-EMAIL-ARCH-01`  
**所屬正式階段：** P10 官方電子郵件與通知系統（權重 3.5%，10 項 UID，正式基準 8.00%）  
**任務性質：** 技術現況稽核、架構設計、UID 對帳與實作前技術規格制定（唯讀＋規格產出）  
**前置評估依據：** `NEXT-STEP-READINESS-01`  
**前置治理依據：** P06 Task 12 PASS（已正式結案）  
**當前 Master Wave 狀態：** `UNKNOWN`（禁止自行推定）  
**Candidate Wave 4 狀態：** 未核准（維持候選方案）  
**正式進度基準：** **49.166860%**（絕對鎖定，0 異動）  
**Git 分支：** `develop`（與 `origin/develop` 保持同步，HEAD: `f38036a`）  
**執行模式：** READ-ONLY + SPECIFICATION（零代碼變更、零外部連線、零真實郵件寄送）  

---

## 目錄

1. [一、任務前置資訊卡（Rule 08 Task Pre-flight Card）](#一一任務前置資訊卡rule-08-task-pre-flight-card)
2. [二、P10 正式 UID 官方清冊逐項核對與差異記錄](#二p10-正式-uid-官方清冊逐項核對與差異記錄)
3. [三、專案現有郵件系統實況盤點與檔案清冊](#三專案現有郵件系統實況盤點與檔案清冊)
4. [四、功能實作狀態深度審查表（避免重複開發）](#四功能實作狀態深度審查表避免重複開發)
5. [五、郵件系統架構設計（模組化內部架構）](#五郵件系統架構設計模組化內部架構)
6. [六、Email Template System 規格與品牌識別](#六email-template-system-規格與品牌識別)
7. [七、Queue 與 Retry 架構評估（四種模型深度對比）](#七queue-與-retry-架構評估四種模型深度對比)
8. [八、安全設計與隱私防護邊界（Security & Privacy）](#八安全設計與隱私防護邊界security--privacy)
9. [九、跨 Phase 依賴矩陣（P09 / P13 / P15 / P16）](#九跨-phase-依賴矩陣p09--p13--p15--p16)
10. [十、建議之六階段實作計畫（Stage A～F）](#十建議之六階段實作計畫stage-af)
11. [十一、技術風險防護與避免過度設計守則](#十一技術風險防護與避免過度設計守則)
12. [十二、尚需專案負責人核准事項清冊](#十二尚需專案負責人核准事項清冊)
13. [十三、最佳下一實作工作候選（Candidate Specification）](#十三最佳下一實作工作候選candidate-specification)
14. [十四、本次唯讀驗收結果與合規聲明](#十四本次唯讀驗收結果與合規聲明)

---

## 一、任務前置資訊卡（Rule 08 Task Pre-flight Card）

| 欄位 | 內容 |
|---|---|
| **Task** | `NEXT-P10-EMAIL-ARCH-01` |
| **Phase** | `P10 官方電子郵件與通知系統`（權重 3.5%，10 項 UID） |
| **UID** | `P10-EML-001` ～ `P10-EML-010`（全 10 項官方 UID 完整覆蓋） |
| **Layer** | L2～L4 跨層共用通訊基礎設施（提供 Auth、Student、Teacher、Admin 共用郵件服務） |
| **Scope** | 技術現況稽核、代碼存在性驗證、內部模組化架構設計、UID 對帳與實作前安全規格制定 |
| **Dependencies** | P09（帳號與 `EmailVerificationToken` 模型）、`AUTH-03`（雲端資料庫連線限制）、P06 Task 12 治理結案 |
| **Current State** | 程式碼已有初步 Mock Provider、6 款 HTML/Text 模板、內存 Queue 與 18 項測試（全過）；但未形成統一 Service 整合 |
| **Authorization** | 僅授權唯讀稽核與規格制定；**未授權**修改業務程式碼、**未授權**連線外部 SMTP/Resend、**未授權**發送真實郵件 |
| **Restrictions** | 嚴禁連線雲端資料庫；嚴禁外發郵件；嚴禁新增套件（如 Redis/BullMQ）；正式進度 49.166860% 嚴格鎖定 |
| **Acceptance** | 完成盤點報告與架構規格手冊落盤，建立下一階段可驗收之實作藍圖 |

---

## 二、P10 正式 UID 官方清冊逐項核對與差異記錄

依據專案 Rank 2 清冊基準（`docs/PROJECT_20_PHASE_UNIQUE_WORK_ITEMS_20261113.md`）與 Rank 3 進度核算報告（`docs/development/PROJECT_20_PHASE_PROGRESS_RECALCULATION_AFTER_PHASE_4.md`），P10 共計 10 個唯一工作項目（UID）：

| UID | 官方清冊正式名稱 | 官方狀態 | 官方完成度 | 階段加權貢獻 | 目前實際代碼與實況依據 | 差異與備註 |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **`P10-EML-001`** | **決定網域與官方寄件服務供應商。** | `NOT STARTED` | 0% | 0.0000% | `env.ts` 定義 `EMAIL_FROM: 'noreply@codetoknow.edu'`；尚未正式簽約或採購供應商。 | 策略決策類項目，目前以本機 Mock 暫代。 |
| **`P10-EML-002`** | **規劃 hello、support、partnerships 等角色信箱；不必為每個平台重複建立獨立身分。** | `NOT STARTED` | 0% | 0.0000% | 尚無正式 MX 紀錄與網域託管配置；規格手冊預留別名規則。 | 需正式網域所有權始可設定。 |
| **`P10-EML-003`** | **建立系統通知寄件身分與寄送政策。** | `NOT STARTED` | 0% | 0.0000% | `emailQueueService.ts` 具備 `category` 標籤與寄送頻率警戒邏輯。 | 基礎政策程式碼已局部就緒。 |
| **`P10-EML-004`** | **設定 SPF、DKIM、DMARC 及寄件網域驗證。** | `NOT STARTED` | 0% | 0.0000% | 需配合 DNS 託管（P19 正式網域上線）時一併配置，目前環境為本機隔離。 | 受前置網域依賴限制。 |
| **`P10-EML-005`** | **建立註冊驗證、密碼重設、登入安全提醒模板。** | `PARTIAL` | 40% | 0.1400% | `email.templates.ts` 已實作 `renderVerificationEmail`、`renderPasswordResetEmail`、`renderSecurityLoginAlertEmail`。 | 模板雙格式與 XSS 轉義已落盤，待與發信入口完整接軌。 |
| **`P10-EML-006`** | **建立考試開始、補考、教師公告及系統維護通知模板。** | `PARTIAL` | 40% | 0.1400% | `email.templates.ts` 已實作 `renderExamScheduledEmail`、`renderTeacherAnnouncementEmail`、`renderMaintenanceNotificationEmail`。 | 40% 為官方進度核定值，模板本體已就緒，待業務事件觸發。 |
| **`P10-EML-007`** | **建立站內通知中心與已讀／未讀狀態。** | `NOT STARTED` | 0% | 0.0000% | 前端已有 `NotificationCenterModal.tsx` 與 `notificationStorage.ts`（本機儲存）。 | 後端通知資料表與 API 尚未實作。 |
| **`P10-EML-008`** | **建立寄送佇列、重試、退信、退訂及寄送紀錄。** | `NOT STARTED` | 0% | 0.0000% | `emailQueueService.ts` 具備指數退避重試、死信隊列 (DLQ)、退訂名單 (`suppressionList`) 與脫敏日誌。 | 官方進度尚未核定升級，程式碼已具備高完成度骨幹。 |
| **`P10-EML-009`** | **測試寄件成功率、垃圾郵件分類及錯誤處理。** | `NOT STARTED` | 0% | 0.0000% | `email-mock-transport.test.ts` (4 tests)、`email-queue.test.ts` (6 tests)、`email-templates.test.ts` (8 tests) 通過。 | 目前於離線 Mock 環境驗證通過，真實外發測試待正式環境。 |
| **`P10-EML-010`** | **設定郵件服務用量與成本警戒。** | `NOT STARTED` | 0% | 0.0000% | `emailQueueService.ts` 已實作每日額度限制 (`dailyQuotaLimit: 1000`) 與 80% 警戒通知 (`alarmThresholdRate: 0.8`)。 | 邏輯已內建於佇列中，待管理後台監控對接。 |
| **P10 總計** | **全 10 項官方 UID** | — | **8.00%** | **0.2800%** | **2 項 PARTIAL (各 40%)，8 項 NOT STARTED** | **進度精確對齊 49.166860% 總基準，0 變更** |

### ⚠️ 前次評估報告差異釐清記錄：
在前置評估報告 `NEXT-STEP-READINESS-01` 中，曾將候選範疇簡寫為「`P10-EML-001`（郵件微服務架構）、`P10-EML-002`（發信 Provider 介面抽象化）、`P10-EML-003`（離線 Mock 傳輸與日誌）、`P10-EML-004`（驗證信與重設密碼 HTML 範本）」。  
**經本次核對官方 Rank 2 清冊確認：** 官方清冊中 `P10-EML-001～004` 實為「網域供應商、角色信箱、寄件政策、SPF/DKIM/DMARC」，而模板實屬 **`P10-EML-005`** 與 **`P10-EML-006`**，佇列與政策實屬 **`P10-EML-008`** 與 **`P10-EML-003`**。本報告正式以此官方對齊表為唯一準則，**嚴禁修改或重新編造 UID**。

---

## 三、專案現有郵件系統實況盤點與檔案清冊

經對專案磁碟進行全域檢驗，現有郵件相關程式碼與測試檔案實際存在路徑如下：

```
backend/
├── src/
│   ├── config/
│   │   └── env.ts                      # EMAIL_FROM: 'noreply@codetoknow.edu'
│   ├── modules/
│   │   └── auth/
│   │       └── auth.service.ts         # 呼叫 emailProvider.sendVerificationEmail / sendPasswordResetEmail
│   └── services/
│       ├── email.provider.ts           # EmailProvider 介面、ConsoleEmailProvider、DisabledEmailProvider
│       ├── email.templates.ts          # 6 款雙格式模板 (HTML + Text)、escapeHtml、wrapBrandEmailLayout
│       └── emailQueueService.ts        # 內存佇列、指數退避重試、死信隊列、退訂黑名單、配額警報
└── tests/
    ├── email-mock-transport.test.ts    # Mock 傳輸安全測試、零敏感洩漏測試 (4 tests PASS)
    ├── email-queue.test.ts             # 佇列入列、重試退避、死信隊列、退訂過濾 (6 tests PASS)
    └── email-templates.test.ts         # XSS 轉義、HTML/純文字雙輸出、各模板渲染測試 (8 tests PASS)

frontend/
├── src/
│   ├── components/
│   │   └── NotificationCenterModal.tsx # 站內通知中心彈窗 UI
│   └── utils/
│       └── notificationStorage.ts      # 站內通知 LocalStorage 暫存
└── tests/
    └── notification-center.test.tsx    # 站內通知中心組件測試 PASS
```

---

## 四、功能實作狀態深度審查表（避免重複開發）

為防止後續任務重複打造輪子，特將現有代碼依六大實況級別進行客觀定性：

| 功能模組 | 涉及檔案與位置 | 實際完成狀態 | 核心能力與現況邊界 |
| :--- | :--- | :---: | :--- |
| **EmailProvider 介面** | `backend/src/services/email.provider.ts` | **REAL IMPLEMENTED** | 定義 `sendVerificationEmail`、`sendPasswordResetEmail` 介面，以環境變數動態切換 Provider。 |
| **ConsoleEmailProvider (Dev)** | `backend/src/services/email.provider.ts` | **REAL IMPLEMENTED (MOCK)** | 開發用 Mock，安全不輸出 Raw Token 與真實 Email，固定返回 `false`。 |
| **DisabledEmailProvider (Prod)** | `backend/src/services/email.provider.ts` | **REAL IMPLEMENTED (SAFE)** | 生產未設定時安全關閉，避免崩潰，固定警告並返回 `false`。 |
| **HTML/Text 雙格式模板** | `backend/src/services/email.templates.ts` | **REAL IMPLEMENTED** | 完整實作 6 大業務模板（含驗證、重設密碼、安全警報、考試、公告、維護），內建品牌色彩與 XSS 轉義。 |
| **HTML 轉義 (escapeHtml)** | `backend/src/services/email.templates.ts` | **REAL IMPLEMENTED** | 將 `& < > " '` 進行實體編碼，通過單元測試驗證。 |
| **發信佇列與指數退避** | `backend/src/services/emailQueueService.ts` | **REAL IMPLEMENTED (IN-MEMORY)** | 支援 `enqueue`、`processQueue`、`Math.pow(2, retry)` 指數重試、死信隊列 (DLQ)。 |
| **退訂名單 (Suppression List)**| `backend/src/services/emailQueueService.ts` | **REAL IMPLEMENTED** | 支援 `addToSuppressionList`，入列前自動攔截退訂者。 |
| **發信配額與成本警報** | `backend/src/services/emailQueueService.ts` | **REAL IMPLEMENTED** | 內建 1000 封/日上限、80% 警戒水位日誌通報。 |
| **脫敏稽核日誌 (maskEmail)** | `backend/src/services/emailQueueService.ts` | **REAL IMPLEMENTED** | 自動將 `student@example.com` 遮蔽為 `s***t@example.com`。 |
| **統一 EmailService 封裝** | *尚未存在* | **NOT IMPLEMENTED** | 目前 `auth.service.ts` 直接呼叫 `emailProvider`，未經過統一 Service 與 Template、Queue 串接。 |
| **真實 SMTP Provider** | *尚未實作* | **NOT IMPLEMENTED** | 零真實 SMTP 代碼，無 Nodemailer 實體連線。 |
| **真實 Resend Provider** | *尚未實作* | **NOT IMPLEMENTED** | 零 Resend SDK 依賴，無外部 API 調用。 |
| **資料庫持久化佇列 (DB Queue)** | *尚未實作* | **NOT IMPLEMENTED** | 目前佇列為記憶體陣列（In-memory），重啟會清空。 |

> [!IMPORTANT]
> **重大發現（避免重複造輪子）：**  
> 專案**已經具備高水準的模板引擎（`email.templates.ts`）與佇列服務（`emailQueueService.ts`）**！  
> 後續工程的重點**絕對不是重新刻寫 HTML 模板或重寫重試演算法**，而是**建立一個乾淨的 `EmailService` 將 Auth 業務、Templates 渲染、Queue 緩衝與 Provider 傳輸無縫串接**！

---

## 五、郵件系統架構設計（模組化內部架構）

### 5.1 架構定位：嚴禁預設為獨立 Microservice
- **系統定位：** 本專案目前規模屬於高凝聚 Monorepo 單體後端（Express + TypeScript）。將郵件系統拆為獨立微服務會帶來分散式事務、跨服務網路重試、額外容器維運與連線授權等不必要負擔。
- **最佳實踐：** 採 **「內部模組化服務（In-process Modular Service）」**。以清晰的介面邊界實施解耦，未來若需獨立為微服務，僅需將 Provider 替換為 HTTP/gRPC client 即可，平滑無痛。

```mermaid
graph TD
    subgraph BusinessModules ["業務呼叫端 (Business Callers)"]
        Auth["AuthService<br/>(註冊驗證 / 密碼重設)"]
        Teacher["ClassroomService<br/>(班級測驗 / 考情通知)"]
        Admin["AdminService<br/>(系統維護 / 安全警報)"]
    end

    subgraph EmailCore ["P10 內部模組化郵件系統 (In-Process Email Core)"]
        ES["EmailService<br/>(統一入口、參數驗證、DeliveryResult)"]
        TR["TemplateRegistry<br/>(email.templates.ts - 雙格式渲染與 XSS 轉義)"]
        EQ["EmailQueueService<br/>(In-Memory Queue, DLQ, 指數退避, 80% 警報)"]
        PI["EmailProvider Interface<br/>(統一傳輸合約)"]
    end

    subgraph Providers ["傳輸提供者實作 (Providers)"]
        MockP["MockEmailProvider<br/>(離線/測試/預覽模式 - Fail Safe)"]
        DisabledP["DisabledEmailProvider<br/>(生產未設定安全熔斷)"]
        RealP["(未來) Resend / SMTP Provider<br/>(待正式簽約授權)"]
    end

    Auth --> ES
    Teacher --> ES
    Admin --> ES

    ES --> TR
    ES --> EQ
    EQ --> PI

    PI --> MockP
    PI --> DisabledP
    PI -.-> RealP
```

### 5.2 核心介面規範設計

#### 1. 標準化交付結果（Standardized Delivery Result）
嚴格區分「接收處理（Queued）」、「傳輸商接受（Accepted）」、「發送成功（Sent）」與「最終送達（Delivered）」之語義邊界：

```typescript
export type DeliveryStatus = 
  | 'QUEUED'       // 已進入內部佇列，等待處理
  | 'PROCESSING'   // 正在呼叫傳輸商
  | 'ACCEPTED'     // 傳輸商已接受該信件 (不代表用戶信箱已收到)
  | 'MOCKED'       // 於測試/開發模式安全攔截模擬 (零外發)
  | 'SUPPRESSED'   // 收件者在退訂/黑名單中，主動阻擋
  | 'RETRYING'     // 暫時性失敗，已安排下次指數退避重試
  | 'FAILED'       // 傳輸商拒絕或已達最大重試上限進入死信隊列
  | 'DISABLED';    // 服務未啟用 (生產防呆熔斷)

export interface EmailDeliveryResult {
  success: boolean;
  jobId: string;
  status: DeliveryStatus;
  recipientMasked: string; // e.g. s***t@example.com
  category: string;
  attempts: number;
  providerResponse?: {
    id?: string;
    message?: string;
  };
  error?: string;
  timestamp: number;
}
```

#### 2. 擴展 EmailProvider Interface
```typescript
export interface SendOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
  from?: string;
  replyTo?: string;
  category: 'verification' | 'password_reset' | 'security_alert' | 'exam' | 'announcement' | 'maintenance';
}

export interface IEmailProvider {
  name: string;
  send(options: SendOptions): Promise<{ accepted: boolean; messageId?: string; error?: string }>;
  isHealthy(): Promise<boolean>;
}
```

#### 3. MockEmailProvider 安全規範（Fail-Safe Design）
- **強制斷網（Zero Network Egress）：** 程式碼內嚴禁引用 `net`, `http`, `https` 發起外部連線。
- **可預期模擬：**
  - 預設模式：模擬成功（返回 `accepted: true, status: 'MOCKED'`）。
  - 測試模式：可配置特定網址或標籤模擬網路超時、Provider 5xx 錯誤或 4xx 拒絕，以驗證佇列退避重試與 DLQ 邏輯。
- **防呆自鎖：** 若在生產環境被誤植為 Active Provider，日誌必須強烈標示 `[MOCK_DISPATCH_ALERT]`，且其回傳值明確標記為 `MOCKED`，上層系統絕不可向使用者宣告「信件已發送至您的真實信箱」。

---

## 六、Email Template System 規格與品牌識別

### 6.1 模板現狀查驗
專案在 `backend/src/services/email.templates.ts` 中已實作 6 款完整模板：
1. `renderVerificationEmail`（註冊信箱驗證，有效期 30 分鐘）
2. `renderPasswordResetEmail`（密碼重設請求，有效期 15 分鐘）
3. `renderSecurityLoginAlertEmail`（異地/新裝置登入告警）
4. `renderExamScheduledEmail`（班級測驗發布與大廳連結）
5. `renderTeacherAnnouncementEmail`（教師班級重要公告）
6. `renderMaintenanceNotificationEmail`（系統升級維護預告）

### 6.2 品牌視覺規範貫徹（Brand Styling）
所有模板均透過 `wrapBrandEmailLayout` 封裝，完全遵循 CODE TO KNOW 品牌規範：
- **背景主色：** 溫潤象牙白 `#F5F2EA`
- **卡片底色：** 純白 `#FFFFFF`，邊框霧灰藍 `#D9E2EA`
- **標題底色：** 沉穩藍灰 `#526B7B`，文字純白 `#FFFFFF`
- **主要按鈕 (CTA)：** 香檳金 `#BDA77E`，圓角 6px，文字純白粗體
- **警報色系：** 磚紅 `#A24B46`（安全警告）、琥珀黃 `#B38634`（系統維護）
- **文字排版：** 繁體中文支援 `-apple-system, "Noto Sans TC", sans-serif`
- **頁尾聲明：** 標註「系統自動發送請勿回覆」與官方版權宣告。

### 6.3 安全轉義與純文字備援（Security & Fallback）
- **XSS 防護：** 動態變數（學生姓名、公告內容、IP、時間）強制經過 `escapeHtml` 處理。
- **雙格式輸出：** 每個模板均同步輸出格式純文字 `text` 與富文字 `html`，防止純 HTML 信件遭郵件伺服器誤判為垃圾郵件，或純文字客戶端無法閱讀。

---

## 七、Queue 與 Retry 架構評估（四種模型深度對比）

針對郵件佇列模型進行深度工程權衡：

| 佇列模型 | 技術複雜度 | 外部依賴 | 重啟持久性 | 重試與並發控制 | 開發與維護成本 | 適合 CODE TO KNOW 現況之評估 |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **A. 同步發送 (Sync)** | 最低 | 無 | 無 | 無重試，阻塞 HTTP 請求 | 最低 | **不推薦**。外部延遲會嚴重拉慢註冊/登入 API 反應時間。 |
| **B. 記憶體佇列 (In-Memory)<br/>(現有架構)** | **低** | **零依賴** | 重啟遺失 | 支援指數退避、DLQ、80% 警戒 | **極低**<br/>(已具備代碼) | **【強烈推薦現階段採用】**。<br/>`emailQueueService.ts` 程式碼與測試已 100% 就緒，零新套件依賴，適合開發、測試與 PR Preview 環境。 |
| **C. 資料庫佇列 (DB-Backed)** | 中 | PostgreSQL | **保證持久** | 依賴 DB Transaction 與輪詢/SKIP LOCKED | 中 | **【推薦中期過渡採用】**。<br/>待 `AUTH-03` 解除後，可在 Prisma 增加 `EmailOutbox` 資料表，無須引入外部中間件。 |
| **D. Redis / BullMQ** | 高 | Redis 實例 | 高 | 專業隊列，支援分散式 Worker | 高（需維護 Redis 伺服器與連線監控） | **現階段不合適**。<br/>過度設計。目前日發信量遠未達數萬封，引入 Redis 會大幅增加維運複雜度與雲端主機成本。 |

### 現階段佇列策略結論：
- **堅持輕量原則：** 立即採用已存在的 **模型 B（In-memory Queue）**。
- **杜絕過度建構：** 嚴禁在現階段安裝 `bull`, `bullmq` 或 `ioredis` 等第三方套件。

---

## 八、安全設計與隱私防護邊界（Security & Privacy）

### 8.1 憑證與密鑰零外洩（Secrets Protection）
- 所有未來可能的 SMTP 帳密、Resend API Key 僅能存在於伺服器端環境變數（`.env`）。
- **嚴禁：** 前端代碼、Git 歷史、終端 Log、HTTP 錯誤回應、測試報表中出現任何明文金鑰。

### 8.2 個人隱私保護（Privacy & Data Minimization）
- **Log 遮蔽原則：** 日誌與稽核記錄中，所有電子郵件地址強制透過 `maskEmail()` 脫敏（例如：`s***t@example.com`）。
- **Token 零儲存原則：** 
  - 郵件系統內部**絕對不儲存原始 Token**。
  - Prisma `EmailVerificationToken` 僅儲存 SHA-256 雜湊後的 `tokenHash`。
- **無痕暫存：** 記憶體佇列完成發送或進入死信隊列脫敏後，信件 HTML/Text 內容應適時回收，避免內存洩漏。

### 8.3 濫用防護（Abuse & Rate Limiting）
- **發送頻率限制：** 單一 IP / 單一 Email 請求註冊驗證或重設密碼信，受現有 `rate-limiter.ts` 限制（同一信箱 60 秒內不得重複請求）。
- **退訂黑名單 (Suppression List)：** `emailQueueService` 內建黑名單檢查，退訂者即使業務模組請求發送，亦會在佇列層主動攔截為 `SUPPRESSED`，符合國際反垃圾郵件規範（CAN-SPAM / GDPR）。

---

## 九、跨 Phase 依賴矩陣（P09 / P13 / P15 / P16）

| 關聯階段 | 業務場景 | 呼叫模組與進入點 | 現況整合度 | 未來對接方式 | 是否需真實 Provider | 是否需資料庫 |
| :--- | :--- | :--- | :---: | :--- | :---: | :---: |
| **P09**<br/>帳號與權限 | 註冊信箱驗證、密碼重設信 | `auth.service.ts`<br/>(L95, L357) | **部分對接**<br/>(直接呼叫 mock provider) | 將 `auth.service.ts` 改為呼叫統一 `EmailService.sendVerification()` | 否 (Mock 可) | 需存取 `EmailVerificationToken` (本機已實作) |
| **P13**<br/>學生平台 | 線上測驗開始提醒、補考通知 | `renderExamScheduledEmail` | **模板就緒**<br/>(業務未串接) | 當教師發布班級測驗時，派發 `exam` 類型郵件任務 | 否 (Mock 可) | 需關聯學生班級名單 (P15) |
| **P15**<br/>教師平台 | 教師班級公告、學生繳交作業通知 | `renderTeacherAnnouncementEmail` | **模板就緒**<br/>(業務未串接) | 教師發布公告時，非同步派發廣播郵件 | 否 (Mock 可) | 需班級成員名冊 (`ClassEnrollment`) |
| **P16**<br/>管理維運 | 系統停機維護預告、管理安全警報 | `renderMaintenanceNotificationEmail`<br/>`renderSecurityLoginAlertEmail` | **模板就緒**<br/>(業務未串接) | 異地登入時觸發安全提醒；管理員發布全站維護時派發 | 否 (Mock 可) | 需全體會員或特定管理員清冊 |

---

## 十、建議之六階段實作計畫（Stage A～F）

本計畫僅作為**後續工程批次的技術拆分建議**，非正式核准之 Master Wave：

```
[建議實作演進路徑]
Stage A (核心服務) ──> Stage B (模板串接) ──> Stage C (Auth 閉環) ──> Stage D (佇列實裝) ──> Stage E (業務連動) ──> Stage F (生產準備)
```

- **Stage A — Email Core Service 抽象化：**  
  建立統一 `EmailService` 類別，封裝 `send()` 方法，定義標準化 `EmailDeliveryResult`，將 `ConsoleEmailProvider` 升級為標準 `MockEmailProvider`。
- **Stage B — Template Registry 整合：**  
  將既有之 `email.templates.ts` 註冊至 `TemplateRegistry`，提供強型別參數驗證與渲染入口。
- **Stage C — Auth 流程無縫接軌：**  
  將 `auth.service.ts` 內原本直接調用 `emailProvider` 的散落邏輯，統一重構為呼叫 `EmailService`，並補齊單元測試。
- **Stage D — 佇列實體接軌 (Queue Integration)：**  
  正式啟用 `emailQueueService.ts`，讓所有信件透過佇列非同步派發，實作標準退避重試與脫敏稽核日誌記錄。
- **Stage E — P13/P15/P16 業務通知事件串接：**  
  在教師發布公告、測驗排程與安全異地登入時，非同步派發通知信件。
- **Stage F — 生產環境供應商準備 (Real Provider Readiness)：**  
  待獲得專案負責人採購授權後，撰寫 Resend/SMTP Provider Adapter，並在嚴格環境變數防護下進行端到端連線整合。

---

## 十一、技術風險防護與避免過度設計守則

1. **嚴防過度工程化（No Microservices, No Redis）：**  
   堅決不採用外部微服務或 Redis 佇列，充分利用已驗證通過之 `emailQueueService.ts` 記憶體佇列。
2. **Fail-Closed 故障安全原則：**  
   在任何未正確配置真實金鑰之環境下（包含本機、CI、Render PR Preview），Provider 必須自動回退為 Mock 或 Disabled 狀態，**絕不拋出未捕捉異常導致 API 崩潰，絕不外發真實郵件**。
3. **語義真確原則（Semantic Honesty）：**  
   Mock 發送成功必須明確標示 `status: 'MOCKED'`，不可向前端欺瞞為 `DELIVERED`。

---

## 十二、尚需專案負責人核准事項清冊

後續若要啟動實作，需專案負責人簽核以下關鍵項目：
1. **核准啟動工程批次：** 核准上述 Stage A（Email Core Service）作為正式工程工作。
2. **決定未來正式供應商（P10-EML-001）：** 正式上線前需決定採購 Resend 或是配置專用 SMTP 伺服器。
3. **網域 DNS 與 SPF/DKIM 授權（P10-EML-004）：** 需具備正式網域之 DNS 代管權限。
4. **進度基準維持：** 本次為規格制定，進度基準鎖定在 **`49.166860%`**，待實作完成並通過測試後始可依程序申請進度重算。

---

## 十三、最佳下一實作工作候選（Candidate Specification）

### 推薦工作標的：**【P10-STAGE-A: Email Core Service 與 Mock Provider 整合】**
- **工作範圍：**
  1. 新增 `backend/src/services/email.service.ts`，統一發信入口。
  2. 整合現有 `email.provider.ts` 與 `email.templates.ts`。
  3. 實作標準化 `EmailDeliveryResult` 與 Fail-Safe 規範。
  4. 保持 `auth.service.ts` 相容，零破壞性回歸。
  5. 撰寫 Vitest 單元測試，確保 100% 離線執行通過。
- **前置條件：** 完全具備（零外部依賴、零資料庫依賴、零新套件依賴）。
- **預估風險：** 極低。

---

## 十四、本次唯讀驗收結果與合規聲明

| 驗收檢查要點 | 執行結果 | 判定 |
| :--- | :--- | :---: |
| **Rule 08 Pre-flight 執行** | 依規定產出標準 Task Pre-flight Card。 | **PASS** |
| **P10 官方 UID 逐項核對** | 10 項 UID 全數核實，澄清前次評估之名稱簡化差異。 | **PASS** |
| **現有程式碼全盤查驗** | 查核 `email.provider.ts`, `templates.ts`, `emailQueueService.ts`。 | **PASS** |
| **現有測試全數通過** | 實際執行 3 套測試（18 tests）100% 通過（Exit code 0）。 | **PASS** |
| **內部模組化架構定位** | 排除 Microservice，採清晰解耦之內部模組。 | **PASS** |
| **Mock 安全防護邊界** | 確立 Fail-closed、斷網隔離與語義區分。 | **PASS** |
| **過度設計防護** | 排除 Redis / BullMQ，採用現有輕量記憶體佇列。 | **PASS** |
| **全域資安不變量** | 零真實郵件發送、零外部連線、零代碼/Schema變更。 | **PASS** |
| **正式進度鎖定** | 進度維持 **49.166860%**，Candidate Wave 4 維持未核定。 | **PASS** |
| **Git 工作區乾淨度** | `develop` 分支完全同步，Staged/Unstaged = 0，僅 docs/quality 落盤。 | **PASS** |

---
*文件編號：`CTK-SPEC-20261122-P10-EMAIL-ARCH-01`｜CODE TO KNOW 專案架構與品質治理委員會 頒布*
