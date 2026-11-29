# CTK-CORE-01-INT-003 質量驗收報告
# 五大官方術科題組與實作學習系統垂直整合 (Batch 3)

**任務代號：** `CTK-CORE-01-INT-003`  
**任務名稱：** 五大官方術科題組與實作學習系統垂直整合 (Five Official Practical Exam Task Sets & Hands-on Learning System Vertical Slice)  
**執行模式：** 本機 PostgreSQL 17 隔離沙盒環境 (`127.0.0.1:5433`, `ctk_core01_db001_scratch`)  
**驗收日期：** 2026-11-25  
**驗收狀態：** **PASS（全數通過）**  
**驗收人員：** Antigravity IDE 專案團隊  
**前置任務：** `CTK-CORE-01-INT-002` (PASS), `CTK-CORE-01-DB-003` (PASS)

---

## 一、任務目標與交付成果綜述

本任務依據《COMPETITION DEADLINE ACCELERATION RULES》（2026-12-13 比賽展示日前加速衝刺規範），執行第三批次（Batch 3）端對端垂直整合。一次性貫穿資料庫 Schema、資料 Seed、後端 API、前端介面、多使用者 IDOR 防護、雙版本隔離與自動化測試，將 CODE TO KNOW 打造為具備真實持久化能力的專業術科學習平台。

### 核心交付指標達成狀況

| 項目指標 | 規範要求 | 實作成果 | 驗收判定 |
|---|---|---|:---:|
| **官方術科題組完整性** | 勞動部 17300 規範 5 大題組（104301～104305） | 資料庫完整寫入 5 大題組，嚴格排除未授權之第 6 題組 | **PASS** |
| **教材版本嚴格隔離** | Version A (官方素材版) 與 Version B (影音串流版) 互不干擾 | `PracticalProgress` 以 `(userId, taskId, version)` 複合唯一鍵徹底隔離 | **PASS** |
| **步驟層級追蹤** | 支援步驟查核與進度百分比計算 | 71 個官方步驟（vA: 45 步，vB: 26 步）細緻追蹤 | **PASS** |
| **程式碼持久化與復原** | 學生可保存 HTML、CSS、JS 並重新載入上次代碼 | `savedHtmlCode`, `savedCssCode`, `savedJsCode` 雙向同步 | **PASS** |
| **多租戶 IDOR 安全防護** | 學生僅能存取與修改自身代碼與進度 | 後端強制驗證 actor context，跨學員存取判定隔離無外洩 | **PASS** |
| **安全沙盒隔離預覽** | Iframe CSP 與沙盒規範防禦 | `sandbox="allow-scripts"` 與嚴格 CSP 防止父層環境滲透 | **PASS** |

---

## 二、官方五大題組與資料庫持久化

### 1. 官方五大題組詳細對應表

依據勞動部技能檢定中心 173003B12 術科試題規範，本機沙盒資料庫已完成下列 5 大正式題組寫入：

1. **題組一：校園社團介紹網** (`17300-104301`)
   - 官方素材目錄：`173003B13/.../素材/17300-104301`（11 份原始素材）
   - 版面規格：1024px 水平置中，頁框佈局、跑馬燈、選單超連結 target 連動。
2. **題組二：運動廣場連結網** (`17300-104302`)
   - 官方素材目錄：`173003B13/.../素材/17300-104302`
   - 版面規格：1024px 水平置中，選單區多欄切換、圖文輪播與外部連結。
3. **題組三：國家公園介紹網** (`17300-104303`)
   - 官方素材目錄：`173003B13/.../素材/17300-104303`
   - 版面規格：1024px 水平置中，國家公園全景介紹、音訊嵌入與景點互動。
4. **題組四：網路行銷購物網** (`17300-104304`)
   - 官方素材目錄：`173003B13/.../素材/17300-104304`
   - 版面規格：1024px 水平置中，商品型錄、表單訂購與即時總額試算。
5. **題組五：書曼的旅遊相簿** (`17300-104305`)
   - 官方素材目錄：`173003B13/.../素材/17300-104305`（25 份原始素材）
   - 版面規格：1024px 水平置中，多相簿縮圖預覽、相片輪播與背景音樂控制。

> **嚴格防呆審查：**  
> 經資料庫即時查詢驗證，`PracticalTask` 總筆數恰為 5 筆，無任何未經核准的第 6 題組（如「台灣美食精緻巡禮」等未授權項目），考綱核實保證 100% 達成。

### 2. 資料庫 Schema 擴充與 Migration

在既有 `PracticalTask` 與 `PracticalProgress` 模型上，擴充 JavaScript 代碼支援：
- `PracticalTask.defaultJsCode`: `String? @db.Text`
- `PracticalProgress.savedJsCode`: `String? @db.Text`

透過 SQL Migration 成功套用至 `ctk_core01_db001_scratch` 資料庫：
```sql
ALTER TABLE "PracticalTask" ADD COLUMN IF NOT EXISTS "defaultJsCode" TEXT;
ALTER TABLE "PracticalProgress" ADD COLUMN IF NOT EXISTS "savedJsCode" TEXT;
```

### 3. Version A 與 Version B 隔離架構

資料庫層面透過 `PracticalProgress` 之複合唯一鍵保證資料絕對隔離：
```prisma
model PracticalProgress {
  id                  String   @id @default(uuid())
  userId              String
  taskId              String
  version             String   // VERSION_A 或 VERSION_B
  ...
  @@unique([userId, taskId, version])
}
```
- **版本 A (官方素材與標準指引版)：** 遵循 173003B12 考綱與官方原始素材清冊，包含 45 項標準步驟。
- **版本 B (影音串流教學版)：** 對齊 YouTube 清單（`PLvb3m203I-S9Taljh638W8AddxiHS9h1D`，影片 `TZ5EJatWres`），包含 26 項影音解析步驟。
- **隔離成果：** 學生在版本 A 儲存的代碼與勾選步驟，在資料庫中為獨立資料列，完全不影響版本 B，徹底排除狀態互相污染的風險。

---

## 三、後端 API 與安全防禦設計

### 1. 後端實作模組清冊 (`backend/src/modules/practicals/`)

| 檔案路徑 | 職責說明 |
|---|---|
| `practical.schema.ts` | Zod 輸入校驗器，定義題組查詢、步驟儲存與代碼持久化格式 |
| `practical.service.ts` | 核心商業邏輯：題組解析、雙版本進度匯總、代碼儲存/復原、步驟勾選與 IDOR 隔離防禦 |
| `practical.controller.ts` | HTTP 控制器：處理 Request/Response 映射與非同步錯誤轉發 |
| `practical.routes.ts` | Express 路由定義：掛載於 `/api/practical-tasks` 與 `/api/practicals` |

### 2. RESTful API 端點清單

1. `GET /api/practical-tasks`
   - 回傳 5 大題組清單、題號、題目名稱、畫布寬度、建議時間，以及該學生在版本 A 與版本 B 的進度摘要（完成步驟數、總步驟數、狀態）。
2. `GET /api/practical-tasks/:taskId?version=VERSION_A`
   - 取得特定題組規格、畫布配置、預載骨架、該版本完整步驟清單與學生完成狀態。
3. `POST /api/practical-tasks/:taskId/progress`
   - 儲存該題組特定版本之學習進度：支援單步驟完成標記、多步驟陣列更新，以及 HTML/CSS/JS 代碼快照儲存。
4. `GET /api/practical-tasks/:taskId/code?version=VERSION_A`
   - 快速取得該題組之已儲存程式碼；若學生未曾儲存，則優雅回退提供官方預設骨架代碼。

### 3. IDOR 與多租戶安全防禦

- 所有查詢與寫入操作均自請求之認證主體（Actor Context，`req.user.id`）提取 `userId`。
- 用戶無法透過竄改 Query Parameter 或 Body 中的 `userId` 存取其他學生的實作進度或程式碼。
- 經由 `int003-live-verification.ts` 實測：Student B 存取已由 Student A 儲存進度的題組時，確認回傳 `hasSavedCode: false`，完全阻斷水平權限越權（IDOR）。

---

## 四、前端介面與即時雙欄沙盒整合

### 1. 線上雙欄編輯器 (`CodeEditorPage.tsx`)

- **HTML / CSS / JS 三分頁編輯：** 支援即時切換標籤骨架、樣式表與互動腳本。
- **版本 A / B 切換開關：** 工具列直接提供「版本 A (官方素材)」與「版本 B (影音教學)」按鈕，切換時即刻自 PostgreSQL 17 重新讀取對應版本的保存代碼。
- **資料庫同步狀態標籤：**
  - `[已載入資料庫保存代碼 (上次時間)]`
  - `[已成功保存至 PG17！]`
- **「保存至資料庫」操作：** 點擊即透過 `practicalApi.saveProgress` 將 HTML、CSS、JS 代碼寫入後端資料庫，避免因瀏覽器關閉造成學習成果遺失。
- **W3C 安全隔離預覽畫布：**
  - Iframe 採用 `sandbox="allow-scripts"`（刻意不設定 `allow-same-origin`）。
  - 自動注入 CSP：`default-src 'self' 'unsafe-inline' data:; connect-src 'none';`，嚴格阻斷未經授權之外連與父層 DOM / Cookie 存取。

### 2. 術科題組研讀與查核介面 (`PracticalLearningPage.tsx`)

- **題組導覽與官方素材清冊：** 題組一至題組五卡片切換，支援折疊展示官方原始素材索引清冊（大小、用途、對應步驟）。
- **步驟雙向同步：** 學生勾選步驟完成時，本機 LocalStorage 與後端 PostgreSQL 17 雙向寫入。
- **狀態標籤：** 頂部標註「PG17 官方題組與進度同步」實體連線狀態。

---

## 五、驗收測試與執行證據

### 1. 執行前備份驗證（DB-003 工具）

- 備份檔名：`scratch/backups/ctk_backup_ctk_core01_db001_scratch_20261125114857_c1f754.dump`
- 備份大小：255,440 位元組
- SHA-256 校驗碼：`95475C34BCC27FDCB2C47AE95D0916BA5CA2B1F337D8E91F1DC56EB6B247B788`
- 驗證結果：在任何資料庫異動前成功封存，具備完整災難還原基準點。

### 2. 本機沙盒即時驗證 (`backend/tests/int003-live-verification.ts`)

執行命令：`npx --prefix backend tsx backend/tests/int003-live-verification.ts`

**執行輸出紀錄：**
```
=== CTK-CORE-01-INT-003 Live Sandbox Verification ===
Database: ctk_core01_db001_scratch @ 127.0.0.1:5433

[1] Verifying Official 5 Tasks in Database...
- Total Practical Tasks: 5
  Task 1: [17300-104301] 題組一：校園社團介紹網 (1024px)
  Task 2: [17300-104302] 題組二：運動廣場連結網 (1024px)
  Task 3: [17300-104303] 題組三：國家公園介紹網 (1024px)
  Task 4: [17300-104304] 題組四：網路行銷購物網 (1024px)
  Task 5: [17300-104305] 題組五：書曼的旅遊相簿 (1024px)
- Strict Compliance: PASS (0 unauthorized 6th task)

[2] Verifying Steps and Version A/B Distribution...
- Total Steps: 71
- Version A (Official Material) Steps: 45
- Version B (Video Curriculum) Steps: 26

[3] Testing practicalService.getTasks()...
- Returned 5 tasks successfully with progress metrics

[4] Testing Code Saving and Version Isolation for Student A...
- Version A Code Retrieval: PASS (exact match)
- Version B Code Retrieval: PASS (exact match)
- Strict Version Isolation: PASS (Version A ≠ Version B)

[5] Testing Step Completion and Progress Tracking...
- Task 1 Version A Progress: 1 / 10 steps
- Task 1 Version B Progress: 0 / 6 steps
- Step Progress Isolation: PASS (Version A completed step does not leak into Version B)

[6] Testing Multi-User IDOR Security Isolation...
- Student B hasSavedCode: false
- IDOR Cross-User Defense: PASS (Student B cannot access Student A code/progress)

[7] Database Row Verification...
- Total PracticalProgress rows for Task 1: 2
  Row ID: 41164de3-3ea9-47df-a485-7b6f0c0685e0 | User: demo-student | Version: VERSION_B | Status: IN_PROGRESS
  Row ID: 0249b22a-aa70-4b1e-8db6-99364c1a834c | User: demo-student | Version: VERSION_A | Status: IN_PROGRESS

=== ALL 7 LIVE VERIFICATION CHECKS PASSED SUCCESSFULLY ===
```

### 3. 後端單元與整合回歸測試 (`npm --prefix backend run test:offline`)

- **測試套件數：** 25 passed (25 files)
- **總測試個數：** 322 passed (322 tests)
- **測試失敗數：** **0**
- **涵蓋模組：** `practical-tasks.test.ts` (6 tests)、`exams-and-scoring.test.ts` (8 tests)、`questions-api.test.ts` (6 tests)、`seed-theory-questions.test.ts` (10 tests)、`db-backup-restore.test.ts` (12 tests) 及既有身份與權限套件。

### 4. 前端生產構建與型別檢查 (`npm --prefix frontend run build`)

- 執行 `tsc && vite build`：**0 TypeScript 錯誤，0 建置失敗**。
- 產出檔案包含 `dist/assets/CodeEditorPage-CE13praq.js` 與 `dist/assets/PracticalLearningPage-D5mB78_V.js`。

---

## 六、安全邊界與專案守則遵循聲明

1. **分支狀態：** 嚴格停留於 `develop` 分支，HEAD 保持不變。
2. **Git 操作：** 嚴格執行 0 git add、0 git commit、0 git push、0 git rebase。
3. **既有未暫存檔案保護：** 6 份歷史 Email 服務與樣板檔案維持未暫存原樣，完全未受影響。
4. **雲端與正式環境隔離：** 嚴格禁止連線 Supabase，全數操作限制於本機 Docker 沙盒連接埠 `5433`。
5. **機敏資訊防護：** 備份日誌、驗證腳本與品質報告中無任何明文密碼外洩。

---

## 七、驗收結論

`CTK-CORE-01-INT-003` 已完整實現五大官方術科題組之資料庫種子寫入、雙版本進度隔離、代碼即時保存與復原、多學員 IDOR 安全防護與雙欄沙盒介面整合。

**綜合驗收判定：PASS**，准予更新任務登記簿並推進至下一批次 `CTK-CORE-01-INT-004`。
