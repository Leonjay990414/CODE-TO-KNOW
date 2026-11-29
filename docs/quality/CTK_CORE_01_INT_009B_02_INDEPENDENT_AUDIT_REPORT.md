# CTK-CORE-01｜INT-009-B-02 官方術科評測規則庫獨立驗收報告

**任務代號：** `CTK-CORE-01-INT-009-B-02-AUDIT`  
**任務名稱：** 官方術科評測規則庫獨立驗收與安全稽核  
**WAVE：** UNKNOWN（依專案治理規範嚴禁自行編造）  
**BATCH：** INT-009-B  
**執行模式：** READ-ONLY INDEPENDENT AUDIT（唯讀獨立稽核）  
**稽核日期：** 2026-11-29  
**前置任務：** INT-009-B-02 實作完成報告（IMPLEMENTATION COMPLETE）  
**最終判定：** **PASS WITH OBSERVATIONS（驗收通過，伴隨 4 項非阻斷觀察事項）**  
**後續授權狀態：** INT-009-B-03 嚴格維持 `NOT AUTHORIZED`（UI 串接未授權）  

---

## 一、專案指標與進度基準（嚴格鎖定）

| 指標項目 | 數值 / 狀態 | 鎖定規範 |
|---|---|---|
| INT-001～007 | 7／7 PASS | 專案基準 |
| INT-008-A | DESIGN COMPLETE | 專案基準 |
| INT-008-B | PASS | 專案基準 |
| INT-008-C | CLOSED / PASS WITH OBSERVATIONS | 專案基準 |
| INT-009-A | DESIGN COMPLETE (R2.1 FINAL DECISION) | 規格基準 |
| INT-009-B-01 | PASS WITH OBSERVATIONS (GOVERNANCE CLOSED) | 引擎基準 |
| INT-009-B-02 實作 | IMPLEMENTATION COMPLETE | 前置交付 |
| **INT-009-B-02 獨立驗收** | **PASS WITH OBSERVATIONS** | **本次獨立驗收結論** |
| **INT-009-B-03** | **NOT AUTHORIZED** | **嚴格未授權** |
| CTK-CORE-01 整體加權進度 | UNCALCULATED | 嚴禁自行推算 |
| 原 20 Phase 專案基準 | 49.166860% LOCKED | 嚴禁更動 |
| P10 階段進度 | 8.00% LOCKED | 嚴禁更動 |
| Master Wave | UNKNOWN | 嚴禁編造 |
| Preview Deployment Batch | UNKNOWN | 嚴禁編造 |
| 最終期限 | 2026-12-13 23:59:59 | 嚴禁更動 |

---

## 二、AUDIT-01｜35 條官方規則來源逐條追溯核查

稽核小組對 `frontend/src/data/officialPracticalRules.ts` 中定義之 5 大題組共 35 條評測規則，逐條比對勞動部勞動力發展署技能檢定中心官方試題（173003B12）、素材清單（173003B13）與平台既有資產（`practicalTasksData.ts`）。

### 1. 題組一：17300-104301 校園社團介紹網 (7 條)

| 規則代碼 (ruleId) | 規則名稱與策略 | 官方出處條款 | 原始素材 / 檔案位置 | 原始資料支持度 | 稽核判定 |
|---|---|---|---|---|---|
| `RULE-104301-LAYOUT` | 首頁全站版面容器建立<br>(`DOM_QUERY`) | 173003B12 104301 參、測試說明 一、首頁設計 (一) | 圖 1-2 首頁版面尺寸規格 (1024×768 水平置中) | 試題明確規定版面尺寸 1024×768 水平置中，且為首頁必備容器結構。 | **VERIFIED** |
| `RULE-104301-HEADER-LOGO` | 網站標題區 Logo 與替代文字<br>(`DOM_QUERY`) | 173003B12 104301 參、測試說明 一、首頁設計 (二) | 素材 `logo1.png`~`logo3.jpg` 合成之 `logo.png` | 試題規定標題區需有校園社團介紹網主標題，考場慣例以 alt 標記標準文字。 | **VERIFIED** |
| `RULE-104301-MARQUEE` | 跑馬燈最新公告文字完全相符<br>(`TEXT_CONTENT`) | 173003B12 104301 參、測試說明 一、首頁設計 (三) | 試題第 3 頁動態文字區文字規範 | 試題明列「歡迎光臨校園社團介紹網，參觀後請支持社團活動並熱烈參與」，評分表載明錯漏字每字扣 1 分。 | **VERIFIED** |
| `RULE-104301-IFRAME-CONTENT` | 網頁內容區 iframe 命名與預設頁<br>(`DOM_QUERY`) | 173003B12 104301 參、測試說明 一、首頁設計 (五) | 內容區子頁面 `main.html` | 試題明確要求網頁內容區嵌入 iframe，命名為 content，預設呈現 main.html。 | **VERIFIED** |
| `RULE-104301-NAV-TARGET` | 吉他社超連結目標導向 content 框架<br>(`DOM_QUERY`) | 173003B12 104301 參、測試說明 二、社團介紹選單 (一) | 選單按鈕與子頁 `guitar_history.html` | 試題明訂社團超連結點選後需於 content 內容區呈現，target 設為 content。 | **VERIFIED** |
| `RULE-104301-FOOTER-TEXT` | 頁尾版權與網頁設計維護標示<br>(`CODE_REGEX`) | 173003B12 104301 參、測試說明 一、首頁設計 (六) | 試題頁尾規定「網頁設計及維護：XX○○○」 | 試題要求頁尾必須標註網頁設計及維護與應檢人資訊。 | **VERIFIED** |
| `RULE-104301-HTML-TITLE` | 首頁網頁標題 (Title) 符合規範<br>(`TEXT_CONTENT`) | 173003B12 104301 參、測試說明 一、首頁設計 首頁標題規定 | 試題首頁 Title 規定「國立科技高中─校園社團介紹網」 | 試題明確規定首頁網頁標題。 | **VERIFIED** |

### 2. 題組二：17300-104302 運動廣場連結網 (7 條)

| 規則代碼 (ruleId) | 規則名稱與策略 | 官方出處條款 | 原始素材 / 檔案位置 | 原始資料支持度 | 稽核判定 |
|---|---|---|---|---|---|
| `RULE-104302-LAYOUT` | 首頁版面主容器建立<br>(`DOM_QUERY`) | 173003B12 104302 參、測試說明 一、首頁設計 (一) | 圖 2-2 首頁規格 1024×768 水平置中，背景 #FFFFFF | 試題明訂首頁尺寸與白底置中規格。 | **VERIFIED** |
| `RULE-104302-TITLE-TEXT` | 網站標題文字內容相符<br>(`TEXT_CONTENT`) | 173003B12 104302 參、測試說明 一、首頁設計 (二) | 標題橫幅文字「運動廣場連結網」 | 試題規定標題區需有運動廣場連結網橫幅文字與陰影效果。 | **VERIFIED** |
| `RULE-104302-NAV-ITEMS` | 選單區導覽超連結項目建立<br>(`DOM_QUERY`) | 173003B12 104302 參、測試說明 二、選單區 | 七大選單項（首頁、健康天地、籃球、棒球、游泳、留言、來源） | 試題明訂需設置七大主題選單。 | **VERIFIED** |
| `RULE-104302-NAV-TARGET-CONTENT` | 健康天地超連結指定 target="content"<br>(`DOM_QUERY`) | 173003B12 104302 參、測試說明 二、選單區 | 子目錄 `results/health.html` | 試題明訂點選選單項目於 content 框架呈現。 | **VERIFIED** |
| `RULE-104302-IFRAME-CONTENT` | 內容區 iframe 命名為 content<br>(`DOM_QUERY`) | 173003B12 104302 參、測試說明 一、首頁設計 (四) | 內容區框架 1024×460 | 試題明訂內容展示區使用 iframe 命名為 content。 | **VERIFIED** |
| `RULE-104302-FOOTER-MAINTAIN` | 頁尾設計維護標記<br>(`CODE_REGEX`) | 173003B12 104302 參、測試說明 一、首頁設計 (五) | 頁尾文字規定 | 試題要求頁尾呈現網頁設計及維護資訊與更新日期。 | **VERIFIED** |
| `RULE-104302-HTML-TITLE` | 網頁 Title 符合官方規定<br>(`TEXT_CONTENT`) | 173003B12 104302 參、測試說明 一、首頁設計 | 試題首頁 Title 規定「勞動部勞動力發展署─運動廣場連結網」 | 試題首頁標題明訂。 | **VERIFIED** |

### 3. 題組三：17300-104303 國家公園介紹網 (7 條)

| 規則代碼 (ruleId) | 規則名稱與策略 | 官方出處條款 | 原始素材 / 檔案位置 | 原始資料支持度 | 稽核判定 |
|---|---|---|---|---|---|
| `RULE-104303-LAYOUT` | 全站版面容器建立<br>(`DOM_QUERY`) | 173003B12 104303 參、測試說明 一、首頁設計 (一) | 圖 3-2 首頁規格 1024×768 置中 | 試題規定 1024×768 置中版面。 | **VERIFIED** |
| `RULE-104303-HEADER-BANNER` | 標題區輪播圖片容器<br>(`DOM_QUERY`) | 173003B12 104303 參、測試說明 一、首頁設計 (二) | 素材 `park0307.jpg`~`park0313.jpg` | 試題規定標題區以輪播方式切換圖片。 | **VERIFIED** |
| `RULE-104303-MARQUEE` | 跑馬燈詳細文字內容完全相符<br>(`TEXT_CONTENT`) | 173003B12 104303 參、測試說明 一、首頁設計 (三) | 跑馬燈動態文字規範 | 試題明列「歡迎進入國家公園介紹網，本網站有詳細的國家公園介紹哦！」。 | **VERIFIED** |
| `RULE-104303-SIDEBAR-TABLE` | 左側選單表格結構<br>(`DOM_QUERY`) | 173003B12 104303 參、測試說明 二、選單區 | 七列一欄表格選單素材 `park0302.jpg`~`0305.jpg` | 試題明訂左側選單區採表格排版。 | **VERIFIED** |
| `RULE-104303-DOWNLOAD-LINK` | park.mp3 檔案下載與 download 屬性<br>(`DOM_QUERY`) | 173003B12 104303 參、測試說明 二、選單區 | 音訊素材 `park.mp3` | 試題規定點選「檔案下載」超連結必須觸發 park.mp3 檔案下載。 | **VERIFIED** |
| `RULE-104303-IFRAME-CONTENT` | 內容框架 iframe 命名為 content<br>(`DOM_QUERY`) | 173003B12 104303 參、測試說明 一、首頁設計 (四) | 內容區背景 `park0301.jpg` 與 iframe | 試題規定內容展示區使用 iframe 命名為 content。 | **VERIFIED** |
| `RULE-104303-HTML-TITLE` | 首頁 Title 標籤<br>(`TEXT_CONTENT`) | 173003B12 104303 參、測試說明 一、首頁設計 | 試題首頁 Title 規定「國家公園介紹網」 | 試題明訂首頁標題。 | **VERIFIED** |

### 4. 題組四：17300-104304 網路行銷購物網 (7 條)

| 規則代碼 (ruleId) | 規則名稱與策略 | 官方出處條款 | 原始素材 / 檔案位置 | 原始資料支持度 | 稽核判定 |
|---|---|---|---|---|---|
| `RULE-104304-AUDIO-AUTOPLAY` | 背景音樂 0401.mp3 自動播放屬性<br>(`DOM_QUERY`) | 173003B12 104304 參、測試說明 一、首頁設計 (一) | 音訊素材 `music/0401.mp3` | 試題明訂「自動播放背景音樂 0401.mp3」（考場扣分地雷）。 | **VERIFIED** |
| `RULE-104304-AUDIO-LOOP` | 背景音樂 0401.mp3 循環播放屬性<br>(`DOM_QUERY`) | 173003B12 104304 參、測試說明 一、首頁設計 (一) | 音訊素材 `music/0401.mp3` | 試題明訂「持續循環播放」。 | **VERIFIED** |
| `RULE-104304-LAYOUT` | 首頁全站版面容器建立<br>(`DOM_QUERY`) | 173003B12 104304 參、測試說明 一、首頁設計 (二) | 圖 4-2 首頁規格 1024×768 置中 | 試題規定 1024×768 置中版面。 | **VERIFIED** |
| `RULE-104304-MARQUEE` | 跑馬燈特價拍賣文字完全相符<br>(`TEXT_CONTENT`) | 173003B12 104304 參、測試說明 一、首頁設計 (三) | 跑馬燈文字規範 | 試題明列「大家來購物網！精品商品特價大拍賣！要買要快！」。 | **VERIFIED** |
| `RULE-104304-PRODUCT-TABLE` | 內容區 3x3 商品展示表格<br>(`DOM_QUERY`) | 173003B12 104304 參、測試說明 二、網頁內容區 | 3×3 表格圖文區，共用背景 `0402.jpg` | 試題明訂使用 3×3 表格展示皮件、鞋區與飾品。 | **VERIFIED** |
| `RULE-104304-BLANK-LINK` | 真皮皮包商品超連結以全新視窗開啟 target="_blank"<br>(`DOM_QUERY`) | 173003B12 104304 參、測試說明 二、網頁內容區 | 子網頁 `results/leather1.html` | 試題明訂點選皮包圖片需以全新視窗開啟（考場扣分地雷）。 | **VERIFIED** |
| `RULE-104304-MESSAGE-LINK` | 頁尾訪客留言版超連結<br>(`DOM_QUERY`) | 173003B12 104304 參、測試說明 三、頁尾區 | 頁尾訪客留言超連結 `message.html` | 試題明訂頁尾需設置訪客留言版連結。 | **VERIFIED** |

### 5. 題組五：17300-104305 書曼的旅遊相簿 (7 條)

| 規則代碼 (ruleId) | 規則名稱與策略 | 官方出處條款 | 原始素材 / 檔案位置 | 原始資料支持度 | 稽核判定 |
|---|---|---|---|---|---|
| `RULE-104305-AUDIO-AUTOPLAY` | 背景音樂 0501.mp3 自動播放屬性<br>(`DOM_QUERY`) | 173003B12 104305 參、測試說明 一、首頁設計 (一) | 音訊素材 `music/0501.mp3` | 試題明訂「自動循環播放背景音樂 0501.mp3」。 | **VERIFIED** |
| `RULE-104305-LAYOUT` | 首頁全站版面容器建立<br>(`DOM_QUERY`) | 173003B12 104305 參、測試說明 一、首頁設計 (二) | 圖 5-2 首頁規格 1024×768 置中，背景 #FFFFCC | 試題規定 1024×768 置中黃底版面。 | **VERIFIED** |
| `RULE-104305-MARQUEE` | 跑馬燈旅遊相簿文字完全相符<br>(`TEXT_CONTENT`) | 173003B12 104305 參、測試說明 一、首頁設計 (三) | 跑馬燈文字規範 | 試題明列「歡迎來到書曼的旅遊相簿，本網站有我的旅遊影像紀錄介紹耶！」。 | **VERIFIED** |
| `RULE-104305-SIDEBAR-MENU` | 左側選單導覽區建立<br>(`DOM_QUERY`) | 173003B12 104305 參、測試說明 二、選單區 | 150px 寬度 12×1 選單表格/容器 | 試題規定左側選單寬度 150px。 | **VERIFIED** |
| `RULE-104305-ALBUM-LINK` | 蘭嶼賞魚去超連結指向 album5.html (target="content")<br>(`DOM_QUERY`) | 173003B12 104305 參、測試說明 二、選單區 | 電子相簿子目錄 `album5/album5.html` | 試題明訂點選蘭嶼賞魚去需於 content 內容區呈現 album5。 | **VERIFIED** |
| `RULE-104305-IFRAME-CONTENT` | 內容展示框架 iframe 命名為 content<br>(`DOM_QUERY`) | 173003B12 104305 參、測試說明 一、首頁設計 (四) | 相簿內容展示區框架 | 試題規定內容展示區使用 iframe 命名為 content。 | **VERIFIED** |
| `RULE-104305-SHUMAN-PHOTO` | 書曼照片 0507.jpg 圖片標籤<br>(`DOM_QUERY`) | 173003B12 104305 參、測試說明 二、選單區 | 人物照片素材 `images/0507.jpg` | 試題明訂選單區需放置書曼照片。 | **VERIFIED** |

**AUDIT-01 審查統計小結：**
- 全數 35 條評測規則，查驗結果均為 **VERIFIED**（35/35）。
- 每一條規則均具有直接對應之 173003B12 試題章節與官方素材位置。
- **無任何編造規則（Zero Invented Rules）**，亦無推論未定之項目。

---

## 三、AUDIT-02｜規則嚴重程度 (Severity) 設定依據審查

獨立稽核小組全面審查 35 條規則之嚴重等級（`FATAL`、`CRITICAL`、`NORMAL`、`HINT`），分析其背後評分依據來源：

1. **FATAL 等級（9 條）：**
   - **分佈：** 全站主容器缺失（5 題各 1 條）、核心內容展示框架 iframe 命名錯誤或缺失（題組 1, 2, 3, 5 各 1 條）。
   - **依據類別：** **【官方明確試題標準】**。
   - **分析：** 勞動部 17300 術科扣分表明確規定，版面尺寸不符規範、未置中或未依規定使用框架展示內容者扣 20~50 分，嚴重者視為版面失真致整卷不及格。評測引擎將其標記為 `FATAL`，凡失敗則 `hasFatalFailure = true`，使總評直接判定為 `FAILED`，符合考場致命地雷邏輯。
2. **CRITICAL 等級（13 條）：**
   - **分佈：** 超連結 target 框架連動錯誤（吉他社、健康天地、真皮皮包全新視窗、蘭嶼相簿）、背景音樂未自動播放（題組 4, 5）、park.mp3 下載屬性缺失、標題區 Logo alt 遺失、輪播容器缺失等。
   - **依據類別：** **【官方明確試題標準】**。
   - **分析：** 試題防呆扣分表載明超連結 target 錯誤致跳出全頁扣 10~20 分；背景音樂未自動播放扣 10 分。此等重大缺失直接映射官方扣分標準。
3. **NORMAL 等級（10 條）：**
   - **分佈：** 跑馬燈動態文字全字比對（5 題各 1 條）、頁尾「網頁設計及維護」標示、表格排版、音訊 loop 屬性、素材引用等。
   - **依據類別：** **【官方明確試題標準】**。
   - **分析：** 官方評分表明確規定跑馬燈錯字、漏字「每一字扣 1 分」，因此比對完全文字並扣減權重分數完全合規。
4. **HINT 等級（3 條）：**
   - **分佈：** 首頁 `<title>` 網頁標題比對（題組 1, 2, 3）。
   - **依據類別：** **【專案自行設定之友善提示等級】**。
   - **分析：** 官方試題首頁說明中要求網頁標題，但未直接列為扣分大項，因此專案設定為 `HINT` 等級，扣分權重極低（10 分），不觸發重大失敗，兼顧考場規範與提示友善度。

**AUDIT-02 審查結論：**
所有規則之嚴重等級劃分精確，官方扣分大項均列為 FATAL/CRITICAL，細微格式列為 NORMAL/HINT，**無模糊或混淆設定**。

---

## 四、AUDIT-03｜正向與負向測試有效性審查

獨立稽核小組對 [`backend/tests/official-practical-rules.test.ts`](file:///c:/Users/user/Documents/CODE-TO-KNOW/backend/tests/official-practical-rules.test.ts) 中的 15 項測試進行效力分析：

1. **正向測試樣本獨立性分析：**
   - 正向測試使用的是 `frontend/src/data/practicalTasksData.ts` 中的 `defaultHtmlCode`。
   - **稽核發現：** 該預載骨架係在先前的 INT-003~INT-007 階段依據 173003B12 試題規範獨立建置，非為配合本次 B-02 規則而臨時捏造。
   - **局限性登錄 (OBS-B02-01)：** 正向測試目前驗證的是標準參考骨架，但真實考場學生的代碼可能包含多餘空白、換行、自訂 class 名稱或相對路徑寫法（例如 `<a href="./guitar_history.html">`）。當前規則 `a[href="guitar_history.html"]` 採精確屬性匹配，若學生加上 `./` 前綴可能在靜態比對中失效。建議未來版本升級為包含性匹配 (`a[href*="guitar_history.html"]`)。
2. **負向測試故障識別度分析：**
   - 題組一移除 iframe 與吉他社 target：測試精確回報 `RULE-104301-IFRAME-CONTENT` 與 `RULE-104301-NAV-TARGET` 失敗，總評判定 `FAILED`。
   - 題組三移除 download 屬性：測試精確回報 `RULE-104303-DOWNLOAD-LINK` 失敗，總評判定 `PARTIALLY_PASSED`。
   - 題組四跑馬燈錯一字（「大拍賣！要買要慢！」）：精確觸發 `RULE-104304-MARQUEE` 失敗。
   - 題組五移除 autoplay 屬性：精確觸發 `RULE-104305-AUDIO-AUTOPLAY` 失敗。
   - 題組隔離性：題組二 HTML 送入題組一規則庫評測，通過率低於 50%，且題組一專屬規則完全未誤判通過。
   - 無效題號輸入：傳入 `non-existent-task` 時，引擎安全回傳 `INSUFFICIENT_DATA`，總分 0 分，零未捕獲例外。

**AUDIT-03 審查結論：**
測試套件有效性高，正向 100% 通過無誤判，負向精確捕獲單一缺陷，題組隔離性完備。

---

## 五、AUDIT-04｜CSS 選擇器相容性審查

獨立稽核小組針對 `frontend/src/utils/staticEvaluationEngine.ts` 中 `matchesSelector` 支援的逗號選擇器群組（`s.includes(',')`）進行相容性與語意審查：

| 測試維度 | 實作行為與檢驗結果 | 相容性評估 |
|---|---|---|
| **1. 單一選擇器** | 正常解析 `.layout-container`、`title`、`audio` 等標準標籤與類別。 | 100% 相容 |
| **2. 選擇器群組 (逗號分隔)** | `s.split(',')` 將 `header img, .site-header img` 拆分並使用 `some(...)` 遞迴比對，任一符合即通過。 | 100% 相容 |
| **3. 複合選擇器** | 支援標籤+類別+屬性組合（如 `iframe[name="content"]`、`a[href*="health.html"]`）。 | 100% 相容 |
| **4. 空白選擇器** | `s.trim()` 為空時安全回傳 `false`，不引發例外。 | 100% 相容 |
| **5. 多餘逗號 (Trailing Comma)** | `.filter(Boolean)` 清除空字串項目，如 `header img, ` 能安全濾除尾端空項。 | 100% 相容 |
| **6. 原有選擇器回歸** | 現有 13 項核心引擎測試全數 PASS，未破壞既有單一與層級選擇器邏輯。 | 100% 相容 |
| **7. 瀏覽器與 Node.js 抽象差異 (OBS-B02-02)** | **稽核發現：** 目前輕量 DOM 抽象採 `s.split(',')` 進行切分。若選擇器的屬性值內含有逗號（例如 `[data-category="a,b"]`），將被單純切分為兩段而破壞屬性比對。目前 35 條官方規則均無此複雜語法，但屬於輕量實作相較於完整 CSSOM 的語法邊界，登錄為觀察事項。 | 已登錄 OBSERVATION |

---

## 六、AUDIT-05｜安全性稽核結果

獨立稽核小組對全量代碼進行靜態資安掃描與邊界檢核：

1. **零 JavaScript 執行防禦：**
   - 經全文字串掃描，`officialPracticalRules.ts` 與 `staticEvaluationEngine.ts` **無任何 `eval()`、`new Function()` 或動態腳本注入行為**。
   - 所有評測皆由靜態 AST / DOM 節點檢核完成，學生上傳之 `<script>` 標籤一律被當作一般文本節點，不被執行。
2. **安全邊界完整繼承：**
   - **2MB 輸入限制：** `MAX_HTML_SIZE_BYTES = 2 * 1024 * 1024` 嚴格把關，超限立即中止。
   - **500ms 冷卻限速：** `THROTTLE_WINDOW_MS = 500` 持續生效，防範高頻提交。
   - **單一併發鎖：** `MAX_CONCURRENT_EVALUATIONS = 1` 保持啟用，防止多工評測佔用資源。
3. **ReDoS 正則表達式安全性 (OBS-B02-03)：**
   - 本次新增之 35 條規則中，僅 2 條使用正則（`RULE-104301-FOOTER-TEXT` 與 `RULE-104302-FOOTER-MAINTAIN`，Pattern 均為單純中文字串 `網頁設計及維護`），長度 7 字元，遠低於 250 字元限制。
   - **資安邊界確認：** 本稽核報告明確重申，引擎之 `validateSafeRegexPattern` 屬於「啟發式安全子集檢驗」，能阻絕常見巢狀量詞，但**不能宣稱完全消除理論上所有 ReDoS 風險**。

---

## 七、AUDIT-06｜全量回歸測試執行記錄

獨立稽核小組於 2026-11-29 18:46 重新執行全量驗證套件：

1. **官方術科評測規則庫測試：**
   - 命令：`npm run test:offline --prefix backend -- tests/official-practical-rules.test.ts`
   - **結果：** `1 passed (1 file), 15 passed (15 tests)`，耗時 863ms，**Exit Code: 0**。
2. **核心 DOMParser 評測引擎測試：**
   - 命令：`npm run test:offline --prefix backend -- tests/static-evaluation-engine.test.ts`
   - **結果：** `1 passed (1 file), 13 passed (13 tests)`，耗時 515ms，**Exit Code: 0**。
3. **後端全離線測試套件：**
   - 命令：`npm run test:offline --prefix backend`
   - **結果：** `32 passed (32 files), 419 passed (419 tests)`，耗時 6.39s，**Exit Code: 0**。
   - （涵蓋 CSRF 防禦、RBAC 權限、安全錯誤脫敏、資料庫防護、學科 611 題管道、弱點診斷、模考成長分析等全部 32 個套件，零失敗零退化）。
4. **前端 Production Build：**
   - 命令：`npm run build --prefix frontend`
   - **結果：** `tsc && vite build` 順利編譯產出 `dist/`，零 TypeScript 型別錯誤，1676 模組轉換完成，耗時 2.69s，**Exit Code: 0**。
5. **程式碼排版與行尾空白檢驗：**
   - 命令：`git diff --check`
   - **結果：** 零違規輸出，**Exit Code: 0**。

---

## 八、AUDIT-07｜Git 與專案範疇邊界稽核

1. **Git 分支與 HEAD 檢驗：**
   - 目前分支：`develop`
   - 本機 HEAD：`d89511b95d84094ff6b9c6b82c8ca35f0a716d66`
   - 與 `origin/develop` 保持同步。
2. **變更清單稽核：**
   - 修改檔案：
     - `frontend/src/utils/staticEvaluationEngine.ts`（增強逗號分組選擇器）
     - `docs/master/CTK_CORE_01_TASK_REGISTER.md`（更新 B-02 狀態紀錄）
   - 新增未追蹤檔案：
     - `frontend/src/data/officialPracticalRules.ts`（35 條官方規則庫）
     - `backend/tests/official-practical-rules.test.ts`（15 項單元測試）
     - `docs/quality/CTK_CORE_01_INT_009B_02_IMPLEMENTATION_REPORT.md`（實作交付報告）
3. **範疇邊界確認：**
   - [x] 無任何未授權之 git commit、push 或 merge。
   - [x] 無任何 Prisma Schema 修改。
   - [x] 無任何 Database Migration 執行。
   - [x] 無連線至 Supabase 正式生產庫。
   - [x] **INT-009-B-03 嚴格維持 NOT AUTHORIZED**（無任何 UI 按鈕或介面串接）。

---

## 九、問題分級清單 (Defect & Observation Register)

- **BLOCKER (阻斷問題，阻礙驗收)：** **0 項**
- **MAJOR (嚴重問題，需限期修正)：** **0 項**
- **MINOR (次要缺陷)：** **0 項**
- **OBSERVATION (非阻斷觀察事項，登錄治理追蹤)：** **4 項**

### 觀察事項詳細清單

1. **OBS-B02-01 (學生端代碼相對路徑寫法容錯建議)：**
   - 現有正向測試驗證官方標準骨架。真實學生作業可能撰寫 `<a href="./guitar_history.html">` 或 `<a href="/guitar_history.html">`。
   - 當前選取器 `a[href="guitar_history.html"]` 採完全相等比對，後續階段建議評估是否放寬為包含性選擇器 `a[href*="guitar_history.html"]` 以提升容錯率。
2. **OBS-B02-02 (輕量 DOM 抽象逗號分組語意邊界)：**
   - `matchesSelector` 之 `s.split(',')` 未考慮屬性值內部含逗號之特殊情況（如 `[data-val="a,b"]`）。
   - 五大題組目前均未使用含逗號屬性值，此語法邊界在當前階段安全無虞，但在未來通用化時建議升級為正則前瞻切分。
3. **OBS-B02-03 (ReDoS 防護理論邊界確認)：**
   - 引擎採用 250 字元上限與啟發式量詞篩檢，能防禦常見惡意模式，但理論上不能宣稱保證消除所有非線性回溯。已於報告中如實登載。
4. **OBS-B02-04 (動態互動行為需依賴第二階段沙盒)：**
   - 題組三輪播切換計時、題組五滑鼠懸停圖片互換等動態行為，第一階段靜態 DOMParser 僅能檢驗標籤與屬性宣告（如 `onmouseover` 屬性或結構），實際時間運行態需待第二階段沙盒評測完成補足。

---

## 十、最終驗收結論與建議

**驗收結論：** **PASS WITH OBSERVATIONS（驗收通過，伴隨 4 項非阻斷觀察事項）**

**建議後續處置：**
1. 正式核定 `INT-009-B-02` 驗收通過，將此結論記錄於任務登記簿。
2. 保持 `INT-009-B-03` 為 `NOT AUTHORIZED`，待產品負責人（PO）完成架構與 UI 規格審查後，再行核發實作授權。
3. 工作目錄與 Git 狀態保持純淨，靜候下一步指示。
