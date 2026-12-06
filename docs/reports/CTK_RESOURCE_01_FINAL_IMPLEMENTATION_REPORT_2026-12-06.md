# CODE TO KNOW｜CTK-RESOURCE-01 老師原始教材完整整合最終驗證與交付報告

- **執行日期**：2026-12-06
- **開發分支**：`develop`（嚴格隔離，`main` 與 Production 環境均未受影響）
- **最高原則落實**：所有原始教材資料夾（`題組一答案/`～`題組五答案/`、`173003B13/`、`173003B13.7z`、`90006~90009*.mp3`、官方 PDF 原檔）全程維持 **Read-Only 零寫入**，大型原檔（252.38 MB）僅透過 `.gitignore` 忽略之 `tmp/ctk-storage-bundle/` 供本機驗證與 Staging Private Bucket 同步，絕不寫入 Git 或洩漏至前端。

---

## 一、交付成果清單對照（A ～ O）

| 項目 | 工作內容與真實狀態 | 狀態 | 查證與測試佐證 |
| :--- | :--- | :--- | :--- |
| **A. 全專案正式名稱統一** | 完整統一網站介面與文件為 `題組一`、`題組二`、`題組三`、`題組四`、`題組五`（含 `PracticalHomePage`、`PracticalDetailPage`、`PracticalSandboxPage`、`StudentPracticalHubPage`、`PracticalLearningPage`、`TeacherDashboardPage`、`AdminDashboardPage`、`LearningProgressPage` 與資料模組）。僅在外部系統代碼欄位保留 `17300-104301`～`104305` 與原檔路徑。 | **PASS** | 全站搜尋無遺漏之 `T 組` / `題組 1~5` / `題組一至五` 錯誤顯示 |
| **B. 真實路徑與 3D 清查** | 實測不存在 `17300B13/`，實際為 `173003B13/17300網頁設計丙級檢定用檔案-(應檢人參考用)/素材/`（85 檔 + 10 附錄/流程 = 95 檔，與 `173003B13.7z` 差異 `0`）。實測無任何 `3D` 資料夾或 `.glb`/`.gltf`/`.obj`/`.fbx` 模型，已於網站盤點欄誠實標註。 | **PASS** | [ctk-resource-manifest.json](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/data/ctk-resource-manifest.json) & [ctk-resource-01.test.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-resource-01.test.ts) |
| **C. 後端資源資料庫與 Migration** | 新增 `LearningResourceAsset`、`ResourceAudioPairing`、`PracticalEditionChange`、`ResourceAccessLog`（Append-Only）四個 Prisma 模型及 Migration #6，並註冊至 `PRISMA_MODEL_OWNERSHIP_INVENTORY`（47 模型全覆蓋）與 `supabase_staging_least_privilege_rls.sql`。`seed-resources.ts --dry-run` 驗證 246 資產、10 配對、9 修正紀錄與 519 共同題通過。 | **PASS（待部署 Staging DB 執行 `migrate deploy`）** | [schema.prisma](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/schema.prisma), [migration.sql](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/migrations/20261206000000_add_ctk_resource_01_learning_resources/migration.sql) |
| **D. 檔案清冊與 173003B13 分組壓縮** | 已索引全量 **241** 份原始教材檔案與 SHA-256、真實 Magic Bytes MIME；並為 5 個題組產製分組下載 ZIP (`task-1`..`task-5`) 與完整 `173003B13-official.7z`。 | **PASS** | [build-ctk-resources.py](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/resources/build-ctk-resources.py), [ctk-resource-manifest.json](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/data/ctk-resource-manifest.json) |
| **E. PDF 線上閱讀器與講義整合** | 實裝基於 `pdfjs-dist` v6.5（Worker 本機 Vite 打包、零外部 CDN）之 `PdfViewerPanel`：支援頁碼上下切換、指定頁跳轉、Zoom ±／適應寬度、全螢幕、跨頁文字搜尋與授權檢視／下載。所有 12 冊教師講義及 8 份官方 PDF 均已整合。 | **PASS** | [PdfViewerPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PdfViewerPanel.tsx), 無頭 Chromium 實測 Canvas `1086x1536` |
| **F. 音訊檔案格式查核與轉檔發布** | 實測 `900060A19`～`900090A12.mp3` 原檔均為 RIFF/WAVE PCM（合計 727.74 MiB），`park.mp3`/`0401.mp3`/`0501.mp3` 原檔均為 ISO-MP4/M4A（`park.mp3` 與 `0401.mp3` 原檔 SHA-256 相同）。透過 Windows 原生 WinRT `MediaTranscoder` 產製 Web 標準 MP3 發布複本（ID3 標頭驗證 `audio/mpeg`），支援 `HTTP 206` Range 串流跳轉與 0.8x~1.5x 倍速控制。 | **PASS** | [transcode-winrt-audio.ps1](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/resources/transcode-winrt-audio.ps1), [AudioPairingPlayer.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/AudioPairingPlayer.tsx) |
| **G. PDF 與音訊配對審查機制** | 完成 P-01～P-10 完整配對清查：P-07～P-09 標示 `CONFIRMED`；P-01～P-04 因 PDF 與 MP3 版次差異明確標示 `PROBABLE` 與版次警語；P-05 (`17300`) 與 P-06 (`90011`) 誠實標示 `UNMATCHED`；P-10 (`119003B16.pdf`) 標示 `MANUAL_REVIEW`。實作教師／管理員端 `PATCH /api/resources/pairings/:pairingKey`（RBAC + CSRF + `AuditLog`）介面。 | **PASS** | [TeacherResourcesAdminPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/TeacherResourcesAdminPanel.tsx) |
| **H. 術科互動架構圖解** | 依 `173003B12` 與各題組網頁實際座標建置題組一～題組五 `1024×768` SVG 互動熱點圖解（含題組三陽明山 rect / 雪霸 poly、題組五翻轉選單與相簿），點擊可即時檢視尺寸、標籤、連結目標與扣分排查提示。 | **PASS** | [PracticalHotspotDiagram.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PracticalHotspotDiagram.tsx), [practicalHotspotsData.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/data/practicalHotspotsData.ts) |
| **I. 雙版本解答程式碼與隔離預覽** | 完成 `original`（逐字保留原參考解答）與 `teaching`（修正題組一/二/三/四/五共 9 項規格缺漏與殘字 `[345]`／`console.log`／`park0301.jpg` 等）雙版本輸出，提供檔案樹切換、一鍵複製與隔離預覽。 | **PASS** | [resource.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource.service.ts), [PracticalResourcesWorkspace.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PracticalResourcesWorkspace.tsx) |
| **J. 嚴格隔離與資安驗證** | 預覽端點強制回傳 `Content-Security-Policy: sandbox allow-scripts allow-forms allow-modals allow-popups`（禁止 `allow-same-origin`），且前端 `<iframe sandbox>` 不含 `allow-same-origin`；無頭 Chromium 實測五組預覽 `window.origin === "null"`，徹底無法存取主站 Cookie/Token/Storage；路徑穿越 (`..`) 與 `.psd`/`.db` 全數回傳 `400`。下載與程式碼端點強制 `authenticate` (401)，配對修改強制 `TEACHER`/`ADMIN` (403 for `STUDENT`) + CSRF + Unified `logAuditEvent`。 | **PASS** | [ctk-resource-01.test.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-resource-01.test.ts), Chromium `previewChecks` |
| **K. 學科題庫交叉比對與共同科目整合** | 比對 `173003A17.pdf` 與既有 `officialTheoryQuestionBank.json`（605 題）：`0` 題幹錯誤、`0` 答案差異，絕不重複匯入；另精準擷取 `900060A10`（99 題，第 29 題官方刪除）、`900070A19`（100 題）、`900080A16`（100 題）、`900090A11`（100 題）、`900110A11`（120 題）共 **519 題** 共同科目至 `commonTheoryQuestionBank.json`（含原始 PDF 頁碼與圖形選項提醒），整合至 `TheoryPracticePage.tsx`。 | **PASS** | [commonTheoryQuestionBank.json](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/data/commonTheoryQuestionBank.json), [TheoryPracticePage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TheoryPracticePage.tsx) |
| **L. Staging Private Bucket SQL 與同步腳本** | 建立 [supabase_staging_resource_storage_bucket.sql](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_resource_storage_bucket.sql)（私有桶 `learning-resources`、`100 MB` 上限、零 anon/authenticated 策略）及 [upload-staging-storage.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/resources/upload-staging-storage.ts)（強制攔截 Production Ref `ypibmyfxfhsyfdwxprpi`、`--dry-run` 驗證 119 檔 / 252.38 MB 通過）。 | **PASS（需人工於 Staging 執行 SQL 與同步）** | [upload-staging-storage.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/resources/upload-staging-storage.ts) |
| **M. 後端全套離線自動化測試** | 執行 `npm --prefix backend run test:offline`：**48 個測試檔全數通過（582 / 582 tests passed，0 failed）**（註：`*.db.test.ts` 需實機 DB 連線因此依 `--exclude tests/**/*.db.test.ts` 規則排除）。 | **PASS** | Vitest `test:offline` |
| **N. 前端建置與無頭 Chromium 實機測試** | `npm --prefix frontend run build`（`tsc && vite build`）0 錯誤完成；使用本機 Chrome 實機驗證 `1280×800` 與 `390×844` RWD (`mobileOverflowPx: 0`)、5 組 Null-Origin 隔離、PDF.js 畫布渲染 (`1086×1536`)、互動 SVG 圖解、共同科目 519 題切換，全過程 `0` 未捕捉 JS 例外。 | **PASS** | CDP Chromium E2E Runner |
| **O. Staging 雲端部署與資料寫入** | `develop` 分支已包含本次完整程式與 Schema；但依安全原則未擅自存取 Staging Supabase Service Role 金鑰與 Render Dashboard，Staging 遠端 DB Migration #6、Storage 桶建立與大檔上傳須於 Staging 環境套用。 | **NEEDS USER ACTION** | 見下方「Staging 部署必要人工操作清單」 |

---

## 二、Staging 唯一整合人工操作清單（請依序執行，不須反覆設定）

> **注意**：僅在 **Staging (`code-to-know-staging` / `jgtmtlrckujfkcyoheqy`)** 執行，嚴禁對 Production (`ypibmyfxfhsyfdwxprpi`) 執行！

1. **Render Staging Web Service / Static Site 重新部署確認**
   - `develop` 推送後，確認 Render Staging API（Node/Express）與 Static Site 已完成自動重新建置。
   - 確認 Staging API 環境變數（可選，系統預設為 `'learning-resources'`）：`LEARNING_RESOURCES_BUCKET=learning-resources`（並確保已有 Staging `SUPABASE_STORAGE_URL` 與 `SUPABASE_STORAGE_SERVICE_KEY`）。
2. **於 Staging Supabase SQL Editor 執行 Private Bucket 建立與 RLS 同步**
   - 依序執行 [supabase_staging_resource_storage_bucket.sql](file:///c:/Users/user/Documents/CODE-TO-KNOW/scripts/database/supabase_staging_resource_storage_bucket.sql)
   - 若 Migration 尚未自動呼叫 RLS 函數，執行：`SELECT public.apply_ctk_staging_rls_policies();`
3. **執行 Staging Migration #6 與 Resource + 519 共同科目 Seed**
   - 於已設定 Staging `DATABASE_URL` / `MIGRATION_DATABASE_URL` 之安全終端執行：
     ```powershell
     Push-Location backend
     npx prisma migrate deploy
     npm run seed:resources:staging
     Pop-Location
     ```
4. **上傳 PDF、轉檔 Web MP3 與 173003B13 素材壓縮包至 Staging Storage Bucket**
   - 於已設定 Staging `SUPABASE_STORAGE_URL` 與 `SUPABASE_STORAGE_SERVICE_KEY` 之安全終端執行：
     ```powershell
     npx --prefix backend tsx scripts/resources/upload-staging-storage.ts --execute
     ```
   - > **提醒**：`archives/173003B13-official.7z` 為 **86.87 MB**。若 Staging Supabase 為 Free Plan（單檔上限 50 MiB），該 `.7z` 檔可能受平台 50 MiB 上限攔截（其餘 118 檔含全部分組 ZIP 與轉檔後 20~29 MB MP3 均遠低於 50 MiB，可全數順利上傳）。
