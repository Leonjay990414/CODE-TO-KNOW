# CODE TO KNOW｜Wave 2 Batch 3
# W2B3_TEST_PLAN.md
## Phase P07 使用者認證與權限管理測試計畫書 (校正核定版)

**版本**：2.1.0 (校正核定版)  
**日期**：2026-11-19  
**所屬 Phase**：**Phase P07 使用者認證與權限管理**（正式權重 5.0000%）  

---

### 一、全專案測試基準現況核實 (692 測試案例基準)

本專案於 Phase P06 完成時所確立之各層級正式測試基準如下，全部維持 100% PASS：
- **AI 安全規則 Lint**：1 檔 / 12 案例 100% PASS (`npx --prefix backend vitest run frontend/tests/phase5-p11-ai-safety-lint.test.ts`)
- **生產 API 安全測試**：1 檔 / 8 案例 100% PASS (`npx --prefix backend vitest run frontend/tests/production-api-safety.test.ts`)
- **後端離線測試套件**：18 檔 / 241 案例 100% PASS (`npm --prefix backend run test:offline`)
- **前端正式測試套件**：44 檔 / 431 案例 100% PASS (`npx --prefix backend vitest run frontend/tests/ --exclude "scratch/**"`)
- **全站累計驗證用例**：**64 檔案 / 692 案例（100% 通過，0 失敗，0 略過）**

---

### 二、P07 待補足功能之專屬測試規劃 (15 項案例)

規劃於 `backend/tests/user-profile-and-password.test.ts` 新增專屬整合測試套件，涵蓋個人檔案更新與已登入密碼變更之所有安全邊界：

#### 1. 個人檔案更新測試 (`PATCH /api/auth/profile` — 6 項案例)
- **TC-PRF-01**：Profile 正常更新（合法更新 `nickname`, `timezone`, `language`, `educationLevel`, `bio` 五個欄位，驗證回傳資料與資料庫持久化）。
- **TC-PRF-02**：未登入攔截（無 Session Cookie 時回傳 401 UNAUTHENTICATED）。
- **TC-PRF-03**：缺少或無效 CSRF Token 攔截（缺少 `x-csrf-token` 或與 Cookie 不匹配時回傳 403 CSRF_TOKEN_INVALID）。
- **TC-PRF-04**：欄位長度與型別檢核（nickname > 50 或 bio > 500 字元時回傳 400 驗證錯誤）。
- **TC-PRF-05**：嘗試注入未定義或特權欄位（傳入 `school`, `grade`, `studentId`, `preferences`, `roles`, `id` 等欄位時，被安全過濾或忽略，不造成資料庫例外）。
- **TC-PRF-06**：初次無 Profile 使用者更新防護（當使用者尚未具備 UserProfile 紀錄時，自動觸發安全 Upsert / 建立）。

#### 2. 已登入密碼變更測試 (`POST /api/auth/change-password` — 9 項案例)
- **TC-PWD-01**：密碼正常變更（輸入正確目前密碼、新密碼符合強度且相異，驗證新密碼 bcrypt 雜湊更新）。
- **TC-PWD-02**：目前密碼錯誤拒絕（目前密碼不相符時回傳 400 或 401 錯誤，不更新密碼）。
- **TC-PWD-03**：新舊密碼相同拒絕（新密碼與目前密碼相同時回傳 400 SAME_AS_CURRENT_PASSWORD）。
- **TC-PWD-04**：新密碼強度不足拒絕（少於 8 字元、純英文或純數字時回傳 400 驗證錯誤）。
- **TC-PWD-05**：未登入拒絕（無 Session Cookie 時回傳 401 UNAUTHENTICATED）。
- **TC-PWD-06**：缺少或無效 CSRF Token 拒絕（回傳 403 CSRF_TOKEN_INVALID）。
- **TC-PWD-07**：其餘有效 Session 全面撤銷（驗證該使用者其他有效 Session 之 `revokedAt` 被更新為當前時間）。
- **TC-PWD-08**：當前操作 Session 維持有效（操作變更之 Session 之 `revokedAt` 維持 null，隨後再次請求 `/api/auth/me` 依然認證成功）。
- **TC-PWD-09**：AuditLog 審計日誌與脫敏驗證（驗證日誌包含 `USER_PASSWORD_CHANGED`、正確記錄 userId 與 IP，且**完全無明文密碼、密碼雜湊或 Token 洩漏**）。

---

### 三、回歸與驗收標準 (Acceptance Criteria)

1. **新測試套件 100% 通過**：`backend/tests/user-profile-and-password.test.ts` 15 項案例全數通過。
2. **既有測試 0 回歸**：
   - 後端離線測試維持 241 + 15 = 256 案例（或專屬套件執行通過）。
   - 前端測試 431 案例 0 回歸。
   - AI Lint 12 案例與 API Safety 8 案例 0 回歸。
3. **零型別錯誤**：`npx --prefix backend tsc --noEmit` 通過。
