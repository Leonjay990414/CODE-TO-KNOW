# CODE TO KNOW 2.0｜第一階段：會員資料同步與個人資料中心整合修復驗證報告

> 查核日期：2026-12-16｜工作分支：本機 `develop`（未推送 GitHub、未部署 Render、未異動 `main` 與雲端資料庫）

---

## 1. 原始問題

1. **AuthContext `profile` 變更漏比對（`FAIL` → `PASS`）**：`frontend/src/context/AuthContext.tsx` 的 `hasUserSnapshotChanged(prev, next)` 僅比對 `User` 主表欄位，未比較 `UserProfile`（`nickname`、`bio`、`educationLevel`、`timezone`、`language`）及其 `null` ↔ 物件轉換，導致更新偏好或暱稱後呼叫 `refreshUser()` 仍回傳舊參照，介面無法即時反映。
2. **全站顯示暱稱不一致（`FAIL` → `PASS`）**：`Navbar.tsx`（桌面膠囊與行動抽屜）、`StudentDashboardPage.tsx`、`TeacherDashboardPage.tsx`、`AdminDashboardPage.tsx` 及 `ProtectedRoute.tsx` 各自讀取 `user.displayName`，未依 `UserProfile.nickname || User.displayName` 統一顯示與空字串／異常字串防護；且行動版抽屜與學生／教師頁首未使用 `UserAvatarBadge`。
3. **學生儀表板未同步重抓與錯誤覆蓋風險（`FAIL` → `PASS`）**：`StudentDashboardPage.tsx` 的 `onProfileUpdated` 僅呼叫 `refreshUser()` 而未重新取得 `studentApi.getDashboard()`，亦缺乏請求序號競態防護與重抓失敗保留舊資料機制；後端 `authService.login` 與 `studentService.getDashboard` 回應也缺少完整 `profile` / `nickname` / `avatarType` / `avatarPresetId`。
4. **個人資料設定入口僅限學生中心（`FAIL` → `PASS`）**：`ProfileSettingsModal` 僅掛載於學生儀表板，且未提供介面語言（`language`）編輯欄位，在儲存後會因 `user` prop 更新觸發 `useEffect` 而清掉成功訊息提示。
5. **頭像顯示安全與 Z-Index 視窗分層（`FAIL` → `PASS`）**：`UserAvatarBadge.tsx` 原允許任意 `http(s)://` URL 且缺乏 `<img>` `onError` 回退處理；另於實機手機截圖驗證發現 `tokens.css` 的 `--z-index-modal: 100` 低於 `Navbar`（`1030`）與 `CookieBanner`（`985`），使 `AuthModal` 在行動端被導覽列與浮動元件遮擋。

---

## 2. 實際修復內容

1. **AuthContext 與 API 快照同步（`PASS`）**：
   - 於 `frontend/src/services/api.ts` 定義 `UserProfileDto` 並補齊 `User.profile` 與 `StudentDashboardResponse.student`（`nickname`、`avatarType`、`avatarPresetId`、`timezone`、`language`），同時於資料變更 API 成功後呼叫 `invalidateUserSnapshotInFlight()` 避免同時進行之 GET 去重快取蓋回舊值。
   - 於 `frontend/src/context/AuthContext.tsx` 實作並匯出 `hasProfileSnapshotChanged` 與擴充 `hasUserSnapshotChanged`（涵蓋 `nickname`、`bio`、`educationLevel`、`timezone`、`language` 與 `null`/`undefined` 結構變化，同時保持相同內容不觸發無謂重繪）；並在 Context 中整合跨身分共用 `profileModalOpen` / `openProfileSettings` / `closeProfileSettings`。
   - 後端同步強化（無資料庫 Schema 變更）：`backend/src/modules/auth/auth.service.ts`（`register`、`login`、`updateSensitiveProfile`）補充回傳 `profile`；`backend/src/modules/students/student.service.ts`（`getDashboard`）補充回傳 `nickname`、`avatarType`、`avatarPresetId`、`timezone`、`language`。
2. **全站統一暱稱顯示與事件廣播（`PASS`）**：
   - 建立 `frontend/src/utils/userDisplay.ts`，實作 `getPreferredDisplayName(source, fallback)`（嚴格依 `UserProfile.nickname || User.displayName || fallback`，過濾空白、`'null'`、`'undefined'`，並嚴守暱稱僅作 UI 顯示別名而非實名驗證）與 `dispatchProfileUpdatedEvent`。
   - 同步套用至 `Navbar.tsx`（桌面與行動抽屜）、`StudentDashboardPage.tsx`、`TeacherDashboardPage.tsx`、`AdminDashboardPage.tsx`、`AdminLayout.tsx` 與 `ProtectedRoute.tsx`。
3. **學生儀表板非破壞性重抓與競態防護（`PASS`）**：
   - 於 `StudentDashboardPage.tsx` 建立 `fetchStudentDashboard` 搭配遞增請求序號（`dashboardRequestSeqRef`）、掛載狀態檢查（`isMountedRef`）與 `PROFILE_UPDATED_EVENT` 監聽；重抓失敗時透過 `preserveExistingOnError` 保留既有學習 KPI 畫面並顯示含「重試載入」按鈕的錯誤警示，絕不使用整頁重整。
4. **跨身分共用個人資料設定中心整合（`PASS`）**：
   - 於 `SharedLayoutContext.tsx` 與 `App.tsx` 掛載單一共用 `<ProfileSettingsModal />`，儲存成功後自動同步 `refreshUser({ silent: true })` 並廣播 `PROFILE_UPDATED_EVENT`；獨立測試環境若無外層 Shell 則由學生頁 fallback 掛載，避免重複實例。
   - 為桌面版 Navbar、行動版抽屜、學生中心、教師中心（「個人資料設定」）及管理後台（Header 與行動快速切換面板）提供統一入口，且僅存取本人 `/auth/*` 與 `/student/avatar*` 端點，不會為教師或管理員觸發跨身分管理／學生儀表板查詢。
   - 修復 `ProfileSettingsModal.tsx`：套用 Liquid Glass `ctk-glass-panel`、補齊 `language` 下拉選單與全分頁「關閉／取消」按鈕，並以 `wasOpenRef` 確保儲存後不清除 `profile-success-alert` 成功提示。
5. **頭像安全限制、Fallback 與 Modal Z-Index 修復（`PASS`）**：
   - 於 `UserAvatarBadge.tsx` 嚴格限定 `resolveAvatarSrc` 僅接受 `/api/student/avatar/file/<key>` 路徑（或相同設定 API Origin 下的該路徑），拒載第三方外部 URL、`javascript:`、`data:` 與 `blob:`；加入 `imgLoadFailed` 狀態與 `onError` 自動回退系統預設頭像徽章。
   - 調整 `tokens.css` `--z-index-drawer: 1010`、`--z-index-modal: 1500`（高於 Navbar `1030` 與 Cookie Banner `985`），確保行動端開啟登入／註冊與申請 Modal 皆無遮擋。

---

## 3. 修改檔案清單

### 修改檔案
1. `backend/src/modules/auth/auth.service.ts`
2. `backend/src/modules/students/student.service.ts`
3. `frontend/src/app/App.tsx`
4. `frontend/src/components/Navbar.tsx`
5. `frontend/src/components/ProfileSettingsModal.tsx`
6. `frontend/src/components/ProtectedRoute.tsx`
7. `frontend/src/components/TeacherApplyModal.tsx`
8. `frontend/src/components/MustChangePasswordModal.tsx`
9. `frontend/src/components/UserAvatarBadge.tsx`
10. `frontend/src/components/admin/AdminLayout.tsx`
11. `frontend/src/context/AuthContext.tsx`
12. `frontend/src/context/SharedLayoutContext.tsx`
13. `frontend/src/pages/public/AdminDashboardPage.tsx`
14. `frontend/src/pages/public/PracticalResourcesCenterPage.tsx`
15. `frontend/src/pages/public/StudentDashboardPage.tsx`
16. `frontend/src/pages/public/TeacherDashboardPage.tsx`
17. `frontend/src/pages/public/TheoryResourcesCenterPage.tsx`
18. `frontend/src/services/api.ts`
19. `frontend/src/styles/tokens.css`

### 新增檔案
1. `frontend/src/utils/userDisplay.ts`
2. `frontend/tests/ctk-member-profile-sync.test.tsx`
3. `docs/ctk-v2/10-member-profile-sync-verification.md`
4. `docs/ctk-v2/11-full-system-cloud-sync-and-glass-verification.md`

---

## 4. 新增測試與自動化結果

- **新增測試檔案**：`frontend/tests/ctk-member-profile-sync.test.tsx`（6 項整合／單元測試）
  1. `AuthContext` `hasUserSnapshotChanged` / `hasProfileSnapshotChanged` 對 5 個 `UserProfile` 欄位、`null` ↔ 物件切換、參照穩定性與失敗保留邏輯（`PASS`）。
  2. 全站顯示名稱優先序 `UserProfile.nickname || User.displayName || fallback` 與空白／`'null'`／`'undefined'` 防護，`Navbar` 桌面／行動版輸出（`PASS`）。
  3. `StudentDashboardPage` 暱稱／頭像渲染、重抓與競態防護、`preserveExistingOnError` 與重試按鈕（`PASS`）。
  4. `TeacherDashboardPage` 與 `AdminLayout` 跨身分個人資料入口、頭像與暱稱顯示（`PASS`）。
  5. `UserAvatarBadge` / `resolveAvatarSrc` 阻擋不可信任 URL、`javascript:` / `data:` 協定與 `onError` 回退（`PASS`）。
  6. `ProfileSettingsModal` Liquid Glass 結構、5 項 `UserProfile` 表單控制項、關閉／取消按鈕、提示保留機制與 `--z-index-modal: 1500` 分層（`PASS`）。

---

## 5. 測試通過數量（於最後一次程式修改後執行）

| 檢查項目 | 指令 | 結果 | 狀態 |
| --- | --- | --- | --- |
| Frontend TypeScript | `npm --prefix frontend run typecheck` | 0 errors | **PASS** |
| Frontend Vitest 全量 | `npm --prefix frontend test` | `Test Files 54 passed (54)` / `Tests 517 passed (517)` | **PASS** |
| Frontend Vite Build | `npm --prefix frontend run build` | 1,772+ modules，built in `5.09s` | **PASS** |
| Backend TypeScript | `npm --prefix backend run build` | 0 errors | **PASS** |
| Backend Offline Tests | `npm --prefix backend run test:offline` | `Test Files 79 passed (79)` / `Tests 762 passed (762)` | **PASS** |
| Secret Scan | `node scripts/security/scan-secrets.mjs` | 8,184 tracked files，0 secret findings | **PASS** |

---

## 6. 瀏覽器實機驗收結果（隔離 Chrome Profile：`chrome-test-profile-r7`）

> 嚴格區分：「公開頁面與 AuthModal」直連本機 Live Vite + API；「學生／教師／管理員登入後互動」因未提供真實測試憑證且嚴禁偽造或異動真實會員帳號，採用測試腳本（`cdp_visual_qa_round7.mjs`）於隔離 Chrome 分頁內執行階段級 `fetch` 攔截模擬驗證。

- **Live 公開首頁、`AuthModal` 與教材資源頁**：**PASS**（`hero` 與 `resources/practical` `overflowPx: 0`；`AuthModal` 具備 `ctk-glass-panel`、`backdropFilter: blur(16px) saturate(1.6)`、`modalOverlayZIndex: 1500`，`390×844` 無導覽列／Cookie Banner 遮擋）
- **模擬登入後學生中心（8 尺寸：`320×640`、`390×844`、`430×932`、`768×1024`、`1024×768`、`1366×768`、`1440×900`、`1920×1080`）**：**PASS**（8 尺寸皆 `overflowPx: 0`，Navbar 與 H1 一致顯示暱稱 `小陳同學`）
- **免重整網頁跨元件即時同步驗證（模擬 API）**：**PASS**（儲存後顯示 `學習偏好資料已儲存。`，`navbar-user-display-name`、`mobile-user-display-name`、`student-dashboard-display-name` 同步更新為 `跨端同步暱稱`，並觸發 `/student/dashboard` 重抓）
- **失敗保留舊資料與重試狀態驗證（模擬 API）**：**PASS**（儲存失敗回傳 500 時顯示錯誤警示且既有暱稱不被破壞；`getDashboard` 刷新失敗時保留既有 4 張 KPI 卡與有效資料並顯示重試橫幅）
- **模擬登入後教師中心／中央管理後台跨身分設定**：**PASS**（`TeacherDashboardPage` 與 `AdminDashboardPage` 皆可開啟共用 `ProfileSettingsModal` 更新暱稱，管理後台更新時確認 `didNotFetchStudentDashboard: true`）
- **Console / Network 檢查**：**PASS**（`consoleErrors: []`，`networkFailuresCount: 0`）
- **真實帳號寫入本機 PG17／雲端 DB 跨裝置 E2E**：**NOT VERIFIED**（依安全規範不得建立／修改真實會員帳號或連入雲端 DB）

---

## 7. 桌面與手機截圖路徑

- Live 首頁（桌面 1440×900）：`file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/qa_r7_live_hero_1440x900.png`
- Live AuthModal 登入（桌面 1440×900）：`file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/qa_r7_live_auth_login_1440x900.png`
- Live AuthModal 4 步驟註冊（手機 390×844，z-index 修復後）：`file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/qa_r7_live_auth_register_390x844.png`
- Live 術科教材資源中心 Liquid Glass（桌面 1440×900）：`file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/qa_r7_live_practical_resources_1440x900.png`
- 學生中心（桌面 1440×900）：`file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/qa_r7_mock_student_1440x900.png`
- 學生中心（手機 390×844）：`file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/qa_r7_mock_student_390x844.png`
- 個人資料設定 Modal（桌面 1440×900）：`file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/qa_r7_mock_profile_modal_1440x900.png`
- 行動版導覽抽屜（手機 390×844）：`file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/qa_r7_mock_mobile_drawer_390x844.png`
- 教師中心（桌面 1440×900）：`file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/qa_r7_mock_teacher_1440x900.png`
- 教師中心（手機 390×844）：`file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/qa_r7_mock_teacher_390x844.png`
- 中央管理後台（桌面 1440×900）：`file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/qa_r7_mock_admin_1440x900.png`
- 中央管理後台（手機 390×844）：`file:///C:/Users/user/.gemini/antigravity/brain/90b2423b-3b28-43de-84ef-17da29ebc1c1/qa_r7_mock_admin_390x844.png`

---

## 8. 尚未解決的問題

1. **真實跨裝置頭像儲存（Supabase Storage）**：**BLOCKED** — 本階段依規範凍結 Supabase Storage Migration，目前上傳頭像仍儲存於本機檔案系統（`/api/student/avatar/file/...`）。
2. **真實測試帳號實機登入後端 PG17 寫入驗收**：**NOT VERIFIED**（或待於授權環境進行實機端對端測試；模擬互動路徑已通過）。
3. **GitHub 推送與 Render Staging 部署同步**：**BLOCKED**（依第一階段安全限制嚴禁推送與部署）。

---

## 9. Git 分支與 Commit

- 分支：`develop`
- 本階段提交前基準：`bd51416d7a4184e21c75f6b4ec3d844148b2790d`
- 本輪將僅把相關 19 個修改檔、2 個新增程式／測試檔及 2 份 `docs/ctk-v2/` 報告納入本機 `develop` 提交（完整 Hash 見最終回覆與報告更新），絕不納入 `.agents/` / `skills-lock.json` 等無關工作目錄變更，亦不推送至 GitHub。

---

## 10. 是否碰觸資料庫或雲端服務

- **Local PostgreSQL（`127.0.0.1:5432/code_to_know`）**：僅唯讀檢查 `prisma validate` 與 `prisma migrate status`（`16 migrations`, `Database schema is up to date!`）及 `/api/health` 連線檢查，**未執行任何 Migration 或寫入／刪除會員資料**（`PASS`）。
- **Staging Supabase（`jgtmtlrckujfkcyoheqy`）／Staging Render**：僅透過公開 HTTPS 執行無寫入煙霧檢查（`/api/health` HTTP 200），**未連線、未異動、未部署**（`BLOCKED` 寫入）。
- **Production Supabase（`ypibmyfxfhsyfdwxprpi`）／`main` 分支**：**完全零碰觸**（`BLOCKED`）。
