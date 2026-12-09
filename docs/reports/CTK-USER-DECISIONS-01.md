# CTK-USER-DECISIONS-01｜需要使用者明確決策與授權的待辦事項清單

- **盤點日期**：2026-12-09
- **原則聲明**：本清單僅列出**必須取得專案負責人真實帳號授權、外部雲端控制台操作或產品政策拍板**的決策項；所有能由程式碼與本機檔案查明或已直接修補的問題皆已先行處理，絕不替使用者擅自猜測或偽造雲端結果。

---

## 待使用者決策／授權總表

| 編號 | 決策或授權事項 | 為什麼需要決定 | 目前可選方案 | 不決定的影響 | AI 建議預設方向 |
|---|---|---|---|---|---|
| **UD-01** | **Render Staging API (`code-to-know-staging-api`) 恢復與環境變數排查** | 本環境探測 `https://code-to-know-staging-api.onrender.com/api/health` 超過 15 秒連線逾時（`AbortError`），且 AI 無法登入 Render Dashboard 查看伺服器啟動日誌與環境變數 | **A.** 登入 Render 檢查 Deploy/App Logs 與 Supabase Staging (`jgtmtlrckujfkcyoheqy`) Connection Pooler 設定後重啟服務<br>**B.** 若免費方案休眠異常或資源配額不足，升級實例規格 | **Stage 8 / Stage 9 發布閘門持續 `BLOCKED`**，依安全原則無法執行 Staging 全鏈路驗證與 `main` 合併部署 | **採 A**：先登入 Render 查看 Logs 確認 DB 連線／PORT／健康檢查正常回傳 HTTP `200` |
| **UD-02** | **Google Apps Script 正式部署與 `codetoknow.notification@gmail.com` OAuth 授權** | 專案 `gas/` 5 支程式碼與 HMAC 安全檢核已備妥，但需以唯一指定帳號 `codetoknow.notification@gmail.com` 於 Google Apps Script 親自執行授權與取得 Web App `/exec` 網址，及將相同 `GAS_HMAC_SECRET` 寫入 Render | **A.** 依 `CTK_EMAIL_01_FINAL_MANUAL_CHECKLIST.md` 完成 GAS Web App 部署＋填入 Render ENV ＋執行 `verify:email:predeploy -- --probe-gas`<br>**B.** 暫時維持 `EMAIL_PROVIDER=disabled` | 雲端 Staging 與 Production **無法實寄註冊驗證信與重設密碼信**（目前僅限本機離線測試） | **採 A**：完成 Staging GAS 授權與白名單 `SENT` 實測 |
| **UD-03** | **Production 服務 (`code-to-know-api` & `ypibmyfxfhsyfdwxprpi`) 建立、DB 備份與 `main` 合併核准** | 正式環境先前實測缺 `code-to-know-api`（404），`code-to-know-web` 仍運行 2026-11-29 舊 `main`（`857ebc8`），且本機無正式 Supabase 密碼與 pg_dump 執行權 | **待 Staging API/DB/GAS 驗收全數通過後**：授權並配合備份正式庫、審核執行 14 支 `prisma migrate deploy`、建立 `code-to-know-api` 與整合 `develop → main` PR | 正式網站無法取得 `d238ecf` 之後之全部修復與題庫/術科/管理後台新功能 | **先過 Staging 門檻後一次執行正式上線流程** |
| **UD-04** | **三端角色權限徹底切分：`#system-ops` 是否對一般 `ADMIN` 關閉** | 目前 `AdminLayout`（`#admin/system`）同時允許 `ADMIN`、`PLATFORM_ADMIN`、`SYSTEM_OPERATOR` 查看健康與資料庫監控，且 `PG16` 實測 `SYSTEM_OPERATOR` 目前成員數為 **`0`**（`ADMIN: 3, PLATFORM_ADMIN: 2`）。若立即對 `ADMIN` 移除權限，既有 3 位管理員將無法檢視監控 | **A.** 維持 `PLATFORM_ADMIN + SYSTEM_OPERATOR` 專屬管理 `#system-ops`（獨立 `SystemOpsDashboardPage`），並指派至少 1 位真實帳號為 `SYSTEM_OPERATOR` 後撤除一般 `ADMIN` 維運權限<br>**B.** 保持現狀由 `AdminLayout` 分頁過濾，僅將 `SYSTEM_OPERATOR` 限制在維運頁 | 一般 `ADMIN` 與開發團隊維運人員在系統監控區域仍有權限重疊 | **採 A（先配置 `SYSTEM_OPERATOR` 帳號後收緊 `#admin` 與 `#system-ops` 邊界）** |
| **UD-05** | **工作區 7 筆既有未提交檔案（含 `新增 文字文件.txt` 與 `Navbar.tsx`）處置授權** | 本機工作區留有 `Hero.tsx`、`AIScaffoldingDemo.tsx`、`Navbar.tsx`（含桌面版隱藏 `role="dialog"` 抽屜待微調）、2 支 Staging DB 腳本、`CTK_AI_01_AUDIT` 報告，以及含敏感風險但曾進追蹤清單的 `新增 文字文件.txt` | **A.** 抽離 `新增 文字文件.txt` 機密後執行 `git rm --cached`，並授權將其餘有效前端修改與報告合併納入提交（順帶修補 `Navbar.tsx` `role="dialog"`）<br>**B.** 繼續留待您本人檢視處置 | `新增 文字文件.txt` 若誤推將有洩密風險；`Navbar.tsx` 無障礙細節無法由 AI 代修 | **採 A**：由您檢視 `新增 文字文件.txt` 後撤除追蹤，並決議其餘 6 檔去留 |
| **UD-06** | **大型原始 PDF / MP3（738.37 MB）及 `173003B13.7z` 雲端託管與儲存方案** | Supabase Free Plan 單檔上限 50 MiB，目前 11 份大 PDF 與 4 軌音檔留於本機並透過目錄 API 串流，尚未上傳雲端 | **A.** 將高於 50 MiB 原始檔改存放於 Cloudflare R2 / S3 / Render Persistent Disk，或將 `.zip` 依題組拆分為小於 50 MiB 子包<br>**B.** 僅升級 Supabase 付費方案（支援 >50 MiB） | 雲端部署時若未掛載外部物件儲存或磁碟，線上大檔下載與串流會受單檔上限影響 | **採 A（依題組拆分 + 雲端物件儲存串流）** |
| **UD-07** | **AI Coach 未來生成式 LLM 供應商與預算政策** | 目前 AI Coach 誠實標示並運行於 `OFFLINE_RULES` 規則引擎；Schema 雖預留 `AIChatSession`/`AIChatMessage` 與配額模型，尚未決定是否對接外部 LLM | **A.** 現階段維持安全穩定的「確定性規則思考引導」（零外部成本與零劇透風險）<br>**B.** 選定單一供應商（如 Gemini API）並核定每日 Token 預算後開發 `/api/ai` 真實 LLM 轉接層 | 若未決定供應商與額度上限，不可強行接入商業 LLM API | **採 A 穩健上線正式版，後續第二期再採 B** |
| **UD-08** | **Astrocade MCP OAuth 授權（`401 Unauthorized`）** | 實測 `mcp_config.json` 已啟用 `astrocade` (`https://mcp.astrocade.com/mcp`)，但對端要求 OAuth Bearer (`scope="creator"`) | **A.** 於開發機完成 Astrocade OAuth 登入並重載 IDE<br>**B.** 本專案不使用 Astrocade 遊戲產生 MCP，保持忽略 | 不影響 CODE TO KNOW 網站功能與程式碼開發；僅導致該外部 MCP 工具無法於 IDE 載入 | **採 B（與 CTK 核心功能無直接衝突，由您視需要決定是否授權登入）** |
