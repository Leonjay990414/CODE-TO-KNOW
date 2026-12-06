# WAVE CTK-PRACTICAL-REFERENCE-01｜題組一～題組五術科教材與標準答案完整盤點報告

- **盤點日期**：2026-12-06
- **對應分支**：`develop`（HEAD `3ddd7ff`，Production `main` 全面凍結未異動）
- **盤點範圍**：專案根目錄下 `題組一答案`、`題組二答案`、`題組三答案`、`題組四答案`、`題組五答案` 五個完整資料夾（僅唯讀盤點，未修改任何原始教材、答案檔案或網站程式碼）
- **對應檢定職類**：勞動部勞動力發展署 17300 網頁設計丙級技術士技能檢定（題組一至題組五：17300-104301 ～ 17300-104305）
- **重要品質聲明**：本次盤點之「答案」資料夾均屬**教學參考解答／課堂成品**，與隨附 PDF 講義之部分實作手法（如 Flexbox／CSS 巢狀／jQuery 動態換圖取代 Dreamweaver 表格／影像地圖／Spry 元件）及少數細節規格存在差異，且存在個別 HTML 瑕疵或未壓縮圖檔，**不得直接標記為「已驗證之官方唯一正確答案」**；匯入平台前應明確標示為「參考範例成品」並附差異說明。

---

## 一、五組資料夾檔案總覽

五個資料夾共計 **133 個檔案**，總容量 **31.93 MB**，包含 **11 份 PDF 講義（共 54 頁）**、**27 個 HTML 網頁**、**1 個外部 CSS 樣式表**、**2 個 JS 函式庫檔案**、**73 個圖檔**、**3 個音訊檔**，以及 **16 個輔助／原始設計／系統暫存檔**。

| 組別 | 資料夾路徑 | 題目名稱（官方編號） | 總檔案數 | 總容量 | PDF | HTML | 外部 CSS | JS | 圖檔 | 音訊 | 其他檔案（TXT／PSD／系統檔） |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| 題組一 | `題組一答案/` | 校園社團介紹網（17300-104301） | 13 | 1.63 MB | 2 | 5 | 1 | 0 | 5 | 0 | 無（0） |
| 題組二 | `題組二答案/` | 運動廣場連結網（17300-104302） | 34 | 21.36 MB | 3 | 9 | 0（內嵌） | 1 | 12 | 0 | 9（`.DS_Store`×1、`others/0201~0208.txt`×8） |
| 題組三 | `題組三答案/` | 國家公園介紹網（17300-104303） | 25 | 2.20 MB | 2 | 4 | 0（內嵌） | 0 | 16 | 1 | 2（`.DS_Store`×1、`others/0301.txt`×1） |
| 題組四 | `題組四答案/` | 網路行銷購物網（17300-104304） | 19 | 2.38 MB | 2 | 6 | 0（內嵌） | 0 | 9 | 1 | 1（`images/Thumbs.db`×1） |
| 題組五 | `題組五答案/` | 書曼的旅遊相簿（17300-104305） | 42 | 4.36 MB | 2 | 3 | 0（內嵌） | 1 | 31 | 1 | 4（`.psd`×3、`images/Thumbs.db`×1） |
| **合計** | **5 個資料夾** | **17300 丙級五大題組** | **133** | **31.93 MB** | **11** | **27** | **1** | **2** | **73** | **3** | **16** |

### 各組完整目錄結構

<details>
<summary>展開檢視五組完整檔案清單（133 筆）</summary>

- **`題組一答案/`（13 檔）**
  - PDF：`網頁設計 術科講義 題組一 校園社團介紹網-1.pdf`、`網頁設計 術科講義 題組一 校園社團介紹網-2.pdf`
  - `答案/`：`index.html`、`main.html`、`guitar_history.html`、`guitar_event.html`、`guitar_learning.html`
  - `答案/css/`：`style.css`
  - `答案/images/`：`0101.jpg`、`0104.png`、`logo.png`、`menu1.png`、`menu2.png`

- **`題組二答案/`（34 檔）**
  - 根目錄：`.DS_Store`、`網頁設計 術科講義 題組二 運動廣場連結網-1.pdf`、`網頁設計 術科講義 題組二 運動廣場連結網-2.pdf`、`網頁設計 術科講義 題組二 運動廣場連結網-3.pdf`（註：`連` 為 CJK 相容字元 U+F99A）
  - `答案/`：`index.html`
  - `答案/results/`：`main.html`、`health.html`、`health_css.html`、`basketball.html`、`baseball.html`、`swimming.html`、`msgboard.html`、`reference.html`
  - `答案/images/`：`0201.png`、`0202A.png`（11.07 MiB）、`0202B.png`、`0203A.png`（5.60 MiB）、`0203B.png`、`0204A.png`（1.15 MiB）、`0204B.png`、`0205A.png`（0.98 MiB）、`0205B.png`、`0206.png`、`0207.png`、`logo.png`
  - `答案/others/`：`0201.txt`～`0208.txt`、`jquery-2.1.4.min.js`

- **`題組三答案/`（25 檔）**
  - 根目錄：`.DS_Store`、`網頁設計 術科講義 題組三 國家公園介紹網-1.pdf`、`網頁設計 術科講義 題組三 國家公園介紹網-2.pdf`
  - `答案/`：`index.html`
  - `答案/others/`：`main.html`、`0301.txt`、`park.mp3`
  - `答案/park/`：`yangmingshan.html`、`sheipa.html`
  - `答案/images/`：`national_park.jpg`、`park0301.jpg`～`park0306.jpg`、`park0307.gif`、`park0307.jpg`～`park0314.jpg`

- **`題組四答案/`（19 檔）**
  - 根目錄：`網頁設計 術科講義 題組四 網路行銷購物網-1.pdf`、`網頁設計 術科講義 題組四 網路行銷購物網-2.pdf`（註：`路` U+F937、`行` U+FA08 為 CJK 相容字元）
  - `答案/`：`index.html`、`main.html`
  - `答案/results/`：`leather1.html`、`leather2.html`、`message.html`、`purchase.html`
  - `答案/music/`：`0401.mp3`
  - `答案/images/`：`0401.jpg`～`0409.jpg`、`Thumbs.db`

- **`題組五答案/`（42 檔）**
  - 根目錄：`網頁設計 術科講義 題組五 書曼的旅遊相簿-1.pdf`、`網頁設計 術科講義 題組五 書曼的旅遊相簿-2.pdf`（註：`旅` U+F983 為 CJK 相容字元）
  - `答案/`：`index.html`、`main.html`、`jquery-2.1.4.min.js`
  - `答案/album5/`：`album5.html`、`0510a.gif`、`0510a.psd`、`0511a.jpg`、`0521a.jpg`、`0531a.jpg`、`0541a.jpg`、`0551a.jpg`
  - `答案/music/`：`0501.mp3`
  - `答案/images/`：`0501b.gif`～`0506b.gif`、`0501r.gif`～`0506r.gif`、`0507.jpg`、`0508.gif`、`0508.psd`、`0509.jpg`、`0509.psd`、`0511.jpg`、`0521.jpg`、`0531.jpg`、`0541.jpg`、`0551.jpg`～`0555.jpg`、`Thumbs.db`、`範例0508.gif`

</details>

---

## 二、PDF 講義內容摘要（11 份、共 54 頁）

經以 Python PDF 解析器逐頁檢查全部 11 份 PDF：**全數為原生文字型 PDF（無純掃描影像檔，`low_text_pages = 0`）**，每頁平均可擷取 829～1,070 個字元，並包含大量操作步驟截圖（合計 561 張內嵌教學圖片）。以下嚴格依據各講義原始編號、章節組織與規格摘錄，未增刪或改動官方題目要求：

| # | 組別 | PDF 原始檔名 | 頁數 | 容量 | 內嵌圖片數 | 讀取狀態 |
| :-: | :--- | :--- | :-: | :-: | :-: | :-: |
| 1 | 題組一 | `網頁設計 術科講義 題組一 校園社團介紹網-1.pdf` | 6 | 842 KB | 150 | 正常（文字＋截圖） |
| 2 | 題組一 | `網頁設計 術科講義 題組一 校園社團介紹網-2.pdf` | 6 | 557 KB | 30 | 正常（文字＋截圖） |
| 3 | 題組二 | `網頁設計 術科講義 題組二 運動廣場連結網-1.pdf` | 5 | 650 KB | 36 | 正常（文字＋截圖） |
| 4 | 題組二 | `網頁設計 術科講義 題組二 運動廣場連結網-2.pdf` | 6 | 809 KB | 57 | 正常（文字＋截圖） |
| 5 | 題組二 | `網頁設計 術科講義 題組二 運動廣場連結網-3.pdf` | 4 | 549 KB | 37 | 正常（文字＋截圖） |
| 6 | 題組三 | `網頁設計 術科講義 題組三 國家公園介紹網-1.pdf` | 4 | 805 KB | 40 | 正常（文字＋截圖） |
| 7 | 題組三 | `網頁設計 術科講義 題組三 國家公園介紹網-2.pdf` | 4 | 579 KB | 35 | 正常（文字＋截圖） |
| 8 | 題組四 | `網頁設計 術科講義 題組四 網路行銷購物網-1.pdf` | 5 | 828 KB | 52 | 正常（文字＋截圖） |
| 9 | 題組四 | `網頁設計 術科講義 題組四 網路行銷購物網-2.pdf` | 6 | 648 KB | 50 | 正常（文字＋截圖） |
| 10 | 題組五 | `網頁設計 術科講義 題組五 書曼的旅遊相簿-1.pdf` | 4 | 569 KB | 38 | 正常（文字＋截圖） |
| 11 | 題組五 | `網頁設計 術科講義 題組五 書曼的旅遊相簿-2.pdf` | 4 | 732 KB | 36 | 正常（文字＋截圖） |

### 1. 題組一：校園社團介紹網（17300-104301）

- **`校園社團介紹網-1.pdf`（6 頁）**
  - **考前目錄建置**：解壓縮光碟至 `C:\`，建立 `C:\webXX`（講義示範 `web01`）及 `images\` 資料夾，建立 `index.html`、`main.html`、`guitar_history.html`、`guitar_event.html`、`guitar_learning.html`。
  - **影像處理（PhotoImpact）**：製作網站標題圖 `logo.png`（透明底、994×60 px，合併調整高度 50 px 之 `logo1.png`、`logo3.jpg` 與 `logo2.png`）；合成校長歡迎照 `0104.jpg`（由 `0102.jpg` 與 `0103.jpg` 合成）；製作社團選單按鈕圖（`menu1.png`／`menu2.png` 套用文字另存為 `11.png`～`62.png`）。
  - **首頁版面建置（Dreamweaver `index.html`）**：標題「國立科技高中─校園社團介紹網」；3 列 2 欄置中表格（總寬 1024 px，邊框 1 px、列高 65 / 683 / 20 px、左欄寬 215 px）；配置 `div-1`（menu 選單區）、`div-2`（update 日期更新區）、`div-3`（marquee 跑馬燈區，文字「歡迎光臨校園社團介紹網，參觀後請支持社團活動並熱烈參與」）與 `IFRAME` 共同顯示區域；插入標題圖連結回首頁。
- **`校園社團介紹網-2.pdf`（6 頁）**
  - **首頁收尾**：完成 6 列 1 欄選單表（吉他社、熱舞社、棒球社、羽球社、足球社、童軍社）滑鼠變換影像與超連結（吉他社連結至 `guitar_history.html`、目標指向 iframe）；日期更新區與頁尾區（「網頁設計及維護：XX 姓名」）。
  - **`main.html`**：背景圖 `images/0101.jpg`、插入校長照片（`250×250`）、`標楷體 24px 粗斜體 #0000FF` 歡迎詞段落。
  - **`guitar_history.html`**（註：講義 p.3、p.5 局部文字有筆誤 `guitar_hisgory.html`）：背景 `0101.jpg`、標題 `18px #FF0000 標楷體`、導覽列（回社團介紹首頁設 `target="_top"`、近期活動公告、教學內容）、置入 `0101.txt` 內容（`16px #FF0000 標楷體`）。
  - **`guitar_event.html`**：日期快捷錨點（九月十六日、十月三十一日、十二月二十五日、元月一日）與四個活動區塊（指定色彩：`#800000`、`#0000FF`、`#FF0000`、`#00FF00`、`#000000`）搭配各段 `TOP` 回頂端連結。
  - **`guitar_learning.html`**：置入 `0103.txt` 10 項教學主題清單，設滑鼠滑過背景變色效果。
  - **注意事項**：講義末尾附課堂內網 FTP（`192.168.2.45`）繳交指引（屬原上課環境，非正式檢定規格）。

### 2. 題組二：運動廣場連結網（17300-104302）

- **`運動廣場連結網-1.pdf`（5 頁）**
  - **前置作業與圖檔處理（PhotoImpact）**：建立 `C:\webXX`（`images\`、`results\`、`others\`）；處理 `logo.png`（180×90 px）與首頁最新消息輪播大圖／縮圖（`0202A.png`～`0205A.png` 及 `0202B.png`～`0205B.png`）。
  - **首頁版面（`index.html`）**：標題「勞動部勞動力發展署─運動廣場連結網」；總寬 1024×768 px 置中；頂部 `top`（高 90 px、含 `logo.png` 替代文字「運動廣場連結網-回首頁」與網站標題 `text-shadow`）、導覽列 `menu`（高 25 px、7 項等寬按鈕：首頁、健康天地、籃球介紹、棒球介紹、游泳介紹、訪客留言、資料來源）、`content`（高 608 px、內嵌 `iframe` 預設 `results/main.html`）、`footer`（高 45 px、設計維護與更新日期）。
- **`運動廣場連結網-2.pdf`（6 頁）**
  - **`results/main.html`**：左側「最新消息」（寬 280 px、表格呈現 `0201.png` 圖示與 4 則公告）、右側「圖片輪播／展示區」（寬 590 px、大圖＋4 張縮圖與圖說；講義原做法為建立 `others/p1.html`～`p4.html` 搭配內層 iframe 切換）。
  - **`results/health.html`**：麵包屑「現在位置：首頁＞健康天地」，以 Spry 索引標籤面板（或分頁介面）呈載四篇衛教文章：`0203.txt` 拆出之「健康新知」「菸害防制」「癌症防治」「慢性病防治」（註：講義 p.5 步驟內文第 4 分頁標題曾誤植為「健康新知」）。
- **`運動廣場連結網-3.pdf`（4 頁）**
  - **`results/basketball.html`**：載入 `0204.txt`，藍字小標與首行縮排兩字元。
  - **`results/baseball.html`**：載入 `0205.txt`，右浮動圖片 `0206.png`（200×133 px）。
  - **`results/swimming.html`**：載入 `0206.txt`，背景圖 `0207.png` 不重複、水平置中且距上 110 px。
  - **`results/msgboard.html`**：頂部跑馬燈「謝謝蒞臨本網站，請給予我們支持、鼓勵與建言。」、6 列 2 欄留言表單（姓名 `size=20`、電子郵件 `size=60`、性別單選預設男、職業類別下拉選單、留言內容 `cols=78 rows=10`、送出跳出 `alert` 提示與重寫 `reset` 按鈕）。
  - **`results/reference.html`**：載入 `0208.txt` 資料來源說明。

### 3. 題組三：國家公園介紹網（17300-104303）

- **`國家公園介紹網-1.pdf`（4 頁）**
  - **影像處理（PhotoImpact＋Ulead GIF Animator）**：將 `park0306.jpg`～`park0309.jpg` 合成動畫 `a0.gif`（實際解答檔命名 `park0307.gif`）；製作 `park0302a.jpg`～`park0305a.jpg` 滑鼠變換用圖；將 `park0310.jpg`～`park0313.jpg` 合成 `park0314.jpg`。
  - **首頁建置（`index.html`）**：標題「國家公園介紹網」；寬 1024×768 px 置中；頂部 `65px` 藍底（`#0000FF`）置入動畫檔並連結回首頁；左側 `200px` 淺藍底（`#00FFFF`）放 4 個國家公園選單圖（`park0302.jpg`～`park0305.jpg`）及「檔案下載」超連結（連結至 `others/park.mp3`）；右側上方 `29px` 跑馬燈（**講義 p.4 明確規定跑馬燈區須套用背景圖 `images/park0301.jpg`**），下方 `iframe` 預設載入 `others/main.html`；頁尾 `20px`。
- **`國家公園介紹網-2.pdf`（4 頁）**
  - **`others/main.html`**：背景圖 `../images/park0301.jpg`、置中顯示臺灣國家公園地圖 `../images/national_park.jpg`，並以影像地圖（`<map>`／`<area>`）於「陽明山國家公園」與「雪霸國家公園」位置設定熱區超連結至 `../park/yangmingshan.html` 與 `../park/sheipa.html`，文末附資料來源宣告。
  - **`park/yangmingshan.html`** 與 **`park/sheipa.html`**：背景色 `#FFFFCC`、頂部置中代表圖（`park0302.jpg`／`park0314.jpg`）、內文套用 `標楷體、13px、粗體、斜體、藍色 (#0000FF)` 靠左對齊、底部置中「回首頁」超連結（`../index.html`，`target="_top"`）。

### 4. 題組四：網路行銷購物網（17300-104304）

- **`網路行銷購物網-1.pdf`（5 頁）**
  - **影像處理（PhotoImpact）**：以 `0401.jpg` 疊加「網路行銷購物網」文字與陰影存為 `0401a.jpg`（實際解答改以 CSS `text-shadow` 直接疊字於 `0401.jpg` 上）。
  - **首頁建置（`index.html`）**：標題「網路行銷購物網」；寬 1024×768 px 置中；頂部 `120px` 橫幅區；背景音樂 `music/0401.mp3`（講義為 Dreamweaver Plugin 嵌入，解答改為 `<audio src="./music/0401.mp3" autoplay>`）；跑馬燈 `30px` 搭配背景圖 `images/0402.jpg`、文字「大家來購物網！精品商品特價大拍賣！要買要快！」；主內容區 `iframe`（講義預設 `others/main.html`，解答改置根目錄 `./main.html`）；頁尾 `78px` 含「訪客留言版」（連結 `results/message.html` 至 iframe）與聯絡信箱 `service@test.labor.gov.tw` 及更新日期。
- **`網路行銷購物網-2.pdf`（6 頁）**
  - **`main.html`**：7 列 3 欄商品分類展示表（流行皮件、流行鞋區、流行飾品、背包客棧），每類含兩張商品圖（`0403.jpg`～`0408.jpg`），其中「流行皮件」文字連結至 `results/purchase.html`（目標 iframe），`0403.jpg` 與 `0404.jpg` 分別以 `target="_blank"` 開啟 `results/leather1.html` 與 `results/leather2.html`。
  - **`results/leather1.html` 與 `results/leather2.html`**：底色 `#FFFF99`、`標楷體 24px #0000FF` 置中呈現商品圖、中分類、簡介／價錢／規格／庫存量、詳細介紹，底部放回頂端圖片鈕 `../images/0409.jpg`。
  - **`results/purchase.html`**：`#FFFF99` 底色 4 列 2 欄訂購表單，呈現真皮皮包（`0403.jpg`）與真皮短夾（`0404.jpg`）及其「購買／不購買／考慮中」單選鈕，點「送出」以 JavaScript 彈窗回報兩項商品選購狀態，另附「重置」鈕。
  - **`results/message.html`**：上方 `#FFDDDD` 3 列 2 欄公司資訊表，下方 `#FFFF99` 3 列 2 欄意見留言表單（客戶姓名、電子信箱、意見留言）搭配「送出」`alert` 訊息與「重置」鈕。

### 5. 題組五：書曼的旅遊相簿（17300-104305）

- **`書曼的旅遊相簿-1.pdf`（4 頁）**
  - **影像處理（PhotoImpact＋Ulead GIF Animator）**：製作動態標題 `0508.gif`（125×20 px，對應原始檔 `0508.psd`、`0509.psd`）；將 `0511.jpg`、`0521.jpg`、`0531.jpg`、`0541.jpg`、`0551.jpg` 加上相框與縮放為 `0511a.jpg`～`0551a.jpg`，合成 5 格相簿封面動畫 `0510a.gif`（610×300 px）。
  - **`album5/album5.html`（蘭嶼賞魚去）**：背景 `#FFFFCC`、置中標題「蘭嶼賞魚去」（`20px 標楷體 粗體 #0000FF` 加底線）；大圖區 400×300 px（實線 `5px #0000FF` 邊框；講義原以內嵌 iframe `iphoto` 載入，解答改用 `<img>` 搭配點擊縮圖換圖 JS）；下方 1 列 5 欄縮圖表（`0551.jpg`～`0555.jpg`，60×45 px，滑過邊框變 `#00FFFF`）。
- **`書曼的旅遊相簿-2.pdf`（4 頁）**
  - **首頁建置（`index.html`）**：標題「書曼的旅遊相簿」；底色 `#333333`、寬 1024×768 px 置中、主表底色 `#FFFFCC`；嵌入背景音樂 `music/0501.mp3`；左欄 `150px` 依序放 `0508.gif`、`0507.jpg`（120×120）、6 組滑鼠變換選單按鈕（`0501b/r.gif`～`0506b/r.gif`：金門逍遙遊、卡蹓到馬祖、踏浪澎湖行、綠島唱夜曲、蘭嶼賞魚去、回首頁，其中「蘭嶼賞魚去」連結 `album5/album5.html` 至 iframe、「回首頁」連結 `index.html`）及日期／維護資訊（`新細明體 12px 粗體 #FF0000`）；右欄上方 `50px` 跑馬燈（「歡迎來到書曼的旅遊相簿，本網站有我的旅遊影像紀錄介紹耶！」），下方 `718px` iframe 載入 `main.html`。
  - **`main.html`**：講義原置於 `album5/main.html`（實際解答置於根目錄 `./main.html`），顯示 610×300 px 動畫 `album5/0510a.gif`，並於最右側第 5 格「蘭嶼賞魚去」區域設定連結至 `album5/album5.html`（講義用 `<map>` 熱區，解答改以 CSS `.mask` 絕對定位覆蓋連結）。

---

## 三、HTML／CSS／IMAGES 五組完整題目索引對照表

> 說明：所有 27 個 HTML 檔皆採 `UTF-8` 編碼，無任何外部 CDN、遠端字型或後端 API 依賴；所有內部相對路徑大小寫均與實際檔名一致（跨 Windows／Linux 安全）。

| 組別 | 題目名稱／編號 | PDF 講義來源 | HTML 標準答案（現有參考解答） | CSS 檔案 | IMAGES 素材（＋音訊／JS） | 成品預覽是否正常 | 缺少或異常項目 | 檢查狀態 |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: | :--- | :---: |
| **題組一** | 校園社團介紹網<br>`17300-104301` | `校園社團介紹網-1.pdf`（6p）<br>`校園社團介紹網-2.pdf`（6p） | `index.html`<br>`main.html`<br>`guitar_history.html`<br>`guitar_event.html`<br>`guitar_learning.html` | `css/style.css`（首頁外部樣式）＋各子頁內嵌 `<style>` | `images/logo.png`、`0101.jpg`、`0104.png`、`menu1.png`、`menu2.png`（共 5 圖） | **正常**（HTTP 200，0 破圖，iframe 與 3 個吉他社子頁切換均正常） | 1. `index.html` Logo 連結為 `href="./"`（HTTP 正常，但 `file://` 直開會列目錄）<br>2. `guitar_learning.html` 10 個連結為空值 `href=""`（點擊會重整子頁）<br>3. 解答採 Flexbox＋`0104.png` 與講義表格＋`0104.jpg` 做法不同；含測試字樣 `00kmtiger`／`2026/09/26` | **PARTIAL** |
| **題組二** | 運動廣場連結網<br>`17300-104302` | `運動廣場連結網-1.pdf`（5p）<br>`運動廣場連結網-2.pdf`（6p）<br>`運動廣場連結網-3.pdf`（4p） | `index.html`<br>`results/main.html`<br>`results/health.html`<br>`results/health_css.html`（額外教學版）<br>`results/basketball.html`<br>`results/baseball.html`<br>`results/swimming.html`<br>`results/msgboard.html`<br>`results/reference.html` | 無外部 CSS（9 頁全採內嵌 `<style>`；`main.html` 使用 CSS Nesting） | `images/logo.png`、`0201.png`、`0202A~0205A.png`、`0202B~0205B.png`、`0206.png`、`0207.png`（12 圖）＋`others/jquery-2.1.4.min.js`＋`others/0201~0208.txt` | **正常**（HTTP 200，0 破圖，縮圖換圖、4 分頁切換與 6 子頁載入均正常） | 1. **4 張大圖嚴重未壓縮**：`0202A.png`（11.07 MiB，3110×1980）、`0203A.png`（5.60 MiB）、`0204A.png`（1.15 MiB）、`0205A.png`（0.98 MiB），合計 18.80 MiB<br>2. `msgboard.html` 第 93 行結尾標籤拼錯 `</from>`<br>3. `swimming.html` 第 23 行雙斜線路徑 `../images//0207.png`<br>4. `basketball.html` 第 35 行亂碼字元 `廣植?與運動人口`<br>5. 含 `.DS_Store`、未連結之 `health_css.html`、PDF 檔名含 U+F99A 相容字元 | **PARTIAL** |
| **題組三** | 國家公園介紹網<br>`17300-104303` | `國家公園介紹網-1.pdf`（4p）<br>`國家公園介紹網-2.pdf`（4p） | `index.html`<br>`others/main.html`<br>`park/yangmingshan.html`<br>`park/sheipa.html` | 無外部 CSS（4 頁全採內嵌 `<style>`） | `images/national_park.jpg`、`park0301.jpg`～`park0314.jpg`、`park0307.gif`（16 圖）＋`others/park.mp3`＋`others/0301.txt` | **正常（惟視覺與規格有落差）**（HTTP 200，0 破圖，雙國家公園子頁載入正常） | 1. **`index.html` 跑馬燈缺少背景圖 `park0301.jpg`**（實測 `backgroundImage: none`，違反講義 p.4 規格）<br>2. **`park/sheipa.html` 漏設 `.info` 樣式**（呈現預設 Times New Roman 16px 黑字，非規格之標楷體 13px 藍粗斜體）且文末殘留 `[345]` 貼上字樣<br>3. `yangmingshan.html` 內文含多處 CJK 相容字元（`臺北`、`高度`）<br>4. `park0306~0313.jpg` 為未引用之合成前原圖；含 `.DS_Store` | **PARTIAL** |
| **題組四** | 網路行銷購物網<br>`17300-104304` | `網路行銷購物網-1.pdf`（5p）<br>`網路行銷購物網-2.pdf`（6p） | `index.html`<br>`main.html`<br>`results/purchase.html`<br>`results/leather1.html`<br>`results/leather2.html`<br>`results/message.html` | 無外部 CSS（6 頁全採內嵌 `<style>`） | `images/0401.jpg`～`0409.jpg`（9 圖）＋`music/0401.mp3` | **正常**（HTTP 200，0 破圖，訂購單、留言板與兩款皮件頁皆正常） | 1. `<audio autoplay>` 受現代瀏覽器政策阻擋（實測 `readyState: 4` 但 `paused: true`，需使用者互動觸發）<br>2. `main.html` 置於根目錄而非講義所述 `others/main.html`<br>3. 含 `images/Thumbs.db`（86 KB）；子頁 `<title>` 皆為預設 `Document`；PDF 檔名含 U+F937／U+FA08 相容字元 | **PARTIAL** |
| **題組五** | 書曼的旅遊相簿<br>`17300-104305` | `書曼的旅遊相簿-1.pdf`（4p）<br>`書曼的旅遊相簿-2.pdf`（4p） | `index.html`<br>`main.html`<br>`album5/album5.html` | 無外部 CSS（3 頁全採內嵌 `<style>`） | `images/0501b~0506b.gif`、`0501r~0506r.gif`、`0507.jpg`、`0508.gif`、`0509.jpg`、`0511/0521/0531/0541.jpg`、`0551~0555.jpg`、`範例0508.gif`、`album5/0510a.gif`、`0511a~0551a.jpg`（31 圖）＋`music/0501.mp3`＋`jquery-2.1.4.min.js` | **正常**（HTTP 200，0 破圖，按鈕 hover 變圖與相簿縮圖換大圖均正常） | 1. 含 **3 個 Photoshop `.psd` 原檔**（共 1.70 MB）與 `images/Thumbs.db`（245 KB）及 `範例0508.gif`、大量未引用中間圖檔<br>2. `album5/album5.html` 殘留兩筆除錯 `console.log`（輸出 `n.fn.init`、`NodeList(5)`）且無謂載入 84 KB jQuery<br>3. `<audio autoplay>` 受瀏覽器自動播放政策暫停；`main.html` 位於根目錄而非 `album5/main.html`；PDF 檔名含 U+F983 相容字元 | **PARTIAL** |

---

## 四、各組成品預覽檢查結果（實測紀錄）

### 檢查方式
因桌面端 Google Chrome 未開啟 Remote Debugging（`DevToolsActivePort` 不存在），本次以專案本機唯讀靜態 HTTP 伺服器（`127.0.0.1` 暫時埠，測試完畢已立即關閉）搭配本機 Chromium 無頭引擎（CDP）逐組載入全部五組首頁、內層 `iframe` 與所有互動子頁，實測檢驗：HTTP 狀態碼、`<img>` 完整度（`complete && naturalWidth > 0`）、網路傳輸量、瀏覽器主控台訊息、以及實際點擊／懸停互動行為。

### 實測結果總表

| 組別 | 首頁載入 | HTTP 錯誤 | 破圖數（主頁＋子頁） | Console 訊息 | 實測總傳輸量 | 關鍵互動驗證結果 | 預覽判定 |
| :--- | :---: | :-: | :-: | :-: | :-: | :--- | :---: |
| **題組一** | 成功（1024×768） | 0 | 0 | 0 | 202 KB | 點擊「吉他社」→ `guitar_history.html` → `guitar_event.html` → `guitar_learning.html`（10 個主題連結）全程於 `myFrame` 正常切換 | **PASS** |
| **題組二** | 成功（1024×768） | 0 | 0 | 0 | **11.84 MB**（僅載入初始頁＋1 次切圖） | 點擊 `.small` 縮圖成功切換大圖（`0202A.png` → `0203A.png`）；6 個導覽子頁（健康天地 4 分頁切換、籃球、棒球含 `0206.png`、游泳含 `0207.png` 背景、訪客留言 8 項表單欄位、資料來源）及 `health_css.html` 均正常 | **PASS（效能警訊）** |
| **題組三** | 成功（1024×768） | 0 | 0 | 0 | 195 KB | `park0307.gif` 與地圖 `national_park.jpg` 正常顯示；點擊進入 `yangmingshan.html` 與 `sheipa.html` 皆正常，但實測確認：① 首頁跑馬燈 `backgroundImage: none`（缺 `park0301.jpg`）；② `sheipa.html` 套用系統預設字型黑字且文末含 `[345]` | **PARTIAL（視覺規格漏項）** |
| **題組四** | 成功（1024×768） | 0 | 0 | 0 | 1.18 MB | `0403~0408.jpg` 六圖全數載入；點擊進入 `purchase.html`（6 個 radio＋2 圖）、`message.html`（2 表＋5 輸入元件）及直開 `leather1.html`／`leather2.html` 均正常；`<audio>` 載入完成（`readyState: 4`）但受瀏覽器政策預設 `paused: true` | **PASS（音訊待互動）** |
| **題組五** | 成功（1024×768） | 0 | 0 | **2（log）** | 1.06 MB | 左側按鈕 `mouseenter`／`mouseleave` 成功觸發 `0505b.gif` ↔ `0505r.gif`；點擊「蘭嶼賞魚去」載入 `album5/album5.html`（5 張縮圖均正常），點擊縮圖成功切換大圖（`0551.jpg` → `0553.jpg`）；主控台印出 2 筆除錯 log（`n.fn.init`、`NodeList(5)`）；`<audio>` 同樣 `paused: true` | **PASS（含除錯 log）** |

---

## 五、缺漏及異常清單（依優先級分類）

### P1｜影響規格準確性或效能之關鍵異常

1. **題組二 4 張展示圖嚴重未壓縮（效能瓶頸）**
   - `題組二答案/答案/images/0202A.png`（11.07 MiB，解析度 3110×1980）、`0203A.png`（5.60 MiB）、`0204A.png`（1.15 MiB）、`0205A.png`（0.98 MiB），四檔合計 **18.80 MiB**，單頁初次預覽即耗費逾 11 MB 流量，在學生行動網路或 Render 靜態頻寬下將造成明顯卡頓。
2. **題組三規格漏項（視覺與文字瑕疵）**
   - `題組三答案/答案/index.html`：`<marquee>` 未套用 PDF-1 p.4 要求之背景圖 `images/park0301.jpg`。
   - `題組三答案/答案/park/sheipa.html`：`.info` 漏寫 `font-family: "標楷體"; font-size: 13px; font-weight: bold; font-style: italic; color: blue;`（造成與 `yangmingshan.html` 及講義規格不符），且內文末尾殘留 `[345]` 字樣。
3. **題組二 HTML 語法與文字瑕疵**
   - `題組二答案/答案/results/msgboard.html` 第 93 行：結束標籤誤植為 `</from>`（應為 `</form>`）。
   - `題組二答案/答案/results/basketball.html` 第 35 行：內文出現編碼損毀字元 `廣植?與運動人口`（應為「廣植參與運動人口」）。
   - `題組二答案/答案/results/swimming.html` 第 23 行：CSS 背景路徑含重複斜線 `url("../images//0207.png")`。
4. **PDF 講義與「答案」成品實作架構差異（非「官方唯一正確答案」）**
   - 五組解答皆採現代化課堂寫法（如題組一 Flexbox、題組二 CSS Nesting＋jQuery 取代 `others/p1~p4.html`、題組三 `filter: hue-rotate(120deg)` 與絕對定位連結取代 `<map>`、題組四 CSS `text-shadow` 取代 `0401a.jpg`、題組五 `.mask` 與點擊換圖 JS 取代 `<map>` 與內層 iframe），並保留候選人測試佔位字樣（`00kmtiger`、`XXX`、`2026/09/26`、`2027/01/01`、`115/05/26`）。上線教學區時須於介面明確標註「教學參考範例成品」與「與講義步驟之差異備註」。

### P2｜匯入前應清理之冗餘檔案與跨平台相容風險

5. **非網站必要之系統檔與原始設計檔（共約 2.04 MB）**
   - macOS 系統檔：`題組二答案/.DS_Store`、`題組三答案/.DS_Store`
   - Windows 縮圖快取：`題組四答案/答案/images/Thumbs.db`、`題組五答案/答案/images/Thumbs.db`
   - Photoshop 原檔：`題組五答案/答案/album5/0510a.psd`（766 KB）、`images/0508.psd`（388 KB）、`images/0509.psd`（547 KB）
   - 未被引用的中間素材／替代頁：題組二 `results/health_css.html`、`others/0201~0208.txt`；題組三 `park0306~0313.jpg`、`others/0301.txt`；題組五 `範例0508.gif`、`album5/0511a~0551a.jpg`、`images/0509.jpg`、`0511~0541.jpg`。（註：`.txt` 屬考場原始題庫文字素材，可歸檔於「素材下載區」而非直接塞入預覽包。）
6. **PDF 檔名含 CJK Compatibility Ideographs（相容表意文字）**
   - 題組二 `連`（U+F99A）、題組四 `路`（U+F937）與 `行`（U+FA08）、題組五 `旅`（U+F983）。於 Linux／Render 靜態托管、URL 路由或 Git 跨平台檢出時極易造成路徑比對失敗，匯入時應統一改採純 ASCII 檔名（例如 `set2-part1.pdf`）並以中文標題存於 metadata。
7. **跨裝置與現代瀏覽器相容特性**
   - **固定 `1024×768` 桌面版型**：五組均依檢定規範鎖死 1024 px 寬度，平板與手機裝置內嵌預覽時須提供等比縮放（`transform: scale()`）或橫向捲動容器＋「新分頁檢視」。
   - **Windows 系統字型依賴**：全面指定 `"標楷體"`（題組五另用 `"新細明體"`），在 macOS／Linux／行動裝置會回退為預設字型，於平台介紹頁應提供提示說明。
   - **已棄用標籤與自動播放限制**：五組均含 `<marquee>`；題組四／五 `<audio autoplay>` 會遭 Chrome 阻擋自動播放；題組一 `index.html` 的 `href="./"` 僅適用 HTTP 伺服器、不適用 `file://`；題組五 `album5.html` 殘留除錯 `console.log`；多數子頁 `<title>` 維持 `Document`。
   - **PDF 講義內文個別筆誤與舊環境資訊**：題組一 PDF-2 p.3/p.5 筆誤 `guitar_hisgory.html`、題組二 PDF-2 p.5 第 4 分頁標題筆誤「健康新知」、各 PDF 皆含舊課堂 FTP（`192.168.2.45`）與 Dreamweaver／PhotoImpact 軟體畫面——整合講義時不更動原 PDF，改由平台旁白提示說明即可。

---

## 六、CODE TO KNOW 術科教室整合規劃

經唯讀檢視現有前端術科教室架構（[StudentPracticalHubPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/student/practical/StudentPracticalHubPage.tsx)、[PracticalDetailPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/student/practical/PracticalDetailPage.tsx)、[PracticalLessonPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/student/practical/PracticalLessonPage.tsx)、[PracticalSandboxPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/student/practical/PracticalSandboxPage.tsx) 及 [unifiedPracticalCurriculumData.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/data/unifiedPracticalCurriculumData.ts)），系統目前已具備四種檢視模式（`home` 題組清單、`detail` 13 模組解構、`lesson` 分步教學、`sandbox` 多頁編輯沙箱）與 Vite 靜態資源目錄 `frontend/public/`。

為實現「完整保留原始成品相對路徑，同時提供講義閱讀、程式碼檢視與互動對照」，建議後續開發階段（另立實作 Wave，本次不修改）採以下架構整合：

### 1. 靜態資源配置與相對路徑保護策略（核心原則）
- **保留原始五組資料夾為唯讀歸檔源**，另建置正規化後的靜態發布目錄於 `frontend/public/practical-ref/`：
  ```text
  frontend/public/practical-ref/
  ├── manifest.json          # 五組索引（組別、PDF 清單、HTML/CSS/JS 檔案清單、已知差異註記）
  ├── pdfs/
  │   ├── set1-part1.pdf ... set1-part2.pdf
  │   ├── set2-part1.pdf ... set2-part3.pdf
  │   ├── set3-part1.pdf ... set3-part2.pdf
  │   ├── set4-part1.pdf ... set4-part2.pdf
  │   └── set5-part1.pdf ... set5-part2.pdf
  └── sites/
      ├── set1/              # 完整保留 index.html, main.html, guitar_*.html, css/, images/
      ├── set2/              # 完整保留 index.html, results/, images/, others/
      ├── set3/              # 完整保留 index.html, others/, park/, images/
      ├── set4/              # 完整保留 index.html, main.html, results/, images/, music/
      └── set5/              # 完整保留 index.html, main.html, album5/, images/, music/, jquery-2.1.4.min.js
  ```
- **為什麼這樣設計不會破圖／破路徑？**
  - Vite 會原封不動複製 `frontend/public/practical-ref/sites/setX/` 至建置輸出根目錄 `/practical-ref/sites/setX/`。
  - 所有 HTML 內部的 `./images/...`、`../images/...`、`./css/style.css`、`../others/jquery-2.1.4.min.js`、`./music/0401.mp3` 均以 `/practical-ref/sites/setX/` 為相對基準解析，**零需改寫任何圖片或樣式路徑**，且 `set1/index.html` 的 `href="./"` 在 HTTP 靜態服務下亦會自動對應 `index.html`。
  - 複製匯入腳本應排除 `.DS_Store`、`Thumbs.db`、`.psd`，並於匯入前決定是否將題組二 `0202A~0205A.png` 另做 Web 最佳化壓縮（建議將 18.80 MiB 縮至 1024px 寬度內，預估降至 < 1.2 MB，降幅逾 93%）。

### 2. 新增「教材與成品對照室（Reference Studio）」檢視模式
在 [StudentPracticalHubPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/student/practical/StudentPracticalHubPage.tsx) 現有 `subView: 'home' | 'detail' | 'lesson' | 'sandbox'` 擴充第 5 個視圖 `'reference'`（路由 `#student/practical/reference?task=1..5`），並在 `PracticalDetailPage` 與 `PracticalSandboxPage` 頂部工具列加入「參考教材與成品預覽」快捷入口，單一工作區整合六大功能：

1. **題組一至題組五快速切換列（題組一、題組二、題組三、題組四、題組五）**
   - 頂部固定分段切換器（題組一～題組五），切換時同步更新網址參數、PDF 清單、檔案樹與預覽 iframe，並顯示該組「參考範例備註（與講義差異提醒）」。
2. **PDF 講義線上閱讀器（PDF Viewer）**
   - 支援同一題組多冊切換（如題組二 1/2/3 冊），採瀏覽器原生 `<iframe src="/practical-ref/pdfs/setX-partY.pdf">` 搭配「新分頁開啟 PDF」「下載原檔」按鈕，行動裝置提供直接開啟原生檢視降級方案。
3. **HTML／CSS／JS 參考程式碼檢視與一鍵複製（Code Inspector）**
   - 左側顯示該題組完整檔案樹（含 `index.html`、各子頁 HTML、`css/style.css` 及素材列表），點選任意 HTML／CSS 檔即時 `fetch('/practical-ref/sites/setX/...')` 讀取純文字並呈現語法高亮、行號與「一鍵複製程式碼」按鈕；同時對照標出已知教學提醒（例如 `msgboard.html` 的 `</from>`、`sheipa.html` 的 `.info` 樣式缺漏，直接轉化為「考場避坑提示」教學亮點）。
4. **成品網頁完整預覽＋新分頁開啟（Live Reference Preview）**
   - 透過 `<iframe src="/practical-ref/sites/setX/index.html" sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups">` 完整呈現原汁原味互動成品（包含多層 iframe 切換、表單 `alert`、jQuery 換圖、hover 變圖）。
   - 提供「子頁快速跳轉下拉選單」（直接預覽單一子頁如 `results/purchase.html` 或 `album5/album5.html`）、「桌面 1024×768 等比縮放開關（支援平板／手機完整觀看）」與「新分頁開啟原始成品（`target="_blank"`）」按鈕。
   - 針對題組四／五背景音樂，於預覽區上方顯示「現代瀏覽器預設封鎖背景自動播放，點擊成品畫面或按鈕即可試聽」友善提示。
5. **互動式圖解與逐步操作對照（Interactive Step Sync）**
   - 結合現有 `PracticalDetailPage` 的「網站架構圖解（Module 3）」與 `PracticalLessonPage` 的「分步教學（Module 5）」，提供左右分欄對照模式（左：PDF 講義／步驟圖解／考點檢核；右：成品即時預覽或對應原始碼），學生點選任一步驟（例如「第 3 步：網站標題區」）即可同步高亮該步驟對應檔案與關鍵檢核點。
6. **一鍵匯入沙箱練習對照（Sandbox Bridge）**
   - 於參考檢視頁提供「開啟我的實作沙箱（並排參考成品）」按鈕，讓學生在 [PracticalSandboxPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/student/practical/PracticalSandboxPage.tsx) 撰寫程式碼時可隨時切出參考成品比對，並沿用現有 `evaluateTaskHtml` 靜態評測引擎做自我檢核。

### 3. 後續匯入前建議工作項目（供下一 Wave 核准後執行）
- [ ] 建立自動化匯入腳本（從 `題組一答案`～`題組五答案` 唯讀複製至 `frontend/public/practical-ref/`，自動過濾 `.DS_Store`、`Thumbs.db`、`.psd`，並正規化 PDF 檔名為純 ASCII）。
- [ ] 確認題組二 4 張大圖（`0202A~0205A.png`）於發布副本進行無損／視覺無損尺寸最佳化（原始五資料夾維持不動）。
- [ ] 確認「教學參考成品」於發布副本是否保持原貌並加註「考場除錯標註」，或提供「原始課堂版／修正示範版」切換（特別針對題組三 `park0301.jpg` 跑馬燈背景與 `sheipa.html` 樣式、題組二 `</from>` 與亂碼字）。
- [ ] 產出 `frontend/public/practical-ref/manifest.json` 並實作 `PracticalReferenceView` 元件與響應式測試。

---

## 七、總體檢查狀態（PASS / PARTIAL / FAIL / BLOCKED）

| 檢查維度 | 狀態 | 判定依據摘要 |
| :--- | :---: | :--- |
| **一、五組資料夾與檔案完整性盤點** | **PASS** | 五組共 133 檔案（31.93 MB）逐一清點完畢，目錄結構與類型分類清楚。 |
| **二、11 份 PDF 講義可讀性與內容盤點** | **PASS** | 11 份 PDF 共 54 頁全數為可擷取原生文字＋教學截圖，無損毀或無法讀取檔案。 |
| **三、靜態成品網頁與素材載入驗證** | **PASS** | 27 個 HTML 檔在 Chromium 實測均回傳 HTTP 200、0 破圖、所有互動功能（iframe、分頁、換圖、hover、表單）皆可正常操作。 |
| **四、成品對照官方／講義規格一致性與上線整備度** | **PARTIAL** | 存在題組二 18.80 MiB 超大圖檔、題組三跑馬燈背景與 `sheipa.html` 樣式缺漏、題組二 `</from>`／雙斜線／亂碼字、題組五 3 個 `.psd` 與 2 筆除錯 `console.log`、以及 3 份 PDF 檔名含 CJK 相容字元，須先經過濾與最佳化處理再整合上線。 |
| **五、唯讀作業與凍結原則遵循** | **PASS** | 原始五組資料夾、網站程式碼與 `main` 分支均零異動，未部署任何外部服務。 |
| **整體盤點判定** | **PARTIAL（可進入整合準備階段）** | **五組教材與成品來源齊全、可正常預覽運作，具備整合至 CODE TO KNOW 術科教室之完整基礎；惟正式匯入網站前須執行「素材清理＋大圖最佳化＋檔名正規化＋參考範例差異標示」前置處理。** |
