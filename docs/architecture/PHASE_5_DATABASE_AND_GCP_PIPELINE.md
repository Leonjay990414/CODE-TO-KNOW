# Phase 5 資料庫盤點、非破壞性遷移計畫與 GCP 資料管線架構

## 一、舊 `Practical*` 資料表非破壞性盤點

目前 `backend/prisma/schema.prisma` 仍保留 `PracticalTask`、`PracticalStep`、`PracticalStepProgress` 等舊術科資料表模型。
依安全規範，**本階段不執行任何刪除資料表或破壞性 Migration**。

### 建議未來遷移步驟（可回滾）
1. **備份**：於任何變更前執行 `pg_dump` 並驗證 `pg_restore --list` 與 SHA-256。
2. **解耦讀取**：先移除後端管理／班級統計服務中對 `practicalStep`、`practicalProgresses` 的非必要查詢。
3. **擴充通用題庫模型**：新增 `QuestionBank`、`QuestionBankItem`、`QuestionCandidate`（與既有 `User`、`Class`、`ExamAttempt` 以 `ownerId` / `classroomId` 外鍵關聯，不重複建立會員系統）。
4. **停用寫入觀察期**：將舊 `Practical*` 表轉為唯讀封存至少一個發版週期。
5. **可選封存與移除**：確認無歷史查詢需求後，再經人工審查執行獨立可回滾 Migration。

---

## 二、教材至分析資料管線架構

```text
教材上傳 (PDF / DOCX / PPTX / XLSX / CSV / TXT / 圖片)
  → 儲存層（Supabase Storage 主儲存 / GCS 私有備援，含 SHA-256）
  → 文件解析層（pdf-intelligence / OCR / 文字擷取）
  → AI Provider Adapter（Gemini API / Ollama Qwen / Local RAG Fallback）
  → 產生候選題目（狀態固定為 PENDING_REVIEW）
  → 人工／教師審核確認（approve / reject）
  → 正式題庫（/api/question-banks，未來切換至 PostgreSQL Repository）
  → 學生練習、模擬考、錯題本、學習紀錄
  → 分析資料匯出評估（未來匿名化／班級隔離送往 BigQuery）
```

> 註：目前 Google Cloud Storage、Gemini API、BigQuery、Cloud SQL、Document AI 均未啟用付費資源或建立雲端執行個體，僅完成後端 Adapter、API 契約與離線測試。
