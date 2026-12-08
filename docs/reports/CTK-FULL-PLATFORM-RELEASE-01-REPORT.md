# CTK-FULL-PLATFORM-RELEASE-01 全平台品質檢核與發布前門檻報告

**日期**：2026-12-08  
**工作分支**：`develop`（嚴格維持開發分支，未合併 `main`，未部署 Production）  
**目的**：如實記錄 Git 狀態、本機全端驗證、PostgreSQL 資料庫狀態、Render Staging 與 Google Apps Script (GAS) 郵件系統的真實檢查證據與未放行原因。

---

## 一、安全原則與變更隔離聲明

1. 未執行任何破壞性 Git 指令（`git reset --hard`、`git clean` 或強制推送）。
2. 未觸動、覆蓋或提交使用者既有之 6 份工作區檔案（`Hero.tsx`、`AIScaffoldingDemo.tsx`、`backup-supabase-staging.ps1`、`rollout-supabase-staging.ps1`、`新增 文字文件.txt`、`CTK_AI_01_AUDIT_2026-12-05.md`）。
3. 未對 Production 資料庫執行 Migration、Seed 或任何修改，亦未於本報告、前端或終端機輸出任何密碼、Token、HMAC Secret 或資料庫連線字串。

---

## 二、Git 分支與本地環境檢核

| 檢核項目 | 實測結果 | 狀態 |
| :--- | :--- | :--- |
| 當前分支與基線 | `develop`，基線 SHA `42518663f05d360c0ff17452cda45a7da7ee073e` | **PASS** |
| 分支差異比較 | `origin/main` 領先 `develop` `2` commits；`develop` 領先 `origin/main` `67` commits（含待合併與新增修補） | **PASS** |
| 本地 PostgreSQL 17 Migration 目錄 | `backend/prisma/migrations` 共 `12` 個 Migration 資料夾（自 `20261103000000_init` 至 `20261207210000_ctk_exam_analysis_02_upgrade`） | **PASS** |
| 術科五大題組答案 & B13 資源完整性 | 本地前後端 T1–T5 預覽、程式碼與靜態鏡像經後端測試與 CDP 雙重驗證通過 | **PASS** |
| 全端建置與離線測試 | `backend build`、`frontend build`、`prisma validate`、`test:offline` (`59` files / `636` tests) 全數通過 | **PASS** |

---

## 三、Staging、GAS 郵件服務與 Production 上線門檻實測

> 嚴格遵守規則：「Staging 未驗證通過前不得部署 Production；無法自動完成或雲端無回應者，如實標註 `NEEDS USER ACTION` 或 `BLOCKED`。」

| 上線前門檻項目 | 實測證據與輸出 | 狀態 | 後續需要使用者執行項目 |
| :--- | :--- | :--- | :--- |
| **Render Staging Web** (`https://code-to-know-staging-web.onrender.com/`) | `Invoke-WebRequest` 回應 `HTTP 200` | **PASS** | 需等待 Staging API 喚醒及重新部署最新 `develop` 建置後再做全端連測 |
| **Render Staging API** (`https://code-to-know-staging-api.onrender.com/api/health`) | `Invoke-WebRequest -TimeoutSec 20` 逾時 (`The operation has timed out.`) | **BLOCKED** | **NEEDS USER ACTION**：請登入 Render Dashboard 喚醒／檢查 `code-to-know-staging-api` 服務日誌並觸發手動部署，待 `/api/health` 回傳 `200 healthy` 後再執行遠端 Staging E2E |
| **GAS Staging 郵件部署前檢核** (`npm --prefix backend run verify:email:predeploy -- --probe-gas`) | `PASS=6 \| FAIL=0 \| NEEDS USER ACTION=4`（缺乏 `#04` Staging 環境變數、`#05 GAS_HMAC_SECRET`、`#06 EMAIL_TEST_RECIPIENT_ALLOWLIST`、`#10 GAS_WEBHOOK_URL`） | **NEEDS USER ACTION** | 請使用 `codetoknow.notification@gmail.com` 完成 GAS Web App 部署並於 Render Staging API 設定對應 Script Properties 與受控測試收件白名單 |
| **Staging Supabase DB 備份／Migration／Seed** | 專案已包含檢查腳本 (`verify:staging:db` 等)，但本環境未注入遠端 Staging Supabase `DATABASE_URL` | **NEEDS USER ACTION** | **NEEDS USER ACTION**：需於授權工作站載入 Staging 環境變數後先備份 Staging DB，再執行 `prisma migrate deploy` 與 `verify:staging:smoke` |
| **Production Supabase & Render 部署** (`https://code-to-know-web.onrender.com/`) | 因 Staging API 逾時且 GAS 尚未連通，依安全閘門原則 **未觸碰、未遷移、未部署 Production** | **BLOCKED** | 必須於 Staging API、Staging DB 備份與 GAS 真人收信全數為 **PASS** 後，方可於人工核准下合併 `develop` 至 `main` 並執行 Production 發布 |

---

## 四、驗收總結

1. **程式碼與本地體驗就緒度**：本地 `develop` 分支前後端編譯、Prisma Schema 驗證、`636` 項後端自動化測試與五大題組預覽／9 項新動畫 Chrome CDP 驗收皆已完成（惟 `#19` 管理後台側邊欄收合需管理員登入實測，目前標記為 `NOT VERIFIED`）。
2. **雲端 Staging 與 Production 狀態**：由於 Render Staging API 目前逾時無法連線，且本機缺乏 Render/Supabase 憑證與已設定之 GAS Webhook，**目前嚴格禁止進入 Production 部署**；待使用者端補齊雲端喚醒與環境變數並完成 Staging 實測後，即可安全放行。
