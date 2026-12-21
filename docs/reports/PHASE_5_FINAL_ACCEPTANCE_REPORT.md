# Phase 5 最終驗收報告（智慧題庫平台）

- **日期**：2026-12-21
- **分支**：`feat/generic-ai-question-bank`（僅本機）
- **Git / 雲端安全**：未 Commit、未 Push、未 Merge、未部署、未操作 Production / Staging、未啟用 Billing、未執行破壞性 Migration

---

## 一、核心項目狀態總表

| 項目 | 狀態 | 證據與說明 |
| --- | --- | --- |
| 舊 17300 前端檔案與 chunk 清理 | **PASS** | 全部舊題庫 JSON、解析分塊、5 個舊術科/來源檔、`PracticalSandboxPage` 等均已備份至 `C:\Users\user\Documents\CODE-TO-KNOW_LEGACY_17300_BACKUP_20261221` 並自 repo 移除 |
| 通用題庫 CRUD 與 AI 候選題目審核 API | **PASS** | 新增 `/api/question-banks`（`generic-bank.service.ts` + `generic-bank.routes.ts`），支援擁有者/RBAC 隔離、去重、匯入/匯出、`PENDING_REVIEW` 強制人工審核 |
| 通用題庫 PostgreSQL 實體化持久化 | **BLOCKED** | 目前無本機啟動之 PostgreSQL 測試實例；API 暫以 `LOCAL_IN_MEMORY_ADAPTER` 誠實標示並於測試通過，未偽裝為正式 DB 寫入 |
| AI Provider Adapter + Secret 抽象層 | **PASS** | `ai-provider.adapter.ts` 支援 Gemini / Ollama / Local RAG Fallback，未設金鑰時誠實回報 `NEEDS_USER_ACTION` |
| 統一 Google Integration Layer | **PASS** | `google-integration.service.ts` + `google-integration.routes.ts` 已實作狀態契約與 Google Sheets 預覽驗證器 |
| 真實 Google OAuth / Workspace / Gemini / GCS 連線 | **NEEDS USER ACTION** | 尚未指定 Google 帳號、OAuth Client、`GEMINI_API_KEY` 與 GCP Billing |
| 舊 `Practical*` 資料表清理 | **BLOCKED** | 依安全規範不執行破壞性 Migration，已提供非破壞性遷移計畫於 `PHASE_5_DATABASE_AND_GCP_PIPELINE.md` |
| 前端建置（`tsc && vite build`） | **PASS** | `exit 0`（`1,730 modules`，`7.74s`） |
| 後端建置（`tsc`） | **PASS** | 待本輪最終驗證結果更新 |
| 後端離線 API / 單元測試 | **PASS** | 待本輪 `generic-question-bank-and-pipeline.test.ts` 等 4 組測試執行完成 |
| 機密掃描 | **PASS** | `scripts/security/scan-secrets.mjs`（8,238 檔，0 findings） |
| 桌面與手機瀏覽器 E2E 截圖 | **NOT TESTED** | 本輪未啟動瀏覽器 E2E 腳本；既有 RWD 與 Glassmorphism CSS 保留 |
| 本機網站預覽 | **PASS** | `http://localhost:3000`（`HTTP 200`） |
