# CODE TO KNOW｜檢測限制、環境邊界與未驗證項目說明書
## Document 10: AUDIT_LIMITATIONS_AND_UNVERIFIED.md

**專案名稱**：碼上學 CODE TO KNOW  
**報告類型**：檢測邊界與環境限制揭露  
**聲明原則**：誠實報告、不假裝已完成未執行之操作、明確界定靜態稽核與真實動態執行之落差。

---

## 一、環境邊界與執行限制

### 1. Headless 無頭環境與真實渲染限制
- **現狀揭露**：本次檢測是在 Antigravity IDE 提供的終端環境下執行「靜態代碼與樣式稽核」，並未在帶有真實 GPU 加速的 Chrome/Safari 視窗中進行 60fps 動態幀率錄影，亦未調用即時視覺截圖自動化工具。
- **後續補足**：建議於本機或測試主機實際啟動前端開發伺服器，使用真實 Chrome DevTools 執行 Performance Profile 與 Lighthouse 實機評測。

### 2. 動態狀態機與實作沙盒邊界
- **現狀揭露**：`frontend/src/features/practical/practicalSandboxEngine.ts` 中涉及 iframe 沙盒動態注入與 Web Worker 通訊，本次僅對其代碼邏輯進行靜態語意分析，未在瀏覽器內部執行高強度惡意代碼注入壓力測試。
- **後續補足**：於 Wave 2 沙盒強化驗收階段，需執行真實的多語系編譯與沙盒逃逸測試。

### 3. 本地 Mock 與雲端資料庫差異
- **現狀揭露**：本專案後端可運作於本地 Mock 模式或 Supabase PostgreSQL 模式。本次檢測確認 Prisma Schema 與 API 結構定義完整，但未向遠端生產資料庫發送大量高並發請求進行連線池（Connection Pool）壓力測試。

---

## 二、未驗證項目清單 (Unverified Items)

| 項目編號 | 未驗證項目說明 | 未驗證原因 | 建議後續驗證時機 |
| :--- | :--- | :--- | :--- |
| **UNVERIFIED-01** | iOS Safari 實機上的真實折疊螢幕 (280px / 344px) 觸控反饋 | 缺乏實體折疊手機硬體環境 | 實體行動裝置 QA 測試階段 |
| **UNVERIFIED-02** | 螢幕閱讀器（NVDA, VoiceOver）真實朗讀語調與中圓點停頓 | 無音訊輸出裝置與語音引擎執行環境 | 無障礙專案送審前人工測試 |
| **UNVERIFIED-03** | 萬人併發作答時的 BigQuery / PostgreSQL 查詢延遲 | 測試資料庫未導入真實百萬級作答歷史數據 | Wave 3 壓測階段 |

---

## 三、零程式碼修改承諾核實

本次任務嚴格遵守 **READ-ONLY / PLANNING ONLY** 原則：
- **修改代碼行數**：0 行（前端、後端、資料庫 Schema 均未改動）。
- **資料庫遷移**：0 次執行。
- **套件安裝**：0 個 npm 套件被安裝。
- **Git 狀態**：未執行任何 `git commit`, `git push`, `git checkout`, `git reset`。
- **所有成果**：均嚴格產出於 `docs/quality/skills-website-audit/` 目錄下之 10 份獨立權威文件。
