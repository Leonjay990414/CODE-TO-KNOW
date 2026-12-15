# CODE TO KNOW 2.0｜教材資源、音訊、Storage 與 PDF 閱讀器升級計畫（Resource Management Plan）

> **盤點基準**：Workspace `C:\Users\user\Documents\CODE-TO-KNOW`｜`backend/data/ctk-resource-manifest.json`（241 indexed assets）｜磁碟實檔清查  
> **安全限制**：本階段**嚴禁刪除或上傳任何正式教材資源**，不變動原始 `題組一答案`～`題組五答案` 與原音檔。

---

## 1. 全站音訊、PDF、SVG 與實作教材盤點表

### 1.1 音訊資產（真實檔頭魔數核對結果）
| 資產類別 | 磁碟原始檔（未入 Git） | 實際格式（Magic Bytes） | 轉碼 Web MP3 (`tmp/ctk-storage-bundle/audio/`, `ID3 audio/mpeg`) | Manifest / Staging 狀態 |
|---|---|---|---|---|
| **理論原音（4 檔）** | `900060A19.mp3` (159.2 MiB)<br>`900070A18.mp3` (225.39 MiB)<br>`900080A15.mp3` (164.89 MiB)<br>`900090A12.mp3` (178.26 MiB)<br>**合計 `727.74 MiB`** | **RIFF / WAVE PCM**（非 MP3，僅副檔名為 `.mp3`） | `900060A19-web.mp3` (19.9 MiB)<br>`900070A18-web.mp3` (28.17 MiB)<br>`900080A15-web.mp3` (20.61 MiB)<br>`900090A12-web.mp3` (22.28 MiB)<br>**合計 `90.97 MiB`** | 本機完全存在且轉碼成功（皆 `< 50 MiB` 單檔限制）；**因 `.gitignore` 排除且 Staging Storage 尚未同步，Staging API 回傳 `404 RESOURCE_BINARY_UNAVAILABLE`** |
| **術科原音（3 檔）** | `park.mp3` (0.49 MiB)<br>`0401.mp3` (0.49 MiB，與 `park.mp3` 同雜湊)<br>`0501.mp3` (0.45 MiB) | **ISO-MP4 / M4A (`ftypisom`)**（存在於 5 處工作目錄） | `park-web.mp3` (3.82 MiB)<br>`0401-web.mp3` (3.82 MiB)<br>`0501-web.mp3` (3.50 MiB)<br>**合計 `11.13 MiB`** | 轉碼後均為標準瀏覽器相容 `ID3 audio/mpeg`，本機與程式碼已修正 `CORP: cross-origin` 與 Storage 優先代理串流 |
| **永久無配對科目** | 無音檔 | — | — | `173003A17.pdf` (`P-05 UNMATCHED`)、`900110A11.pdf` (`P-06 UNMATCHED`)、`119003B16.pdf` (`P-10 MANUAL_REVIEW`) 及術科題組 1、2 原生無音訊 |

> **重要澄清**：`900060A19` 並非本機遺失，而是因為 `727.74 MiB` 原始 WAV 未提交 Git，必須透過轉碼後 `19.9 MiB` Web MP3 上傳 Staging Supabase Storage `learning-resources` Bucket，並設定 Render Staging 環境變數方能在雲端播放與下載。

### 1.2 PDF 與靜態網站教材資產
- **PDF 清查（專案非套件目錄內共 112 支 `.pdf`）**：
  - 官方學科題庫 PDF（6 支，Git 追蹤）：`173003A17.pdf`, `900060A10.pdf`, `900070A19.pdf`, `900080A16.pdf`, `900090A11.pdf`, `900110A11.pdf`（共 `4.82 MiB`）。
  - 官方術科與檢定參考 PDF（4 支，Git 追蹤）：`173003B12.pdf` (`3.94 MiB`), `119003B16.pdf`, `參考驗證流程.pdf`, `附錄一、附錄二電子檔.pdf`。
  - 術科題組 1–5 講師講義 PDF（11 支，於 `題組一～五答案/` 且 `.gitignore` 排除，已於 `tmp/ctk-storage-bundle/pdfs/handouts/` 建立 ASCII 安全檔名副本，共 `7.39 MiB`）。
  - 非課綱公文/計畫 PDF（3 支）與 `backend/storage/user-pdfs/student-owner-1/` 測試檔案（68 支 218 B 測試 PDF）。
- **術科網頁與標準解答資產**：
  - `backend/data/practical-ref/`（**127** 支 Git 追蹤檔：`original/` 114 支含已最佳化之題組二 PNG + `teaching/` 13 支修復原始教材瑕疵之覆寫 HTML/HTM）。
  - `frontend/public/practical/`（**120** 支 Git 追蹤檔）。
  - 所有預覽路由（`/api/resources/preview/:edition/:taskNumber/*`、`/api/resources/html/:slug/*`、`/api/resources/sandbox-preview/*`）均強制 `null-origin` 隔離沙盒（無 `allow-same-origin`）。

### 1.3 本機與雲端資源差異及 Storage 上限阻塞
1. **Storage 上傳清查（`tmp/ctk-storage-bundle/`，119 檔 / `252.38 MiB`）**：
   - `upload-staging-storage.ts` 內建 50 MiB Free Plan 單檔防護；**`archives/173003B13-official.7z`（`86.87 MiB`）為唯一超過 50 MiB 的檔案**，在未分卷（`task-1..5.zip` 已分別提供僅 `22.27 MiB`）或未升級/調整前無法整包上傳 Supabase Free Storage。
   - **其餘 118 個檔案**（含 7 個 Web MP3、21 個 PDF、5 個 `task-*.zip`、85 個 unpacked 檔，共 **`165.51 MiB`**）單檔皆小於 `30 MiB`，待使用者設定 Staging Service Role Key 後可分批驗證上傳（總容量仍須與方案配額對照確認）。
2. **Render Ephemeral Disk 持久化風險（關鍵缺口）**：
   - 教師證件上傳已接上私有 Bucket `teacher-verification-docs`，但 **使用者上傳 PDF (`storage/user-pdfs`)、教師考試附件 (`storage/teacher-attachments`)、頭像上傳 (`storage/avatars`)** 目前直接寫入本機容器磁碟，Render 每次重部署皆會清空！**2.0 必須統一規劃移往 Supabase Private Storage Bucket＋後端簽章代理串流**。

---

## 2. 資源 API 與音訊體驗強化規劃

1. **音訊串流統一規範（`GET /api/resources/assets/:assetKey/content`）**：
   - 保持 `Cross-Origin-Resource-Policy: cross-origin`、`Accept-Ranges: bytes` (`206 Partial Content`)、後端 `Readable.fromWeb` 代理支援 `?download=1` 強制 `Content-Disposition: attachment` 檔名。
   - `AudioWaveformPlayer.tsx`：確認行動端與慢速網路下顯示明確「緩衝進度％／時長／載入失敗重試」提示，不可無聲卡死；保留 `0.75x / 1.0x / 1.25x / 1.5x` 倍速記憶。
2. **減少資料冗餘**：統一從 `ctk-resource-manifest.json` 衍生目錄與型錄欄位（目前 P-10 與早期報告 P-11 編號需於文件對齊），避免同時手動改多份 TS/Python/JSON。

---

## 3. 新世代教材與 PDF 智慧閱讀器 2.0 設計藍圖（`PdfViewerPanel.tsx` / `PdfReaderHubPage.tsx`）

現行 `PdfViewerPanel`（3,112 行）已具備 `pdfjs-dist` 本地 Worker、5 頁虛擬畫布視窗、TextLayer 選取、5 色畫筆／螢光／箭頭／文字批註、Undo/Redo 30 步、書籤與閱讀進度 IndexedDB/雲端同步、題庫框選雙向定位與含批註匯出。**2.0 聚焦體驗補齊、效能拆分與多裝置適配**：

| 功能面向 | 現況能力 | 2.0 必須補齊之升級規格 |
|---|---|---|
| **單頁／連續雙模式** | 僅連續垂直捲動（5 頁畫布視窗追蹤頁碼） | 新增**「上下連續捲動」與「左右單頁切換（桌面支援雙頁對開）」一鍵切換**，滿足考卷一頁一題專注刷題需求，並保留手勢滑動與鍵盤 `ArrowLeft/ArrowRight` 翻頁。 |
| **縮放體驗** | 適合寬度 (`width`)、整頁 (`page`)、`±0.18` 按鈕 | 新增 **Pinch-to-Zoom 雙指縮放**（瀏覽模式啟用、繪圖模式鎖定畫布）、**`Ctrl/⌘ + 滾輪` 平滑縮放**、常用比例快捷下拉（75% / 100% / 125% / 150% / 適合寬度 / 適合整頁）。 |
| **全文搜尋強化** | 每頁僅紀錄第 1 筆命中（`1/N`），無文字框高亮 | 升級為**列出單頁多筆命中並依序跳轉**，同時透過 `TextLayer` bounding box **繪製黃色／金色搜尋高亮標記**（與藍色教師題庫框選區分）。 |
| **全螢幕與手機適配** | 基礎 `requestFullscreen()`＋`containerWidth < 760` 下層 340px 抽屜 | 改用 **`BottomSheet` (`MOT-32`) 承載手機端側邊欄**（頁碼縮圖、題庫定位卡、筆記、配對音訊條不擠壓主閱讀畫布），支援橫豎屏與摺疊機展開後 `ResizeObserver` 自動重繪縮放比例＋劉海安全區保護。 |
| **檔案拆分與效能** | 單檔高達 3,112 行且與 Hub 緊耦合 | 依 `vercel-composition-patterns` 將 `PdfViewerPanel.tsx` 拆為：`PdfToolbar`、`PdfCanvasViewport`、`PdfAnnotationLayer`、`PdfSidebarDrawer`、`PdfExportPreviewModal`，降低重渲染並提升維護性。 |
| **PDF×題庫連動深化** | 支援題庫按鈕深層連結 `#resources/pdf/:id?page=X&questionId=Y` | 加強未建索引 PDF 的頁碼記憶回饋，並於 Navbar `#resources` 補齊 `pdf-reader` 高亮顯示。 |
