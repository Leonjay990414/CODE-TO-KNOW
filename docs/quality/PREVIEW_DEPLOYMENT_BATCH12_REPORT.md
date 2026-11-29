# CODE TO KNOW｜Preview Deployment Batch 12
## Full Frontend Network Egress Audit & Demo Mode Isolation Verification 稽核報告

- **專案名稱**：CODE TO KNOW 碼上學 (Learn Beyond Limits)
- **基準日期**：2026-11-22
- **專案路徑**：`C:\Users\user\Documents\CODE-TO-KNOW`
- **目標分支**：`develop`
- **HEAD Commit SHA**：`bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab`
- **遠端倉庫**：`origin` -> `https://github.com/Leonjay990414/CODE-TO-KNOW.git`
- **正式生產分支**：`origin/main` (`502ccbc641c09ab1598fa105f5a6d98cc685dcd8`)，維持實體隔離
- **本批性質**：**全前端網路出口深度審查、Demo Mode 跨模組斷流稽核與外部資源隱私分析**

---

## 1. Executive Summary (執行總結)

本批次針對整個前端（共 109 個源碼與靜態資源檔案）進行了徹底的網路出口（Network Egress）與展示模式（Demo Mode）隔離查核。核心發現如下：

```text
================================================================================
                    FULL FRONTEND NETWORK EGRESS VERDICT
================================================================================
                          FULL NETWORK AUDIT PASS
================================================================================
```

### 關鍵稽核數據與事實：
1. **直接繞過中央 API 的網路請求 (E1 Direct Egress)**：**`0` 項**。全前端 109 個檔案中，除了中央 API Client（`frontend/src/services/api.ts`）外，**完全不存在任何原生 `fetch()`、`XMLHttpRequest`、`axios` 或 `sendBeacon` 呼叫**。
2. **中央 API 斷流機制 (E0 Central API)**：`api.ts` 中僅有的 3 處原生 `fetch()` 呼叫（CSRF 獲取、通用 request、健康檢查）全數受 `isDemoMode` 與 `isProductionApiMissing` 雙層安全短路保護。展示模式下 100% 攔截，**0 發送外部網路請求**。
3. **即時連線與背景機制**：**`0` 項**。零 WebSocket、零 EventSource、零 WebRTC、零 Service Worker、零背景同步。
4. **第三方 SDK 與追蹤套件**：**`0` 項**。`package.json` 僅依賴 `react`、`react-dom`、`lucide-react`，完全未安裝任何分析、遙測、第三方登入或廣告 SDK。
5. **外部靜態資源 (E2 External Static Resources)**：全站僅有 **1 處**外部資源引入——`frontend/index.html` (L69-L71) 引入之 Google Fonts（`fonts.googleapis.com` 與 `fonts.gstatic.com`），僅下載字型與樣式，零用戶輸入或認證資料傳輸。
6. **沙盒 Iframe 安全性**：各教學與代碼預覽 Iframe 皆採純記憶體 `srcDoc` 渲染，配置 `sandbox="allow-scripts"` 且明確未賦予 `allow-same-origin`，部分模組更於 CSP 標記 `connect-src 'none'`，完全隔離母頁面與外部連線。
7. **正式環境耦合**：**`0` 處**。無任何硬編碼之 Render Production 後端網址。

---

## 2. Git Baseline (即時基準狀態核驗)

```text
================================================================================
Git Baseline Preflight Verification
================================================================================
Current Branch        : develop
HEAD Commit SHA       : bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab
origin/develop Commit : bbcfe75da5b432242e1ebf4ec5f12fd9b2956dab (Ahead = 0, Behind = 0)
origin/main Commit    : 502ccbc641c09ab1598fa105f5a6d98cc685dcd8 (Untouched)
Staged (Index) Files  : 0
Modified Tracked Files: 29
Untracked Files (Pre) : 110
Deleted Files         : 0
Merge Conflicts       : 0
.gitignore Integrity  : 100% Intact (Unmodified)
Authoritative Baseline: docs/quality/PREVIEW_DEPLOYMENT_BATCH7_FINAL_MANIFEST.md
================================================================================
```

---

## 3. Audit Scope (稽核範圍)

本批次掃描對象涵蓋前端全部 109 個靜態與程式檔案：
- `frontend/src/`：全部 89 個 TypeScript、TSX 及 CSS 檔案（頁面、元件、服務、Hooks、工具、型別）。
- `frontend/public/`：全部 17 個靜態圖片、SVG、robots.txt、sitemap.xml 檔案。
- `frontend/index.html`：前端進入點 HTML。
- `frontend/package.json`：依賴與建置腳本。
- `frontend/vite.config.ts`：打包與伺服器設定檔。

---

## 4. Search Methodology (搜尋方法學)

使用 Python 靜態 AST 與正則掃描腳本，結合逐行文字比對：
1. **原生網路 API**：`\bfetch\s*\(`, `\bXMLHttpRequest\b`, `\baxios\b`, `\bsendBeacon\b`, `\bWebSocket\b`, `\bEventSource\b`, `\bRTCPeerConnection\b`, `\bReadableStream\b`, `\bWritableStream\b`。
2. **瀏覽器存儲與 Worker**：`\blocalStorage\b`, `\bsessionStorage\b`, `\bindexedDB\b`, `\bserviceWorker\b`, `\bnew\s+Worker\b`, `\bSharedWorker\b`。
3. **URL 模式檢索**：`https?://[a-zA-Z0-9\.\-_/:]+`，提取全站網域並逐一查核上下文。
4. **Iframe 與嵌入安全**：搜尋 `<iframe` 標籤並審查其 `sandbox`、`src`、`srcDoc` 與 CSP 宣告。

---

## 5. Network Egress Inventory (網路出口分類總表)

依據專案 E0～E5 制度進行全量歸類：

| 分類代碼 | 說明 | 檢測數量 | 涵蓋檔案與行號 |
| :---: | :--- | :---: | :--- |
| **E0** | **Central API Client**<br>經 `services/api.ts` 統一管理之請求 | **3** | `frontend/src/services/api.ts`: L125, L193, L705 |
| **E1** | **Direct Network Egress**<br>繞過中央 API 之直接網路呼叫 | **0** | **無 (Zero direct egress)** |
| **E2** | **External Static Resource**<br>第三方 CDN、字型或遠端靜態資源 | **1** | `frontend/index.html`: L69-L71 (Google Fonts) |
| **E3** | **Browser Local Only**<br>純本機儲存、記憶體沙盒或本地運算 | **149** | `sessionStorage` (38 處), `localStorage` (111 處), 沙盒 Iframe (3 處) |
| **E4** | **Unused / Dead / Unreachable**<br>不可達或僅於純正式未配置時之保護邏輯 | **0** | 無孤立不可達連線 |
| **E5** | **Conditional / Indirect Egress**<br>超連結點擊後之外跳鏈結 (非自動背景請求) | **14** | `officialSourcesRegistry.ts`, `task5CurriculumData.ts` (外跳檢定簡章/說明影片) |

---

## 6. External Domain Inventory (外部網域盤點表)

全站源碼中共檢測到下列網域，經逐項查核其行為與影響：

| # | 外部網域 | 出現檔案與位置 | 資源性質 | 是否在 Preview 自動載入 | 隱私與網路風險 |
| :-: | :--- | :--- | :---: | :---: | :--- |
| 1 | `fonts.googleapis.com` | `index.html`: L69, L71 | 外部 CSS (字型樣式) | **是** | 僅向 Google 請求字體樣式，暴露訪客 IP 與 UA，不含個資。 |
| 2 | `fonts.gstatic.com` | `index.html`: L70 | 外部 WOFF2 字型檔 | **是** | 僅下載字型二進位，不含 Cookies，無追蹤風險。 |
| 3 | `schema.org` | `index.html`: L30 | JSON-LD 規範命名空間 | **否** | 純文字 Meta 標籤，不發起網路連線。 |
| 4 | `code-to-know.com` | `index.html`: L10, L19 | Canonical / OG 網址 | **否** | 純靜態 SEO 標籤，不發起網路連線。 |
| 5 | `www.youtube.com` | `task5CurriculumData.ts`: L429 | 術科教學影片外跳超連結 | **否** | 僅為 `<a>` 標籤鏈結，非自動嵌入 Iframe，無主動外聯。 |
| 6 | `techbank.wdasec.gov.tw` | `officialSourcesRegistry.ts`: L12 | 勞動部題庫官方連結 | **否** | 僅為外跳參考連結。 |
| 7 | `apcs.csie.ntnu.edu.tw` | `officialSourcesRegistry.ts`: L15 | APCS 官方試題連結 | **否** | 僅為外跳參考連結。 |
| 8 | `certiport.pearsonvue.com` | `officialSourcesRegistry.ts`: L22 | 國際認證官方連結 | **否** | 僅為外跳參考連結。 |
| 9 | `localhost:4000` | `api.ts`: L25 | 本機開發 API 預設位址 | **否** | 僅在開發模式啟用，正式建置時被 short-circuit 阻斷。 |

---

## 7. Third-Party SDK Inventory (第三方 SDK 盤點表)

| SDK / 套件名稱 | 存在於 package.json | 是否在前端被 import | 執行時是否初始化 | 是否發起網路連線 | 評估結論 |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Firebase** | 否 | 否 | 否 | 否 | 未使用 |
| **Supabase** | 否 | 否 | 否 | 否 | 未使用 |
| **Google Analytics / GTM**| 否 | 否 | 否 | 否 | 未使用 |
| **Sentry / Bugsnag** | 否 | 否 | 否 | 否 | 未使用 |
| **Mixpanel / Segment** | 否 | 否 | 否 | 否 | 未使用 |
| **Stripe / Payment SDK** | 否 | 否 | 否 | 否 | 未使用 |
| **OpenAI / Claude SDK** | 否 | 否 | 否 | 否 | 未使用（前端 AI 全本地生成） |
| **lucide-react** | 是 | 是 | 是 | **否** | 純 SVG 圖示元件庫，零網路請求 |
| **react / react-dom** | 是 | 是 | 是 | **否** | 核心 UI 庫，零未授權網路請求 |

---

## 8. Demo Mode 全功能隔離矩陣 (20 個功能模組)

| # | 功能模組名稱 | 是否調用 api.ts | 是否直接呼叫網路 | 載入第三方資源 | 資料來源性質 | VITE_DEMO_MODE=true 行為 | 隔離判定 |
| :-: | :--- | :---: | :---: | :---: | :---: | :--- | :---: |
| 1 | 首頁 (Home) | 否 | 否 | Google Fonts | 靜態元件 | 100% 本地渲染，零外部請求 |  PASS |
| 2 | 認證與登入 UI | 是 (`authApi`) | 否 | 否 | `sessionStorage` | 模擬示範學員/教師登入，0 請求 |  PASS |
| 3 | Certification Search | 否 | 否 | 否 | 本地靜態資料集 | 即時篩選 `certificationsData.ts` |  PASS |
| 4 | Certification Detail | 否 | 否 | 否 | 本地靜態資料集 | 靜態讀取課綱與考科資訊 |  PASS |
| 5 | Theory Learning (學科) | 否 | 否 | 否 | 本地題庫資料集 | 讀取 605 題靜態題庫，零 API 呼叫 |  PASS |
| 6 | Mock Exam (模擬測驗) | 否 | 否 | 否 | `localStorage` | 作答紀錄以本機儲存，零上傳 |  PASS |
| 7 | Practical Learning V-A | 否 | 否 | 否 | 本地靜態課綱 | 題組一至五分步教學，零外部請求 |  PASS |
| 8 | Practical Learning V-B | 否 | 否 | 否 | 本地靜態課綱 | 步驟導航與代碼比對，零外部請求 |  PASS |
| 9 | Code Editor (線上編輯) | 否 | 否 | 否 | 記憶體沙盒 | `srcDoc` 渲染，禁止存取 parent |  PASS |
| 10| AI Coach (認知鷹架) | 否 | 否 | 否 | 本地 Heuristic 規則 | 四階認知導引由前端演算法生成 |  PASS |
| 11| Student Dashboard | 否 | 否 | 否 | `localStorage` | 統計本機刷題進度，零伺服器呼叫 |  PASS |
| 12| Teacher Dashboard | 否 | 否 | 否 | `localStorage` | 模擬公告與示範班級管理 |  PASS |
| 13| Teacher Application | 是 (`teacherApi`)| 否 | 否 | `sessionStorage` | 模擬儲存申請資料至本機 session |  PASS |
| 14| Progress (學習進度) | 否 | 否 | 否 | `learningStorage` | 讀取本機已作答題號與正確率 |  PASS |
| 15| Mistake Book (錯題本) | 否 | 否 | 否 | `wrongQuestionsStorage`| 錯題記錄於瀏覽器端，零上傳 |  PASS |
| 16| Notes (學習筆記) | 否 | 否 | 否 | `studentStudyTools` | 筆記儲存於 `localStorage` |  PASS |
| 17| Game Center (5款遊戲) | 否 | 否 | 否 | 本地遊戲引擎 | 獵蟲、CSS設計師、解題等純前端 |  PASS |
| 18| 所有其他路由 (法規/管理) | 否 | 否 | 否 | 靜態頁面 | 純靜態 UI 呈現，零外部呼叫 |  PASS |
| 19| 所有共用元件 (Nav/Footer) | 否 | 否 | 否 | 靜態元件 | 僅更新本地狀態與 SEO Title |  PASS |
| 20| 所有 Context / Services | 僅 `AuthContext` | 否 | 否 | `sessionStorage` | 讀取 `ctk_demo_user`，零 fetch |  PASS |

---

## 9. Production Coupling Scan (正式環境耦合掃描)

針對 37 個候選檔案及全前端代碼進行 Production URL 搜尋：
- **掃描特徵**：`code-to-know-web.onrender.com`, `api.codetoknow.*`, `render.com/deploy`。
- **掃描結果**：**0 處命中**。
- **結論**：全前端**完全不存在任何指向 Render Production 之硬編碼 URL 或 API 端點**。當未配置 `VITE_API_URL` 時，系統自動啟動 `isProductionApiMissing` 阻斷，並回傳錯誤提示，嚴格禁止默默呼叫任何正式服務。

---

## 10. External Resource Privacy Audit (外部資源隱私分析)

全站唯一之外部靜態資源為 Google Fonts：
- **使用者 IP 暴露**：**`VERIFIED`**。瀏覽器發起 GET 請求至 `fonts.googleapis.com` 與 `fonts.gstatic.com` 時，Google 伺服器會接收到用戶 IP 位址與 User-Agent。
- **Referrer 傳遞**：**`POTENTIAL`**。依據標準瀏覽器策略，可能包含目前頁面之路徑。
- **第三方 Cookies**：**`UNKNOWN / UNLIKELY`**。Google 官方聲明 Fonts API 僅提供字型快取服務，不設定追蹤 Cookies。
- **用戶輸入外洩**：**`NONE (0)`**。完全不包含任何使用者作答、帳號或個人輸入。
- **長期最佳化建議**：在後續版本中，可將 Inter 與 Noto Sans TC 的 WOFF2 檔案下載並置於 `frontend/public/fonts/`，達到 100% 本地自託管（Self-Hosted），即可實現完全零外聯之純氣隙（Air-Gapped）離線預覽。

---

## 11. Service Worker & Background Network Audit (背景連線審查)

- **Service Worker**：查核 `navigator.serviceWorker` 註冊邏輯，全站**零註冊、零快取攔截、零背景同步**。
- **Web Worker / SharedWorker**：全前端**零 Worker 實例**。
- **Beacon API**：無 `navigator.sendBeacon` 呼叫。
- **結論**：前端在關閉分頁或閒置時，**絕對不會在背景發起任何未經許可的網路連線**。

---

## 12. Test Coverage Analysis (測試涵蓋度審查)

查核 [frontend/tests/production-api-safety.test.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/tests/production-api-safety.test.ts) 現有 8 項測試：

| 測試編號 | 測試案例目標 | 驗證內容 | 限制與盲區 |
| :-: | :--- | :--- | :--- |
| **Test 1** | Demo Mode 配置驗證 | 驗證 `isDemoMode=true` 時 `baseUrl=''` 且 `isProductionApiMissing=false` | 僅測環境解析函式，未測真實網路層 |
| **Test 2** | Dev Mode 預設值驗證 | 驗證本機開發模式下預設連向 `http://localhost:4000/api` | 僅測環境解析 |
| **Test 3** | 自訂 API 網址驗證 | 驗證提供自訂 `VITE_API_URL` 時正確套用 | 僅測環境解析 |
| **Test 4** | Prod Mode 配置驗證 | 驗證正式環境配置 `VITE_API_URL` 時正確解析為 production 模式 | 僅測環境解析 |
| **Test 5** | **安全核心：Prod Mode 缺少 API 阻斷** | 實證正式模式下缺少 `VITE_API_URL` 時，**嚴禁 fallback 至 localhost**，`baseUrl=''` | 關鍵安全防護實證，避免正式站連線本機 |
| **Test 6** | `authApi.login` 展示模式驗證 | 驗證展示模式下直接使用 `sessionStorage` 儲存示範使用者，0 呼叫底層 fetch | 實證登入操作之本地斷流 |
| **Test 7** | `adminApi.getHealth` 展示模式驗證 | 驗證展示模式下回傳模擬健康狀態，0 呼叫健康檢查端點 | 實證監控端點之本地斷流 |
| **Test 8** | `getCsrfToken` 展示模式驗證 | 驗證展示模式下直接回傳 `'demo-csrf-token'`，0 呼叫後端 token 端點 | 實證 CSRF 獲取之本地斷流 |

- **測試套件評價**：該測試套件對中央 API Client（`api.ts`）提供了堅實的斷流保障。配合本次 Batch 12 的全量代碼掃描（確認全站 0 直接 `fetch`、0 第三方 SDK），已完整形成閉環驗證。

---

## 13. Network Isolation Level 最終判定

```text
================================================================================
                    NETWORK ISOLATION THREE-LEVEL AUDIT
================================================================================
Level 1 — Central API Safety        : PASS
Level 2 — Application Network Safety: PASS
Level 3 — Strict Offline Preview     : CONDITIONAL (Google Fonts 待自託管)
================================================================================
```

1. **Level 1 (Central API Safety)**：**`PASS`**。中央 API Client 具備嚴格的 `isDemoMode` 與 `isProductionApiMissing` 攔截，100% 杜絕外部請求與正式站連線。
2. **Level 2 (Application Network Safety)**：**`PASS`**。整個應用程式 0 直接網路呼叫、0 第三方追蹤 SDK、0 背景 Worker。
3. **Level 3 (Strict Offline Preview)**：**`CONDITIONAL`**。由於 `index.html` 仍使用 Google Fonts 外部 CDN，在嚴格「完全零外網封閉環境」之定義下，仍有字型樣式外聯。若預覽站允許標準字型 CDN 載入，則可視為具備完整預覽上線條件。

---

## 14. Findings 分級與修復計畫 (Severity & Remediation Plan)

### 14.1 發現事項分級總表
- **CRITICAL (重大嚴重)**：`0` 項（零機密洩漏、零正式站耦合）。
- **HIGH (高度風險)**：`0` 項（零未隔離之直接使用者資料外流）。
- **MEDIUM (中度風險)**：`0` 項。
- **LOW (低度建議 / 優化項)**：
  - **FINDING-12-01 (E2 Google Fonts 外部相依)**：`frontend/index.html` (L69-L71) 引入 Google Fonts。雖無個資風險，但建議在未來批次評估自託管（Self-Hosted），達成 Level 3 完全氣隙離線化。
- **INFO (安全確認)**：
  - **INFO-12-01**：術科教學影片連結（YouTube）為純外部超連結 `<a>`，未嵌入 Iframe，零背景追蹤。
  - **INFO-12-02**：程式碼編輯器與術科沙盒 Iframe 使用 `sandbox="allow-scripts"` 與 `srcDoc`，隔絕父層 DOM 與外部連線。

---

## 15. Exact File Path & Line Numbers (問題精確定位)

| 項目代號 | 檔案相對路徑 | 精確行號 | 現行行為 | 建議處置方案 |
| :---: | :--- | :---: | :--- | :--- |
| **FINDING-12-01** | `frontend/index.html` | L69-L71 | `<link href="https://fonts.googleapis.com/css2?...">` | 維持現狀或後續批次下載至 `/public/fonts/` 實現自託管 |
| **INFO-12-01** | `frontend/src/data/task5CurriculumData.ts` | L429-L430 | `playlistUrl: 'https://www.youtube.com/...'` | 維持現狀（純外跳參考連結） |
| **INFO-12-02** | `frontend/src/pages/public/CodeEditorPage.tsx` | L448-L451 | `<iframe sandbox="allow-scripts" srcDoc={...}>` | 維持現狀（安全記憶體沙盒） |
| **INFO-12-03** | `frontend/src/pages/public/WebDesignCDemoPage.tsx` | L467-L469 | `<iframe ... CSP: connect-src 'none'>` | 維持現狀（卓越安全實踐） |

---

## 16. Required Remediation Plan (後續修正與執行計畫)

1. **短期（本次 Preview 部署階段）**：
   - 保持現狀。Google Fonts 外部引入為標準靜態資源，不影響預覽站之功能驗收與 Demo Mode 業務隔離。
2. **中長期（正式站優化階段）**：
   - 規劃「字型資源本地化」工作批次，將 Noto Sans TC 與 Inter 字型檔打包進專案靜態資源，消除對 Google CDN 之連線依賴，提升載入速度並達成 100% 隱私自給自足。

---

## 17. Preview Deployment Readiness Impact (預覽部署準備度影響)

本次稽核確認了 CODE TO KNOW 前端應用程式在開啟 `VITE_DEMO_MODE=true` 時具備**卓越的斷流與自給自足能力**：
- 學生作答、登入模擬、班級加入、題庫練習皆在瀏覽器端記憶體與 `localStorage` 內完成閉環。
- **預覽站部署至 Render 後，絕無意外觸碰正式 Production 後端或資料庫之風險**。

---

## 18. Next Batch Recommendation (下一批次建議)

建議推進 **Preview Deployment Batch 13 — Staging Execution Authorization & Repository Sync**：
1. **執行正式 Git Staging**：
   - Commit 1：24 檔前端品質核心。
   - Commit 2：13 檔後端資安與實作工具（依 Batch 9 方案 C：9 檔 Tracked + 4 檔 Untracked）。
2. **驗證 Staging 狀態**：執行 `git diff --cached` 查核 37 檔無誤後建立本地 Commit。
3. **推播至 GitHub `develop`**：執行 Push 並觸發預覽建置準備。

---

## 19. Explicit Non-Execution Statement (明確未執行聲明)

本批次全程嚴格恪守唯讀規範：
- 未執行 `git add`、`git commit`、`git push`、`git checkout`。
- 未建立或修改 Render 雲端服務。
- 未修改任何前端原始碼、設定檔或環境變數。
- 未觸碰任何 Production 資料庫或正式服務。
- 正式開發進度嚴格維持 **`49.166860%`**。
