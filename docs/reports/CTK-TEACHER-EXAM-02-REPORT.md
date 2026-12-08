# CTK-TEACHER-EXAM-02｜教師六階段組卷精靈、亂碼清理、真檔匯出、附件上傳與全站提示系統驗收報告

> - **任務代號**：`CTK-TEACHER-EXAM-02`
> - **產出日期**：2026-12-08
> - **工作分支**：`develop`（嚴格維持僅於 `develop`；不觸及 `main`、不部署 Production、不異動 Production 資料庫）

---

## 01. 任務目標與執行摘要

| 核心交付項目 | 實作機制 | 驗證狀態 |
| :--- | :--- | :--- |
| 資料庫官方模擬卷標題亂碼修復與防護 | PostgreSQL Migration `20261208000000_fix_official_mock_mojibake`＋後端 `sanitizePaperTitle`＋全專案 UTF-8 掃描 | **PASS** |
| 教師端 6 階段 `StepProgressBar` 組卷精靈 | 階段 `01 基本資料`～`06 儲存發布匯出`＋`localStorage` 自動草稿＋範本儲存＋手動排序＋即時右側規格卡 | **PASS** |
| 無外部套件真二進位文件匯出引擎 | 純 Node `node:zlib` PKZIP + OOXML（`.docx` / `.xlsx`）+ CJK `UniCNS-UTF16-H` `.pdf` + BOM CSV | **PASS** |
| 教師私人教學附件拖放上傳與資安防護 | `FileDropUpload.tsx` + `XMLHttpRequest.upload.onprogress` + Magic Bytes 校驗 + 阻擋 `<script>` 酬載 | **PASS** |
| 全站共享 `ToastProvider` 與旋轉漸層邊框 | 右下角最多 3 筆堆疊（`3.4s` 自動退場）＋CSS `@property --ctk-border-angle`（含 `@supports` 降級） | **PASS** |

---

## 02. 資料庫亂碼排查、Migration 修復與掃描結果

1. **問題位置與原始亂碼**：
   - 於 PostgreSQL `ExamPaper` 資料表 `id = 'paper-17300-official-80'` 發現標題因早期編碼轉存產生 CP950/UTF-8 亂碼字串 `"????17300 蝬脤?閮剛?銝? ?函?摮貊?璅⊥閰血"`。
2. **修復方法**：
   - 新增 Prisma Migration：[migration.sql](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/migrations/20261208000000_fix_official_mock_mojibake/migration.sql) 並已套用至本地 PostgreSQL 17（Exit Code `0`）。
   - 於後端 [teacher-exam.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/teacher-exams/teacher-exam.service.ts) 加入 `sanitizePaperTitle` 防護機制。
3. **實際資料庫現況查詢確認**：
   - 查詢 `paper-17300-official-80` 回傳：`{ id: "paper-17300-official-80", title: "勞動部 17300 網頁設計丙級 全真學科模擬試卷", paperMode: "OFFICIAL_MOCK", totalQuestions: 80 }`。
   - 程式碼全域掃描 `scan_mojibake.cjs` 回報 `TOTAL_MOJIBAKE_HITS: 0`，CDP 頁面檢查 `hasGarbledText: false`、`hasCleanOfficialTitle: true`（**PASS**）。

---

## 03. 教師六階段組卷精靈（Step Progress Wizard）實作詳情

- **元件位置**：[TeacherExamPaperCenterPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/teacher/TeacherExamPaperCenterPanel.tsx) 結合 [InteractiveMotions.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/motion/InteractiveMotions.tsx) 之 `StepProgressBar`（動態 `--step-count` CSS 變數支持 6 步驟）：
  1. **01 基本資料**：試卷名稱、描述、所屬職類（依 PG17 實有職類顯示，預設 `17300`）、限時、及格分數、預設題分。
  2. **02 題庫來源**：支援官方題庫、教師自建題庫與混合出題設定，並提供配分試算與試卷規則設定入口。
  3. **03 選題與配分**：勾選題目、單題分數微調與手動上下調整題序。
  4. **04 試卷規則**：設定題序／選項隨機模式、解析／正解顯示政策、允許重測與開放起訖時段。
  5. **05 預覽確認**：核對右側即時 Live Spec 摘要、總題數、總分及規範配比。
  6. **06 儲存發布匯出**：儲存寫入 PostgreSQL 並鎖定初始版本 `v1`，支援另存範本（Template）、自動本機草稿（`localStorage`）、版本建立／封存／複製／版本差異比對、班級派卷與 Word/PDF/Excel/CSV 匯出。
- **視覺驗證**：[e2e_repair02_teacher_exam_1440.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/e2e_repair02_teacher_exam_1440.png) 實拍呈現 6 步驟進度條與 PostgreSQL 寫入完成 Toast。

---

## 04. 純 Node 真二進位文件匯出引擎架構（Word / PDF / Excel / CSV）

- **引擎檔案**：[exam-export.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/teacher-exams/exam-export.service.ts)（**零新增外部相依套件**，直接基於 Node.js 內建 `node:zlib` 實作 CRC32 與 PKZIP Deflate 歸檔）：
  1. **Word 試卷（`.docx`）**：生成符合 OOXML 規範（`[Content_Types].xml`、`_rels/.rels`、`word/document.xml`）之真正 `.docx` 壓縮檔；支援學生版（隱藏解答）與教師解答版（附正解與解析）。
  2. **繁體中文 PDF（`.pdf`）**：生成 PDF 1.4 規格，嵌入標準 CJK CID 字型 `MSung-Light` + `UniCNS-UTF16-H` 編碼，無亂碼支援試卷、成績分析與題庫列表匯出，且經 `pdfjs-dist` 解析驗證可讀。
  3. **Excel 工作表（`.xlsx`）**：生成標準 OpenXML Spreadsheet（`xl/workbook.xml`、`xl/worksheets/sheet1.xml`、`xl/styles.xml`），適用於成績分析、題庫清冊與班級名冊匯出。
  4. **安全 CSV（`.csv`）**：輸出 UTF-8 BOM（`\uFEFF`）編碼，並針對開頭含 `=`、`+`、`-`、`@` 之儲存格做公式注入中和保護（Formula Injection Mitigation）。

---

## 05. 真二進位匯出 API 與實機檔案驗證數據

| 匯出項目 / 角色版本 | HTTP 狀態 | 實測位元組數 | 二進位簽章 / 格式驗證 | 權限防護 |
| :--- | :--- | :--- | :--- | :--- |
| 試卷 Word 學生版 (`docxStu`) | `200` | `7,048 B` | `PK\x03\x04` (OOXML ZIP) | 教師本人 / Admin |
| 試卷 Word 教師詳解版 (`docxTch`) | `200` | `7,294 B` | `PK\x03\x04` (含解答段落) | 教師本人 / Admin（學生與跨師 `403`） |
| 試卷 PDF 教師詳解版 (`pdfTch`) | `200` | `34,956 B` | `%PDF-`（CJK Adobe-CNS1，Vitest 以 `pdfjs-dist` 解析通過） | 教師本人 / Admin（學生與跨師 `403`） |
| 試卷成績分析 Excel (`xlsxAna`) | `200` | `2,685 B` | `PK\x03\x04` (OOXML Spreadsheet) | 教師本人 / Admin |
| 班級學生名冊 Excel (`rosterXlsx`) | `200` | `2,575 B` | `PK\x03\x04` | 該班授課教師 / Admin |
| 題庫匯出（`.xlsx` / `.csv` / `.pdf`） | Vitest 覆蓋 | 實測產出 | `PK\x03\x04` / UTF-8 BOM / `%PDF-` | `TEACHER` / `ADMIN` |

- `OFFICIAL_MOCK`（如 `paper-17300-official-80`）於匯出時亦支援安全回退題目項目載入，確保官方全真模擬卷可同樣產出 `.docx` / `.pdf` / `.xlsx`（由 [teacher-exam.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/teacher-exams/teacher-exam.service.ts) `exportExamPaper` 提供）。

---

## 06. 教師私人教學附件拖放上傳（File Drop Upload）與資安機制

1. **元件與 API 串接**：
   - 前端元件：[FileDropUpload.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/common/FileDropUpload.tsx) 支援拖放區域（`dragging`／`justDropped` 視覺回饋）與點擊選檔，並透過 [api.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts) `uploadTeacherAttachmentWithProgress` 使用 `XMLHttpRequest.upload.onprogress` 回報真實上傳百分比。
   - 後端服務與路由：[teacher-attachment.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/teacher-exams/teacher-attachment.service.ts)、[teacher-exam.controller.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/teacher-exams/teacher-exam.controller.ts)、[teacher-exam.routes.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/teacher-exams/teacher-exam.routes.ts) 提供 `POST /api/teacher/attachments`、`GET /api/teacher/attachments`、`GET /api/teacher/attachments/:id/download`、`DELETE /api/teacher/attachments/:id`。
2. **多層安全驗證**：
   - 白名單副檔名：`ALLOWED_TEACHER_ATTACHMENT_EXTS` 僅允許 `.pdf`、`.png`、`.jpg`、`.jpeg`、`.webp`、`.txt`、`.csv`、`.json`，單檔預設上限 `5 MB`（`MAX_BYTES_DEFAULT = 5 * 1024 * 1024`）。
   - Magic Bytes 驗證（`detectMimeFromMagicBytes`）：檢查二進位表頭而非僅信任檔名或 `Content-Type`。
   - 文字內容消毒（`isSafeUtf8TextBuffer`）：檢查 NUL Byte、`U+FFFD` 解碼錯誤，並明確拒絕包含 `<script`、`javascript:` 或 `onerror=` 之文字檔酬載。
   - 實體檔案儲存於私有目錄 `backend/storage/teacher-attachments/<teacherId>/`（已加入 [`.gitignore`](file:///c:/Users/user/Documents/CODE-TO-KNOW/.gitignore) 排除 Git 追蹤），下載需通過授權及所有權驗證。
3. **實測證據**：
   - `upOk.success: true`（合法附件成功儲存並列於教師清單）。
   - `upBad.status: 400`（含 `<script>` 之惡意文字上傳測試遭後端明確攔截；Vitest 單元測試亦覆蓋此斷言）。

---

## 07. 全站 Toast 提示堆疊系統（Toast Stack）

- **實作檔案**：[ToastProvider.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/common/ToastProvider.tsx)，已全域掛載於 [App.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/app/App.tsx)。
- **規格與行為**：
  - 支援 `'success' | 'warning' | 'error' | 'info'` 4 種語意樣式與關閉按鈕。
  - 右下角堆疊最多保留 **3 筆**（`next.slice(-3)`），預設 `DEFAULT_DURATION_MS = 3400` 自動退場（錯誤／驗證警示可設 `persistent: true` 持續顯示）。
- **接入位置**：班級建立／編輯／封存、試卷儲存／發布／匯出、題庫匯出與批次操作、教學附件上傳成功／失敗驗證皆已串接；CDP 截圖 [e2e_repair02_teacher_exam_1440.png](file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/e2e_repair02_teacher_exam_1440.png) 可見右下角「試卷建立成功」卡片清楚呈現。

---

## 08. 旋轉漸層邊框（Rotating Gradient Border）與前端元件整合

- **CSS 架構**：於 [motion.css](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/motion.css) 使用 `@property --ctk-border-angle` 驅動 `conic-gradient` 平滑旋轉高光邊框，同時提供 `@supports` 靜態降級規則與 `@media (prefers-reduced-motion: reduce)` 自動停止動畫，確保舊版瀏覽器與無障礙使用者皆可正常使用。
- **實際應用**：整合於 [TeacherDashboardPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TeacherDashboardPage.tsx) 重要確認動作（建立班級 CTA）、[TeacherExamPaperCenterPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/teacher/TeacherExamPaperCenterPanel.tsx) 右側即時組卷摘要及發布確認按鈕。

---

## 09. 教師題庫管理中心補完（Question Bank Panel）

- 更新 [TeacherQuestionBankPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/teacher/TeacherQuestionBankPanel.tsx)：新增教師題庫一鍵匯出 `.xlsx` 與 `.pdf`（支援當前篩選範圍）並串接 `downloadAuthenticatedFile` 與 `useToast()` 回饋。

---

## 10. 前後端權限與邊界防護驗證（RBAC & IDOR）

- 經 Chrome CDP 真實身分切換實測及 Vitest 離線整合測試（[ctk-auth-class-exam-02.test.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-auth-class-exam-02.test.ts)）：
  - 教師 A 無法匯出教師 B 之私密試卷或存取其班級名冊（`idorCheck: { classMembersStatus: 403, paperExportStatus: 403 }`）。
  - 學生角色無法呼叫教師試卷與題解答匯出 API（`studentRbacAndJoin.exportBlockedStatus: 403`）。
  - 未登入訪客存取教師與附件端點均回傳 `401`。

---

## 11. 後端路由與服務檔案異動摘要

| 檔案 | 職責 |
| :--- | :--- |
| [exam-export.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/teacher-exams/exam-export.service.ts) | Pure-Node PKZIP / DOCX / XLSX / CJK PDF / Safe CSV 產生引擎 |
| [teacher-attachment.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/teacher-exams/teacher-attachment.service.ts) | 教師私人教學附件安全驗證、磁碟持久化、列表、下載、刪除 |
| [teacher-exam.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/teacher-exams/teacher-exam.service.ts) | `sanitizePaperTitle`、`exportExamPaper`、`exportPaperAnalytics`、`exportQuestionBank` |
| [teacher-exam.controller.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/teacher-exams/teacher-exam.controller.ts) & [teacher-exam.routes.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/teacher-exams/teacher-exam.routes.ts) | 匯出格式路由、附件上傳下載刪除 HTTP 控制與檔案下載標頭設定 |
| [migration.sql](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/prisma/migrations/20261208000000_fix_official_mock_mojibake/migration.sql) | 修復 PostgreSQL `paper-17300-official-80` 官方模擬考卷標題亂碼 |

---

## 12. 前端組件與 API 封裝異動摘要

| 檔案 | 職責 |
| :--- | :--- |
| [TeacherExamPaperCenterPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/teacher/TeacherExamPaperCenterPanel.tsx) | 6 步驟組卷精靈、自動草稿、範本、手動排序、版本比對、匯出工具列、附件上傳 |
| [TeacherQuestionBankPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/teacher/TeacherQuestionBankPanel.tsx) | 題庫 XLSX / PDF 匯出按鈕與 Toast 通知 |
| [TeacherDashboardPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TeacherDashboardPage.tsx) | 預設 `17300` 職類、編輯班級、封存切換、名冊與分析匯出、漸層邊框 CTA |
| [ToastProvider.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/common/ToastProvider.tsx) | 全站非阻塞右下角 Toast 通知管理 |
| [FileDropUpload.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/common/FileDropUpload.tsx) | 拖放上傳元件＋即時進度條＋已傳附件清冊 |
| [api.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts) | 班級更新／刪除／匯出、試卷匯出、`downloadAuthenticatedFile`、`uploadTeacherAttachmentWithProgress` |
| [App.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/app/App.tsx) & [motion.css](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/motion.css) | 掛載 `ToastProvider`、`--step-count` 支援與 Toast／Dropzone／Rotating Gradient Border 樣式 |

---

## 13. 自動化測試與建置實測結果（最後修改後）

| 檢查項目 | 指令 / 工具 | 結果 | 觀察細節 |
| :--- | :--- | :--- | :--- |
| 後端編譯 | `npm --prefix backend run build` | **PASS** | `tsc` Exit Code `0` |
| 前端編譯與打包 | `npm --prefix frontend run build` | **PASS** | `tsc && vite build`（`1,740 modules`），Exit Code `0` |
| 離線測試全套（含 `ctk-auth-class-exam-02.test.ts`） | `npm --prefix backend run test:offline` | **PASS** | **60 test files passed (60), 641 tests passed (641)** |
| Prisma Schema 驗證 | `npx --prefix backend prisma validate --schema backend/prisma/schema.prisma` | **PASS** | 有效通過 |
| Chrome CDP + PG17 E2E 整合驗收 | `verify_all_ctk_02_03.mjs` | **PASS** | 建卷 `createdPaperCount: 1`、真檔 DOCX/PDF/XLSX 匯出、合法／惡意上傳驗證、Toast 視覺實拍、0 Console Error、0 5xx |

---

## 14. 限制與後續人工步驟

1. **附件磁碟儲存路徑特性**：本地與開發環境附件預設存於 `backend/storage/teacher-attachments/`（已在 `.gitignore` 排除）；若日後部署至 ephemeral 容器（如 Render Free/Starter 無掛載持久磁碟），重啟容器會清除本地磁碟檔，建議視需要串接物件儲存（S3/GCS）。
2. **Staging / Production 雲端同步與 Migration（`NEEDS USER ACTION`）**：本機 PG17 已套用 `20261208000000_fix_official_mock_mojibake`；Staging 與 Production 環境需於人工確認發布視窗後依程序套用。

---

## 15. 最終綜合判定

- **判定**：**PASS**（教師組卷精靈、亂碼清理 Migration、純 Node DOCX/PDF/XLSX/CSV 真檔匯出、安全拖放上傳、Toast 與漸層邊框皆已實作並通過自動化測試與 Chrome CDP 實機驗收）。
