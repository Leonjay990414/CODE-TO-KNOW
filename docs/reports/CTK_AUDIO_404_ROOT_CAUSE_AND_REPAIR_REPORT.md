# CODE TO KNOW 2.0｜音訊系統 HTTP 404 全面診斷、程式碼修復與雲端同步驗收報告

- **報告更新時間**：2026-12-17T19:05+08:00
- **專案目錄**：`C:\Users\user\Documents\CODE-TO-KNOW`
- **Git 分支狀態**：`develop` 已提交並推送 Commit `2282e032fa451eecdcbed10e301f2e4ab155add1`（`origin/develop` 同為 `2282e03`）；`main` 與 Production 全程未異動（`origin/main = 857ebc8770b1dcce06ba9b6c550531642ce02918`）。
- **線上 Staging 實測環境**：
  - Web：`https://code-to-know-staging-web.onrender.com`（`/version.json` 實測：`sha: "2282e03"`, `builtAt: "2026-12-17T11:01:50.871Z"`）
  - API：`https://code-to-know-staging-api.onrender.com`（`/api/health` HTTP `200`, `database: connected`, `latencyMs: 101ms`；無效 `Range: bytes=-` 實測回傳 HTTP `416`，證實 `2282e03` 已於線上執行）
  - Supabase Staging Ref：`jgtmtlrckujfkcyoheqy`（嚴格禁止操作 Production `ypibmyfxfhsyfdwxprpi`）

---

## 一、真正的 404 根本原因與系統斷層

### 1. 根本原因（實測證實）
網站顯示「找不到音訊檔案（HTTP 404），請確認教材音訊資產是否已同步至伺服器。」**並非前端網址組裝錯誤、亦非 `CORP` 跨網域封鎖**，而是以下雙重雲端部署與儲存缺口所致：

1. **Git / Render 不應且未打包大型二進位資產（設計正確但雲端缺桶接軌）**：
   [tmp/ctk-storage-bundle/](file:///c:/Users/user/Documents/CODE-TO-KNOW/tmp/ctk-storage-bundle)（共 **119** 檔、**`264,635,747` bytes（252.38 MB）**）皆排除於 `.gitignore` 之外，因此 Render Staging 容器本地磁碟中沒有 4 支學科 MP3（`900060A19-web.mp3`～`900090A12-web.mp3`）、3 支轉碼後術科 MP3（`park-web.mp3`、`0401-web.mp3`、`0501-web.mp3`）及 11 支講義 PDF（`pdfs/handouts/*.pdf`）。
2. **`2282e03` 上線後的關鍵隔離訊號：Render Staging API 尚未設定 Storage 連線環境變數，且 Storage 資產尚未執行上傳**：
   - 本輪 [resource.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource.service.ts)（`2282e03`）已實作「Cloud Storage 優先、若 Storage 已設定但取檔失敗則 **嚴禁降級** 至 Git 內含之 `audio/mp4`」保護邏輯。
   - 然而 `2282e03` 實際部署至 Render `code-to-know-staging-api` 後，`audio-practical-park-web.mp3` 等 3 支術科音檔仍回傳 **HTTP `200` / `audio/mp4`（`517,645` / `474,349` bytes）**，同時 4 支學科 MP3 與 11 支講義 PDF 回傳 **`RESOURCE_BINARY_UNAVAILABLE`**（而非 `RESOURCE_STORAGE_OBJECT_MISSING`）。
   - 上述行為於零憑證探測下即已直接證明：Render Staging API 目前 **未配置 `SUPABASE_STORAGE_URL` 與／或 `SUPABASE_STORAGE_SERVICE_KEY`**；同時本機並無 `SUPABASE_ACCESS_TOKEN`、`SUPABASE_STORAGE_SERVICE_KEY`、`RENDER_API_KEY` 或資料庫密碼，故 Staging `learning-resources` 私有儲存桶內容與 Render 環境變數面板目前處於 **BLOCKED**（待使用者填入憑證並執行上傳）。
3. **本機同時修復之前後端程式缺陷**：
   - 後端 [resource.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource.service.ts) 與 [env.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts)：新增 `RESOURCE_LOCAL_FALLBACK` 開關；將解析順序導正為 **Cloud Storage 優先**；加入 SHA-256 一致性檢核及「Storage 已設定失敗時禁止退回舊版 M4A」保護；補齊 `404 RESOURCE_STORAGE_OBJECT_MISSING` 與 `403 RESOURCE_STORAGE_AUTH_ERROR` 精準診斷。
   - 後端 [resource.controller.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource.controller.ts)：抽出共用 `parseByteRangeHeader()`（修正 `bytes=-N` Suffix Range 與 `bytes=-` 回傳 `416`）、補上 `AbortController` 斷線中止、`DOWNLOAD_AUDIO` 稽核記錄，並保留上游 404/401/403/502 狀態碼不偽裝為 200。
   - 前端 [api.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts)、[AudioWaveformPlayer.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/AudioWaveformPlayer.tsx)、[AudioPairingPlayer.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/AudioPairingPlayer.tsx)、[TheoryResourcesCenterPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TheoryResourcesCenterPage.tsx)：所有音訊「下載音檔／下載 MP3」按鈕統一經由 `downloadResourceSafely()` 先以 `HEAD` 預檢，遇到 HTTP 404 時改於原畫面顯示親切中文提示而不導離至原始 JSON；波形進度條補齊 Pointer / Touch 拖曳事件（`touchAction: 'none'`）。

### 2. 系統層級狀態總表（Staging `2282e03` 部署後實測）

| 系統層級 | 狀態 | 實測證據 |
| --- | :---: | --- |
| **前端 URL 與播放器 UI 層 (`staging-web`)** | **PASS** | 部署版本 `2282e03` (`builtAt: 2026-12-17T11:01:50.871Z`)；Chrome 實機於 `1440×900` 與 `390×844` 點擊「下載音檔」維持於 `#resources/theory` 並顯示清楚 404 提示，無空白頁或 JSON 誤導頁，無水平捲軸溢位。 |
| **Staging API 目錄層 (`/api/resources/catalog`)** | **PASS** | HTTP `200`，回傳 119 筆唯一資產鍵、檔名、大小與 SHA-256。 |
| **Staging API 串流／Range／CORP 邏輯層** | **PASS** | `Range: bytes=-` 回傳 `416` 驗證 `2282e03` 已生效；所有回應正確攜帶 `Cross-Origin-Resource-Policy: cross-origin` 與 `Access-Control-Expose-Headers`；本機完整驗證 4 支學科 MP3 `200`/`206`/`HEAD`/Download。 |
| **Render Staging API Storage 環境變數層** | **FAIL / BLOCKED** | 依據 `2282e03` 後 `park-web.mp3` 仍回傳 `audio/mp4 (517,645 B)` 反證 `SUPABASE_STORAGE_URL`/`SERVICE_KEY` 尚未設定於 Render Staging API（無 `RENDER_API_KEY`，直接設定 **BLOCKED**）。 |
| **Staging Supabase `learning-resources` 儲存桶與上傳層** | **FAIL / BLOCKED** | 4 支學科 MP3 與 11 支講義 PDF 在 Staging 仍全數 HTTP `404`；無 `SUPABASE_ACCESS_TOKEN`／`SERVICE_KEY`／DB 密碼，故無法檢視桶現況或執行 `upload-staging-storage.ts --execute`（**BLOCKED**）。 |

---

## 二、Staging HTTP 實測證據（`2282e03` 上線後）與三方資產對照

### 1. Live Staging API 實測結果（`https://code-to-know-staging-api.onrender.com`）

| 資產鍵 / 端點 | 實測方法 | 實測 HTTP | `Content-Type` | `Content-Range` / 長度 | Response 實測說明 |
| --- | --- | :-: | --- | --- | --- |
| `/api/health` | `GET` | **200** | `application/json` | — | `status: "healthy"`, `database: "connected"`, `latencyMs: 101` |
| `/api/system/status` | `GET` | **200** | `application/json` | — | `maintenanceMode: false` |
| `/api/resources/catalog?includeFiles=true` | `GET` | **200** | `application/json` | — | 共 **119** 筆唯一資產定義 |
| `audio-theory-900060a19-web.mp3` | `HEAD` / `GET` / `Range(0-1023)` / `Suffix(-16)` / `?download=1` / `?mode=url` | **404** | `application/json; charset=utf-8` | `CL=134` (`HEAD`: `1`) | `{"success":false,"error":{"code":"RESOURCE_BINARY_UNAVAILABLE","message":"資源實體檔案尚未同步至目前環境之儲存庫"}}`；`CORP=cross-origin` |
| `audio-theory-900070a18-web.mp3` | 同上 6 種請求 | **404** | `application/json; charset=utf-8` | 同上 | 同上 |
| `audio-theory-900080a15-web.mp3` | 同上 6 種請求 | **404** | `application/json; charset=utf-8` | 同上 | 同上 |
| `audio-theory-900090a12-web.mp3` | 同上 6 種請求 | **404** | `application/json; charset=utf-8` | 同上 | 同上 |
| `audio-practical-park-web.mp3` | `GET` / `Range(0-1023)` / `Suffix(-16)` / `Range(-)` | **200 / 206 / 416** | `audio/mp4`（未接桶退回原始 M4A） | `bytes 0-1023/517645`, `bytes 517629-517644/517645`, `bytes=- -> 416` | `Range(-)` 回 `416` 證實 `2282e03` 已部署；回 `517,645` B 證實尚未連接 Storage |
| `audio-practical-0401-web.mp3` | `HEAD` / `GET` / `Range(0-1023)` / `Suffix(-16)` / `?download=1` | **200 / 206** | `audio/mp4` | `517,645` bytes | 同上 |
| `audio-practical-0501-web.mp3` | `HEAD` / `GET` / `Range(0-1023)` / `Suffix(-16)` / `?download=1` | **200 / 206** | `audio/mp4` | `474,349` bytes | 同上 |
| `pdfs-handouts-task-1-part-1.pdf`～`task-5-part-2.pdf`（共 **11** 檔） | `HEAD`（全 11 檔）+ `GET`（抽測 `task-1-part-1`） | **404** | `application/json; charset=utf-8` | — | 回傳 `RESOURCE_BINARY_UNAVAILABLE` |
| `starter-task-1` / `archives-173003b13-official.7z` | `HEAD`（未登入訪客） | **401** | `application/json; charset=utf-8` | — | 正確執行會員授權保護 |

### 2. 三方對照表（Local Bundle ↔ Catalog/Manifest/DB ↔ Staging Live）
*(註：本機 PG17 `code_to_know` 之 `LearningResourceAsset` / `ResourceAudioPairing` / `AdminManagedResource` 皆為 `0` 筆，Catalog 完全由 [ctk-resource-manifest.json](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/data/ctk-resource-manifest.json) 驅動；Staging DB 與 Staging Storage 直連查核因缺憑證為 **BLOCKED**。)*

| 資產名稱 | Storage Path | 本機 Bundle 存在 | Catalog / Manifest | Staging Live HTTP | 大小 (Bytes) / SHA-256（前8…後6） | 狀態 |
| --- | --- | :-: | :-: | :-: | --- | :---: |
| `900060A19-web.mp3` | `audio/theory/900060A19-web.mp3` | 是 | 是 (`P-01`) | **404** | `20,866,031` / `774692AC…06DB8`（一致） | **FAIL（待上桶與設 env）** |
| `900070A18-web.mp3` | `audio/theory/900070A18-web.mp3` | 是 | 是 (`P-02`) | **404** | `29,542,319` / `20EDD181…6173D`（一致） | **FAIL（待上桶與設 env）** |
| `900080A15-web.mp3` | `audio/theory/900080A15-web.mp3` | 是 | 是 (`P-03`) | **404** | `21,611,951` / `1C1C5694…CC2747`（一致） | **FAIL（待上桶與設 env）** |
| `900090A12-web.mp3` | `audio/theory/900090A12-web.mp3` | 是 | 是 (`P-04`) | **404** | `23,365,007` / `53A4A1E2…C1D5CE`（一致） | **FAIL（待上桶與設 env）** |
| `park-web.mp3` | `audio/practical/park-web.mp3` | 是 | 是 (`P-07`) | 200（`517KB M4A` 降級） | `4,002,019` / `58C148EF…BCCA91`（一致） | **FAIL（未連 Storage）** |
| `0401-web.mp3` | `audio/practical/0401-web.mp3` | 是 | 是 (`P-08`) | 200（`517KB M4A` 降級） | `4,002,019` / `7A1B4831…59799`（一致） | **FAIL（未連 Storage）** |
| `0501-web.mp3` | `audio/practical/0501-web.mp3` | 是 | 是 (`P-09`) | 200（`474KB M4A` 降級） | `3,667,168` / `A1247B31…F9A3C0`（一致） | **FAIL（未連 Storage）** |
| `pdfs/handouts/*.pdf` (11 檔) | `pdfs/handouts/task-*-part-*.pdf` | 是 | 是 (`pdfs-handouts-*`) | **404** | `7,749,390` bytes 合計 | **FAIL（待上桶與設 env）** |
| `pdfs/{official,theory}/*` (10 檔) | 追蹤於 Git | 是 | 是 | **200** | `11,790,269` bytes 合計 | **PASS** |
| `starter-kits/*.zip` (5) + `unpacked/*` (85) | `starter-kits/...` | 是 | 是 | `401` (需登入) | `23,354,366` + `23,593,071` bytes | **BLOCKED（待上桶與設 env）** |
| `archives/173003B13-official.7z` (1) | `archives/173003B13-official.7z` | 是 | 是 | `401` (需登入) | **`91,092,137` bytes (`86.87 MiB`)** | **注意：唯一 >50 MiB** |

> **119 檔容量與 50 MiB 分層評估**：`tmp/ctk-storage-bundle/` 全數 119 檔合計 `264,635,747` bytes（`252.38 MB`）。僅 `archives/173003B13-official.7z`（`86.87 MiB`）單檔超過 Supabase Free 預設 `50 MiB` 上限；其餘 **118** 檔（包含全部 7 支 MP3 與 11 支講義 PDF）合計約 `165.51 MiB`，單檔皆小於 `29 MiB`，可安全優先同步至私有桶 `learning-resources`。

---

## 三、已完成修改檔案、測試與實機 Chrome 驗收紀錄

### 1. Commit `2282e03` 修改與新增檔案（共 9 檔，已推送至 `origin/develop`）
1. [backend/src/config/env.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/config/env.ts) — `RESOURCE_LOCAL_FALLBACK` 布林開關。
2. [backend/src/modules/resources/resource.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource.service.ts) — `signRemoteStorageObject()`、Cloud Storage 優先順序、SHA-256 一致性及 Storage 失敗不降級 M4A 防護、Production Ref 防護。
3. [backend/src/modules/resources/resource.controller.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource.controller.ts) — `parseByteRangeHeader()`（RFC 9110 Suffix Range + Invalid `416`）、`AbortController`、`DOWNLOAD_AUDIO`、`404/401/403/502` 真實狀態傳遞。
4. [frontend/src/services/api.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts) — `downloadResourceSafely()` 下載前 `HEAD` 預檢。
5. [frontend/src/components/motion/AudioWaveformPlayer.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/AudioWaveformPlayer.tsx) — `downloadResourceSafely()` 錯誤橫幅、Pointer/Touch 波形拖曳。
6. [frontend/src/components/resources/AudioPairingPlayer.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/AudioPairingPlayer.tsx) — 配對音檔下載預檢與錯誤顯示。
7. [frontend/src/pages/public/TheoryResourcesCenterPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TheoryResourcesCenterPage.tsx) — 學科卡片「下載 MP3」預檢與錯誤顯示。
8. [backend/tests/ctk-audio-streaming-storage.test.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-audio-streaming-storage.test.ts) — 5 項後端音訊串流與 Storage 契約測試。
9. [frontend/tests/ctk-audio-player-and-download.test.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/tests/ctk-audio-player-and-download.test.tsx) — 4 項前端播放器與預檢下載測試。

### 2. 自動化測試與建置結果（於 Commit `2282e03` 實測通過）
- `npm --prefix backend run build`：**PASS**（0 錯誤）
- `npm --prefix backend run test:offline`：**PASS**（**81** 測試檔 / **772** 項測試全數通過）
- `npm --prefix frontend run typecheck`：**PASS**（0 錯誤）
- `npm --prefix frontend test`：**PASS**（**56** 測試檔 / **524** 項測試全數通過）
- `npm --prefix frontend run build`：**PASS**（1,773 modules transformed，5.42s）
- `node scripts/security/scan-secrets.mjs`：**PASS**（8,196 追蹤檔，0 findings）

### 3. 實機 Chrome CDP 驗收摘要（桌面 `1440×900` & 手機 `390×844`）
- **本機全系統閉環實機驗收（`127.0.0.1:3000` + `localhost:4001`，具備完整本機 bundle）**：**PASS**
  - 4 支學科 MP3 均載入為 HTTP `206` (`audio/mpeg`)、`readyState = 4`、`duration = 2608.29s`，Play → 波形拖曳（`~1302s–1304s`）→ Replay（`~0.2s`）→ Pause → Download 均成功，`overflow = -15`（桌機）/`0`（手機），`consoleErrors = []`、`pageErrors = []`。
- **線上 Staging 真實站點實機驗收（`https://code-to-know-staging-web.onrender.com/#resources/theory`，`2282e03`）**：**UI 防護 PASS ／ 音檔實際播放 FAIL（待雲端同步）**
  - 桌機 `1440×900`（`overflow: -15`）與手機 `390×844`（`overflow: 0`）皆成功進入 `90006–90009`「語音音檔複習模式」。
  - `audio.readyState = 0`、`networkState = 3`、`mediaErrorCode = 4`（因為 Staging API 仍回應 4 支學科 MP3 HTTP `404`）。
  - 播放器正確呈現 4 組行內錯誤訊息「找不到音訊檔案（HTTP 404），請確認教材音訊資產是否已同步至伺服器。」；點擊「下載音檔」後，頁面維持於 `#resources/theory` **未跳轉至原始 JSON 頁**，`pageErrors = []`。
  - 併測 `#resources/practical` 與 `#ai-coach` 路由均正常載入、`overflow = -15`（另觀察到未登入訪客下 `/api/auth/me` 回 `401` 與 `/api/public/stats/visit` 回 `403`）。

---

## 四、Part 12 關鍵問題完整回覆（17 項逐題核實）

1. **真正 HTTP 404 來源與發生層級為何？**
   發生於「Render Staging API 與 Supabase Staging Storage 之間的實體二進位供應層」：Render 沒有 `tmp/ctk-storage-bundle/`，且 Staging API 未配置 `SUPABASE_STORAGE_URL`/`SERVICE_KEY`、Staging Storage 尚未同步，導致 4 支學科 MP3 與 11 支講義 PDF 回傳 404。
2. **是否為前端組裝錯誤或 CORS／CORP 擋下？**
   皆非。前端正確呼叫 `https://code-to-know-staging-api.onrender.com/api/resources/assets/<assetKey>/content`；API 亦正確回傳 `CORP: cross-origin` 與 `ACAO: https://code-to-know-staging-web.onrender.com`。
3. **4 支學科 MP3 在 Staging 的實測狀態為何？**
   `audio-theory-900060a19-web.mp3`、`900070a18-web.mp3`、`900080a15-web.mp3`、`900090a12-web.mp3` 之 `HEAD`/`GET`/`Range`/`?download=1`/`?mode=url` 在 Staging 全部回傳 HTTP `404 RESOURCE_BINARY_UNAVAILABLE`。
4. **3 支術科音檔在 Staging 的實測狀態與潛在問題為何？**
   `park-web.mp3`、`0401-web.mp3`（`517,645` B）與 `0501-web.mp3`（`474,349` B）目前皆退回 Git 追蹤的原始 `audio/mp4`（非轉碼後 `3.67–4.00 MB` `audio/mpeg`）。`2282e03` 已實作「接桶後若 Storage 失敗即嚴禁降級」，但目前尚未在 Render 設桶因此仍觸發本地備援。
5. **11 支術科講義 PDF 與其餘 Catalog 資產狀態如何？**
   11 支 `pdfs-handouts-task-1-part-1.pdf`～`task-5-part-2.pdf` 於 Staging 全數回傳 `404`；10 支 Git 追蹤官方 PDF 回傳 `200 application/pdf`；5 支 starter zip 與 `archives-173003b13-official.7z` 在未登入訪客請求下正確回傳 `401`。
6. **三方資產（本機 Bundle ↔ Catalog/DB ↔ Staging）是否一致？**
   本機 `tmp/ctk-storage-bundle/` 7 支音檔與 `ctk-resource-manifest.json`、Staging `/api/resources/catalog` 之檔案大小與 SHA-256 **100% 一致**；本機開發庫相關資產資料表為 0 筆（採 Manifest 驅動）；Staging DB／Storage 直連檢視目前 **BLOCKED**。
7. **`tmp/ctk-storage-bundle/` 119 檔容量與 Supabase 方案限制評估為何？**
   共 119 檔、`264,635,747` B（`252.38 MB`）。單檔僅 `archives/173003B13-official.7z`（`86.87 MiB`）大於 Free `50 MiB` 上限；其餘 118 檔（含全部 MP3 與講義 PDF）合計約 `165.51 MiB`、單檔均 `< 29 MiB`，可先上傳；同時 Staging 總計 `252.38 MB` 需確認 Storage 配額是否為 `100 MB` 舊限額或已具備 ≥`300 MB` 容量。
8. **後端 Storage 優先序與防降級機制是否已修復？**
   已修復於 `2282e03`：[resource.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource.service.ts) 先打 Supabase Private Storage Signed URL（永遠封鎖 Production `ypibmyfxfhsyfdwxprpi`），僅於 Storage 未設定或明文允許且 SHA 相符時備援本機，若 Storage 失敗則禁止退回 `practical-ref/*.m4a`。
9. **HTTP Range、`HEAD`、`206 Partial Content`、`416` 與瀏覽器拖曳是否正常？**
   已修復並驗證。`2282e03` 修正 Suffix Range（`bytes=-16` -> `bytes 517629-517644/517645`）與無效 Range（`bytes=-` -> `416`），Staging API 實測已通過 `416` 與 `206`；本機 Chrome 實測 `duration=2608.29s`、進度條拖曳／Replay／Pause 完全正常。
10. **為何原本按下「下載音檔」會看見錯誤 JSON 頁面？現在如何防護？**
    原本 `<a href>` 直接導向跨網域 API，遇 404 時瀏覽器即顯示 JSON。`2282e03` 改由 `downloadResourceSafely()` 先做 `HEAD` 預檢，已在 Staging Chrome 實機驗證遇 404 時停留在原頁並顯示錯誤提示橫幅。
11. **Staging Database 本輪備份與可復原性檢查狀態為何？**
    今日（2026-12-17）新增備份為 **BLOCKED**（本環境無互動輸入之 `postgres.jgtmtlrckujfkcyoheqy` 密碼，嚴格遵守不得猜測或硬編密碼）；Docker `29.9.2` 與 `backup-supabase-staging.ps1 -DryRun`（Exit `0`）就緒，磁碟既有最近一次已驗證完整備份為 `2026-12-04 20:32`（`503,618` B、`pg_restore --list` 761 項、SHA-256 `8D296DE92309288D0B61E6FBFAE10488D50DD5213E36EBE4554801E1C0C91334`）。
12. **Supabase Staging `learning-resources` 儲存桶與 RLS 設定狀態為何？**
    程式碼端 SQL（[supabase_staging_resource_storage_bucket.sql](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_resource_storage_bucket.sql)）與上傳腳本（[upload-staging-storage.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/resources/upload-staging-storage.ts)）已備妥（Private Bucket、關閉 anon/authenticated RLS、只許後端 `service_role` 簽章讀取）；但是否已在 `jgtmtlrckujfkcyoheqy` 套用及目前桶內物件清單因無 `SUPABASE_ACCESS_TOKEN`／`SERVICE_KEY` 而為 **BLOCKED**。
13. **GitHub `develop` 與 Render Staging 部署是否同步最新程式碼？**
    **PASS**：`develop`、GitHub `origin/develop`、`code-to-know-staging-web`（`/version.json`）與 `code-to-know-staging-api`（`Range: bytes=- -> 416`）全數已達 `2282e03`（後續僅此份報告提交新 commit 時僅為純文件更新，不影響前後端執行碼）。
14. **是否動用到 `main` 分支、Production Render 或 Production Supabase (`ypibmyfxfhsyfdwxprpi`)？**
    完全沒有。`origin/main` 維持 `857ebc8`，且 `resource.service.ts` 與 `upload-staging-storage.ts` 皆在程式碼層級阻斷 `ypibmyfxfhsyfdwxprpi`。
15. **所有現有測試、型別檢查與機密掃描是否全部通過？**
    全部通過：後端 build PASS、後端離線測試 81 檔 / 772 項 PASS、前端 typecheck PASS、前端 Vitest 56 檔 / 524 項 PASS、前端 build PASS、`scan-secrets.mjs` 8,196 檔 / 0 findings。
16. **專案內 55 項外部 Skill / 工具工作目錄修改是否有遺失或被覆蓋？**
    完全保留。本輪嚴格使用明確檔案路徑 `git add`，未執行 `git reset --hard`、`git clean` 或任何批次覆蓋動作。
17. **若要讓 Staging 線上音訊與講義 PDF 立即恢復 `200`/`206` 播放與下載，使用者尚須執行的唯一操作為何？**
    完成以下 3 項帶憑證操作即可驗收通過（詳見第 五 節）：① 互動執行 `backup-supabase-staging.ps1`；② 於 Supabase Staging 確認 `learning-resources` 桶設定後以 `SUPABASE_STORAGE_SERVICE_KEY` 執行上傳；③ 於 Render `code-to-know-staging-api` 填入 `SUPABASE_STORAGE_URL`、`SUPABASE_STORAGE_SERVICE_KEY`、`LEARNING_RESOURCES_BUCKET=learning-resources`（選設 `RESOURCE_LOCAL_FALLBACK=false`）並重啟／檢驗。

---

## 五、使用者授權接手步驟（安全指令與順序）

### 步驟 1：建立最新 Staging 資料庫備份（互動密碼輸入，不留存於紀錄）
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\database\backup-supabase-staging.ps1
```

### 步驟 2：於 Supabase Staging (`jgtmtlrckujfkcyoheqy`) 確認私有儲存桶並同步資產
1. 若尚未建立私有桶，於 Supabase Staging Dashboard SQL Editor 執行 [supabase_staging_resource_storage_bucket.sql](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_resource_storage_bucket.sql)。
2. 設定暫時性工作環境變數（不寫入 `.env` 與 Git），先執行 `--dry-run` 確認只對 `jgtmtlrckujfkcyoheqy` 與目標路徑寫入，再執行 `--execute`（若受 50 MiB / 100 MB 方案限制，請先略過 86.87 MiB 的 `.7z` 或確認儲存配額）：
```powershell
$env:SUPABASE_STORAGE_URL = "https://jgtmtlrckujfkcyoheqy.supabase.co"
$env:SUPABASE_STORAGE_SERVICE_KEY = Read-Host -Prompt "Paste Staging Service Role Key" -AsSecureString | ForEach-Object { [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($_)) }
npx tsx .\scripts\resources\upload-staging-storage.ts
npx tsx .\scripts\resources\upload-staging-storage.ts --execute
```

### 步驟 3：於 Render Staging (`code-to-know-staging-api`) 設定環境變數並複驗
於 Render `code-to-know-staging-api` → **Environment** 設定：
- `SUPABASE_STORAGE_URL=https://jgtmtlrckujfkcyoheqy.supabase.co`
- `SUPABASE_STORAGE_SERVICE_KEY=<Staging Service Role Key>`
- `LEARNING_RESOURCES_BUCKET=learning-resources`
- `RESOURCE_LOCAL_FALLBACK=false`（建議於雲端開啟，確保任何缺檔不靜默退回舊版 M4A）

完成上述 3 步驟後，應再複測 `GET https://code-to-know-staging-api.onrender.com/api/resources/assets/audio-theory-900060a19-web.mp3/content`（預期回傳 `200 audio/mpeg` / `20,866,031` bytes）、`audio-practical-park-web.mp3`（預期為 `4,002,019` bytes `audio/mpeg`，不再是 `517,645` bytes `audio/mp4`），並於 `https://code-to-know-staging-web.onrender.com/#resources/theory` 實機試播與下載。

---

## 六、Part 13 最終結案驗收表與統一部署檢查清單

### Part 13 專案交付總覽
- **Root Cause Verification**：**PASS**（雙重確認：API 未接 Storage `SUPABASE_STORAGE_*` + Staging `learning-resources` 缺 119 檔）
- **Backend & Frontend Repair + Regression Tests**：**PASS**（81 後端檔/772 項 + 56 前端檔/524 項 + 雙端 Build + 機密掃描全數通過）
- **Production Safety Guard**：**PASS**（`main` 未動、`ypibmyfxfhsyfdwxprpi` 硬封鎖、55 項既有 Skill 修改完整保留）
- **GitHub `develop` & Render Staging Deploy Check**：**PASS**（程式碼 `2282e03` 已同步並於 Staging API & Web 上線驗證）
- **Staging Fresh Backup / Storage Bucket Setup / Asset Upload / Live Staging MP3 Playback**：**BLOCKED / FAIL（待使用者依第五節填入 Staging 憑證並上傳資產後重測）**

### 統一部署檢查清單（Unified Deployment Checklist）

| 檢查項目 | 狀態 | 實測說明 |
| --- | :---: | --- |
| 1. 本機前後端型別、測試與 Build（`2282e03`） | **PASS** | 後端 Build 0 錯、772 測試通過；前端 Typecheck 0 錯、524 測試通過、Vite Build 5.42s |
| 2. 機密掃描 (`scripts/security/scan-secrets.mjs`) | **PASS** | 8,196 追蹤檔、0 findings（更新本報告後將再複跑一次） |
| 3. GitHub `develop` 同步（`main` 不變） | **PASS** | `develop` 與 `origin/develop` 同為 `2282e03`（`origin/main` 維持 `857ebc8`） |
| 4. Render `code-to-know-staging-web` 部署檢查 | **PASS** | `/version.json` 確認線上已執行 `2282e03`（`2026-12-17T11:01:50.871Z`） |
| 5. Render `code-to-know-staging-api` 部署檢查 | **PASS** | `/api/health` 200 (DB `101ms`) 且 `Range: bytes=-` 回傳 `416` 證實為 `2282e03` |
| 6. Chrome 桌機 (`1440×900`) & 手機 (`390×844`) 線上 UI / 下載防護檢查 | **PASS** | `#resources/theory` 無水平溢位、無 `pageErrors`、點擊「下載音檔」停留在原頁顯示 404 提示 |
| 7. 今日 (2026-12-17) Supabase Staging 資料庫新備份 | **BLOCKED** | 無 `postgres.jgtmtlrckujfkcyoheqy` 互動密碼（僅保留 `2026-12-04` 已驗證備份） |
| 8. Supabase Staging `learning-resources` Bucket 建立／RLS／119 檔上傳 | **BLOCKED** | 無 `SUPABASE_ACCESS_TOKEN` / `SUPABASE_STORAGE_SERVICE_KEY` |
| 9. Render `code-to-know-staging-api` Storage 環境變數設定 (`SUPABASE_STORAGE_*`) | **BLOCKED** | 無 `RENDER_API_KEY`（Live `park-web.mp3` 行為證實目前尚未設定） |
| 10. 線上 Staging 4 支學科 MP3 & 11 支講義 PDF 實播／下載 | **FAIL** | 線上目前仍回 `404 RESOURCE_BINARY_UNAVAILABLE`（須待第 8、9 項完成） |
| 11. 線上 Staging 3 支術科轉碼 MP3（真實 `audio/mpeg` 4 MB 版） | **FAIL** | 線上目前仍退回 `517KB` / `474KB` `audio/mp4`（須待第 8、9 項完成） |
| 12. 會員登入後線上 `starter-task-*` 與 `archives/*.7z` 下載實測 | **NOT VERIFIED** | 未登入訪客回 `401`；須待第 8、9 項完成並以測試會員登入複驗 |
