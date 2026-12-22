# 知趣 ZHIQ｜第三輪瀏覽器實機驗收報告（Browser Acceptance Report）

**驗收時間**：2026-12-22 13:00Z  
**分支**：`deploy/zhiq-staging`  
**測試目標**：`http://localhost:3000`（Vite + `/api` proxy → `http://localhost:4001` + `zhiq_local` PostgreSQL）  
**瀏覽器引擎**：Google Chrome Headless (`playwright-core` 驅動 `C:\Program Files\Google\Chrome\Application\chrome.exe`)  
**截圖與原始 JSON 證據**：`artifacts/zhiq-acceptance/`

---

## 一、五種螢幕尺寸實機量測結果

| 視窗尺寸 | 狀態 | `scrollWidth / innerWidth` | 水平溢出 | 主容器寬度 (`.page-container`) | Logo 載入 (`naturalWidth × naturalHeight`) |
|---|---|---|---|---|---|
| `1440 × 900` | **PASS** | `1440 / 1440` | `false` | `1359 px`（94.4%） | 3/3 `1536 × 1024` (`complete: true`) |
| `1600 × 900` | **PASS** | `1600 / 1600` | `false` | `1510 px`（94.4%） | 3/3 `1536 × 1024` (`complete: true`) |
| `1920 × 1080` | **PASS** | `1920 / 1920` | `false` | `1812 px`（94.4%） | 3/3 `1536 × 1024` (`complete: true`) |
| `390 × 844` | **PASS** | `390 / 390` | `false` | `354 px` | 3/3 `1536 × 1024` (`complete: true`) |
| `360 × 800` | **PASS** | `360 / 360` | `false` | `324 px` | 3/3 `1536 × 1024` (`complete: true`) |

---

## 二、主題、動態與功能驗收明細

| 項目 | 狀態 | 實測證據 |
|---|---|---|
| **Logo 與品牌顯示** | **PASS** | `/brand/zhiq-logo.png` HTTP 200，Header、Hero、Footer、登入頁均正常渲染真實圖片（`naturalWidth = 1536`） |
| **寬版版面與 Bento Grid** | **PASS** | 桌面 `1440/1600/1920` 容器寬度分別為 `1359px` / `1510px` / `1812px`，無 `1200px` 窄版限制 |
| **作業系統深色偏好下維持淺色主題** | **PASS** | `prefers-color-scheme: dark` 為 `true` 時，`bodyBg` 仍為 `rgb(247, 249, 251)` (`#F7F9FB`)，`bodyColor` 為 `rgb(52, 70, 83)` (`#344653`) |
| **Header 捲動收合 (`#117`)** | **PASS** | `window.scrollTo(0, 300)` 後 `header.zhiq-header.is-scrolled` 啟用 (`true`) |
| **`Ctrl+K` 快速指令 (`#317`)** | **PASS** | 按下 `Control+k` 開啟快速指令視窗 (`true`)，按 `Escape` 關閉 (`true`) |
| **`prefers-reduced-motion: reduce`** | **PASS** | 模擬減少動態模式正常載入，無錯誤 |
| **未登入各路由存取** | **PASS** | `/features`、`/login`、`/register`、`/question-banks`、`/materials`、`/practice`、`/ai-assistant`、`/knowledge-map`、`/learning` 均無溢出、無破圖且顯示預期提示 |
| **登入後端到端瀏覽器流程** | **PASS** | 註冊 (`201`) → UI 登入導向 `/learning` → `/question-banks` 匯入教材、開啟 `#265` Lightbox 預覽、切換 `#208` `PRIVATE` 篩選 → `/knowledge-map` → `/ai-assistant` 桌面三欄與手機 `390×844` 分頁切換 |
| **Console / PageError / Failed Requests** | **PASS** | `consoleErrors: []`、`pageErrors: []`、`failedRequests: []`（全數為 `0`） |
| **教師／管理員／OAuth／Email／雲端 Staging** | **NEEDS USER ACTION / NOT TESTED** | 本輪未於瀏覽器測教師與管理員登入操作（已於 `zhiq-api.test.ts` 後端整合測試通過）；Google OAuth、SMTP 與 Render/Supabase 雲端部署缺外部憑證 |

---

## 三、本輪修復記錄

1. 新增 `GET /api/v1/auth/session`（於未登入時回傳 `200 { authenticated: false, profile: null }`），並更新 `frontend/src/app/providers.tsx` 呼叫 `/api/v1/auth/session`，徹底消除公開頁面初始載入時的瀏覽器 Console `401` 錯誤。
2. 於 `frontend/src/components/ui/Primitives.tsx` 為 `Button` 加上 `whiteSpace: 'nowrap'`，修正 `390×844` 手機版 Header 按鈕文字折行。
3. 於 `frontend/src/components/layout/Shell.tsx` 調整 Cookie 偏好橫幅為右下角精簡浮層（`maxWidth: 440`），避免遮擋桌面及手機主要內容區。

---

## 四、截圖清單 (`artifacts/zhiq-acceptance/`)

- `home-1440x900.png`
- `home-1600x900.png`
- `home-1920x1080.png`
- `home-390x844.png`
- `home-360x800.png`
- `home-dark-pref-1440x900.png`
- `login-1440x900.png`
- `features-1440x900.png`
- `learning-logged-in-1440x900.png`
- `question-banks-logged-in-1440x900.png`
- `knowledge-map-logged-in-1440x900.png`
- `ai-assistant-logged-in-1440x900.png`
- `ai-assistant-mobile-390x844.png`
- `browser-report.json`
