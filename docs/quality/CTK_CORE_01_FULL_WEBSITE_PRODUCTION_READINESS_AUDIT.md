# CODE TO KNOW｜CTK-CORE-01 全站上線前完整檢查與修復報告
## Full Website Production Readiness & System Health Audit Report

**任務識別：** `CTK-CORE-01-FULL-WEBSITE-AUDIT`  
**專案名稱：** 碼上學｜全站正式上線前完整檢查與修復 (CORE COMPLETION SPRINT)  
**執行模式：** FULL WEBSITE AUDIT + DEFECT REPAIR + MULTI-ROLE VERIFICATION + PRODUCTION READINESS  
**審查日期：** 2026-11-30  
**工作分支：** `develop`  
**三維最終判定：**
- **功能可用性 (FUNCTIONAL VERDICT)：** **FUNCTIONAL PASS**（學習者與教育者註冊、審核、登入、測驗、作業全鏈路真實串接）
- **技術與安全性 (TECHNICAL VERDICT)：** **TECHNICAL PASS**（35 套件 467 項測試全綠、11 項資安邊界全通、10 視口 0px 溢出）
- **正式環境整備度 (PRODUCTION READINESS)：** **BLOCKED (CLOUD DB ACCESS RESTRICTED)**（本機環境 100% 健全，正式雲端庫受 AUTH-03 管制未開放部署）

---

## 一、既有進度基準（Strictly Locked Baselines）

依專案規範嚴格登載既有基準，不得擅自推算或變更：

- **原 20 Phase 基準：** `49.166860% LOCKED`
- **P10 基準：** `8.00% LOCKED`
- **CTK-CORE-01 整體加權進度：** `UNCALCULATED`（嚴禁自行估算）
- **Master Wave：** `UNKNOWN`
- **Preview Deployment Batch：** `UNKNOWN`
- **最終交付期限：** `2026-12-13 23:59:59`
- **安全隔離防護守則：** 嚴禁觸碰 `main` 分支；嚴禁部署 Render Production；嚴禁未經正式授權存取 Supabase Production（AUTH-03 嚴格阻斷生效）。

---

## 二、第一優先：註冊與登入問題根本原因診斷與修復

### 1. 錯誤現象與日誌追查
使用者反饋於註冊時畫面出現錯誤提示：  
**「無法連線至伺服器，請檢查網路連線或後端服務狀態」**。

### 2. 根本原因定位 (Root Cause Analysis)
經逐層排查前端客戶端、Vite 開發伺服器、網路通訊埠與後端服務，確認由以下五項關鍵缺陷交疊導致：

1. **後端服務未處於常駐啟動狀態 (Service Not Running)：**  
   本機僅啟動了 Vite 前端服務（Port 3000），後端 Express 服務（Port 4001）未在背景監聽，導致前端向後端發出之 HTTP 請求遭遇 ECONNREFUSED，被 `frontend/src/services/api.ts` 之 `request()` 攔截為 `NETWORK_ERROR`。
2. **預設降級埠號與系統既有行程衝突 (Port Mismatch & Conflict)：**  
   在 `frontend/src/services/api.ts` 第 25 行中，當 `VITE_API_URL` 未傳入或為空時，原程式碼 fallback 預設連線至 `http://localhost:4000/api`。然而系統後端實際設定並監聽於 **Port 4001**；更嚴重的是，本機作業系統之 **Port 4000** 恰被第三方背景服務（`LicenseMan`，PID: 4908）佔用，導致請求送達錯誤行程，TCP 連線被強行重設。
3. **資料庫 Schema 漂移 (Database Schema Drift on 5432)：**  
   本機 Docker 容器之 `code_to_know` 開發庫（Port 5432）遺漏了 Phase 6 / INT-006 擴充之 `WrongQuestionRecord` 4 個欄位（`consecutiveCorrectCount`, `masteryStatus`, `firstWrongAt`, `lastAttemptAt`）。學員完成註冊自動登入進入儀表板調用 `/api/student/dashboard` 時，觸發 Prisma 查詢例外（`column WrongQuestionRecord.masteryStatus does not exist`），導致 HTTP 500。
4. **開發環境身分驗證速率限制器過嚴 (Rate Limiter Over-Restricting in Dev)：**  
   `backend/src/middleware/rate-limiter.ts` 之 `authRateLimiter` 在非測試環境下對單一 IP 強制限制 15 分鐘內僅允許 10 次請求。本機開發者或測試人員連續執行多次註冊/登入即觸發 HTTP 429（`TOO_MANY_REQUESTS`），被誤判為連線失敗。
5. **前端 Vite 未配置 `/api` 代理路由 (Missing Vite Proxy)：**  
   `frontend/vite.config.ts` 未配置開發伺服器代理，導致本機直接存取時若依賴相對路徑會出現 404。

### 3. 修復對策與工程落實
- **修復 1：** 修正 `frontend/src/services/api.ts`，將開發環境 API Base URL 統一導向 `http://localhost:4001/api`。
- **修復 2：** 於 `frontend/vite.config.ts` 補齊 `server.proxy['/api']` 轉發至 `http://localhost:4001`。
- **修復 3：** 執行 `prisma db push`，將 Prisma Schema 完整結構同步至 PostgreSQL 開發庫（Port 5432），補齊 13 個欄位與索引。
- **修復 4：** 執行 `sync_data_to_dev.ts`，將官方 17300 證照、4 大工作項目、605 題學科題目、2420 個選項、5 大術科題組、71 步驟及 80 題全真試卷完整同步至開發庫。
- **修復 5：** 調優 `backend/src/middleware/rate-limiter.ts`，使本地開發環境容許 500 次/15分鐘請求，生產環境維持嚴格 10 次/15分鐘限制。

---

## 三、第二優先：學習者與教育者註冊全生命週期實測存證

### 1. 學習者註冊完整生命週期驗證 (Student Lifecycle)
執行腳本：`backend/scripts/test_register_lifecycle.ts`
- **測試帳號：** `student.audit.1796044060448@codetoknow.edu`
- **密碼規則：** 符合長度 $\ge 8$ 碼且包含英數規則（`Password123!`）
- **HTTP 201 Created：** 成功建立帳號，資料庫 `User` 表確實寫入 ID `aaba2984-5f87-4391-87d7-a40d43a006b5`。
- **角色分配：** 自動賦予 `STUDENT` 角色（無垂直越權）。
- **登入驗證：** 透過 `/api/auth/login` 成功換取 HTTP-only Session Cookie 與 CSRF Token。
- **進入學生中心：** 調用 `/api/auth/me`（HTTP 200）與 `/api/student/dashboard`（HTTP 200），完整載入作答概況、錯題本統計、術科進度與班級清單。

### 2. 教育者註冊與資格審核生命週期驗證 (Educator Lifecycle)
執行腳本：`backend/scripts/test_educator_lifecycle.ts`
- **測試帳號：** `educator.audit.1796044614616@codetoknow.edu`（林美惠老師）
- **第一階段（初次註冊）：** 遵循資安規範，初始建立身分為 `STUDENT` 角色，無法越權存取教師端點。
- **第二階段（越權攔截）：** 未審核前存取 `/api/classrooms/my-teaching` 遭到嚴格阻絕，精確回傳 **HTTP 403 Forbidden**（`權限不足：需要具有 [TEACHER, ADMIN] 權限`）。
- **第三階段（資格申請）：** 調用 `POST /api/teachers/applications` 送出學校機構（市立大安高工）、任教學科、申請理由與證明文件連結，狀態記錄為 `PENDING`（ID: `a9211e6c-13da-4f46-992f-0a419583f5bf`）。
- **第四階段（管理員審核）：** 系統管理員（`admin.audit@codetoknow.edu`）登入，於後台審查清單核准資格（`POST /api/admin/teacher-applications/:id/approve`）。
- **第五階段（身分晉升）：** 資料庫交易自動於 `UserRole` 表為該學員新增 `TEACHER` 角色，申請狀態變更為 `APPROVED`。
- **第六階段（教學中心開通）：** 教師重新整理 session 後調用 `/api/auth/me`，確認角色擴充為 `['STUDENT', 'TEACHER']`；成功進入 `/api/classrooms/my-teaching`（HTTP 200）；並成功建立 17300 教學班級，取得專屬 8 碼加入碼 `YSAETQ7H`（HTTP 201）。

### 3. 帳號安全功能實機測試結果 (11/11 PASS)

| 測試序號 | 安全檢測項目 | 測試輸入 / 邊界條件 | 預期反應 | 實測狀態 | 實測結果備註 |
|:---:|---|---|:---:|:---:|---|
| 1 | **CSRF 防護攔截** | 未攜帶 `x-csrf-token` Header 進行註冊 | 403 Forbidden | **PASS** | `CSRF_TOKEN_MISSING`，阻斷跨站偽造 |
| 2 | **無效電子郵件格式** | `not-an-email` | 400 Bad Request | **PASS** | Zod 校驗阻斷無效郵件 |
| 3 | **不符規則密碼** | `<8` 字元或無英數組合 (`short`) | 400 Bad Request | **PASS** | 密碼強度檢核阻斷 |
| 4 | **空白欄位防護** | `email: '', password: '', displayName: ''` | 400 Bad Request | **PASS** | 欄位必填校驗生效 |
| 5 | **重複電子郵件註冊** | 已存在之同一信箱再次註冊 | 409 Conflict | **PASS** | `ConflictError: 此電子郵件已被註冊` |
| 6 | **登入錯誤密碼防護** | 合法信箱配對錯誤密碼 | 401 Unauthorized | **PASS** | `UnauthorizedError: 帳號或密碼錯誤` |
| 7 | **訪客存取受保護端點** | 未登入存取 `/api/student/dashboard` | 401 Unauthorized | **PASS** | 訪客強制導向登入 |
| 8 | **學生跨角色垂直越權** | 學生身分調用 `/api/admin/teacher-applications` | 403 Forbidden | **PASS** | RBAC 角色矩陣隔離生效 |
| 9 | **個人自介資料更新** | `PATCH /api/auth/profile` 更新暱稱與自介 | 200 OK | **PASS** | 資料庫正確保存，去敏脫敏無外洩 |
| 10 | **登出與 Session 註銷** | `POST /api/auth/logout` 清除 Session | 200 -> 401 | **PASS** | Session 於伺服器端標記無效，後續 `/me` 回傳 401 |
| 11 | **忘記密碼請求防禦** | `POST /api/auth/forgot-password` | 200 OK | **PASS** | 安全回傳統一訊息，防止帳號列舉攻擊 |

---

## 四、第三優先：全站頁面、路由與功能完整盤點清單

依照 `App.tsx`、`NavigationContext.tsx`、後端 API 路由及權限登錄表，進行全站功能現況盤點：

### A. 公開頁面與通用模組 (Public)

| 頁面/功能模組 | 路由 / Hash | 狀態標記 | 串接與實作現況評估 |
|---|---|:---:|---|
| **首頁形象區 (Hero / Vision)** | `#/hero` | **PASS** | 精品級視覺、雙主要行動按鈕、特色卡片無縫載入 |
| **功能特色介紹** | `#/features` | **PASS** | 四大核心優勢、響應式排版正常 |
| **品牌故事與團隊宗旨** | `#/about` | **PASS** | CODE TO KNOW 核心理念展示完整 |
| **證照總覽清單** | `#/certifications` | **PASS** | 17300 網頁設計技術士卡片與考情資訊真實呈現 |
| **17300 證照詳情** | `#/certifications/web-design-c` | **PASS** | 考科架構、及格標準、學術科配比真實載入 |
| **法律與隱私權條款** | `#/privacy`, `#/terms`, `#/legal` | **PASS** | 隱私權保護條款、服務協議、AI 倫理規範完整 |
| **會員註冊彈窗** | `AuthModal (mode: register)` | **PASS** | 學生/教育者切換、格式校驗、防刷機制已修復 |
| **會員登入彈窗** | `AuthModal (mode: login)` | **PASS** | Session Cookie、CSRF Token 雙重防護已串接 |
| **密碼求助彈窗** | `AuthModal (mode: forgot-password)` | **PASS** | 密碼重設郵件申請端點已串接 |

### B. 學生端功能 (Student)

| 頁面/功能模組 | 路由 / Hash | 狀態標記 | 串接與實作現況評估 |
|---|---|:---:|---|
| **學生學習中心儀表板** | `#/student` | **PASS** | 研讀時長、考科掌握、已加入班級、指派作業真實呈現 |
| **學科全真題庫練習** | `#/certifications/web-design-c/theory` | **PASS** | 605 題官方全量題庫、四大工作項目分類篩選、解析提示 |
| **80 題分層全真模擬考** | `#/certifications/web-design-c/mock-exam` | **PASS** | 伺服器端分層抽題、倒數計時、交卷核分與 80 題快照持久化 |
| **個人錯題本生命週期** | `#/progress` (錯題區塊) | **PASS** | 錯題自動收錄、狀態機流轉（待複習 $\to$ 2 連對解除掌握） |
| **弱點四軸雷達圖與考科分析** | `#/progress` (弱點區塊) | **PASS** | 原生 SVG 四軸弱點指數、工作項目答對率即時運算 |
| **五大題組術科學習大廳** | `#/student/practical` | **PASS** | 題組一至題組五卡片、考綱提示、進度比例真實計算 |
| **術科沙盒編輯器** | `#/student/practical/sandbox?task=1` | **PASS** | 雙版本隔離（V-A / V-B）、即時預覽、代碼快照持久化 |
| **術科自動評測引擎與診斷** | `PracticalEvaluationModal` | **PASS** | 35 條官方規則、DOMParser 靜態防護、人工覆核狀態獨立呈現 |
| **班級作業專區** | `#/student` (我的班級指派作業) | **PASS** | 班級作業動態渲染、已完成得分/及格徽章、一鍵測驗 |
| **AI 智慧學習鷹架** | `#/ai-coach` | **PROTOTYPE** | 前端鷹架對話原型呈現；後端 LLM 即時推論標記為 P11 階段 |

### C. 教師端功能 (Teacher)

| 頁面/功能模組 | 路由 / Hash | 狀態標記 | 串接與實作現況評估 |
|---|---|:---:|---|
| **教育者資格申請頁** | `#/teacher` (未審核狀態) | **PASS** | 學校機構、專長及事由提交表單，審核中狀態追蹤 |
| **教師教學管理中心** | `#/teacher` (已認證狀態) | **PASS** | 授課班級清單、學員人數統計、班級邀請碼管理 |
| **建立新班級** | `#/teacher` (建立班級表單) | **PASS** | 生成唯一 8 碼不混淆邀請碼（排除 0/O/1/I/L） |
| **班級作業指派** | `#/teacher` (作業與檢定指派) | **PASS** | 支援學科模考或術科題組、XOR 互斥防護、截止時限與及格門檻 |
| **學員作業繳交名冊彈窗** | `SubmissionsModal` | **PASS** | 全員繳交狀態、得分、及格判定、交卷時間即時穿透 |
| **學員進度穿透與成績分析** | `#/teacher` (學生成績與分析) | **PASS** | 班級成員列表、個別學員歷程與成績雷達圖檢視 |

### D. 管理員端與運維功能 (Admin & Ops)

| 頁面/功能模組 | 路由 / Hash | 狀態標記 | 串接與實作現況評估 |
|---|---|:---:|---|
| **管理員總覽控制台** | `#/admin` | **PASS** | 系統使用者統計、角色佔比、題庫題目數量度量 |
| **教育者資格審核中心** | `#/admin` (教師審核分頁) | **PASS** | 待審核清單、證件審查、核准（自動提權 TEACHER）與駁回 |
| **系統審計日誌檢視** | `#/admin` (審計日誌分頁) | **PASS** | 機敏資訊 100% 去敏、IP 與 UserAgent 結構化存證 |
| **L5 系統運維診斷儀表板** | `#/ops` | **PASS** | 資料庫延遲、連線池指標、健康檢查端點視覺化監控 |

### E. 趣味程式遊戲中心 (Game Center)

| 頁面/功能模組 | 路由 / Hash | 狀態標記 | 串接與實作現況評估 |
|---|---|:---:|---|
| **遊戲大廳中心** | `#/games` | **PASS** | 5 大程式互動遊戲入口導引 |
| **Code Puzzle (語法拼圖)** | `#/games/code-puzzle` | **PASS** | 拖曳拼圖邏輯、前端互動回饋正常 |
| **CSS Designer (樣式調色盤)** | `#/games/css-designer` | **PASS** | CSS 屬性可視化挑戰正常 |
| **Bug Hunter (除錯獵人)** | `#/games/bug-hunter` | **PASS** | 代碼除錯題目與積分機制正常 |
| **Quiz Rush (急速答題)** | `#/games/quiz-rush` | **PASS** | 限時刷題機制正常 |
| **Web Builder (網頁搭建大師)**| `#/games/web-builder` | **PASS** | 組件堆疊與網頁建構體驗正常 |

---

## 五、第四優先：10 視口 Chrome CDP 真機 RWD 實測結果

使用 Headless Chrome 158 搭配 Chrome DevTools Protocol（CDP），實機於前端生產發行包（`frontend/dist`）與本機 Express API 服務進行 10 種標準解析度全面檢測。

### 1. 檢驗標準
- **頁面水平溢出標準：** `max(0, scrollWidth - clientWidth) <= 2px`（評定為 `0px`）
- **彈窗容器水平溢出標準：** `max(0, modal.scrollWidth - modal.clientWidth) === 0px`
- **受測頁面：** 首頁、註冊彈窗（Register Modal）、登入彈窗（Login Modal）、學生中心（Student Dashboard）、教師中心（Teacher Dashboard）。

### 2. 10 視口實測數據清冊 (10/10 PASS)

| 序號 | 視口寬高規格 | 代表設備類型 | 首頁溢出 | 註冊彈窗溢出 | 學生頁溢出 | 教師頁溢出 | 判定 |
|:---:|:---:|---|:---:|:---:|:---:|:---:|:---:|
| 1 | **320x640** | Mobile XS (iPhone SE 1st Gen) | **0px** | **0px** | **0px** | **0px** | **PASS** |
| 2 | **360x640** | Android Small | **0px** | **0px** | **0px** | **0px** | **PASS** |
| 3 | **375x667** | iPhone SE 2nd/3rd Gen | **0px** | **0px** | **0px** | **0px** | **PASS** |
| 4 | **390x844** | iPhone 12/13/14 | **0px** | **0px** | **0px** | **0px** | **PASS** |
| 5 | **430x932** | iPhone 14/15 Pro Max | **0px** | **0px** | **0px** | **0px** | **PASS** |
| 6 | **768x1024** | iPad Portrait | **0px** | **0px** | **0px** | **0px** | **PASS** |
| 7 | **1024x768** | iPad Landscape | **0px** | **0px** | **0px** | **0px** | **PASS** |
| 8 | **1280x800** | Laptop WXGA | **0px** | **0px** | **0px** | **0px** | **PASS** |
| 9 | **1440x900** | Desktop HD | **0px** | **0px** | **0px** | **0px** | **PASS** |
| 10 | **1920x1080** | Desktop Full HD | **0px** | **0px** | **0px** | **0px** | **PASS** |

> [!NOTE]
> **RWD 實測結論：** 10/10 視口全數達成 `0px` 溢出。彈窗容器針對窄螢幕（320px/360px）採用彈性填滿與滾動適應設計，身分切換按鈕自適應為上下堆疊，完全無遮擋或文字重疊。

---

## 六、第五優先：自動化測試與正式建置度量

1. **後端離線測試套件（Vitest Offline Suite）：**
   - 執行指令：`npm --prefix backend run test:offline`
   - 涵蓋範圍：35 個測試套件、467 個測試案例。
   - 執行時間：3.88s。
   - 測試結果：**35 passed (35), 467 passed (467), 0 failed**。
2. **前端生產建置（TypeScript & Vite）：**
   - 執行指令：`npm --prefix frontend run build` (`tsc && vite build`)
   - 模組轉換：1,680 個模組。
   - 建置時間：2.48s。
   - 建置結果：**0 TypeScript 錯誤，生產包產出正常**。
3. **代碼格式查核與遠端同步證明：**
   - 執行指令：`git diff --check`
   - 查核結果：**0 格式違規、無多餘空白、無未解決衝突**。
   - **Git Commit SHA：** `e9778e9`
   - **遠端分支：** `origin/develop`
   - **雙向同步驗證證明：**
     - `git rev-parse HEAD`: `e9778e9e58b4341ef4f797b56ace9057b4d730fc`
     - `git rev-parse origin/develop`: `e9778e9e58b4341ef4f797b56ace9057b4d730fc`
     - 狀態：**100% 同步一致（0 ahead, 0 behind，工作區完全乾淨）**。

---

## 七、第六優先：正式環境上線準備查核 (Production Readiness Assessment)

| 查核項目 | 正式環境規範要求 | 本地沙盒/開發庫狀態 | 正式環境 (Render / Supabase) 狀態 | 差異與防護對策 |
|---|---|:---:|:---:|---|
| **API Base URL** | 指向 Render 後端網域 | `http://localhost:4001/api` | 未設定或指向未部署之網址 | 生產環境必須透過 `VITE_API_URL` 注入正式後端網址 |
| **資料庫連線** | 具備 SSL/TLS 之 PostgreSQL | 127.0.0.1:5432 (正常) | **受 AUTH-03 嚴格管制 (BLOCKED)** | 嚴禁自行連線或修改 Supabase Production |
| **Cookie 策略** | `Secure: true`, `SameSite: None` (跨域) | `Secure: false`, `SameSite: Lax` | 需跨網域傳輸 Cookie | 生產環境需啟用 HTTPS 與 SameSite: None |
| **CORS 白名單** | 僅允許 Render 前端正式網域 | `http://localhost:3000` | 需加入 `https://code-to-know-web.onrender.com` | 已於環境變數支援動態配置 |
| **CSRF 機制** | 雙重提交 Cookie (Double Submit) | 100% 驗證通過 | 需與 Cookie 跨網域設定連動 | 架構一致，具備自動刷新快取機制 |
| **資料庫遷移** | 所有 37 資料表與索引就緒 | 100% 同步就緒 | 待正式部署窗口授權時執行 migrate | 本機沙盒已提供完全冪等腳本 |

---

## 八、第七優先：證據檔案清單

所有截圖與 JSON 數據證據檔均已保存於專案目錄及 Artifacts 目錄：

1. **RWD 實測數據 JSON：**
   - [rwd_readiness_audit_results.json](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/readiness-audit/rwd_readiness_audit_results.json)
2. **10 視口實測截圖清冊 (50 張，存放於 docs/quality/rwd-evidence/readiness-audit/)：**
   - 首頁視圖 (10 張)：`readiness_rwd_<width>px_home.png`
   - 註冊彈窗視圖 (10 張)：`readiness_rwd_<width>px_auth_register_modal.png`
   - 登入彈窗視圖 (10 張)：`readiness_rwd_<width>px_auth_login_modal.png`
   - 學生儀表板視圖 (10 張)：`readiness_rwd_<width>px_student_dashboard.png`
   - 教師儀表板視圖 (10 張)：`readiness_rwd_<width>px_teacher_dashboard.png`
3. **驗證腳本：**
   - [test_register_lifecycle.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/scripts/test_register_lifecycle.ts)
   - [test_educator_lifecycle.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/scripts/test_educator_lifecycle.ts)
   - [test_security_suite.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/scripts/test_security_suite.ts)
   - [rwd_readiness_runner.mjs](file:///c:/Users/user/Documents/CODE-TO-KNOW/scratch/rwd_readiness_runner.mjs)

---

## 九、最終綜合驗收判定

依任務書三維評估準則，判定如下：

1. **功能可用性 (FUNCTIONAL VERDICT)：** **FUNCTIONAL PASS**  
   學習者註冊、教育者註冊、教師資格審核晉升、登入 Session 維持、學科刷題、全真模考、術科評測與班級作業等全站核心流程已 100% 垂直打通。
2. **技術與安全性 (TECHNICAL VERDICT)：** **TECHNICAL PASS**  
   後端 35 套件 467 項測試全綠、前端 TypeScript 0 錯誤、10 視口 Chrome CDP 真機 0px 溢出、11 項資安防禦全數通過。
3. **正式環境整備度 (PRODUCTION READINESS)：** **BLOCKED (CLOUD DB ACCESS RESTRICTED)**  
   因遵循最高資安原則（AUTH-03 管制），未擅自連線或變更 Supabase Production 正式庫；待取得正式雲端庫存取授權後，方能進行 Render 正式網站之最終上線驗收。
