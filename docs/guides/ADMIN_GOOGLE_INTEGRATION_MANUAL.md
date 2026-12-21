# 管理員設定與 Google 聯動手冊（智慧題庫平台）

> [!IMPORTANT]
> 本文件不包含任何真實金鑰、密碼、OAuth Secret 或 Token。所有秘密憑證僅能透過後端環境變數或未來的 Secret Manager 注入，嚴禁寫入前端程式碼或提交至 Git。

---

## 一、環境與授權狀態檢查

系統提供受 RBAC 保護的管理員狀態檢查端點（僅限 `ADMIN` 與 `SYSTEM_OPERATOR`）：

- `GET /api/integrations/google/status`
- `GET /api/admin/cloud-status`

**判斷是否真正連線成功的方式：**
- `NEEDS_USER_ACTION`：尚未設定必要環境變數或尚未完成帳號授權。
- `CONFIGURED_NOT_VERIFIED`：後端已偵測到環境變數名稱存在，但尚未以真實帳號／API 請求驗證。
- **請勿**僅憑環境變數存在就認定連線成功；必須執行對應端點的實際授權流程與煙霧測試。

---

## 二、Google OAuth 2.0 / OIDC 登入設定

- **所需環境變數（後端）**：`GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET`、`GOOGLE_REDIRECT_URI`
- **最小 Scope**：`openid`、`email`、`profile`
- **操作順序**：
  1. 在 Google Cloud Console 建立 OAuth 2.0 用戶端 ID（Web 應用程式）。
  2. 設定 Authorized Redirect URI（本機：`http://localhost:4001/api/auth/google/callback`；雲端環境使用對應正式網址）。
  3. 僅透過後端環境變數設定憑證，驗證 ID Token 的 `iss`、`aud`、簽章、`exp`、`state` 與 `sub`。
  4. 身分關聯必須以穩定的 Google `sub` 為準，不得僅憑 Email 合併不同登入身分。
- **驗收方式**：未登入呼叫 `GET /api/auth/google/status` 確認設定狀態，並實際走完一次授權回呼與登出流程。

---

## 三、Google Workspace 服務整合（Drive / Docs / Sheets / Forms / Classroom）

| 服務 | 最小必要唯讀 Scope | 用途與限制 |
| --- | --- | --- |
| Google Drive | `https://www.googleapis.com/auth/drive.readonly` | 唯讀瀏覽與匯入 PDF／文件／簡報／試算表，不得修改或刪除原始檔案 |
| Google Docs | `https://www.googleapis.com/auth/documents.readonly` | 唯讀匯入文件內容並保留來源 ID |
| Google Sheets | `https://www.googleapis.com/auth/spreadsheets.readonly` | 匯入表格前先呼叫 `POST /api/integrations/google/sheets/validate-preview` 進行欄位驗證與重複檢查 |
| Google Forms | `https://www.googleapis.com/auth/forms.body.readonly` | **API 限制**：部分複合題型、配分權重與隱私權限無法完整對應，需人工覆核 |
| Google Classroom | `https://www.googleapis.com/auth/classroom.courses.readonly` | 需取得教師與網域管理員同意及 OAuth 審核；目前僅保留架構契約 |

---

## 四、Gemini API / Google AI Studio 設定

- **工作流程區分**：
  - **Google AI Studio**：僅用於模型實驗與 Prompt 原型測試。
  - **Antigravity**：專案開發、整合、測試與維護（登入狀態**不等於**網站已取得 Gemini API 授權）。
  - **正式網站**：由後端 `ai-provider.adapter.ts` 安全呼叫 Gemini API。
- **所需環境變數（後端）**：`GEMINI_API_KEY`、`GEMINI_MODEL`（預設 `gemini-2.5-flash`）
- **未設定時行為**：自動回退至 `LOCAL_RAG_FALLBACK`（離線蘇格拉底引導模式），不影響其他核心功能。

---

## 五、Google Cloud Storage（備援）與 Secret Manager

- **GCS 備援所需環境變數（後端）**：`GCS_PROJECT_ID`、`GCS_BACKUP_BUCKET`
  - 目前維持 Supabase Storage 為主要儲存，GCS 為私有備援（含 SHA-256 完整性驗證）。
  - 未獲授權啟用 Billing 前，不建立雲端 Bucket 或搬遷既有檔案。
- **Secret Manager 抽象層環境變數**：`GCP_SECRET_MANAGER_PROJECT_ID`、`USE_GCP_SECRET_MANAGER`
  - 本機開發統一使用 `LocalEnvSecretProvider`（環境變數讀取）。

---

## 六、常見錯誤排除

| 症狀 | 可能原因 | 處理方式 |
| --- | --- | --- |
| `401 UNAUTHENTICATED` | 未登入或 Session Cookie 過期 | 重新登入後再呼叫受保護端點 |
| `403 INSUFFICIENT_PERMISSIONS` | 帳號非 `ADMIN` / `SYSTEM_OPERATOR` | 確認後端 RBAC 角色設定 |
| `NEEDS_USER_ACTION` | 缺少必要環境變數或尚未授權 | 檢查上方環境變數清單並於後端設定 |
| AI 回覆顯示「離線／未授權回退模式」 | 未設定 `GEMINI_API_KEY` 或停用外網呼叫 | 設定後端金鑰並確認配額與速率限制 |
