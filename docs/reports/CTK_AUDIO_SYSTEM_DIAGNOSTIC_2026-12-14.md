# CODE TO KNOW｜Staging MP3 音檔播放與下載故障診斷及修復報告

日期：2026-12-14  
工作分支：`develop`（遠端基準 Commit：`1661297`；`main` 維持 `857ebc8` 未異動）  
目標環境：`https://code-to-know-staging-web.onrender.com` / `https://code-to-know-staging-api.onrender.com` / Supabase Staging (`jgtmtlrckujfkcyoheqy`)

---

## 1. 故障根因（經實際請求與程式碼逐層驗證）

| 檢查層 | 是否為故障原因 | 具體實測證據 |
|---|---|---|
| **GitHub Repository** | **否（正常刻意排除機制）** | 四個原始大型學科音檔（159–225 MiB）因 GitHub 100 MB 限制正確列於 [.gitignore](file:///C:/Users/user/Documents/CODE-TO-KNOW/.gitignore#L22-L34)，轉檔後 Web MP3 位於 `tmp/ctk-storage-bundle/`（共 119 檔 / 252.38 MB）；`backend/data/ctk-resource-manifest.json` 已正常納入版本控制且部署至 Staging。 |
| **PostgreSQL（Staging）** | **否（正常）** | Staging `GET /api/resources/catalog` 正常回傳 7 筆 `audioTracks` 與 `audioPairings`（`P-01`–`P-04`），檔案大小與 SHA-256 與本機 `tmp/ctk-storage-bundle/audio/` 完全吻合。PostgreSQL 僅存配對與紀錄，不存音檔二進位本體。 |
| **Supabase Storage & Staging 環境設定** | **是（主因 A：Staging 雲端實體資源尚未完成同步／設定）** | 實測 Staging API `GET /api/resources/assets/audio-theory-900060a19-web.mp3/content`（及 `900070A18`、`900080A15`、`900090A12`、教材 PDF `pdfs-handouts-set1-handout.pdf`）均回傳 `HTTP 404 {"code":"RESOURCE_BINARY_UNAVAILABLE","message":"資源實體檔案尚未同步至目前環境之儲存庫"}`。原因為 Render Staging 伺服器磁碟無 `tmp/ctk-storage-bundle/`，且 Staging `learning-resources` 私有儲存桶（`jgtmtlrckujfkcyoheqy`）尚未完成環境變數或 [upload-staging-storage.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/scripts/resources/upload-staging-storage.ts) 119 檔上傳同步（`backend/.env` 本機亦未存雲端 Storage Service Key）。 |
| **Backend API** | **是（主因 B：三大跨網域串流／轉址／順序程式缺陷）** | 1) **Missing CORP**：實測 Staging API 對已存在之 `audio-practical-park-web.mp3` 回傳 `HTTP 200` 但 Header 帶 **`Cross-Origin-Resource-Policy: same-origin`**（源自全域 `helmet()`），導致不同網域的 `code-to-know-staging-web` 無法載入任何 `<audio>` 與下載回應；<br>2) **302 Signed-URL Redirect 破壞 `<audio crossOrigin="use-credentials">` 與 `?download=1`**：舊版直接 `res.redirect(302, signedUrl)` 至 `supabase.co`（Supabase 回傳 `Access-Control-Allow-Origin: *` 依瀏覽器 CORS 規範會拒收憑證模式音訊，且未強制 `Content-Disposition: attachment` 導致跨網域下載失敗）；<br>3) **Fallback 優先順序倒置**：[resource.service.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource.service.ts) 先執行 Step 2b 讀取 Git 內未轉檔的 `audio/mp4` 原檔，優先於 Step 3 Supabase Storage 內已轉檔的標準 `audio/mpeg` Web MP3。 |
| **Frontend Web** | **否（指向正確）** | Staging Bundle `/assets/index-Ue8kdQL8.js` 實測包含正確 `code-to-know-staging-api.onrender.com`；[AudioWaveformPlayer.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/AudioWaveformPlayer.tsx) 與 [AudioPairingPlayer.tsx](file:///C:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/AudioPairingPlayer.tsx) 均正確透過 `resolveResourceUrl` 組出 `/api/resources/assets/.../content` 與 `?download=1`。 |
| **Render 部署設定** | **部分（Render 無持續磁碟 + Storage 變數待確認）** | Render Web/API 已部署最新程式（Commit `1661297`），唯 `code-to-know-staging-api` 必須在 Render Dashboard 確認已配置 Staging `SUPABASE_STORAGE_URL`、`SUPABASE_STORAGE_SERVICE_KEY` 與 `LEARNING_RESOURCES_BUCKET=learning-resources`（依規範未自行讀取／輸出任何機密值）。 |

---

## 2. 音檔檢查結果（唯讀比對，零改動原始檔）

### 四個學科大型 MP3 原檔與 Web 轉檔版本對照

| 科目／原始檔名 | 本機原始檔存在 | 本機原始檔大小 / SHA-256（與清單 `sourceMeta` 一致） | 本機 Web 版 (`tmp/ctk-storage-bundle/`) 大小 / SHA-256 | Staging Storage 是否已讀到 | 本機 API 實測播放 (`206`) / 下載 (`attachment`) | Staging API 目前狀態（未上傳 Storage 前） |
|---|---|---|---|---|---|---|
| `900060A19.mp3` | **是** | `166,930,682` B / `15D47F9C...`（一致） | `900060A19-web.mp3` · `20,866,031` B / `774692AC...`（`ID3` `audio/mpeg`） | **缺失 / 無法讀取** | **PASS**（200/206 `audio/mpeg` + 下載） | **BLOCKED（HTTP 404 `RESOURCE_BINARY_UNAVAILABLE`）** |
| `900070A18.mp3` | **是** | `236,340,910` B / `277ED101...`（一致） | `900070A18-web.mp3` · `29,542,319` B / `20EDD181...`（`ID3` `audio/mpeg`） | **缺失 / 無法讀取** | **PASS**（200/206 `audio/mpeg` + 下載） | **BLOCKED（HTTP 404 `RESOURCE_BINARY_UNAVAILABLE`）** |
| `900080A15.mp3` | **是** | `172,898,974` B / `E58B003E...`（一致） | `900080A15-web.mp3` · `21,611,951` B / `1C1C5694...`（`ID3` `audio/mpeg`） | **缺失 / 無法讀取** | **PASS**（200/206 `audio/mpeg` + 下載） | **BLOCKED（HTTP 404 `RESOURCE_BINARY_UNAVAILABLE`）** |
| `900090A12.mp3` | **是** | `186,922,930` B / `02FCAF59...`（一致） | `900090A12-web.mp3` · `23,365,007` B / `53A4A1E2...`（`ID3` `audio/mpeg`） | **缺失 / 無法讀取** | **PASS**（200/206 `audio/mpeg` + 下載） | **BLOCKED（HTTP 404 `RESOURCE_BINARY_UNAVAILABLE`）** |

> 另確認術科三首音訊（`park-web.mp3` 4,002,019 B、`0401-web.mp3` 4,002,019 B、`0501-web.mp3` 3,667,168 B）於本機 API 全數回傳 `HTTP 206 audio/mpeg (ID3)` 與 `CORP=cross-origin`；Staging 目前因尚未上傳 Storage 與舊部署尚未涵蓋本輪修復，暫回傳舊 `audio/mp4` 原檔且受 `CORP=same-origin` 阻擋。

---

## 3. 修改紀錄（目前保留本機尚未提交）

- [resource.routes.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource.routes.ts)
  - **修復內容**：於 `/api/resources/assets/:assetKey/content` 路由層級強制補上 `Cross-Origin-Resource-Policy: cross-origin` 與 `Access-Control-Expose-Headers: Content-Range, Content-Length, Accept-Ranges, Content-Type, Content-Disposition`，確保連 401/404/200/206 跨網域回應都允許前端載入。
- [resource.controller.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource.controller.ts)
  - **修復內容**：將遠端 Supabase Signed URL 由直接 `302` 跨網域轉址改為 Express `Readable.fromWeb` 安全代理串流（支援 `HEAD`、`HTTP 206` Range、`Content-Range`、`Accept-Ranges: bytes`、`Content-Type: audio/mpeg`、`CORP: cross-origin` 與 `?download=1` 強制 `Content-Disposition: attachment`）；維持 `?mode=url` JSON 相容，同時最佳化本機檔案對 `HEAD` 請求不重複開啟讀檔串流。
- [resource.service.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource.service.ts)
  - **修復內容**：調整資源解析優先順序，改為先查詢 Supabase Staging Storage（Step 3），未命中或未設定時才回退 Git 內未轉檔的術科 `audio/mp4` 原檔（Step 4），並加入不含任何金鑰的儲存桶查無檔案結構化警告紀錄。
- [ctk-resource-01.test.ts](file:///C:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-resource-01.test.ts)
  - **修復內容**：新增實測 `900060A19-web.mp3` HTTP 200/206 Range、CORP `cross-origin`、`?download=1` attachment header、416 錯誤 Range、404 不存在路徑，以及模擬 Supabase Signed URL 代理串流轉發驗證測試。
- **是否涉及資料庫結構 / Migration / 本機環境變數改動**：皆為 **否**（雲端需於確認後由管理員確認 Render Staging Storage 變數及執行現成 `supabase_staging_resource_storage_bucket.sql` ＋ `upload-staging-storage.ts --execute`）。

---

## 4. 測試與驗證結果（於最後一次修改後重跑）

| 檢查項目 | 實際結果 | 狀態 |
|---|---|---|
| **Backend TypeScript Build** | `npm --prefix backend run build` (`tsc`) exit 0 | **PASS** |
| **Backend Offline Tests**（含 MP3 Streaming / Range 206 / Download / Signed URL Proxy / 404 Tests） | `74` 個測試檔 / **701 項測試全數通過**（0 失敗、0 略過） | **PASS** |
| **本機 Live API 實測 7 支 Web MP3** (`http://localhost:4001/api/resources/assets/*/content`) | 7 支全數回傳 `HTTP 206`、`CORP=cross-origin`、`Content-Type: audio/mpeg`、`Content-Range` 與 `ID3` 標頭 | **PASS** |
| **Frontend Typecheck** (`npm --prefix frontend run typecheck`) | `tsc --noEmit` exit 0 | **PASS** |
| **Frontend Vitest** (`npm --prefix frontend run test -- --run`) | `49` 個測試檔 / **472 項測試全數通過**（0 失敗、0 略過） | **PASS** |
| **Frontend Production Build** (`npm --prefix frontend run build`) | `tsc && vite build` 於 `8.88s` 完成 | **PASS** |
| **Secret Scan** (`node scripts/security/scan-secrets.mjs`) | 掃描 `8,134` 個追蹤檔案，**0 findings** | **PASS** |
| **Storage 乾跑檢查** (`npx --prefix backend tsx scripts/resources/upload-staging-storage.ts`) | 確認本地 `tmp/ctk-storage-bundle/` 備妥 119 檔（252.38 MB） | **PASS** |
| **Staging 雲端真實學科 MP3 播放／下載驗證** | Staging `learning-resources` 儲存桶尚未完成檔案上傳同步且本輪後端修正尚未推送部署（回傳 404 / CORP same-origin） | **BLOCKED / NEEDS USER ACTION** |

---

## 5. 最終部署與上線操作建議

1. **程式碼層面**：Backend CORP、`Range` / `?download=1` 代理串流及 Storage 優先順序修復 **已於本機完成並通過全套測試（可安全納入 `develop` 提交與部署 Staging）**；本機 7 支 MP3 可正常串流與下載。
2. **補齊 Staging 雲端實體檔案（NEEDS USER ACTION — 必要前提）**：
   - 於 Staging Supabase Dashboard（`jgtmtlrckujfkcyoheqy`）確認已執行 [supabase_staging_resource_storage_bucket.sql](file:///C:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_resource_storage_bucket.sql) 建立私人桶 `learning-resources`（`100 MB` 上限）。
   - 於 Render `code-to-know-staging-api` 確認設定 `SUPABASE_STORAGE_URL=https://jgtmtlrckujfkcyoheqy.supabase.co`、`SUPABASE_STORAGE_SERVICE_KEY`（Staging service_role）及 `LEARNING_RESOURCES_BUCKET=learning-resources`。
   - 於安全本機終端帶入 Staging `SUPABASE_STORAGE_URL` 與 `SUPABASE_STORAGE_SERVICE_KEY` 執行現有上傳腳本：
     ```powershell
     npx --prefix backend tsx scripts/resources/upload-staging-storage.ts --execute
     ```
     （將 `tmp/ctk-storage-bundle/` 內的 119 個正式檔案，包含 4 個學科轉檔 MP3 與 3 個術科轉檔 MP3，完整同步至 Staging 私人 Storage。）
3. **下一步確認**：請確認是否將本次修復提交並推送至 `origin/develop` 以自動部署 `code-to-know-staging-api`，待 Storage 上傳後即刻於 Staging 進行 7 支 MP3 線上實機驗收。
