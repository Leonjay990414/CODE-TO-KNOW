# CTK-PDF-QUESTION-LINK-01-INVENTORY｜題庫、PDF 資源、音訊檔案及雙向對照盤點報告

> - **產出日期**：2026-12-08
> - **工作分支**：`develop`（嚴格維持於本機 PG17 與工作分支，未異動 Production）
> - **核心原則**：不重複建立官方題目、不篡改原始題目與標準答案、不對無法確定之對照猜測標記 `MATCHED`。

---

## 一、題庫與解析盤點總覽（`1,124` 題）

| 職類 / 科目代碼 | 名稱 | 題數 | PostgreSQL 持久化 | 深度解析 / 參考資料 | 對應官方 PDF |
| :--- | :--- | ---: | :--- | :--- | :--- |
| **17300** | 網頁設計丙級專業學科（工作項目 01～04） | **605** | `Question` 表 605 筆 + `QuestionOption` | `QuestionExplanationRecord` 605 筆（6 面向解析） | `173003A17.pdf` (`39` 頁) |
| **90006** | 職業安全衛生共同科目（不分級） | **99** | 由 `commonTheoryQuestionBank.json` 統一整合檢索（註：官方第 29 題刪除） | `commonTheoryExplanations.json` | `900060A10.pdf` (`8` 頁) |
| **90007** | 工作倫理與職業道德共同科目 | **100** | `commonTheoryQuestionBank.json` | `commonTheoryExplanations.json` | `900070A19.pdf` (`12` 頁) |
| **90008** | 環境保護共同科目 | **100** | `commonTheoryQuestionBank.json` | `commonTheoryExplanations.json` | `900080A16.pdf` (`9` 頁) |
| **90009** | 節能減碳共同科目 | **100** | `commonTheoryQuestionBank.json` | `commonTheoryExplanations.json` | `900090A11.pdf` (`9` 頁) |
| **90011** | 資訊相關職類共用工作項目 | **120** | `commonTheoryQuestionBank.json` | `commonTheoryExplanations.json` | `900110A11.pdf` (`12` 頁) |
| **11900** | 電腦軟體設計丙級 | `0`（本機 PG17 尚未匯入） | 誠實顯示未匯入 | 僅具官方術科參考 PDF `119003B16.pdf` | `119003B16.pdf` (`28` 頁) |

---

## 二、全站納管 PDF 資源清單與文字層 / 題庫對照狀態（共 21 份核心教材＋3 份專案文件）

> 對照狀態定義：`MATCHED`（高度確定並已建立 `VERIFIED` 雙向座標）、`NEEDS_REVIEW`（含待人工複核條目）、`UNMATCHED`（純講義/術科試題本/未建立題目框選）、`NOT_AVAILABLE`（缺原始檔）。

| PDF Resource Key | 檔名 | 類型 | 頁數 | 文字層 / 掃描型 | `VERIFIED` | `NEEDS_REVIEW` | 對照狀態 |
| :--- | :--- | :--- | ---: | :--- | ---: | ---: | :---: |
| `pdfs-theory-173003a17.pdf` | `173003A17.pdf` | 學科官方題庫 | 39 | 39/39 頁文字層（非掃描） | **603** | 0（另 2 題保留待手動確認） | **MATCHED**（603 題已建） |
| `pdfs-theory-900060a10.pdf` | `900060A10.pdf` | 共同科目題庫 | 8 | 8/8 頁文字層（非掃描） | **99** | 0 | **MATCHED** |
| `pdfs-theory-900070a19.pdf` | `900070A19.pdf` | 共同科目題庫 | 12 | 12/12 頁文字層（非掃描） | **100** | 0 | **MATCHED** |
| `pdfs-theory-900080a16.pdf` | `900080A16.pdf` | 共同科目題庫 | 9 | 9/9 頁文字層（非掃描） | **97** | **3** | **NEEDS_REVIEW** |
| `pdfs-theory-900090a11.pdf` | `900090A11.pdf` | 共同科目題庫 | 9 | 9/9 頁文字層（非掃描） | **99** | 0（另 1 題保留待手動） | **MATCHED**（99 題已建） |
| `pdfs-theory-900110a11.pdf` | `900110A11.pdf` | 資訊共用科目 | 12 | 12/12 頁文字層（非掃描） | **120** | 0 | **MATCHED** |
| `pdfs-practical-official-173003b12.pdf` | `173003B12.pdf` | 術科官方試題本 | 66 | 66/66 頁文字層（非掃描） | 0 | 0 | **UNMATCHED**（待教師手動框選術科規格） |
| `pdfs-practical-official-119003b16.pdf` | `119003B16.pdf` | 他職類術科參考 | 28 | 27/28 頁文字層 | 0 | 0 | **UNMATCHED** |
| `pdfs-practical-official-verify-flow.pdf` | `verify-flow.pdf` | 參考驗證流程 | 7 | 5/7 頁文字層 | 0 | 0 | **UNMATCHED** |
| `pdfs-practical-official-appendix-1-2.pdf` | `appendix-1-2.pdf` | 附錄一二電子檔 | 2 | 2/2 頁文字層 | 0 | 0 | **UNMATCHED** |
| `pdfs-handouts-task-1-part-1.pdf` | `task-1-part-1.pdf` | 題組一講義 1 | 6 | 6/6 頁文字層（非掃描） | 0 | 0 | **UNMATCHED** |
| `pdfs-handouts-task-1-part-2.pdf` | `task-1-part-2.pdf` | 題組一講義 2 | 6 | 6/6 頁文字層（非掃描） | 0 | 0 | **UNMATCHED** |
| `pdfs-handouts-task-2-part-1.pdf` | `task-2-part-1.pdf` | 題組二講義 1 | 5 | 5/5 頁文字層（非掃描） | 0 | 0 | **UNMATCHED** |
| `pdfs-handouts-task-2-part-2.pdf` | `task-2-part-2.pdf` | 題組二講義 2 | 6 | 6/6 頁文字層（非掃描） | 0 | 0 | **UNMATCHED** |
| `pdfs-handouts-task-2-part-3.pdf` | `task-2-part-3.pdf` | 題組二講義 3 | 4 | 4/4 頁文字層（非掃描） | 0 | 0 | **UNMATCHED** |
| `pdfs-handouts-task-3-part-1.pdf` | `task-3-part-1.pdf` | 題組三講義 1 | 4 | 4/4 頁文字層（非掃描） | 0 | 0 | **UNMATCHED** |
| `pdfs-handouts-task-3-part-2.pdf` | `task-3-part-2.pdf` | 題組三講義 2 | 4 | 4/4 頁文字層（非掃描） | 0 | 0 | **UNMATCHED** |
| `pdfs-handouts-task-4-part-1.pdf` | `task-4-part-1.pdf` | 題組四講義 1 | 5 | 5/5 頁文字層（非掃描） | 0 | 0 | **UNMATCHED** |
| `pdfs-handouts-task-4-part-2.pdf` | `task-4-part-2.pdf` | 題組四講義 2 | 6 | 6/6 頁文字層（非掃描） | 0 | 0 | **UNMATCHED** |
| `pdfs-handouts-task-5-part-1.pdf` | `task-5-part-1.pdf` | 題組五講義 1 | 4 | 4/4 頁文字層（非掃描） | 0 | 0 | **UNMATCHED** |
| `pdfs-handouts-task-5-part-2.pdf` | `task-5-part-2.pdf` | 題組五講義 2 | 4 | 4/4 頁文字層（非掃描） | 0 | 0 | **UNMATCHED** |

> 另查專案根目錄 3 份行政／計畫 PDF（`計劃書.pdf` 11p、`1834247_有字號_奉核_115學年度技術型高中自主學習GoAI成果競賽實施計畫.pdf` 8p、`新北市115學年度技術型高中自主學習Go_AI成果競賽實施計畫公文.pdf` 4p）亦皆具可提取文字層，屬計畫行政檔，不納入考題對應；教師／管理員／學生後續可透過 `/api/pdfs/upload` 上傳自有或掃描 PDF（系統自動判定 `isScanned` 並保留 `ocrStatus = NEEDS_OCR_OR_MANUAL`，配合教師手動框選工具建立連結）。

---

## 三、全站音訊資源與配對盤點（含無法線上播放根因）

1. **原先無法直接線上播放之三大根因**：
   - `GET /api/resources/assets/:assetKey/content` 原強制套用 `authenticate` 中介軟體，且 `AudioPairingPlayer.tsx` 將播放器鎖定於 `isAuthenticated`，使未登入使用者與匿名測試情境完全無法播放教材音訊。
   - `buildCuratedAssetMap()`（[resource.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource.service.ts)）未將 `manifest.audioPairings` 的 3 個術科轉碼檔（`audio/practical/park-web.mp3`、`0401-web.mp3`、`0501-web.mp3`）註冊進 `audioTracks`，造成題組 3/4/5 找不到 `audioAsset`。
   - 原始檔 `park.mp3` / `0401.mp3` / `0501.mp3`（517 KB / 474 KB）實際檔頭為 `ftypisom`（ISO-MP4 / M4A `audio/mp4`）誤存 `.mp3` 副檔名，若未走 `-web.mp3` 轉碼檔且未偵測 Magic Bytes 即易觸發解碼錯誤。

2. **音訊實測清單**：
   - **已就緒可播（7 軌 Web MP3，`ID3 / audio/mpeg`）**：
     - `audio-theory-900060a19-web.mp3`（20.87 MB、`PROBABLE` 待教師複核版次）
     - `audio-theory-900070a18-web.mp3`（29.54 MB、`PROBABLE`）
     - `audio-theory-900080a15-web.mp3`（21.61 MB、`PROBABLE`）
     - `audio-theory-900090a12-web.mp3`（23.37 MB、`PROBABLE`）
     - `audio-practical-park-web.mp3`（4.00 MB、題組三 `CONFIRMED`）
     - `audio-practical-0401-web.mp3`（4.00 MB、題組四 `CONFIRMED`）
     - `audio-practical-0501-web.mp3`（3.67 MB、題組五 `CONFIRMED`）
   - **原始參考檔備援（`ftypisom / audio/mp4`）**：`backend/data/practical-ref/original/set3/others/park.mp3`、`set4/music/0401.mp3`、`set5/music/0501.mp3`（已於後端補入 `detectActualMimeType` 自動修正 `Content-Type` 與 Range 串流）。
   - **確認無音檔科目（`NOT_AVAILABLE`）**：`173003A17.pdf`（17300 專業學科）、`900110A11.pdf`（90011 共用科目）以及 `119003B16.pdf`、`題組一／二` 均無對應語音檔，系統誠實顯示 `UNMATCHED` 而不錯誤配對。
