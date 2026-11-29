# CODE TO KNOW｜Wave 2 Batch 3
# W2B3_USER_SYSTEM_GAP_ANALYSIS.md
## Phase P07 使用者認證與權限管理缺口分析報告 (校正核定版)

**版本**：2.1.0 (校正核定版)  
**分析日期**：2026-11-19  
**分析目標**：Phase P07 使用者認證與權限管理（正式權重 5.0000%）  

---

### 一、缺口分級與清單

| 缺口編號 | 嚴重等級 | 關聯正式 UID | 缺口具體描述 (Finding) | 安全與業務影響 (Impact) | 具體緩解與對策 (Mitigation) |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **GAP-USR-01** | **HIGH** | `P07-USR-004` | 後端存在 `UserProfile` 資料表與 `GET /api/auth/me` 讀取，但**完全缺少 `PATCH /api/auth/profile` 更新端點與驗證 Schema**。 | 使用者無法自行維護暱稱、時區、語言、教育程度與自介等個人資料。 | 實作 `updateProfileSchema`，提供 `PATCH /api/auth/profile`，由 `req.user.id` 伺服端錨定更新。**嚴格對齊現有 Prisma `UserProfile` 模型之 5 個欄位（`nickname`, `timezone`, `language`, `educationLevel`, `bio`），嚴禁寫入不存在之 `school`, `grade`, `studentId`, `preferences` 欄位，嚴格過濾系統保留與帳號特權欄位，不修改資料庫 Schema**。 |
| **GAP-USR-02** | **MEDIUM** | `P07-EML-005` | 系統具備未登入狀態之 Token 密碼重設，但**缺少已登入狀態驗證舊密碼之 `POST /api/auth/change-password` 端點**。 | 已登入使用者若需變更密碼，無法藉由確認舊密碼完成安全變更。 | 實作 `changePasswordSchema`，比對舊密碼 bcrypt 雜湊，符合強度且新舊互斥後更新新密碼（bcrypt cost 12）。**撤銷除當前 Session（`req.sessionId`）外之該使用者其餘所有有效 Session，當前 Session 保持有效**，並寫入脫敏 AuditLog。 |
| **GAP-USR-03** | **MEDIUM** | `P07-EML-001`<br>`P07-EML-003` | 生產環境郵件傳輸（Production Transport）固定為 `DisabledEmailProvider`，無真實 SMTP/Resend 外部金鑰。 | 系統在離線與測試模式下運作完美，但無法在生產環境發出實體信件。 | 維持安全離線原則，完善離線 Mock 佇列與清晰的降級提示，外部 API 金鑰依專案發布流程另行配置，不於本機測試硬編碼。明確區分 Token 邏輯、佇列樣板、離線發送與生產配置四層次。 |
| **GAP-USR-04** | **LOW** | `P07-USR-002` | Session 效期為固定 7 天，缺乏活動時之滑動視窗 (Sliding Window / Touch Update) 自動展延機制。 | 高頻活躍使用者在滿 7 天時會遭遇強制過期登出。 | 評估於後續階段在 `authenticate` 中間件中，若剩餘效期小於 2 天則非同步非阻塞展延 `expiresAt`。 |
| **GAP-USR-05** | **LOW** | `P07-USR-004` | 前端個人檔案設定頁面與編輯 UI 尚未建立。 | 前端使用者無法於 UI 觸發 Profile 修改。 | 待後端端點實作完成後，在個人中心或 Settings 元件掛載表單（非本批後端阻塞項）。 |

---

### 二、零 CRITICAL 安全漏洞核實背書

經全面稽核，Phase P07 現有程式碼結構在資安防護方面維持高標準，**確認無任何 CRITICAL 級別漏洞**：
1. **無未授權資料篡改 (No BOLA / IDOR)**：`getCurrentUser` 嚴格由伺服端驗證過的 `req.user.id` 查詢，`PATCH /api/auth/profile` 同樣由 `req.user.id` 伺服端錨定，不接受前端傳入任意使用者 ID。
2. **無權限垂直越權 (No Privilege Escalation)**：普通註冊強制為 `STUDENT` 角色，管理員審核端點受 `requireRoles(['ADMIN', 'PLATFORM_ADMIN'])` 嚴密保護，Profile 更新嚴格禁止提權欄位。
3. **無密碼明文存儲與日誌洩漏**：密碼採用 bcrypt 12 Salt 儲存，全域錯誤記錄器（Safe Error Logger）具備精確的關鍵字遮罩，密碼變更日誌嚴禁記錄密碼或 Token。
4. **全域 CSRF 防護**：所有 POST / PATCH 請求均強制經過 Double Submit Cookie CSRF 驗證。
