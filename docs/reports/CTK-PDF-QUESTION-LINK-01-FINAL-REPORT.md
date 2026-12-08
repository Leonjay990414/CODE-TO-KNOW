# CTK-PDF-QUESTION-LINK-01 FINAL REPORT｜全站 PDF × 題庫雙向定位、同步跳轉與教師框選管理系統驗收報告

> - **報告日期**：2026-12-08
> - **工作分支**：`develop`（嚴格隔離 Production 與 `main` 分支）
> - **總體結論**：**本機 PostgreSQL Schema Migration、自動對照種子管線、雙向查詢／變更 API、RBAC 防護、前後端建置與 Chrome CDP 端對端測試全面 `PASS`。**

---

## 一、CTK-PDF-QUESTION-LINK-01 逐項檢核清單（共 15 項）

| # | 交付與功能項目 | 狀態 | 實作依據與實測數據 |
| :---: | :--- | :---: | :--- |
| 1 | 完整盤點題庫 (`1,124` 題) 與 21 份教材 PDF 文字層特性 | **PASS** | [CTK-PDF-QUESTION-LINK-01-INVENTORY.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK-PDF-QUESTION-LINK-01-INVENTORY.md) |
| 2 | 獨立資料表設計：`PdfResource`, `PdfQuestionLink`, `PdfBookmark`, `PdfReadingProgress`, `PdfUploadRecord` | **PASS** | [schema.prisma](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/schema.prisma)；Migration `20261208120000_add_ctk_pdf_question_link_and_audio` 已套用；70 個資料表全數納入 [ownership.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/utils/ownership.ts) 清單。 |
| 3 | 正規化頂左座標系 (`0..1`) 與多版次定位隔離 (`pdfVersion`) | **PASS** | 儲存 `x, y, width, height` (`NORMALIZED_TOP_LEFT_V1`)，支援多版次保留與不覆寫舊版紀錄。 |
| 4 | 嚴禁對不確定/無文字頁猜測對照，誠實區分 `VERIFIED` / `NEEDS_REVIEW` / `UNMATCHED` | **PASS** | `seed-pdf-question-links.ts` 產出 `1,118 VERIFIED` ＋ `3 NEEDS_REVIEW`（`900080A16.pdf` 待複核）；15 份術科/講義 PDF 誠實維持 0 筆猜測對照。 |
| 5 | `PDF -> 題庫` 正向 API (`GET /api/pdf-resources/:id/questions`) | **PASS** | 未登入及學生僅取得非拒絕連結（`NEEDS_REVIEW` 帶 `unverifiedCandidateOnly` 警示）；教師/管理員可篩選全狀態。 |
| 6 | `題庫 -> PDF` 反向 API (`GET /api/questions/:id/pdf-links`) | **PASS** | 實測 `q17300-01-001` 精準回傳 `pdfs-theory-173003a17.pdf` 第 2 頁與框選座標；支援多份 PDF 回傳。 |
| 7 | `PDFViewerPanel` 畫面題目熱區 Overlay（Hover Tooltip + 點擊跳轉解析） | **PASS** | [PdfViewerPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PdfViewerPanel.tsx)；CDP 實測第 2 頁渲染 39 處熱區，懸停顯示「第 X 題｜相關題目已找到」。 |
| 8 | 桌面右側解析側欄與手機底部抽屜（題幹、選項、正解開關、詳解、上一題／下一題） | **PASS** | 外層容器 `ResizeObserver` (`< 760px`) 控制雙欄／抽屜自動切換；CDP 實測桌面 (`1440px`) 與手機 (`390px`) 均通過。 |
| 9 | 統一深度解析與學科題庫「查看原始教材」反向跳轉按鈕與多 PDF 選擇器 | **PASS** | [QuestionPdfJumpButton.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/QuestionPdfJumpButton.tsx)，整合於 [DeepExplanationAiPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/theory/DeepExplanationAiPanel.tsx)、[TheoryPracticePage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TheoryPracticePage.tsx) 及 [TheoryResourcesCenterPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TheoryResourcesCenterPage.tsx)。 |
| 10 | 全站統一 PDF 深層路由 `#resources/pdf/:resourceId?page=X&questionId=Y` 與「返回題目解析」 | **PASS** | [NavigationContext.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/context/NavigationContext.tsx)、[App.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/app/App.tsx)、[PdfReaderHubPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/PdfReaderHubPage.tsx)。 |
| 11 | 掃描型 PDF 自動偵測誠實降級 (`isScanned=true`, `ocrStatus=NEEDS_OCR_OR_MANUAL`) | **PASS** | 後端上傳與 `auto-detect` 檢測無文字層時不偽造 OCR 結果，前端顯示「尚未建立題目對照」。 |
| 12 | 教師／管理員「PDF 題目定位管理」互動框選中心（拖曳移動、縮放、手動新增、Undo、批次確認、刪除） | **PASS** | [TeacherPdfQuestionLinkPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/teacher/TeacherPdfQuestionLinkPanel.tsx)，雙重整合於 [TeacherDashboardPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TeacherDashboardPage.tsx) 與 [AdminDashboardPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/AdminDashboardPage.tsx) (`#admin/pdf-links`)。 |
| 13 | PDF 版本控管 (`POST /api/pdf-resources/:id/bump-version`) 與防誤判轉複核機制 | **PASS** | 版本遞增同時將舊版關聯複製並重設為 `NEEDS_REVIEW`，須經教師人工複核才生效。 |
| 14 | 嚴格 RBAC 與 CSRF 防護（學生與訪客禁止寫入、修改、刪除或批次確認對照） | **PASS** | Vitest 與 Live PostgreSQL 實測學生送出 `POST /api/pdf-question-links` 回傳 `HTTP 403`。 |
| 15 | 操作稽核日誌 (`AuditLog`) 完整寫入 | **PASS** | `PDF_QUESTION_LINK_CREATED`、`PDF_QUESTION_LINK_UPDATED`、`PDF_QUESTION_LINK_DELETED`、`PDF_QUESTION_LINKS_BATCH_REVIEWED`、`USER_PDF_UPLOADED`。 |

---

## 二、雙向連動具體實測路徑（可立即複驗）

1. **正向路徑（`PDF -> 題庫解析 -> 題庫中心`）**：
   - 開啟 `#resources/pdf/pdfs-theory-173003a17.pdf?page=2`
   - 於 PDF 頁面點擊第 1 題框選熱區 -> 右側欄即時呈現 `17300-01 · 第 1 題` 題幹、四個選項與「查看標準答案與重點解析」 -> 點擊「前往完整題庫」可直接跳轉並展開 `#resources/theory?track=173003&questionId=q17300-01-001&fromPdf=pdfs-theory-173003a17.pdf&fromPage=2`，並提供「返回 PDF 第 2 頁」按鈕。
2. **反向路徑（`題庫 -> 查看原始教材 PDF 指定頁碼 -> 返回題目解析`）**：
   - 開啟 `#resources/theory` 或 `#theory` 任一已作答題目（例如 `q17300-01-001`）
   - 點擊「查看原始教材（`173003A17.pdf` · 第 2 頁）」 -> 自動跳轉 `#resources/pdf/pdfs-theory-173003a17.pdf?page=2&questionId=q17300-01-001&returnTo=...` -> 自動捲動至第 2 頁、框選該題並展開詳解，點擊標題列「返回題目解析」即可回到原頁面（若 PDF 尚有未儲存批註則彈出三選一提示 Modal）。
3. **教師管理路徑（`#teacher` / `#admin/pdf-links`）**：
   - 登入教師或管理員帳號 -> 進入「教師中心 > PDF 題目定位管理」或「管理後台 > 教學與學習監控 > PDF 題目定位管理」 -> 可切換各份 PDF、點擊「新增題目框選」於 PDF Canvas 上拖曳繪製方框、拖曳調整現有框選座標與大小、搜尋題庫綁定、批次確認待複核項目或發佈新版次。

---

## 三、待人工與雲端推進事項（誠實揭露）

1. **Staging 部署與資料同步 (`NEEDS USER ACTION`)**：
   - 本次 Migration `20261208120000_add_ctk_pdf_question_link_and_audio` 與 `1,121` 筆種子定位僅執行於本機 PG17；將 `develop` 推送至 GitHub 並部署至 Render Staging 後，須於 Staging 環境執行 `prisma migrate deploy` 及 `npx tsx backend/prisma/seed-pdf-question-links.ts`。
2. **900080A16.pdf 3 筆 `NEEDS_REVIEW` 與 `173003A17` / `900090A11` 個別題號微調**：
   - 共 3 筆自動對照分數低於 `0.85` 已誠實標記為 `NEEDS_REVIEW`，另 `173003A17.pdf` 尚有 2 題及 `900090A11.pdf` 尚有 1 題未達自動對照門檻，可由教師透過「PDF 題目定位管理」畫面手動框選確認。
3. **Production 環境 (`NOT VERIFIED`)**：
   - 依規範未合併至 `main`、未連線或異動 Production Supabase (`ypibmyfxfhsyfdwxprpi`)，亦未執行正式站部署。
