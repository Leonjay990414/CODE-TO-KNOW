# Phase 18.5 舊版資料相容與非破壞性封存計畫

> 本文件僅為相容性與封存規劃，**本階段未刪除、清空或修改任何既有資料庫紀錄**。

## 1. 既有 PostgreSQL (`code_to_know`) 舊版資料盤點

| 資料類型 | 實際筆數 | 關聯外鍵與相依表 | 保留需求 | 未來封存／遷移方案 |
|---|---:|---|---|---|
| `Certification`（`17300`, `90006`–`90009`, `90011`） | 6 | `Subject`、`Class`、`ExamPaper`、`CertificationEnrollment` | 若仍需保留歷史測驗與成績追溯，不可硬刪除 | 標記 `status = 'ARCHIVED'` 並從預設新增表單隱藏 |
| `Question`（含 `17300` 關鍵字） | 605 | `QuestionOption`、`ExamAnswerSnapshot`、`WrongQuestionRecord`、`ExamPaperItem`、`QuestionBankItem` | 歷史試卷與錯題紀錄仍依賴外鍵 | 轉入唯讀封存狀態或匯出成獨立 `ARCHIVE` `QuestionBank`（公開唯讀／下架），不直接 `DELETE` |
| `User`（含 `test`/`e2e`/`verify`） | 22 | `Session`、`AuditLog`、`UserRole`、`QuestionBank` | 須保留目前本機管理員 `test.admin@codetoknow.edu` 及關聯 `AuditLog` | 經人工核對清單後，僅軟刪除（設定 `deletedAt`）非保留測試帳號 |
| `PdfResource` | 21 | `PdfBookmark`、`PdfReadingProgress`、`PdfQuestionLink` | 既有閱讀與批註紀錄需追溯 | 標記封存分類，與使用者自行上傳之新教材區分 |
| `AuditLog` | 481 | `User`（nullable） | 法規與系統安全稽核必要紀錄 | **永久保留，嚴禁刪除** |

## 2. 執行前提

1. 必須先完成最新本機與目標環境 `pg_dump` 備份及 `pg_restore --list` 驗證。
2. 任何清理一律採 **Soft-Archive（`status` / `deletedAt`）**，不可對仍在關聯中的 `Question` 或 `User` 執行 `TRUNCATE` 或硬刪除。
