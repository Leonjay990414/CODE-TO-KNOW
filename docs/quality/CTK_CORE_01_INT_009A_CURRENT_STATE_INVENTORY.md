# CTK-CORE-01｜INT-009-A 術科沙盒現有資產盤點與五大題組現況矩陣
## Practical Sandbox Current State Inventory & Five Tasks Matrix (R2 Final Audit)

**任務代號：** `CTK-CORE-01-INT-009-A-INVENTORY`  
**所屬批次：** `INT-009` (術科沙盒自動評測與 DOM 檢驗規格設計)  
**修訂版本：** `R2` (最終規格正確性核對與原始資產對齊)  
**盤點日期：** 2026-11-29  
**查核基準：** 勞動部 173003B12 試題規範 + `backend/prisma/seed-practical-tasks.ts` + `frontend/src/data/practicalTasksData.ts` + `frontend/src/data/unifiedPracticalCurriculumData.ts` (INT-003 已交付真實資產)  

---

## 一、現有術科沙盒整體架構與資料模型盤點

### 1. 資料庫實體模型 (Prisma Data Models)
- **`PracticalTask`** (5 筆官方題組):
  - 欄位包含 `taskCode` (e.g. `17300-104301`), `taskNumber` (1~5), `title`, `theme`, `canvasWidth` (1024px), `materialPath`, `defaultHtmlCode`, `defaultCssCode`, `defaultJsCode`, `status`。
- **`PracticalStep`** (共 71 筆種子步驟，Version A 與 Version B):
  - 欄位包含 `taskId`, `version` (`VERSION_A`/`VERSION_B`), `stepNumber`, `title`, `description`, `pitfallWarning`。
- **`PracticalProgress`** (使用者練習進度):
  - 欄位包含 `userId`, `taskId`, `version`, `status` (`NOT_STARTED`/`IN_PROGRESS`/`COMPLETED`), `practiceCount`, `savedHtmlCode`, `savedCssCode`, `savedJsCode`, `lastPracticedAt`, `completedAt`。
- **`PracticalStepProgress`** (步驟檢核點完成記錄):
  - 欄位包含 `progressId`, `stepId`, `isCompleted: Boolean`, `completedAt: DateTime`。
  - **重要架構限制（TASK-02 核心發現）**：`PracticalStepProgress` **僅記錄布林完成旗標與完成時間，完全沒有記錄程式碼快照 Hash、版本號或評測日誌**。

### 2. 前後端職責與資料流 (INT-003 交付現狀)
- **後端 API (`/api/practical-tasks`)：**
  - `GET /api/practical-tasks`：列出五大題組概要與進度。
  - `GET /api/practical-tasks/:taskId?version=VERSION_A`：獲取題組詳情、步驟清單與預載骨架代碼。
  - `POST /api/practical-tasks/:taskId/progress`：保存代碼快照與勾選步驟 (`completedStepIds: string[]`)。
  - `GET /api/practical-tasks/:taskId/code?version=VERSION_A`：還原已保存代碼。
- **前端虛擬沙盒引擎 (`practicalSandboxEngine.ts` & `PracticalSandboxPage.tsx`)：**
  - 支援多檔案虛擬工作區（`VirtualFile`, `VirtualProject`），包含 `index.html`、子頁 (e.g. `main.html`, `guitar_history.html`)、`css/style.css`。
  - 預覽模式透過 `iframe` 渲染。

---

## 二、官方五大題組原始資產深度逐題核對與對照表 (TASK-01)

依據 INT-003 官方 Seed 與教材資產原始碼（`backend/prisma/seed-practical-tasks.ts` 與 `frontend/src/data/practicalTasksData.ts`），建立正式核實對照表：

| 題組 ID / 代碼 | 官方正式題組名稱 | 實際試題核心要求 | 現有素材資產清單 | 現有教材步驟 (Version A) | 可自動評測之項目 (DOM / Regex / Computed) | 必須人工檢查之項目 (Manual Review) | 對應 TestCase ID |
|:---:|:---|:---|:---|:---:|:---|:---|:---:|
| **104301**<br>`17300-104301` | **題組一：校園社團介紹網** | 1024×768 水平居中；header (1000×65)；marquee (29px 藍色無錯字)；menu (215px)；content (770px iframe `name="content"`)；footer (1000×20)。選單 `target="content"` 連動吉他社子頁；回首頁設 `target="_top"`。 | **11 份檔案**：<br>• 文書：0101.txt~0103.txt<br>• 圖形：logo1~3, 0101~0103.jpg, menu1~2.png<br>• 音樂：無 | **10 步驟**：<br>1. webXX 與 images 目錄<br>2. 1024×768 七區塊居中<br>3. 標題 top 與 logo.png<br>4. 跑馬燈 marquee 文字<br>5. 選單與 iframe 連動<br>6. 社史頁 (guitar_history)<br>7. 近期活動 (guitar_event)<br>8. 教學內容 (guitar_learning)<br>9. 日期更新 update<br>10. 頁尾版權 footer | 1. 容器 1024px 置中 (`margin: 0 auto;`)<br>2. 跑馬燈全文字精確匹配（無漏錯字）<br>3. `iframe[name="content"]` 容器存在<br>4. 選單超連結 `target="content"`<br>5. 回首頁超連結 `target="_top"`<br>6. 頁尾版權與日期更新文字 | 1. Photoshop 影像合成：logo.png (994×60px 合成)<br>2. 校長與吉他合成 (0104.jpg 合成)<br>3. 圖片裁切與色彩美感 | `TC-104301-LAYOUT`<br>`TC-104301-MARQUEE`<br>`TC-104301-TARGET`<br>`TC-104301-MANUAL-IMG` |
| **104302**<br>`17300-104302` | **題組二：運動廣場連結網** | 1024×768 水平居中，外圍背景 #42413C；header (1024×90 橫幅文字陰影 text-shadow: 10px 10px 15px #333333)；menu (1024×25 七大選單)；content (1024×460 最新消息與縮圖切換原圖)；健康天地 Tab 標籤頁；訪客留言表單 (性別單選同 name、reset、彈窗)；footer (1024×45)。 | **21 份檔案**：<br>• 文書：0201.txt~0208.txt<br>• 圖形：logo.png, 0201.png~0207.png<br>• 腳本：jquery-2.1.4.min.js<br>• 音樂：無 | **10 步驟**：<br>1. 目錄規範 (results/others)<br>2. 首頁 1024×768 與 logo<br>3. 選單與 main.html 串接<br>4. 健康天地表格與 Tab<br>5. 籃球介紹大小圖切換<br>6. 棒球介紹圖文排版<br>7. 游泳介紹圖文排版<br>8. 田徑介紹圖文排版<br>9. 訪客留言表單 (msgboard)<br>10. 資料來源與頁尾版權 | 1. 容器 1024px 置中<br>2. 橫幅標題 `text-shadow` 樣式檢驗<br>3. 7 大選單超連結存在與路徑<br>4. 表格行高與邊界結構<br>5. 訪客留言表單：性別 radio 具有相同 `name` 群組、必填欄位、重設按鈕<br>6. 縮圖與原圖展示 DOM 容器 | 1. jQuery Tab 標籤頁切換流暢度<br>2. 點擊縮圖切換原圖互動反應<br>3. 彈出對話框 (alert/confirm) 內容精確度 | `TC-104302-LAYOUT`<br>`TC-104302-SHADOW`<br>`TC-104302-MENU`<br>`TC-104302-FORM`<br>`TC-104302-MANUAL-TAB` |
| **104303**<br>`17300-104303` | **題組三：國家公園介紹網** | 1024×768 水平居中；header (1000×65 四張圖片 park0307~0313 定時 1 秒輪播)；跑馬燈公告 (29px 歡迎進入國家公園介紹網...)；sidebar (200px 7 列 1 欄表格選單)；content (800px 背景 park0301.jpg，national_park.jpg 影像地圖 rect 與 poly 連線陽明山與雪霸)；park.mp3 檔案下載；footer (1000×20)。 | **16 份檔案**：<br>• 文書：0301.txt<br>• 圖形：national_park.jpg, park0301.jpg~park0313.jpg<br>• 音樂：park.mp3 (下載用)<br>• 函式庫：無 | **7 步驟**：<br>1. 目錄規範 (park/others)<br>2. 首頁 1024×768 版面<br>3. 跑馬燈與 0301.txt<br>4. 核心：影像地圖 (Image Map)<br>5. 陽明山頁面 (yangmingshan)<br>6. 雪霸公園頁面 (sheipa)<br>7. 頁尾版權與檔案下載 | 1. 容器 1024px 置中<br>2. 左側選單 7 列 1 欄 `table/tr/td` 結構<br>3. 跑馬燈公告文字精確匹配<br>4. 影像地圖 `<map name="...">` 與 `<area shape="rect">`、`<area shape="poly">` 標籤與 `href`<br>5. 檔案下載超連結 `<a href="park.mp3" download>`<br>6. 子網頁回首頁超連結 | 1. 標題圖片 1 秒定時輪播平滑度<br>2. 影像地圖多邊形 (黃色雪霸多邊形) 座標點擊精準度<br>3. 瀏覽器檔案下載實機觸發驗證 | `TC-104303-LAYOUT`<br>`TC-104303-MAP`<br>`TC-104303-DOWNLOAD`<br>`TC-104303-MANUAL-CAROUSEL` |
| **104304**<br>`17300-104304` | **題組四：網路行銷購物網** | 1024×768 水平居中；header (1024×120 背景 0401.jpg 橫幅)；背景音樂 0401.mp3 自動循環播放 (`<audio autoplay loop>`)；跑馬燈 (30px 大家來購物網...)；3×3 表格九宮格精品展示 (列高 150px, 欄寬 200/300/300px)；真皮皮包與短夾超連結在新視窗開啟 (`target="_blank"`)；購物須知 purchase.html；購買確認表單 (單選鈕購買/不購買/考慮中, 重設清空)；message.html 留言表單；footer (1024×78)。 | **12 份檔案**：<br>• 文書：0401.txt, 0402.txt<br>• 圖形：0401.jpg~0409.jpg<br>• 音樂：0401.mp3 (背景音樂)<br>• 函式庫：無 | **8 步驟**：<br>1. 目錄規範 (music/results)<br>2. 首頁 1024×768 與音樂<br>3. 跑馬燈與 0401.txt 簡介<br>4. 購物須知 (purchase.html)<br>5. 3×3 表格九宮格精品展示<br>6. 重點：超連結 target="_blank"<br>7. 購買確認 (message.html)<br>8. 頁尾版權與全站備份 | 1. 3×3 表格標籤結構與行列樣式 (height: 150px; 欄寬 200/300/300px)<br>2. 背景音樂 `<audio>` 標籤之 `autoplay` 與 `loop` 屬性<br>3. 真皮皮包/短夾超連結包含 `target="_blank"`<br>4. 跑馬燈促銷文字全字匹配<br>5. 購買確認表單單選鈕 radio 群組名稱與預設勾選項 | 1. 背景音樂自動播放體驗 (瀏覽器 Autoplay 政策防護提示)<br>2. 點選購買確認送出按鈕彈出確認對話框文字精確度 | `TC-104304-LAYOUT-TABLE`<br>`TC-104304-AUDIO`<br>`TC-104304-BLANK-TARGET`<br>`TC-104304-FORM`<br>`TC-104304-MANUAL-ALERT` |
| **104305**<br>`17300-104305` | **題組五：書曼的旅遊相簿** | 1024×768 水平居中，背景 #FFFFCC，外圍背景 #333333；頂端跑馬燈 (1024×50 紅色粗體 24px)；背景音樂 0501.mp3 自動循環播放 (`<audio autoplay loop>`)；左側選單 (150px 寬，12×1 表格，0508.gif 動態外框字，0507.jpg 照片，五大景點按鈕 hover 切換圖標 *b.gif ↔ *r.gif)；右側內容區 (874px iframe `name="content"`)；album5 蘭嶼賞魚去電子相簿 (點選 5 張縮圖切換 400×300 大圖，手指游標 cursor: pointer，#00FFFF 框線)；影像相框合成 0510a.gif (0509 相框合成 5 景點)。 | **25 份檔案**：<br>• 圖形：0501b~0506r.gif (互換圖標), 0507.jpg, 0508.gif, 0509.jpg, 0511~0555.jpg<br>• 音樂：0501.mp3 (背景音樂)<br>• 文書與函式庫：無 | **10 步驟**：<br>1. 目錄規範與主版面居中<br>2. 頂端跑馬燈區 1024×50<br>3. 背景音樂 (0501.mp3)<br>4. 左側選單、書曼照與動態字<br>5. 五大景點動態翻轉按鈕<br>6. 更新日期與維護人員資訊<br>7. 右側內容區框架連動<br>8. album5 縮圖切換大圖<br>9. 影像相框合成 0510a.gif<br>10. 全真考場防呆驗收 | 1. 頂端跑馬燈文字全字匹配<br>2. 背景音樂 `<audio>` 標籤之 `autoplay` 與 `loop` 屬性<br>3. 左側選單 12×1 表格結構、按鈕圖片標籤與 `src`<br>4. 右側相簿展示 iframe 框架容器存在<br>5. 相簿縮圖 CSS 樣式：`cursor: pointer` 與邊框顏色 `#00FFFF` | 1. 滑鼠 hover 動態翻轉按鈕切換圖片平滑度 (*b.gif ↔ *r.gif)<br>2. 動態 GIF 0508.gif 外框字跳動正常<br>3. 點擊縮圖切換 400×300 原圖互動反應<br>4. 影像合成圖 0510a.gif (五張景點相框) 美工品質 | `TC-104305-LAYOUT`<br>`TC-104305-MARQUEE`<br>`TC-104305-AUDIO`<br>`TC-104305-ALBUM-CSS`<br>`TC-104305-MANUAL-HOVER-IMG` |

---

## 三、R1 版本題組錯置之檢討與修正說明 (R1 Defects Correction)

在先前 R1 規格與測試計畫中，發生了嚴重的題組名稱與核心技術特徵錯置，本 R2 報告依據真實種子資產保留證據並修正如下：

1. **題組二錯置修正**：
   - *R1 錯誤*：誤寫為「運動廣場體育網 / 多媒體音訊播放控制」。
   - *R2 核實*：題組二官方素材**根本沒有音訊檔案**（共有 21 個圖文檔與 `jquery-2.1.4.min.js`），其核心為「文字陰影 `text-shadow`、七大選單、健康天地 Tab 標籤頁切換、縮圖切換大圖、訪客留言表單」。
2. **題組三錯置修正**：
   - *R1 錯誤*：誤寫為「國立科技大學校園社團 / Flexbox Grid 相簿排版」。
   - *R2 核實*：題組三為「國家公園介紹網」，核心為「標題圖片 1 秒輪播、跑馬燈、national_park.jpg 矩形與多邊形影像地圖 (Image Map)、park.mp3 檔案下載」。
3. **題組四錯置修正**：
   - *R1 錯誤*：誤寫為「流行服飾精品館」。
   - *R2 核實*：題組四官方正式名稱為「網路行銷購物網」，核心為「3×3 表格圖文展示 (列高 150px, 寬 200/300/300px)、真皮皮包與短夾 `target="_blank"` 新視窗超連結、背景音樂 0401.mp3、購買確認單選鈕」。
4. **題組五錯置修正**：
   - *R1 錯誤*：誤寫為「國家文藝活動網 / CSS Keyframes 動畫」。
   - *R2 核實*：題組五官方正式名稱為「書曼的旅遊相簿」，核心為「頂端跑馬燈、背景音樂 0501.mp3、左側 12×1 表格選單、滑鼠懸停圖片互換 (*b.gif ↔ *r.gif)、album5 縮圖切換 400×300 大圖、影像相框合成 0510a.gif」。
