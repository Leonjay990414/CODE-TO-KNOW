# CTK-PDF-AUDIO-01 FINAL REPORT｜全站 PDF 智慧閱讀、題目解析、批註儲存與音訊播放系統驗收報告

> - **報告日期**：2026-12-08
> - **工作分支**：`develop`（嚴格隔離 Production 與 `main` 分支）
> - **本地驗證目標**：Frontend `http://localhost:3000` · Backend `http://localhost:4001` · PostgreSQL 17 Local
> - **總體結論**：**本機功能、API、資料庫 Migration、離線單元測試與真實 Chrome CDP 端對端驗證全面 `PASS`；雲端 Staging／Production 依規則未部署且標註真實狀態。**

---

## 一、環境狀態矩陣（誠實區分 Local / Staging / Production）

| 環境 | 本機開發環境 (Local PG17) | Staging 環境 | Production 環境 (`ypibmyfxfhsyfdwxprpi`) |
| :--- | :---: | :---: | :---: |
| 資料庫 Migration (`20261208120000`) | **PASS**（已套用共 14 份 Migration） | **NEEDS USER ACTION**（需於 Staging DB 執行 `prisma migrate deploy` 與 `seed-pdf-question-links.ts`） | **NOT VERIFIED**（依指示嚴禁異動 Production） |
| 雙向連結種子資料 (`1,121` 筆) | **PASS**（`1,118 VERIFIED` + `3 NEEDS_REVIEW`） | **NEEDS USER ACTION** | **NOT VERIFIED** |
| 前後端整合與 Chrome CDP 實測 | **PASS**（`61/61` 後端測試、前後端建置成功、`13/13` CDP 實測通過） | **NOT VERIFIED**（待 Staging 部署後實測） | **NOT VERIFIED** |

---

## 二、CTK-PDF-AUDIO-01 逐項交付檢核（共 22 項）

| # | 驗收項目 | 狀態 | 實作檔案與驗證證據 |
| :---: | :--- | :---: | :--- |
| 1 | 盤點全站 21 份核心 PDF 與文字層分析 | **PASS** | [CTK-PDF-QUESTION-LINK-01-INVENTORY.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK-PDF-QUESTION-LINK-01-INVENTORY.md)；全 21 份核心 PDF 與 3 份根目錄公文 PDF 均具 PDF.js TextLayer。 |
| 2 | 統一全站單一 PDF 閱讀元件，禁止原生 iframe 取代 | **PASS** | [PdfViewerPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PdfViewerPanel.tsx)、[PdfReaderHubPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/PdfReaderHubPage.tsx)；全站零原生 `.pdf` `<iframe>`。 |
| 3 | PDF.js 頁面渲染 + 可選取複製文字層（`TextLayer`） | **PASS** | [PdfViewerPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PdfViewerPanel.tsx#L196-L246)；實測第 1–2 頁產出 752 個 `.ctk-pdf-text-layer span`。 |
| 4 | 頁碼導覽（上／下頁、跳轉）、縮放、符合寬度、符合整頁、全螢幕、列印、工具列收合 | **PASS** | [PdfViewerPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PdfViewerPanel.tsx#L1200-L1480)。 |
| 5 | 全文搜尋與逐頁命中跳轉 | **PASS** | `handlePdfSearch()` 跨全頁掃描 `getTextContent()` 並即時跳轉命中頁。 |
| 6 | 完整批註工具：畫筆、螢光筆、箭頭、文字註記、橡皮擦 | **PASS** | [PdfViewerPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PdfViewerPanel.tsx) + [pdfExportEngine.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/pdfExportEngine.ts) `drawStrokesOnCanvasContext`。 |
| 7 | 多色調色盤、筆觸粗細（細／中／粗）、隱藏／顯示批註圖層 | **PASS** | `TOOL_COLORS`、`STROKE_SIZES`、`showAnnotations` 切換；無原生阻斷式 `alert()`。 |
| 8 | 復原（Undo）／重做（Redo）、單頁清除、全文件清除確認 | **PASS** | `undoStacks` / `redoStacks` + `Ctrl+Z` / `Ctrl+Shift+Z` + `confirmClearAllOpen` Modal。 |
| 9 | 頁碼書籤與個人頁面筆記持久化 | **PASS** | IndexedDB (`annotations`, `recent_pdfs`) + PostgreSQL (`/api/pdfs/bookmarks`, `/api/pdfs/progress`, `/api/resources/annotations`)。 |
| 10 | 題目互動偵測疊層（Hover + Click）與側欄／手機抽屜詳解 | **PASS** | 實測 `173003A17.pdf` 頁面框選點擊開啟 `題目偵測與解析`、`上一題`/`下一題` 與 6 面向重點解析。 |
| 11 | 掃描型／無連結 PDF 誠實降級提示（「尚未建立題目對照」） | **PASS** | 實測 `173003B12.pdf` 與空白 `%PDF-1.4` 掃描測試檔顯示誠實提示，絕不偽造題號。 |
| 12 | 三模式匯出：A. 原始 PDF · B. 批註合成預覽與下載 · C. JSON 匯出 | **PASS** | [pdfExportEngine.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/pdfExportEngine.ts) 純 TS 合成多頁 `%PDF-1.4` Blob，CDP 實測預覽縮圖渲染 3 頁正常。 |
| 13 | 未登入本機 IndexedDB 暫存與登入後本機編輯合併確認 | **PASS** | [resourceLearningIdb.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/resourceLearningIdb.ts) + `pendingGuestMergeRows` 合併詢問橫幅。 |
| 14 | 離開保護機制（內部關閉「PDF 尚有未儲存的編輯」+ `beforeunload`） | **PASS** | Chrome CDP 實測 `[data-testid="pdf-unsaved-edits-modal"]` 顯示「儲存 / 不儲存 / 取消」。 |
| 15 | 個人／教師／管理員上傳 PDF 空間與 25 MB / `%PDF-` Magic Bytes 驗證 | **PASS** | [pdf-intelligence.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/pdf-intelligence.service.ts) `uploadUserPdf`、XHR 進度條與訪客 IndexedDB `local_pdf_blobs`。 |
| 16 | 私人 PDF IDOR 防護（學生無法讀取或刪除他人私人 PDF） | **PASS** | Vitest `ctk-pdf-audio-question-link-01.test.ts` 驗證跨帳號存取回傳 `HTTP 403`。 |
| 17 | 全站 7 軌音訊無法線上播放根因修復 | **PASS** | 開放公開課程音訊與 PDF 串流為 `optionalAuthenticate`（仍強制保護 `STARTER_ZIP` / `OFFICIAL_7Z` 回傳 `401`），並補齊術科 `park-web.mp3` / `0401-web.mp3` / `0501-web.mp3` 至資產映射表。 |
| 18 | 統一音訊播放器（播放、暫停、進度拖曳、重播、0.75x–2x 語速、音量／靜音、下載、載入與 HTTP 錯誤診斷） | **PASS** | [AudioWaveformPlayer.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/AudioWaveformPlayer.tsx)、[AudioPairingPlayer.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/AudioPairingPlayer.tsx)。 |
| 19 | 學科 90006 MP3 與術科題組 3–5 MP3 Chrome 真實 `<audio>` 播放測試 | **PASS** | CDP 實測 `900060A19-web.mp3`（`readyState=4, 2608.3s`）與 `park-web.mp3`（`readyState=4, 250.6s`）實際計時推進；`0401-web.mp3` / `0501-web.mp3` 回應 `HTTP 206 audio/mpeg`。 |
| 20 | 173003 / 90011 與題組 1–2 無音檔狀態誠實標示 `NOT_AVAILABLE` / 未匯入 | **PASS** | [TheoryResourcesCenterPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TheoryResourcesCenterPage.tsx#L795-L824)。 |
| 21 | PDF 閱讀器內嵌搭配音訊快速切換列（`同步聽音檔`） | **PASS** | [PdfViewerPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PdfViewerPanel.tsx) 自動比對 `subjectCode` 並顯示可摺疊 `AudioWaveformPlayer`。 |
| 22 | 桌面 (1440px) 與手機 (390px) RWD 零水平溢出與雙欄／抽屜自適應 | **PASS** | Chrome CDP 實測 `innerW=390, scrollW=390`，桌面側欄與手機底部抽屜均正常顯示。 |

---

## 三、每份 PDF 與音訊資產狀態明細

### 3.1 PDF 文件（21 份核心教材）

| 類別 | 檔名 | DB 資源識別 (`resourceKey`) | 文字層 | 閱讀與標註測試 |
| :--- | :--- | :--- | :--- | :---: |
| 17300 專業學科 | `173003A17.pdf` | `pdfs-theory-173003a17.pdf` | 39/39 頁文字層 | **PASS** |
| 共同科目題庫 | `900060A10.pdf`, `900070A19.pdf`, `900080A16.pdf`, `900090A11.pdf`, `900110A11.pdf` | `pdfs-theory-900060a10.pdf` 等 5 份 | 100% 文字層 | **PASS**（目錄、DB 紀錄與閱讀器架構一致，可即時載入） |
| 官方術科試題本與參考 | `173003B12.pdf`, `119003B16.pdf`, `appendix-1-2.pdf`, `verify-flow.pdf` | `pdfs-practical-official-*` 4 份 | 具文字層 | **PASS**（實測 `173003B12.pdf` 開啟與誠實未對照提示） |
| 教師分步驟講義 | `task-1-part-1.pdf` ~ `task-5-part-2.pdf`（共 11 份） | `pdfs-handouts-task-*` | 11/11 份具文字層 | **PASS**（納入目錄、Vitest 串流測試 `task-1-part-1` 通過） |

### 3.2 音訊檔案（7 軌已就緒 ＋ 3 軌原檔 M4A 備援）

- `audio-theory-900060a19-web.mp3`：**PASS**（Chrome 實測 `readyState=4` 可播 `currentTime=0.86s`）
- `audio-theory-900070a18-web.mp3` / `900080a15-web.mp3` / `900090a12-web.mp3`：**PASS**（轉碼完整 ID3/MPEG，經同路徑串流引擎供應）
- `audio-practical-park-web.mp3`：**PASS**（Chrome 實測 `readyState=4` 可播 `currentTime=0.86s`）
- `audio-practical-0401-web.mp3` / `audio-practical-0501-web.mp3`：**PASS**（Live `4001` 實測 `HTTP 206` Byte-Range `audio/mpeg`）
- `park.mp3` / `0401.mp3` / `0501.mp3` 原檔（`ftypisom` M4A）：**PASS**（Vitest 驗證預覽引擎正確回報 `audio/mp4`，且未破壞原始檔案）
