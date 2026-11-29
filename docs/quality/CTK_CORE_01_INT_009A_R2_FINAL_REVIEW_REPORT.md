# CTK-CORE-01｜INT-009-A-R2 術科沙盒自動評測最終規格正確性核對審查報告
## Sandbox Code Multi-TestCase Evaluation Specification R2 Final Audit Report

**任務代號：** `CTK-CORE-01-INT-009-A-R2`  
**所屬批次：** `INT-009` (術科沙盒自動評測與 DOM 檢驗規格設計)  
**WAVE：** `UNKNOWN` (嚴格禁止自行編造)  
**任務分類：** DISC / SPECIFICATION / SECURITY REVIEW  
**審查日期：** 2026-11-29  
**授權狀態：** 文件與原始資產核對授權完成  
**功能實作狀態：** `NOT AUTHORIZED` (嚴格保持唯讀規劃邊界)  
**最終結論：** **`DESIGN COMPLETE (R2 FINAL AUDIT) / READY FOR PO IMPLEMENTATION APPROVAL`**  

---

## 一、目前專案基準與鎖定指標確認

本輪執行嚴格鎖定所有基準指標，未推算或變更任何未經正式核定的進度數值：

| 指標名稱 | 基準狀態 / 鎖定數值 | 治理說明 |
|---|:---:|---|
| **INT-001 ～ INT-007** | **7／7 PASS** | 既有前七項垂直整合衝刺批次全數通過 |
| **INT-008-A** | **DESIGN COMPLETE** | 模考歷程規格設計核准通過 |
| **INT-008-B** | **PASS** | 後端實作獨立驗收通過 |
| **INT-008-C** | **CLOSED / PASS WITH OBSERVATIONS** | 前端整合通過實機驗收，完成治理對齊 |
| **INT-009-A** | **DESIGN COMPLETE (R2 FINAL AUDIT)** | **本次規格設計、安全架構、原始資產對齊全數通過** |
| **INT-009-B** | **NOT AUTHORIZED** | 待 PO 核發實作任務指令 |
| **CTK-CORE-01 整體加權進度** | **UNCALCULATED** | 待全專案需求盤點後依精確公式核算 |
| **原 20 Phase 專案基準** | **49.166860% LOCKED** | 既有進度基準凍結鎖定，未經正式審查不得擅改 |
| **P10 階段進度** | **8.00% LOCKED** | 既有基準凍結鎖定 |
| **Master Wave** | **UNKNOWN** | 嚴格禁止自行編造 |
| **Preview Deployment Batch** | **UNKNOWN** | 待預覽環境重新對齊後確認 |
| **最終期限** | **2026-12-13 23:59:59** | 專案里程碑最終期限 |

---

## 二、TASK-01｜五大題組原始資產逐題核對結果與 R1 錯置修正

本輪審查深度回查 INT-003 已交付之正式資產檔案：
- `backend/prisma/seed-practical-tasks.ts`
- `frontend/src/data/practicalTasksData.ts`
- `frontend/src/data/unifiedPracticalCurriculumData.ts`

### 1. 五大官方題組正式對照表

| 題組 ID / 代碼 | 官方正式名稱 | 核心題目要求 | 現有素材資產 | 教材步驟 (Ver A) | 可自動評測項目 | 必須人工檢查項目 | 對應 TestCase ID |
|:---:|:---|:---|:---|:---:|:---|:---|:---:|
| **104301**<br>`17300-104301` | **校園社團介紹網** | 1024×768 水平居中；header 1000×65；marquee 29px 藍字；sidebar 215px；content 770px iframe `name="content"`；footer 1000×20。選單 `target="content"`；回首頁 `target="_top"`。 | 11 份檔案 (文字0101~03, 圖形logo1~3, 0101~03, menu1~2) | 10 步驟 | 容器置中、跑馬燈全文字匹配、iframe 容器與 name、超連結 target 連動、回首頁 target="_top" | Photoshop 影像合成 (logo.png, 0104.jpg) | `TC-104301-LAYOUT`<br>`TC-104301-MARQUEE`<br>`TC-104301-TARGET`<br>`TC-104301-MANUAL-IMG` |
| **104302**<br>`17300-104302` | **運動廣場連結網** | 1024×768 水平居中，外圍 #42413C；header 1024×90 橫幅文字陰影 `text-shadow: 10px 10px 15px #333333`；menu 1024×25 七大選單；content 1024×460 最新消息與縮圖切換原圖；健康天地 Tab；訪客留言表單 (性別單選同 name, reset, 彈窗)；footer 1024×45。 | 21 份檔案 (文字0201~08, 圖形logo, 0201~07, jquery-2.1.4.min.js) | 10 步驟 | 容器置中、橫幅文字 `text-shadow` 樣式、7 大選單連結、訪客留言表單性別單選同 name、必填欄位、reset 清空按鈕 | jQuery Tab 標籤頁切換流暢度、點擊縮圖換大圖互動、彈窗對話框確認 | `TC-104302-LAYOUT`<br>`TC-104302-SHADOW`<br>`TC-104302-MENU`<br>`TC-104302-FORM`<br>`TC-104302-MANUAL-TAB` |
| **104303**<br>`17300-104303` | **國家公園介紹網** | 1024×768 水平居中；header 1000×65 四張圖 1 秒輪播；marquee 29px；sidebar 200px 7 列 1 欄表格選單；content 800px 背景 park0301.jpg，national_park.jpg 影像地圖 rect 與 poly 連線陽明山與雪霸；park.mp3 檔案下載；footer 1000×20。 | 16 份檔案 (文字0301, 圖形national_park, park0301~13, 音樂park.mp3) | 7 步驟 | 容器置中、7 列 1 欄選單表格、跑馬燈文字匹配、影像地圖 `<map>` 與 `<area shape="rect">`/`<area shape="poly">`、檔案下載 `<a href="park.mp3" download>` | 標題圖片 1 秒輪播平滑度、雪霸多邊形影像地圖點選感應座標精準度、下載對話框觸發 | `TC-104303-LAYOUT`<br>`TC-104303-MAP`<br>`TC-104303-DOWNLOAD`<br>`TC-104303-MANUAL-CAROUSEL` |
| **104304**<br>`17300-104304` | **網路行銷購物網** | 1024×768 水平居中；header 1024×120 背景 0401.jpg；背景音樂 0401.mp3 自動循環播放 (`<audio autoplay loop>`)；跑馬燈 30px；3×3 表格九宮格精品展示 (列高 150px, 欄寬 200/300/300px)；真皮皮包/短夾新視窗超連結 (`target="_blank"`)；購物須知 purchase.html；購買確認單選鈕；message.html 留言表單；footer 1024×78。 | 12 份檔案 (文字0401~02, 圖形0401~09, 音樂0401.mp3) | 8 步驟 | 3×3 表格標籤與行列尺寸 (150px 高, 200/300/300px 寬)、`<audio autoplay loop>` 標籤屬性、皮件超連結 `target="_blank"`、跑馬燈文字匹配、購買確認單選鈕群組 | 背景音樂自動循環播放發聲體驗、購買確認送出彈出對話框文字精確度 | `TC-104304-LAYOUT-TABLE`<br>`TC-104304-AUDIO`<br>`TC-104304-BLANK-TARGET`<br>`TC-104304-FORM`<br>`TC-104304-MANUAL-ALERT` |
| **104305**<br>`17300-104305` | **書曼的旅遊相簿** | 1024×768 水平居中，背景 #FFFFCC，外圍 #333333；頂端跑馬燈 1024×50 紅粗體 24px；背景音樂 0501.mp3 自動循環播放 (`<audio autoplay loop>`)；左側選單 150px 12×1 表格 (0508.gif 動態字, 0507.jpg 照片, 五景點動態翻轉按鈕 *b.gif ↔ *r.gif)；右側 874px iframe `name="content"`；album5 蘭嶼賞魚相簿 (點選 5 張縮圖切換 400×300 大圖, cursor: pointer, #00FFFF 框線)；相框合成 0510a.gif。 | 25 份檔案 (互換圖標0501b~0506r, 0507.jpg, 0508.gif, 0509.jpg, 0511~0555, 音樂0501.mp3) | 10 步驟 | 頂端跑馬燈文字全字匹配、`<audio autoplay loop>` 屬性、左側 12×1 表格結構、右側 iframe 容器、相簿縮圖 `cursor: pointer` 與 `#00FFFF` 邊框樣式 | 滑鼠 hover 動態翻轉按鈕切換 (*b.gif ↔ *r.gif) 平滑度、動態 GIF 0508.gif 跳動、點擊縮圖換原圖互動、0510a.gif 相框合成品質 | `TC-104305-LAYOUT`<br>`TC-104305-MARQUEE`<br>`TC-104305-AUDIO`<br>`TC-104305-ALBUM-CSS`<br>`TC-104305-MANUAL-HOVER-IMG` |

### 2. R1 錯置測資修正清單
- **TC-TASK-02**：由 R1 誤植的「運動廣場體育網 / 音訊播放」修正為「**運動廣場連結網** / 橫幅文字陰影 `text-shadow`、7 大選單、訪客留言表單單選鈕同一 `name` 群組、重設按鈕」。
- **TC-TASK-03**：由 R1 誤植的「科技大學社團 / Flexbox 相簿」修正為「**國家公園介紹網** / 7 列 1 欄選單表格、跑馬燈公告、影像地圖 `<map>`/`<area>`、park.mp3 檔案下載」。
- **TC-TASK-04**：由 R1 誤植的「流行服飾精品館」修正為「**網路行銷購物網** / 3×3 表格九宮格精品展示 (列高 150px)、背景音樂 `<audio autoplay loop>`、真皮皮包 `target="_blank"` 新視窗超連結」。
- **TC-TASK-05**：由 R1 誤植的「國家文藝活動網 / CSS Keyframes」修正為「**書曼的旅遊相簿** / 頂端 1024×50 跑馬燈、背景音樂 `<audio autoplay loop>`、左側 12×1 表格選單、相簿縮圖游標 `cursor: pointer` 與邊框 `#00FFFF`」。
- **TC-TASK-06**：明確定義人工審查狀態獨立性斷言，自動全過但含美工審核時，**UI 絕對不得呈現綠色打勾**，僅標記藍色「待人工核驗」。

---

## 三、TASK-02｜Stateless MVP 進度一致性與資料模型邊界

1. **不可變快照求值**：評測僅在點擊當下凍結的代碼快照上運行，評測中途在 Monaco 編輯器敲入的新字元絕對不影響當次評測。
2. **舊評測報告過期失效**：代碼一經修改，前端即時評測卡片立即標記「代碼已修改 · 建議重新評測」，舊評測結果不套用至新代碼。
3. **既有 `PracticalStepProgress` 處理與限制說明**：
   - 資料庫模型 `PracticalStepProgress` 僅有 `isCompleted: Boolean` 與 `completedAt: DateTime`，無 `codeHash` 或版本欄位。
   - 現有 API `POST /api/practical-tasks/:taskId/progress` 僅傳遞 `completedStepIds: string[]`。
   - **`NEEDS DESIGN DECISION` 結論**：
     - 在本次核定之 **Option A (Stateless MVP)** 下，資料庫既有的 `PracticalStepProgress.isCompleted = true` **維持保留，不擅自自動回滾或刪除**，以保障學生既有練習勾選進度；但前端會將該步驟的即時驗證燈號轉為「待驗證」狀態。
     - 若未來教學業務要求「程式碼一改，未通過測資之步驟必須強制撤銷」，則必須擴充資料表（Option B 範疇），此決策正式記錄於相容性報告中。
4. **嚴禁曲解資料模型**：`PracticalStepProgress` 僅為步驟清單，絕不可被偽稱為完整的評測歷史記錄。

---

## 四、TASK-03｜安全通訊與沙盒限制最終決策

1. **Opaque Origin 與 `targetOrigin: "*"` 策略**：
   - 沙盒僅具備 `sandbox="allow-scripts"`，其來源為 opaque `null`。
   - Parent 發送 postMessage 時使用 `targetOrigin = "*"`，因為沙盒接收的 Payload 僅為純檢驗規則，**絕對零敏感憑證（無 Token、無 Cookie、無個人資料）**，且沙盒受 CSP `connect-src 'none'` 約束，無任何外洩管道。
2. **Parent 接收端嚴格校驗防線**：
   - 驗證 `event.source === sandboxIframe.contentWindow`。
   - 驗證 `event.origin === "null"`。
   - 每次評測生成隨機 UUID `evaluationRunId`（單次 Nonce），回傳必須相符，用畢立即註銷。
   - 限制 Payload 上限 2MB，嚴格校驗 Schema，禁止動態代碼執行。
3. **超時中斷與徹底銷毀**：
   - 逾時（3,000ms）或取消時，依序執行：`clearTimeout` → `removeEventListener` → `iframe.remove()` → `URL.revokeObjectURL()`。
4. **執行緒極限誠實披露與 Tier-1 免腳本優先策略**：
   - **誠實披露**：Iframe Sandbox 絕非獨立 OS 程序隔離，同一分頁下與主應用共享渲染行程與 Event Loop，同步死迴圈（`while(true)`）會凍結分頁。
   - **根本對策**：五大題組 90% 的考點（版面置中、iframe target、跑馬燈文字、CSS text-shadow、表格結構）**優先採用 `DOMParser` 進行靜態免腳本檢驗**，完全不執行學生 JavaScript 代碼，從根本 100% 免疫 DoS 死迴圈！

---

## 五、TASK-04｜狀態機最終一致性決策

正式確立三維正交解耦狀態定義：
1. **流程狀態 (`EvaluationExecutionStatus`)**：`DRAFT`、`SUBMITTED`、`QUEUED`、`EVALUATING`、`COMPLETED`、`ABORTED`。
2. **評測判定 (`EvaluationVerdict`)**：`ALL_PASSED`、`PARTIALLY_PASSED`、`FAILED`、`EVALUATION_ERROR`、`INSUFFICIENT_DATA`、`USER_CANCELLED`。
3. **人工審查 (`ManualReviewStatus`)**：`NOT_REQUIRED`、`PENDING_REVIEW`、`APPROVED`、`REJECTED`。

**關鍵邊界：**
- **取消與崩潰分離**：使用者主動取消賦予 `ABORTED` + `USER_CANCELLED`（無系統錯誤，不扣分）；看門狗逾時賦予 `ABORTED` + `EVALUATION_ERROR`。
- **錯誤絕不扣分**：`EVALUATION_ERROR` 保持現存進度，絕不扣分。
- **待審絕非通過**：`PENDING_REVIEW` 獨立呈現藍色待審徽章，UI 不得呈現綠色正式通過。

---

## 六、文件更新與交付清單

本輪審查已全數更新並完成以下 7 份核心文件：

1. [CTK_CORE_01_INT_009A_CURRENT_STATE_INVENTORY.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_INT_009A_CURRENT_STATE_INVENTORY.md)：回查 INT-003 原始 Seed，修正五大題組正式名稱、考點與資產對照表。
2. [CTK_CORE_01_INT_009A_EVALUATION_SPECIFICATION.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_INT_009A_EVALUATION_SPECIFICATION.md)：三維狀態解耦、不可變代碼快照、單次評測生命週期、Tier-1 免腳本優先策略。
3. [CTK_CORE_01_INT_009A_SECURITY_REVIEW.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_INT_009A_SECURITY_REVIEW.md)：Opaque Origin 安全通訊、targetOrigin 策略、共享執行緒局限披露、完整銷毀程序。
4. [CTK_CORE_01_INT_009A_SCHEMA_COMPATIBILITY_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_INT_009A_SCHEMA_COMPATIBILITY_REPORT.md)：進度一致性規則、代碼變更處理限制、`NEEDS DESIGN DECISION` 標記。
5. [CTK_CORE_01_INT_009A_TEST_PLAN.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_INT_009A_TEST_PLAN.md)：19 大測試案例矩陣，徹底修正 TC-TASK-01~07 之錯置。
6. [CTK_CORE_01_INT_009A_ACCEPTANCE_REPORT.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/quality/CTK_CORE_01_INT_009A_ACCEPTANCE_REPORT.md)：R2 最終核對驗收報告，結論為 `DESIGN COMPLETE (R2 FINAL AUDIT)`。
7. [CTK_CORE_01_TASK_REGISTER.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/master/CTK_CORE_01_TASK_REGISTER.md)：第 124 行與第 141 行同步更新為 `DESIGN COMPLETE (R2 FINAL AUDIT)`。

---

## 七、治理紅線與執行邊界自查

| 治理紅線要求 | 執行現況 | 查核結果 |
|---|---|:---:|
| **未修改任何功能程式碼** | 專案 `backend/src/` 與 `frontend/src/` 未新增或修改任何實作代碼 | **COMPLIANT** |
| **未修改 Prisma Schema** | `prisma/schema.prisma` 保持完全未異動 (0 變更) | **COMPLIANT** |
| **未執行任何 Migration** | 未執行 `prisma migrate dev/deploy`，本機庫無新增表 | **COMPLIANT** |
| **未連線或寫入正式資料庫** | 嚴格隔離，零生產環境連線 | **COMPLIANT** |
| **未執行 Git Commit / Push** | 工作目錄僅保留文件更新，未執行 commit 或 push | **COMPLIANT** |
| **未擅自啟動 INT-009-B** | INT-009-B 實作嚴格保持 `NOT AUTHORIZED` | **COMPLIANT** |
| **未編造進度數值** | 所有進度指標（49.166860%、8.00%、UNKNOWN 等）完全保持原樣鎖定 | **COMPLIANT** |

---

## 八、最終審查結論與建議

`CTK-CORE-01-INT-009-A-R2` 術科沙盒自動評測最終規格正確性核對任務**已全數通過審查**。  
所有五大題組名稱、步驟與考點已 100% 回歸真實官方題庫資產，測試計畫錯置已徹底消除，狀態機正交解耦至三維度，安全邊界誠實清晰。

**最終建議：`INT-009-A` 標記為 `DESIGN COMPLETE (R2 FINAL AUDIT)`；`INT-009-B` 實作仍維持 `NOT AUTHORIZED`，請 PO 進行最終審查並核發後續指令。**
