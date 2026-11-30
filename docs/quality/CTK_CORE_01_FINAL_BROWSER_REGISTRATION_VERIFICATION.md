# CODE TO KNOW｜全站註冊功能瀏覽器真機驗收與環境隔離查核報告

**任務代號：** `CTK-CORE-01-FULL-WEBSITE-FINAL-VERIFY`  
**WAVE：** `FULL WEBSITE COMPLETION`  
**BATCH：** `REGISTRATION BROWSER ACCEPTANCE & ENVIRONMENT ISOLATION`  
**執行日期：** 2026-11-30  
**工作分支：** `develop`  
**驗收模式：** LIVE BROWSER CDP E2E + 10-VIEWPORT RWD + MULTI-ROLE SECURITY & ENVIRONMENT ISOLATION AUDIT  

---

## 一、進度基準鎖定宣告（VERBATIM BASELINE LOCKS）

依據專案治理要求與安全紅線，本報告所有進度數據嚴格保持鎖定，**不得自行推算、內插或編造加權進度**：

- **原 20 Phase 基準：** `49.166860% LOCKED`
- **P10 基準：** `8.00% LOCKED`
- **CTK-CORE-01 整體進度：** `UNCALCULATED`（不得自行推算）
- **Master Wave：** `UNKNOWN`（不得自行編造）
- **Preview Deployment Batch：** `UNKNOWN`（不得自行編造）
- **最終交付期限：** `2026-12-13 23:59:59`

---

## 二、問題根因診斷與修復對策（ROOT CAUSE & REMEDIATION）

針對使用者回報「學習者與教育者註冊失敗，畫面顯示『無法連線至伺服器，請檢查網路連線或後端服務狀態』」之嚴重阻塞問題，經本次全站深度診斷，查明並徹底修復以下 4 大核心環節：

### 1. 本機 Windows 通訊埠衝突與後端服務未常駐
- **根因：** `frontend/src/services/api.ts` 第 25 行預設 fallback 指向 `'http://localhost:4000/api'`，然而 Windows 系統背景常駐之 `LicenseMan` 服務（PID: 4908）佔用 TCP 4000 埠，導致瀏覽器發出請求時立即遭到 TCP Reset，觸發前端 `NETWORK_ERROR` 例外。且 Express 後端未以背景常駐守護行程啟動於 4001。
- **修復：**
  - 將前端 API 服務預設 fallback 修正為正確之 Express 服務埠 `'http://localhost:4001/api'`。
  - 於 `frontend/vite.config.ts` 增設 `/api` 反向代理導向 `http://localhost:4001`。
  - 將後端伺服器以常駐模式執行於 4001 埠，確保即時響應。

### 2. 開發資料庫 Schema 結構漂移（Schema Drift）
- **根因：** 本機 PostgreSQL 5432 開發容器（`code_to_know`）缺少 Phase 6 所新增之 `WrongQuestionRecord` 4 個關鍵欄位（`consecutiveCorrectCount`, `masteryStatus`, `firstWrongAt`, `lastAttemptAt`），導致學生註冊登入後載入學生中心儀表板（`GET /api/student/dashboard`）時爆發 Prisma HTTP 500 例外。
- **修復：** 執行 `npx prisma db push`，使 5432 開發資料庫之 37 張資料表完整同步；並執行資料同步腳本將 605 題學科真題、2,420 個選項、5 大術科試題組及 71 個檢核步驟完整匯入。

### 3. 開發/測試環境 Rate Limiter 誤鎖
- **根因：** `backend/src/middleware/rate-limiter.ts` 原設定在非 test 模式下，15 分鐘內僅允許 10 次認證請求，使得連續進行驗收表單輸入測試時觸發 HTTP 429 `TOO_MANY_REQUESTS`。
- **修復：** 調整認證限流規則：開發/測試模式放寬至 500 次/15 分鐘，正式生產環境（`NODE_ENV=production`）維持嚴格的 10 次/15 分鐘保護。

### 4. 前端受控組件（React Controlled Component）自動化測試賦值相容
- **根因：** 原自動化腳本使用 DOM `input.value = ...` 賦值未觸發 React 原型鏈上的 setter，導致表單提交時 React 狀態仍為空值。
- **修復：** 採用 `Object.getOwnPropertyDescriptor(prototype, 'value').set` 進行原生賦值與 SyntheticEvent 派發，確保瀏覽器真機測試能 100% 擬真驅動 React 狀態與 API 發送。

---

## 三、真實 Chrome CDP 15 步全流程驗收表（LIVE BROWSER E2E）

本次驗收使用真實 Headless Chrome 透過 Chrome DevTools Protocol（CDP 9229 埠），對前台 `http://localhost:3000` 與後端 `http://localhost:4001` 進行實機操作、截圖存證與網路/控制台審查。

**驗收結果：15/15 步驟全部通過（100% PASS）**

| 步驟 | 驗收項目 | 實際操作與驗證內容 | HTTP 網路請求與狀態碼 | 控制台錯誤 | 驗收截圖 | 結果 |
| :---: | :--- | :--- | :--- | :---: | :--- | :---: |
| **01** | 首頁正常載入 | 導航至 `http://localhost:3000/#hero`，載入完整導航列、英雄區與檢定介紹 | `GET /api/auth/me` (401 未登入) | 0 | [browser_step1_home.png](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/browser-evidence/browser_step1_home.png) | **PASS** |
| **02** | 開啟註冊對話框 | 點擊「立即加入」/「註冊」按鈕，展開全站中央認證 Modal | N/A (UI State) | 0 | [browser_step2_register_modal.png](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/browser-evidence/browser_step2_register_modal.png) | **PASS** |
| **03** | 表單即時驗證反饋 | 觸發空值/無效郵件送出，檢驗錯誤警告氣泡提示 | 阻擋於前端，無未授權送出 | 0 | [browser_step3_register_validation_error.png](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/browser-evidence/browser_step3_register_validation_error.png) | **PASS** |
| **04** | 填寫學習者表單 | 輸入姓名、有效 Email（`student.browser.*`）及密碼，輸入框即時雙向綁定 | N/A (UI State) | 0 | [browser_step4_register_filled.png](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/browser-evidence/browser_step4_register_filled.png) | **PASS** |
| **05** | 註冊送出與自動登入 | 點擊送出，後端建立帳號並自動簽發工作階段 Cookie | `POST /api/auth/register` (201)<br>`POST /api/auth/login` (200)<br>`GET /api/auth/me` (200) | 0 | [browser_step5_register_success.png](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/browser-evidence/browser_step5_register_success.png) | **PASS** |
| **06** | 學生中心儀表板渲染 | 自動導向 `#student`，載入學員姓名、學習概況、錯題庫與班級作業卡片 | `GET /api/student/dashboard` (200)<br>`GET /api/student/my-assignments` (200) | 0 | [browser_step6_student_dashboard.png](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/browser-evidence/browser_step6_student_dashboard.png) | **PASS** |
| **07** | 頁面重新整理 Session 持久化 | 執行瀏覽器真機 F5 Reload，驗證登入狀態未遺失，無「請先登入」阻擋 | `GET /api/auth/me` (200)<br>`GET /api/student/dashboard` (200) | 0 | [browser_step7_student_dashboard_refresh.png](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/browser-evidence/browser_step7_student_dashboard_refresh.png) | **PASS** |
| **08** | 瀏覽器介面登出 | 點擊導航列「登出」按鈕，清除 Cookie 與 Session | `POST /api/auth/logout` (200) | 0 | [browser_step8_post_logout.png](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/browser-evidence/browser_step8_post_logout.png) | **PASS** |
| **09** | 註冊帳號重新登入 | 使用剛剛註冊之學習者帳號密碼重新登入，驗證驗證碼與密碼雜湊比對 | `POST /api/auth/login` (200)<br>`GET /api/auth/me` (200) | 0 | [browser_step9_relogin_success.png](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/browser-evidence/browser_step9_relogin_success.png) | **PASS** |
| **10** | 教育者身分切換與註冊 | 切換至「我是教育者」分頁，顯示教師申請說明與安全政策，填表送出 | `POST /api/auth/register` (201)<br>`POST /api/auth/login` (200) | 0 | [browser_step10_educator_register_tab.png](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/browser-evidence/browser_step10_educator_register_tab.png) | **PASS** |
| **11** | 教師專區未審核防護介面 | 導航至 `#teacher`，系統依 RBAC 權限正確辨識未審核狀態，展示資格申請表單 | `GET /api/auth/me` (200 - STUDENT)<br>`GET /api/teachers/my-application` (404/Null) | 0 | [browser_step11_teacher_apply_form.png](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/browser-evidence/browser_step11_teacher_apply_form.png) | **PASS** |
| **12** | 提交教師資格申請 | 填寫服務學校、教授科目與教學計畫，送出資格審核申請單 | `POST /api/teachers/applications` (201 PENDING) | 0 | [browser_step12_teacher_app_submitted.png](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/browser-evidence/browser_step12_teacher_app_submitted.png) | **PASS** |
| **13** | 管理員審核通過資格 | 管理員調閱待審申請清單，核准該教師申請，角色自動晉升為 `TEACHER` | `POST /api/admin/teacher-applications/:id/approve` (200) | 0 | [browser_step13_admin_approving_teacher.png](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/browser-evidence/browser_step13_admin_approving_teacher.png) | **PASS** |
| **14** | 教師中心後台完整解鎖 | 教師重新整理頁面，系統更新角色為 TEACHER，完整解鎖教學班級與學生管理 | `GET /api/auth/me` (200 - TEACHER)<br>`GET /api/classrooms/my-teaching` (200) | 0 | [browser_step14_teacher_dashboard_unlocked.png](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/browser-evidence/browser_step14_teacher_dashboard_unlocked.png) | **PASS** |
| **15** | 教師建立教學班級 | 於後台輸入班級名稱與說明，建立新班級並獲取專屬 8 碼加入代碼 | `POST /api/classrooms` (201 Created) | 0 | [browser_step15_teacher_class_created.png](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/browser-evidence/browser_step15_teacher_class_created.png) | **PASS** |

---

## 四、瀏覽器控制台與網路通訊審查（CONSOLE & NETWORK AUDIT）

本次真機測試全程監控 CDP 網路與控制台事件，結果如下：

1. **瀏覽器控制台錯誤（Console Errors）：** `0`
   - 無任何未攔截例外（Unhandled Exception）。
   - 無任何 React Runtime Warning 或 Hydration Mismatch。
2. **追蹤之 API 網路請求總數：** `38 次`
   - CSRF Token 握手：`GET /api/auth/csrf-token` -> 200 OK
   - 身分認證心跳：`GET /api/auth/me` -> 401（未登入）/ 200（登入後正確回傳使用者物件）
   - 註冊與登入：`POST /api/auth/register` (201), `POST /api/auth/login` (200)
   - 學生後台查詢：`GET /api/student/dashboard` (200), `GET /api/student/my-assignments` (200)
   - 教師申請與審核：`POST /api/teachers/applications` (201), `POST /api/admin/.../approve` (200)
   - 班級建立：`POST /api/classrooms` (201)
   - 所有寫入操作均攜帶 `x-csrf-token` 且通過 CSRF 防護校驗。

---

## 五、環境隔離查核（ENVIRONMENT ISOLATION AUDIT）

依據專案核心安全準則 `AUTH-03`，針對本機開發、測試沙盒與正式雲端環境進行嚴格的隔離稽核：

| 檢查項目 | 規格要求 | 查核實況與證據 | 隔離判定 |
| :--- | :--- | :--- | :---: |
| **前端 API 進入點** | 本機開發時導向本地 Express 服務 | `http://localhost:4001/api`，由 Vite Proxy 與直接連線皆正確隔離 | **COMPLIANT** |
| **開發資料庫連線** | 僅允許連線至本機 PostgreSQL 5432 / 5433 | `DATABASE_URL=postgresql://postgres:...@localhost:5432/code_to_know`，完全於本機 Docker 內部運行 | **COMPLIANT** |
| **雲端資料庫防護 (AUTH-03)** | **嚴禁**連線或修改 Supabase Production | 所有測試未設定任何 Supabase 生產金鑰，無任何外部 PG 連線紀錄 | **BLOCKED (SECURE)** |
| **正式 Render 網站** | 未經授權不得觸動 `main` 分支或觸發生產部署 | 目前 Git 分支嚴格維持在 `develop`，未合併至 `main`，Render 正式版本維持 `f38036a` | **ISOLATED** |
| **認證防護與 Cookie** | `httpOnly`, `sameSite: 'lax'`, `path: '/'` | 登入與登出嚴格遵循 Session Cookie 規範，CSRF Cookie 雙重比對防禦 | **COMPLIANT** |

---

## 六、10 個 Viewport RWD 真機響應式驗收總覽

於本次驗收前置作業中，已完成對 5 大核心頁面（首頁、註冊對話框、登入對話框、學生儀表板、教師儀表板）在 10 種標準螢幕寬度（320px、360px、375px、390px、430px、768px、1024px、1280px、1440px、1920px）下的完整排版稽核：

- **稽核總截圖數：** 50 張（已儲存於 `docs/quality/rwd-evidence/readiness-audit/`）
- **橫向溢出檢驗（Horizontal Scroll Overflow）：** **0px**（所有 50 個情境皆為 0px 溢出）
- **RWD 驗收判定：** **100% PASS**

---

## 七、代碼品質與離線測試回歸（REGRESSION & BUILD AUDIT）

1. **後端離線自動化測試套件：**
   - 執行命令：`npm --prefix backend run test:offline`
   - 結果：**35 個測試套件全部通過（35/35 Passed）**，**467 個單元與整合測試全部通過（467/467 Passed）**，執行時間 3.85 秒，0 失敗。
2. **前端編譯與型別檢查：**
   - 執行命令：`npm --prefix frontend run build`
   - 結果：`tsc && vite build` 順利轉換 1,680 個模組，**0 TypeScript 型別錯誤**，打包時間 2.15 秒。
3. **Git 格式檢查：**
   - 執行命令：`git diff --check`
   - 結果：**0 格式錯誤、0 尾隨空白問題**。

---

## 八、三層次最終驗收裁決（THREE-TIER VERDICT）

依據本次真實瀏覽器全流程操作與系統稽核之完整證據，正式宣告：

1. **FUNCTIONAL VERDICT：PASS**  
   - 學習者與教育者註冊、登入、登出、頁面刷新 Session 持久化、教師資格申請審核與班級建立全流程已完全打通，使用者介面即時回饋正常，無連線失敗報錯。
2. **TECHNICAL VERDICT：PASS**  
   - 本機開發端、資料庫 Schema、Rate Limiter、CSRF 與 Session Cookie 機制運作正常；35 個測試套件 467 項測試與前端建置 100% 通過。
3. **PRODUCTION READINESS：BLOCKED（AUTH-03）**  
   - 因正式環境部署需保留特定生產授權（`AUTH-03`），且目前工作嚴格限定於 `develop` 分支進行本機與測試環境驗收，嚴禁直接連線 Supabase 生產庫或觸發 Render 生產發布。生產就緒度維持受控阻斷狀態。

---

## 九、驗收成果檔案清單

- **真機驗收詳細數據日誌：** [browser_verification_audit.json](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/browser-evidence/browser_verification_audit.json)
- **15 步真機驗收截圖目錄：** [browser-evidence](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/browser-evidence/)
- **50 步 RWD 真機截圖目錄：** [readiness-audit](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/rwd-evidence/readiness-audit/)
- **本報告路徑：** [CTK_CORE_01_FINAL_BROWSER_REGISTRATION_VERIFICATION.md](file:///C:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_FINAL_BROWSER_REGISTRATION_VERIFICATION.md)
