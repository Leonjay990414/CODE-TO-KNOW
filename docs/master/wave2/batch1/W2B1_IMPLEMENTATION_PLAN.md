# CODE TO KNOW｜Wave 2 Batch 1：P05 資安防護實施計畫 (W2B1_IMPLEMENTATION_PLAN)

**文件識別碼**：`W2B1-SEC-004-PLAN`  
**建立時間**：2026-11-19（正式實作驗收結案版）  
**執行批次**：Wave 2 Batch 1（P05 正式實作完成驗收）  
**指導原則**：最小修改原則（Minimal Modification Principle）、僅聚焦真正待修復缺口、零架構翻新、零商業邏輯破壞  
**實作狀態**：**已 100% 執行完畢並通過驗收**

---

## 一、實施範疇與實際執行結果

本次 P05 正式實作嚴格限縮於 2 項 PARTIAL 項目，所有規劃工作均已精確落地：

1. **核心任務一 (`P05-SEC-003`)**：雙重 Cookie CSRF 防禦全域安全掛載與專屬測試 $\rightarrow$ **已完成 (PASS)**
2. **核心任務二 (`P05-SEC-004`)**：全域錯誤處理器增加 Prisma 資料庫約束衝突映射 $\rightarrow$ **已完成 (PASS)**

---

## 二、實際修改與新增檔案清單

| 檔案路徑 | 變更性質 | 具體加固與修改內容 |
| :--- | :---: | :--- |
| `backend/src/app.ts` | **Modified** | 掛載 `app.use('/api', csrfProtection)`，整合全域 CSRF 防線 |
| `backend/src/middleware/csrf.ts` | **Modified** | 加入防重複標記 `(req as any)._csrfVerified`、嚴格限制測試豁免於 `env.NODE_ENV === 'test'`、儲存 `res.locals.csrfToken` |
| `backend/src/middleware/error-handler.ts` | **Modified** | 實作 `isPrismaKnownRequestError`，增加 P2002 (409 CONFLICT) 與 P2025 (404 NOT_FOUND) 映射，遮蔽 Schema/SQL |
| `backend/src/modules/auth/auth.controller.ts` | **Modified** | `getCsrfToken` 無縫支援 `res.locals.csrfToken`，避免重複設定不同 Token |
| `backend/src/modules/auth/auth.routes.ts` | **Modified** | 移除個別路由之重複 `csrfProtection` 掛載，交由管線統一管理 |
| `backend/src/modules/teachers/teacher.routes.ts` | **Modified** | 移除個別路由之重複 `csrfProtection` 掛載 |
| `backend/src/modules/admin/admin.routes.ts` | **Modified** | 移除個別路由之重複 `csrfProtection` 掛載 |
| `backend/src/modules/classrooms/classroom.routes.ts` | **Modified** | 移除個別路由之重複 `csrfProtection` 掛載 |
| `backend/tests/safe-error-logger.test.ts` | **Modified** | 擴充 6 項 Prisma 專屬映射、偽造代碼防範與 Schema 去敏測試案例 |
| `backend/tests/csrf-protection.test.ts` | **Added** | 新增專屬 CSRF 測試檔案，涵蓋 14 項安全邊界測試案例 |

---

## 三、自動化測試與建置驗證結果

1. **專屬 CSRF 測試**：`backend/tests/csrf-protection.test.ts`（14 測試通過，0 失敗）。
2. **安全日誌與 Prisma 錯誤測試**：`backend/tests/safe-error-logger.test.ts`（25 測試通過，0 失敗）。
3. **後端全量離線回歸測試**：
   - 執行命令：`npm --prefix backend run test:offline`
   - 結果：**18 個測試檔案、241 個測試案例 100% 通過（0 失敗）**。
4. **前端回歸測試**：
   - 執行命令：`npx vitest run frontend/tests`
   - 結果：**64 個測試檔案、618 個測試案例 100% 通過（0 失敗）**。
5. **後端 TypeScript 建置**：
   - 執行命令：`npm --prefix backend run build`（`tsc`）
   - 結果：**Exit Code 0，0 錯誤**。
6. **前端 TypeScript 建置**：
   - 執行命令：`npm --prefix frontend run build`（`tsc && vite build`）
   - 結果：**Exit Code 0，0 錯誤**。

---

## 四、安全邊界合規確認

- **是否有資料庫結構變更 (Migration)？**：**否**。零 migration 執行。
- **是否有新增套件？**：**否**。無安裝任何新套件。
- **是否有 Git Commit/Push/Deploy？**：**否**。工作目錄與未提交之使用者檔案完好如初。
- **正式環境是否可繞過 CSRF？**：**否**。`x-skip-csrf` 嚴格限制於 `env.NODE_ENV === 'test'`，Production 絕對無效。
