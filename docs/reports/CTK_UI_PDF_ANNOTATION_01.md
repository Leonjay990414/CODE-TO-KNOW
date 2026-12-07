# CTK-UI-PDF-ANNOTATION-01｜全站版面一致性、PDF 閱讀體驗與學習註記資料庫整合驗收報告

- **執行日期**：2026-12-07
- **工作專案路徑**：`C:\Users\user\Documents\CODE-TO-KNOW`
- **工作分支**：`develop`
- **環境限制遵守**：僅於本機 `develop` 分支開發、建置與實測，未執行 Production 部署，未改動正式區資料庫，未覆蓋既有未提交檔案。

---

## 1. 修改過的檔案清單（本任務範圍）

| 檔案路徑 | 變更說明 | 狀態 |
| :--- | :--- | :---: |
| [components.css](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/styles/components.css) | 統一雙欄 Grid 保護 (`minmax(0, ...)`、`min-width: 0`)、卡片同高 Flex 伸展規則與行內 `<code>` 自動換行保護 | PASS |
| [Navbar.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/Navbar.tsx) | 擴大 `.nav-inner-container` 至 `1440px`、整併「實戰與進度」桌面下拉選單、消除擁擠與換行並保持行動版漢堡選單 | PASS |
| [PdfViewerPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PdfViewerPanel.tsx) | 升級為全站共用連續垂直捲動多頁 PDF 閱讀器（視窗節流渲染、上下頁與鍵盤方向鍵、縮放內捲動、畫筆/文字標註、逐頁刪除） | PASS |
| [AudioPairingPlayer.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/AudioPairingPlayer.tsx) | 補齊 `minWidth: 0` / `overflowWrap: anywhere`，防止「有聲題庫朗讀與版次查核」撐開學科右欄寬度 | PASS |
| [TheoryPracticePage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TheoryPracticePage.tsx) | 修正 `.theory-grid` 左右欄比例與寬度限制、整合 `GuestResourceMergeBanner`、題目筆記/收藏改以穩定鍵 `theory-q::...` 持久化至 `UserResourceAnnotation` | PASS |
| [PracticalLearningPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/PracticalLearningPage.tsx) | 調整術科規準比較內格響應式排列，配合 `.practical-detail-grid` 統一寬度限制與左右欄等高 | PASS |
| [StudentDashboardPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/StudentDashboardPage.tsx) | 登入後同步讀取雲端 `UserResourceAnnotation` 統計題目收藏與筆記筆數 | PASS |
| [AICoachPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/AICoachPage.tsx) | `.coach-grid` 改為 `minmax(260px, 300px) minmax(0, 1fr)` | PASS |
| [LearningProgressPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/LearningProgressPage.tsx) | `.progress-dual-grid` 改為 `minmax(0, 1.2fr) minmax(0, 0.8fr)` | PASS |
| [CertificationDetailPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/CertificationDetailPage.tsx) | `.cert-detail-grid` 改為 `minmax(0, 1.85fr) minmax(0, 1.15fr)` | PASS |
| [resourceLearningIdb.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/resourceLearningIdb.ts) | 新增 `deleteGuestAnnotationPage` 支援訪客逐頁清除標註／筆記 | PASS |
| [api.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/services/api.ts) | `clearAnnotation(assetKey, pageNumber?)` 支援帶入 `pageNumber` 查詢參數 | PASS |
| [resource-sync.service.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource-sync.service.ts) | `clearAssetAnnotations` 支援可選 `pageNumber` 條件過濾（仍嚴格綁定 `userId`） | PASS |
| [resource.controller.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/src/modules/resources/resource.controller.ts) | 解析 `req.query.pageNumber` 並傳遞給 `clearAssetAnnotations` | PASS |
| [ctk-digital-resource-center.test.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/ctk-digital-resource-center.test.ts) | 新增逐頁 `DELETE /api/resources/annotations/:assetKey?pageNumber=2` 隔離單元測試 | PASS |

---

## 2. 學科版面修正結果 (`#theory`)

| 檢核項目 | 實測結果 | 狀態 |
| :--- | :--- | :---: |
| 「學科章節練習與即時解析」左右欄等高 | 桌機 1440px 下左欄與右欄實測高度差 **`deltaH = 0 px`**，右側單卡完整伸展至與左側雙卡對齊，無裁切 | PASS |
| 開啟「原試題 PDF 檔」與「有聲題庫朗讀與版次查核」寬度限制 | 桌機 1280px `scrollWidth - innerWidth = -15`、手機 375px `scrollWidth - innerWidth = 0`，無任何整頁撐開或溢位 | PASS |
| AI 4 階認知鷹架按鈕於手機窄螢幕排列 | 由 `repeat(4, 1fr)` 改為 `repeat(auto-fit, minmax(120px, 1fr))`，375px 無橫向溢出 | PASS |

---

## 3. 術科版面修正結果 (`#practical`)

| 檢核項目 | 實測結果 | 狀態 |
| :--- | :--- | :---: |
| 「術科題組深度解構與規範查核」左右欄等高與比例 | 桌機 `.practical-detail-grid` 左欄高 `2499px`、右欄高 `2499px`（**`deltaH = 0 px`**），`minmax(0, 1.2fr) minmax(0, 0.8fr)` | PASS |
| 桌面、平板與手機版溢出檢查 | 桌機 `overflowX = -15`、手機 375px `practicalSpecMobileOverflow = 0` | PASS |
| 既有術科 13 模組、沙盒與五組題組切換功能 | 全數保留未破壞，PDF 閱讀與切換正常 | PASS |

---

## 4. 全站十個頁面檢查結果（桌機 1440/1280、平板 768、手機 375 與導覽列）

於實際無頭 Chrome 瀏覽器中登入學員帳號逐一巡檢，所有頁面主控台 **0 errors / 0 exceptions**：

| # | 頁面 | 路由 | 桌機 1440 / 1280 溢位 | 平板 768 溢位 | 手機 375 溢位 | 導覽列擁擠/重疊 | 狀態 |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| 1 | 首頁 | `#hero` | 無 (`-15`) | 無 (`0`) | 無 (`0`) | 否 | PASS |
| 2 | 教材中心 | `#resources` | 無 (`-15`) | 無 (`0`) | 無 (`0`) | 否 | PASS |
| 3 | 證照中心 | `#certifications` | 無 (`-15`) | 無 (`0`) | 無 (`0`) | 否 | PASS |
| 4 | 學科題庫 | `#theory` | 無 (`-15`) | 無 (`0`) | 無 (`0`) | 否 | PASS |
| 5 | 術科實作 | `#practical` | 無 (`-15`) | 無 (`0`) | 無 (`0`) | 否 | PASS |
| 6 | 全真模考 | `#mock-exam` | 無 (`-15`) | 無 (`0`) | 無 (`0`) | 否 | PASS |
| 7 | 程式查核／沙盒 | `#code-editor` | 無 (`-15`) | 無 (`0`) | 無 (`0`) | 否 | PASS |
| 8 | AI 教練 | `#ai-coach` | 無 (`-15`) | 無 (`0`) | 無 (`0`) | 否 | PASS |
| 9 | 遊戲中心 | `#games` | 無 (`-15`) | 無 (`0`) | 無 (`0`) | 否 | PASS |
| 10 | 學習進度 | `#progress` | 無 (`-15`) | 無 (`0`) | 無 (`0`) | 否 | PASS |

*(註：`overflow = scrollWidth - innerWidth`，桌機 `-15` 為視窗預留 15px 捲軸寬度內完全無橫向捲軸；另外針對全站 10 頁面所有 CSS Grid 同列卡片進行 DOM 高度掃描，全數回傳 `gridRowMismatches: []`〔同列高度差 ≤ 6px〕，且點擊導覽列「實戰與進度 ▾」下拉選單成功展開 `程式沙盒`、`AI 教練`、`遊戲中心`、`學習進度` 四項。)*

---

## 5. PDF 使用位置完整清單

全站共盤點出 **4 處 PDF 線上檢視入口**，**全部已統一接入共用元件** [PdfViewerPanel.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/components/resources/PdfViewerPanel.tsx)（無任何殘留原生 PDF iframe/embed/object 檢視器）：

| # | 使用位置（頁面與元件） | 用途 | 是否接入共用連續閱讀器 | 實測頁數與溢位檢查 | 狀態 |
| :---: | :--- | :--- | :---: | :---: | :---: |
| 1 | `TheoryPracticePage.tsx` (`#theory`) | 學科各題對應官方原試題 PDF | 是 (`PdfViewerPanel`) | `39` 頁載入成功、`overflowX = -15` | PASS |
| 2 | `TheoryResourcesCenterPage.tsx` (`#resources/theory`) | 學科題庫與官方規範線上畫筆標註 | 是 (`PdfViewerPanel`) | `39` 頁載入成功、`overflowX = -15` | PASS |
| 3 | `PracticalResourcesCenterPage.tsx` (`#resources/practical/:taskNumber`) | 五大題組講師講義與 `173003B12` 規範 PDF | 是 (`PdfViewerPanel`) | `6` 頁載入成功、`overflowX = -15` | PASS |
| 4 | `PracticalResourcesWorkspace.tsx` (`#practical` 教材資源工作區) | 術科講師講義 PDF 與規範對照 | 是 (`PdfViewerPanel`) | `6` 頁載入成功、`overflowX = -15` | PASS |

---

## 6. 39 頁 PDF 連續滾動實測結果

以學科官方全卷 PDF `173003A17.pdf`（共 **39 頁**）於真實 Chrome 實測結果：

1. **連續捲動與虛擬視窗節流渲染**：開啟後共建立 `39` 個頁面槽位 (`data-pdf-page="1..39"`)，僅針對當前可見頁 ±2 頁渲染 `<canvas>`，兼顧 39 頁滑順滾輪連續瀏覽與記憶體節流。
2. **真實滑鼠滾輪 (`mouseWheel`) 與從第 1 頁滑到第 39 頁**：於 Chrome 實測直接對 `[data-testid="pdf-continuous-scroll-viewport"]` 連續派發 10 次原生 `Input.dispatchMouseEvent(mouseWheel)`，實測 `scrollTop` 由 `0` 順暢滾動至 `20793`、頁碼即時推進至第 **`19`** 頁；進一步捲動至底部後，第 39 頁 Canvas 實測成功繪製 (`p39CanvasRendered = true`)，且頁碼跳轉輸入框同步更新為 **`39`**。
3. **翻頁按鈕與鍵盤操作**：實測點擊 `上一頁` 按鈕由 `38 -> 37`、焦點內觸發鍵盤 `ArrowRight` 由 `37 -> 38` 均正常定位對應頁面。
4. **放大時內部水平捲動與全站寬度隔離**：連續放大 2 次後實測 `innerCanScrollX = true`（PDF 閱讀區內可水平捲動），且整站 `siteOverflowX = -15`（完全未撐開外部版面）。

---

## 7. 註記資料庫保存機制

1. **統一雲端持久化模型**：沿用 PostgreSQL 既有的 `UserResourceAnnotation` 資料表（`@@unique([userId, assetKey, pageNumber])`），全面持久化：
   - PDF 各頁畫筆 / 螢光筆 / 文字標註 / 個人筆記 / 書籤 / 閱讀頁碼（`assetKey` 如 `official-pdf-173003A17`）
   - 術科各步驟筆記／書籤（`practical-step::task-<n>::step-<k>`）
   - 學科各題個人筆記／題目收藏（`theory-q::17300:<section>::<number>` 與 `theory-q::common:<subjectCode>::<number>`，涵蓋 605 題專業學科與 519 題共同科目）
2. **跨裝置與安全性隔離**：所有請求均經後端 `authenticate`（Session Cookie）＋ CSRF Double-Submit 驗證，並以 `req.user!.id` 為唯一擁有者來源，禁止前端偽造 `userId`。
3. **訪客 IndexedDB 與非覆蓋合併**：未登入訪客暫存於 IndexedDB（[resourceLearningIdb.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/utils/resourceLearningIdb.ts)）；登入後可透過 `POST /api/resources/merge-guest` 僅補齊雲端尚未存在之紀錄，絕不覆蓋雲端既有筆記。

### 資料庫多帳號實測項目（使用暫時性測試帳號並已於結束後清除）

| 驗收案例 | 實測驗證內容與結果 | 狀態 |
| :--- | :--- | :---: |
| 1. 使用者 A 新增註記 | 寫入題目筆記 + PDF 第 5 頁畫筆與筆記均回傳 HTTP 200 | PASS |
| 2. 重新整理後仍存在 | 瀏覽器端實測儲存筆記 → 清空 `localStorage` → `Page.reload()` → 仍完整顯示雲端筆記 (`noteAfterReloadNewDevice = true`) | PASS |
| 3. 登出後重新登入恢復 | 登出後重新以同帳號登入，`GET /api/resources/state` 完整取回 `"V1 原始筆記錄"` | PASS |
| 4. 使用者 B 隔離與越權阻擋 | 使用者 B 查詢回傳 `0` 筆 A 的紀錄；嘗試帶入 `userId: userAId` 竄改時遭後端回傳 `403` (`OWNERSHIP_FORBIDDEN`) | PASS |
| 5. 修改既有註記不產生重複列 | 再次 `PUT` 更新為 `"V2 更新後筆記"` 後，PostgreSQL 實際列數維持 **`1` 筆** | PASS |
| 6. 逐頁刪除資料庫紀錄 | `DELETE /api/resources/annotations/theory-q%3A%3A17300%3A01%3A%3A1?pageNumber=1` 回傳 `deletedCount = 1`，同時保留同帳號 `official-pdf-173003A17` 第 5 頁不誤刪 | PASS |
| 7. 訪客登入合併不覆蓋雲端 | `POST /api/resources/merge-guest` 實測略過已有筆記 (`skippedExistingAnnotations = 1`)、僅補齊新題筆記 (`mergedAnnotations = 1`) | PASS |

---

## 8. 新增或修改的 API 與資料表

- **資料表**：沿用既有 `UserResourceAnnotation`、`QuestionBookmark` 與 `UserPracticalChecklist`（未重複新建資料表，未改動 Production DB）。
- **API 調整**：修改 `DELETE /api/resources/annotations/:assetKey` 支援可選查詢參數 `?pageNumber=<n>`，以支援精準單頁刪除而不影響同一文件或同題庫之其他頁紀錄。

---

## 9. Migration 狀態

- 於 `backend/` 執行 `npx prisma migrate status` 檢查本機 PostgreSQL（`127.0.0.1:5432/code_to_know`）：
  - **9 migrations found in `prisma/migrations`**
  - **Database schema is up to date!** -> **PASS**

---

## 10. Build 與 Test 實際結果

| 驗證命令 | 範圍與結果 | 狀態 |
| :--- | :--- | :---: |
| `npm --prefix backend run build` | Backend TypeScript 編譯 0 錯誤通過 | PASS |
| `npm --prefix backend run test:offline` | **53 個測試檔 / 614 項測試全數通過**（0 失敗、0 略過） | PASS |
| `npm --prefix frontend run build` | Frontend `tsc && vite build`（最後編輯 `PdfViewerPanel.tsx` 後實測）0 錯誤通過 | PASS |
| 無頭 Chrome CDP 全站與 PostgreSQL 實測 | 10 頁面 × 4 尺寸、`#theory`/`#practical` 同高、4 處 PDF 入口、39 頁連續滾動與多帳號註記持久化皆實測通過，主控台 0 錯誤 | PASS |

---

## 11. 尚未完成的項目及原因

| 項目 | 狀態 | 原因與說明 |
| :--- | :---: | :--- |
| Staging / Production 雲端環境部署與遠端實測 | `NEEDS USER ACTION`（未執行） | 依本任務規範限制「僅在本機與 `develop` 作業，不得部署 Production 或改動正式區資料庫」。待您確認後端與前端變更後，即可按流程推進 Staging 與 Production 驗證。 |
| 程式查核／沙盒內尚未開發完畢之評測細項功能 | `NOT TESTED`（保留範圍外） | 依規定本次僅處理其既有 `#code-editor` 頁面版面與容器寬度一致化，未擅自實作或宣稱尚未完成之沙盒評測新功能。 |
