# 知趣 ZHIQ｜全新網站建置、資料庫重建與 Staging 部署驗收報告

**報告時間**：2026-12-22  
**專案目錄**：`C:\Users\user\Documents\CODE-TO-KNOW`  
**工作分支**：`deploy/zhiq-staging`（基準 HEAD：`632434b67870087bcf24aa2dfcfa6f24c231dad3`）  
**專案隔離確認**：未修改 `main`、`develop`，未觸碰舊版 `CODE TO KNOW` 資料庫（`code_to_know` / `jgtmtlrckujfkcyoheqy` / `ypibmyfxfhsyfdwxprpi`）、Render 舊服務、`DIGITAL ARCHIPELAGO` 或 `CKDP PickFlow`。

---

## 一、技術驗收總表

| 項目 | 狀態 | 實際驗證證據 |
| --- | --- | --- |
| **全新品牌與 Soft Light Liquid Glass UI** | **PASS** | `frontend/src/styles/tokens.css` & `global.css`（`#F7F9FB`、`#EFF5F8`、`#B9D8E8`、`#DCEAF3`、`#EAE6F7`、`#DFF1E8`、`#344653`、`#81919B`、`rgba(255,255,255,0.68)` + `backdrop-filter` fallback + `prefers-reduced-motion`） |
| **前端建置 (`tsc && vite build`)** | **PASS** | 0 錯誤，1592 modules 建置完成 |
| **前端測試 (`npm test`)** | **PASS** | `tests/zhiq-app.test.tsx` **2/2 PASS** |
| **獨立 ZHIQ 本機資料庫 (`zhiq-postgres-local`)** | **PASS** | Docker `postgres:16-alpine` 運行於 `127.0.0.1:5435/zhiq_local`，Prisma Migration `20261222121150_init_zhiq` 套用成功 |
| **後端建置 (`tsc`)** | **PASS** | 0 錯誤 |
| **後端整合與資安測試 (`npm test`)** | **PASS** | `tests/zhiq-api.test.ts` **6/6 PASS**（Health、註冊/Pending Educator、Login/HttpOnly+CSRF、教材匯入→`PENDING_REVIEW`→人工核准→跨帳號 403 IDOR、知識地圖、RBAC 教師核准與班級邀請碼、AI Provider 狀態） |
| **本機服務實測 (`localhost:3000` / `localhost:4001`)** | **PASS** | `/` (200)、`/api/health/live` (200)、`/api/health/ready` (200, `database.connected: true`)、`/api/v1/auth/recaptcha/status` (200)、`/api/v1/question-banks` (401)、`/api/v1/admin/dashboard` (401) |
| **Chrome 瀏覽器視覺 E2E 巡檢** | **BLOCKED** | 本機 Chrome DevTools MCP 缺乏 `DevToolsActivePort`（需使用者開啟 Chrome 並啟用 `chrome://inspect/#remote-debugging`） |
| **Render Staging / Supabase ZHIQ 雲端部署** | **NEEDS USER ACTION** | 本機無 `RENDER_API_KEY`、`SUPABASE_ACCESS_TOKEN`、`render` / `supabase` CLI；已備妥 `render.yaml` 與 `.env.example` |
| **Google OAuth / Gmail SMTP / reCAPTCHA v3 / OpenAI / Gemini** | **NEEDS USER ACTION** | 尚未填入雲端 Secret；系統誠實回報 `NEEDS_USER_ACTION`（Ollama 本機 `qwen3:1.7b` 為 `CONFIGURED` / `READY`） |

---

## 二、待使用者操作項目（NEEDS USER ACTION）

1. **獨立 ZHIQ Supabase Staging Project**：建立全新 Project（不可共用舊版 `jgtmtlrckujfkcyoheqy`），取得 `DATABASE_URL`、`SUPABASE_URL`、`SUPABASE_SECRET_KEY`，並執行 `npx prisma migrate deploy`。
2. **Render 獨立服務建立**：依 `render.yaml` 於 Render 建立 `zhiq-staging-api` 與 `zhiq-staging-web`（Branch：`deploy/zhiq-staging`），並填入環境變數。
3. **外部憑證設定**：補齊 `GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET`、`RECAPTCHA_SECRET_KEY`、`VITE_RECAPTCHA_SITE_KEY`、`EMAIL_PROVIDER=smtp` + SMTP 帳密，以及選用之 `OPENAI_API_KEY` / `GEMINI_API_KEY`。
4. **Git Commit / Push**：檢視本輪 ZHIQ 檔案後執行 Commit 並 Push 至 `deploy/zhiq-staging`。
