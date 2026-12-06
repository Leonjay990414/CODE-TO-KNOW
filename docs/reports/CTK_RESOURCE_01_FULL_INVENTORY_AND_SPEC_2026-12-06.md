# WAVE CTK-RESOURCE-01｜全量教材唯讀盤點、網站名稱統一修正與完整功能規格書

- **建立日期：** 2026-12-06
- **作業分支：** `develop`（`main` 全面凍結未異動；未連接 Production Supabase；未部署 Production Render）
- **延續基線：** [CTK_PRACTICAL_REFERENCE_01_AUDIT_2026-12-06.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_PRACTICAL_REFERENCE_01_AUDIT_2026-12-06.md)
- **作業原則：**
  - 網站介面正式名稱統一修正為 **`題組一`**、**`題組二`**、**`題組三`**、**`題組四`**、**`題組五`**（僅更正不正確顯示文字，未更動路由、資料 ID、原始資料夾與檔名）。
  - 所有教材資源盤點皆採**嚴格唯讀**，未修改、覆蓋或搬動任何原始教材，亦未提前複製進正式網站靜態目錄。

---

## 一、CodeToolKit（專案官方學科與檢定教材）完整盤點報告

> **目錄確認紀錄：** 經遞迴掃描整個 `CODE-TO-KNOW` 工作區，工作區內**不存在名為 `CodeToolKit/` 的獨立子資料夾**；所有勞動部官方學科題庫 PDF、學科語音 MP3、官方術科試題本與試作壓縮檔均直接存放於專案根目錄（`C:\Users\user\Documents\CODE-TO-KNOW\`）。此外，`data/` 僅含 AI Skill 範本檔（508 檔，無學科題庫），`照片/` 含 13 張開發截圖。以下針對工作區內全部 13 份非五組講義 PDF 及 4 份學科音檔進行逐份解析。

### 1.1 官方學科題庫 PDF 清單（6 份｜89 頁｜合計 1,124 題有效題目）

| 檔案名稱 | 適用科目與職類 | 官方版次／公告日 | 頁數 | 容量 | 內嵌圖片 | 有效題數 | 可讀性 | 匯入網站題庫評估 |
| :--- | :--- | :--- | :-: | :-: | :-: | :-: | :-: | :--- |
| `173003A17.pdf` | 17300 網頁設計丙級專業學科（工作項目 01～04） | `V115100817`（115/10/08，自 115/01/01 適用） | 39 | 1.31 MiB | 44 | **605**（原編號至 611，官方廢止 6 題） | 原生文字（0 低字頁） | **適合直接匯入題庫**（專案既有 `officialTheoryQuestionBank.json` 已完成結構化；另含 44 張附圖需核對題號配圖） |
| `900060A10.pdf` | 90006 職業安全衛生共同科目（不分級） | `V115092210`（115/09/22） | 8 | 580 KB | 7 | **99**（原編號 1～100，第 29 題官方刪除／缺號） | 原生文字（0 低字頁） | **適合匯入共通科目題庫**＋提供 PDF 線上閱讀 |
| `900070A19.pdf` | 90007 工作倫理與職業道德共同科目（不分級） | `V115092219`（115/09/22） | 12 | 654 KB | 11 | **100** | 原生文字（0 低字頁） | **適合匯入共通科目題庫**＋提供 PDF 線上閱讀 |
| `900080A16.pdf` | 90008 環境保護共同科目（不分級） | `V115041316`（115/04/13，自 114/01/01 適用） | 9 | 745 KB | 12 | **100** | 原生文字（0 低字頁） | **適合匯入共通科目題庫**＋提供 PDF 線上閱讀 |
| `900090A11.pdf` | 90009 節能減碳共同科目（不分級） | `V114112111`（114/11/21，自 115/01/01 適用） | 9 | 745 KB | 14 | **100** | 原生文字（0 低字頁） | **適合匯入共通科目題庫**＋提供 PDF 線上閱讀 |
| `900110A11.pdf` | 90011 資訊相關職類共用工作項目（不分級） | `V115031311`（115/03/13） | 12 | 863 KB | 29 | **120** | 原生文字（0 低字頁） | **適合匯入資訊共用題庫**＋提供 PDF 線上閱讀（註：含 29 張程式／表格附圖，匯入時須連同擷取圖片） |

> **題目結構確認：** 上述 6 份學科題庫均為標準「`題號. (正確選項) 題幹 ①... ②... ③... ④...`」格式，答案明確標示於題號括號內，無需人工補造任何題目或答案。

### 1.2 其他檢定參考 PDF 與非教學行政 PDF 清單（7 份）

| 檔案名稱 | 性質分類 | 頁數 | 容量 | 內嵌圖片 | 低字頁數 | 系統定位建議 |
| :--- | :--- | :-: | :-: | :-: | :-: | :--- |
| `173003B12.pdf` | **17300 網頁設計丙級官方術科試題本**（試題編號 `17300-104301～5`，104/09/01 審定、108/09/01 修訂） | 66 | 3.94 MiB | 213 | 0 | **僅供線上閱讀與評分規格對照**（非選擇題庫） |
| `173003B13/.../參考驗證流程.pdf` | 應檢人自備自由軟體驗證參考流程 | 7 | 1.16 MiB | 56 | 2（截圖頁） | **僅供線上閱讀與下載**（考場工具說明） |
| `173003B13/.../附錄一、附錄二電子檔.pdf` | 自由軟體驗證附錄表單 | 2 | 428 KB | 1 | 0 | **僅供線上閱讀與下載** |
| `119003B16.pdf` | **⚠️ 11900 電腦軟體設計丙級術科試題本（非 17300 網頁設計職類）** | 28 | 934 KB | 107 | 1 | **列入人工確認清單**：確認是否排除於 17300 專區外，避免與網頁設計丙級混淆 |
| `1834247_有字號_奉核_115學年度技術型高中自主學習GoAI成果競賽實施計畫.pdf` | 競賽行政計畫（非檢定教材） | 8 | 322 KB | 0 | 0 | **不匯入教材／題庫** |
| `新北市115學年度技術型高中自主學習Go_AI成果競賽實施計畫公文.pdf` | 競賽掃描公文（非檢定教材） | 4 | 385 KB | 16 | 0 | **不匯入教材／題庫** |
| `計劃書.pdf` | 碼上學專案計畫書（非檢定教材） | 11 | 275 KB | 0 | 0 | **不匯入教材／題庫** |

---

## 二、學科與術科 PDF／MP3 配對完整清單

### 2.1 重大音訊格式與相容性異常發現（二進位標頭實測）

經逐檔檢查工作區全部 **10 個 `.mp3` 檔案**的二進位檔頭（Magic Bytes）與容器結構，發現**所有 10 個 `.mp3` 檔案的實際封裝格式皆與副檔名 `.mp3` 不符**：

| 檔案路徑 | 副檔名 | 實測真實二進位格式 | 聲道／取樣率／位元深度 | 實測時長 | 容量 | SHA-256（前 16 碼） | Web 播放風險 |
| :--- | :-: | :--- | :--- | :-: | :-: | :--- | :--- |
| `900060A19.mp3` | `.mp3` | **RIFF / WAVE（未壓縮 PCM）** | 1ch Mono / 32,000 Hz / 16-bit | **43 分 28 秒**（2,608.3s） | **159.20 MiB** | `15D47F9C4072744E` | **高風險**：體積龐大且若以 `audio/mpeg` MIME 提供，Safari／iOS 易拒播 |
| `900070A18.mp3` | `.mp3` | **RIFF / WAVE（未壓縮 PCM）** | 1ch Mono / 32,000 Hz / 16-bit | **61 分 32 秒**（3,692.8s） | **225.39 MiB** | `277ED1014DC21A60` | **高風險**：單檔逾 225 MiB，無法直接放進前端靜態包或未串流播放 |
| `900080A15.mp3` | `.mp3` | **RIFF / WAVE（未壓縮 PCM）** | 1ch Mono / 32,000 Hz / 16-bit | **45 分 01 秒**（2,701.5s） | **164.89 MiB** | `E58B003EA3008200` | **高風險**：須於發布副本轉檔為真正 MP3（64～96 kbps，預估縮至 ~22 MiB） |
| `900090A12.mp3` | `.mp3` | **RIFF / WAVE（未壓縮 PCM）** | 1ch Mono / 32,000 Hz / 16-bit | **48 分 40 秒**（2,920.7s） | **178.26 MiB** | `02FCAF5929CA556D` | **高風險**：4 檔合計 **727.74 MiB**，轉檔為標準 MP3 可降至 ~95 MiB 並修正 MIME |
| `173003B13/.../17300-104303/park.mp3`<br>`題組三答案/答案/others/park.mp3` | `.mp3` | **ISO BMFF MP4 / M4A（`ftyp=isom`, AAC `mp4a`）** | AAC Stereo | **4 分 11 秒**（250.62s） | 506 KB | `49CEC4D8CCBBB310`（兩處完全一致） | **中風險**：Chromium 透過內容嗅探可播（實測 `readyState: 4`），但嚴格 MIME 檢查器可能誤判 |
| `173003B13/.../17300-104304/0401.mp3`<br>`題組四答案/答案/music/0401.mp3` | `.mp3` | **ISO BMFF MP4 / M4A（`ftyp=isom`, AAC `mp4a`）** | AAC Stereo | **4 分 11 秒**（250.62s） | 506 KB | `49CEC4D8CCBBB310`（與 `park.mp3` **位元完全相同**！） | **中風險**：另 `<audio autoplay>` 受現代瀏覽器自動播放政策暫停 |
| `173003B13/.../17300-104305/0501.mp3`<br>`題組五答案/答案/music/0501.mp3` | `.mp3` | **ISO BMFF MP4 / M4A（`ftyp=isom`, AAC `mp4a`）** | AAC Stereo | **3 分 50 秒**（229.63s） | 463 KB | `E0CF56F2A8870095`（兩處完全一致） | **中風險**：同上（保留原檔名給試作網頁引用，線上播放器可另附轉檔 MP3 來源） |

### 2.2 PDF／MP3 完整配對清冊（含證據與狀態分級）

| 編號 | 領域 | PDF 檔案 | 配對 MP3 檔案 | 配對關係 | 狀態標籤 | 判定證據與異常說明 |
| :-: | :-: | :--- | :--- | :-: | :-: | :--- |
| P-01 | 學科 | `900060A10.pdf`（職業安全衛生，版次 `A10`） | `900060A19.mp3`（版次 `A19`） | 1 對 1（**跨版次**） | **`PROBABLE`**（並需 **`MANUAL_REVIEW`**） | 同為勞動部 `90006` 職業安全衛生共同科目，但 PDF 為 `A10`（V115092210，99 題含第 29 題缺號）、音檔為 `A19`（43m28s RIFF/WAV）。因版次相差 9 版，**不可僅依代碼相同即認定題序 100% 一致**，須人工抽聽確認題號是否對齊。 |
| P-02 | 學科 | `900070A19.pdf`（工作倫理與職業道德，版次 `A19`） | `900070A18.mp3`（版次 `A18`） | 1 對 1（**跨版次**） | **`PROBABLE`**（並需 **`MANUAL_REVIEW`**） | 同為 `90007` 共同科目，但 PDF 為 `A19`（V115092219，100 題）、音檔為 `A18`（61m32s RIFF/WAV），相差 1 版，須人工核對差異題。 |
| P-03 | 學科 | `900080A16.pdf`（環境保護，版次 `A16`） | `900080A15.mp3`（版次 `A15`） | 1 對 1（**跨版次**） | **`PROBABLE`**（並需 **`MANUAL_REVIEW`**） | 同為 `90008` 共同科目，但 PDF 為 `A16`（V115041316，100 題）、音檔為 `A15`（45m01s RIFF/WAV），相差 1 版，須人工核對差異題。 |
| P-04 | 學科 | `900090A11.pdf`（節能減碳，版次 `A11`） | `900090A12.mp3`（版次 `A12`） | 1 對 1（**跨版次**） | **`PROBABLE`**（並需 **`MANUAL_REVIEW`**） | 同為 `90009` 共同科目，但 PDF 為 `A11`（V114112111，100 題）、音檔為 `A12`（48m40s RIFF/WAV），相差 1 版，須人工核對差異題。 |
| P-05 | 學科 | `173003A17.pdf`（網頁設計丙級專業學科，605 題） | *（無）* | 缺失音檔 | **`UNMATCHED`** | 整個工作區無 `173003A*` 對應語音檔。 |
| P-06 | 學科 | `900110A11.pdf`（資訊相關職類共用，120 題） | *（無）* | 缺失音檔 | **`UNMATCHED`** | 整個工作區無 `900110A*` 對應語音檔。 |
| P-07 | 術科（題組三） | `173003B12.pdf`（p.42、p.46）＋`題組三` 講義（`-1.pdf`／`-2.pdf`） | `17300-104303/park.mp3`（`題組三答案/答案/others/park.mp3`） | 多 PDF 對 1 音檔（且音軌與 P-08 共用） | **`CONFIRMED`** | `173003B12.pdf` p.42 明列素材 `park.mp3`、p.46 規定「點選檔案下載超連結後下載 `park.mp3`」；`題組三答案/答案/index.html` 實作下載連結指向 `./others/park.mp3`；原檔與解答檔 SHA-256 `49CEC4D8CCBBB310` 完全一致。 |
| P-08 | 術科（題組四） | `173003B12.pdf`（p.47）＋`題組四` 講義（`-1.pdf`／`-2.pdf`） | `17300-104304/0401.mp3`（`題組四答案/答案/music/0401.mp3`） | 多 PDF 對 1 音檔（**與 `park.mp3` 同音軌**） | **`CONFIRMED`** | `173003B12.pdf` p.47 明列音樂檔 `0401.mp3`；`題組四答案/答案/index.html` 嵌入 `<audio src="./music/0401.mp3" autoplay>`；原檔與解答檔 SHA-256 均為 `49CEC4D8CCBBB310`（發現官方題庫 `park.mp3` 與 `0401.mp3` 實為同一首音樂）。 |
| P-09 | 術科（題組五） | `173003B12.pdf`（題組五章節）＋`題組五` 講義（`-1.pdf`／`-2.pdf`） | `17300-104305/0501.mp3`（`題組五答案/答案/music/0501.mp3`） | 多 PDF 對 1 音檔 | **`CONFIRMED`** | 題組五規格與講義規定嵌入背景音樂 `music/0501.mp3`；`題組五答案/答案/index.html` 實際引用 `./music/0501.mp3`；原檔與解答檔 SHA-256 `E0CF56F2A8870095` 完全一致。 |
| P-10 | 術科（題組一、題組二） | `題組一` 講義（2 冊）、`題組二` 講義（3 冊） | *（官方規格無音訊）* | 無音訊需求 | **`UNMATCHED`（規格無需求）** | 依據 `173003B12.pdf` 與 `173003B13` 素材清單，題組一與題組二均無任何音訊素材。 |
| P-11 | 非 17300 職類 | `119003B16.pdf`（11900 電腦軟體設計丙級） | *（無）* | 非本職類 | **`MANUAL_REVIEW`** | 非 17300 網頁設計丙級教材，請確認是否移除或移至獨立職類區。 |

---

## 三、`173003B13` 試作檔案完整清單及下載結構

### 3.1 原始壓縮檔 vs 解壓縮目錄逐檔比對結果

| 比較項目 | 原始壓縮檔 `173003B13.7z` | 解壓縮目錄 `173003B13/` | 比對結論 |
| :--- | :--- | :--- | :--- |
| 檔案容量 | 91,092,137 bytes（86.87 MiB，SHA-256 `58F08362370DE663...`） | 124,256,881 bytes（118.50 MiB） | 完整無損 |
| 檔案總數 | **95 個檔案**（106 含目錄項） | **95 個檔案** | **100% 一致** |
| 僅存在壓縮檔 | **0** | — | 無漏解壓 |
| 僅存在解壓目錄 | — | **0** | 無多餘殘檔 |
| 檔案大小差異 | **0** | **0** | **路徑與位元組數 100% 吻合** |

> **副檔名構成（95 檔）：** `.jpg`×38、`.png`×16、`.txt`×15、`.gif`×13、`.mp3`×3、`.pdf`×2、`.js`×1（`jquery-2.1.4.min.js`）、`.pptx`×1、`.ppsx`×1、`.mp4`×1、`.wmv`×1、`.xlsx`×1、`.doc`×1、`.odt`×1。
> **重要確認：** `173003B13` 為勞動部「**應檢人原始試作素材包**」，**本身不含任何 `.html` 或 `.css` 成品檔**（僅題組二內含 1 支 `jquery-2.1.4.min.js`）。另根目錄發現 `題組二_五.7z`（23.94 MB，111 檔），內容為題組二（31）、題組三（23）、題組四（17）、題組五（40）的答案資料夾備份（不含講義 PDF 與題組一）。

### 3.2 `173003B13` 完整目錄與五大題組素材明細

| 子目錄 | 檔案數 | 容量 | 完整檔案明細 |
| :--- | :-: | :-: | :--- |
| `0-自由軟體驗證參考流程/` | 6 | ~99.2 MiB | `參考驗證流程.pdf`、`參考驗證流程.pptx`、`參考驗證流程.ppsx`、`影片一.mp4`、`影片二.wmv`、`比對公式.xlsx` |
| `0-附錄一、附錄二電子檔/` | 3 | ~0.6 MiB | `附錄一、附錄二電子檔.pdf`、`附錄一、附錄二電子檔.doc`、`附錄一、附錄二電子檔.odt` |
| `其它版本軟體/` | 1 | < 1 KB | `Readme.txt` |
| `素材/17300-104301/`（**題組一**） | **11** | 500.7 KB | `0101.jpg`, `0101.txt`, `0102.jpg`, `0102.txt`, `0103.jpg`, `0103.txt`, `logo1.png`, `logo2.png`, `logo3.jpg`, `menu1.png`, `menu2.png` |
| `素材/17300-104302/`（**題組二**） | **21** | **19.34 MiB** | `0201.png`, `0201.txt`～`0208.txt`, `0202A.png`～`0205A.png`（4 張共 18.80 MiB 原圖）, `0202B.png`～`0205B.png`, `0206.png`, `0207.png`, `jquery-2.1.4.min.js`, `logo.png` |
| `素材/17300-104303/`（**題組三**） | **16** | 811.0 KB | `0301.txt`, `national_park.jpg`, `park.mp3`, `park0301.jpg`～`park0313.jpg` |
| `素材/17300-104304/`（**題組四**） | **12** | 863.9 KB | `0401.jpg`, `0401.mp3`, `0401.txt`, `0402.jpg`, `0402.txt`, `0403.jpg`～`0409.jpg` |
| `素材/17300-104305/`（**題組五**） | **25** | 1,057.0 KB | `0501.mp3`, `0501b.gif`～`0506b.gif`, `0501r.gif`～`0506r.gif`, `0507.jpg`, `0509.jpg`, `0511.jpg`, `0521.jpg`, `0531.jpg`, `0541.jpg`, `0551.jpg`～`0555.jpg`, `範例0508.gif` |

### 3.3 網站下載與儲存結構規劃（保護原始檔＋高效下載）

因 `173003B13.7z`（86.87 MiB）與 4 份學科有聲書（727.74 MiB）總量逾 800 MiB，**嚴禁直接提交進 Git 或塞入 Render 前端靜態包**，應採**物件儲存（Supabase Storage Staging Bucket）＋輕量發布副本**雙層架構：

```text
Supabase Storage Bucket: `ctk-learning-resources`（Staging 獨立專案）
├── archives/
│   ├── 173003B13-official.7z              # 官方原汁原味 91 MB 壓縮檔（檢驗 SHA-256）
│   └── 173003B13-materials-only.zip       # 僅含 85 份素材之輕量 ZIP（~22 MB，剔除 99 MB 舊影片）
├── starter-kits/
│   ├── task-1-104301.zip                  # 題組一獨立素材包（11 檔，~500 KB）
│   ├── task-2-104302.zip                  # 題組二獨立素材包（21 檔，含原檔）
│   ├── task-3-104303.zip                  # 題組三獨立素材包（16 檔，~811 KB）
│   ├── task-4-104304.zip                  # 題組四獨立素材包（12 檔，~864 KB）
│   ├── task-5-104305.zip                  # 題組五獨立素材包（25 檔，~1.06 MB）
│   └── unpacked/17300-104301..104305/...  # 逐檔檢視與單檔下載副本（維持官方相對路徑）
├── pdfs/
│   ├── theory/173003A17.pdf, 900060A10.pdf, 900070A19.pdf, 900080A16.pdf, 900090A11.pdf, 900110A11.pdf
│   ├── practical-official/173003B12.pdf, verify-flow.pdf, appendix-1-2.pdf
│   └── practical-handouts/task-1-part-1.pdf ... task-5-part-2.pdf  # 11 冊講義（純 ASCII 檔名）
└── audio/
    ├── theory-web-mp3/900060A19-web.mp3 ... 900090A12-web.mp3      # 自 RIFF/WAV 轉檔之標準 64–96kbps MP3（保留原檔於冷封存）
    └── practical-web-mp3/park-web.mp3, 0401-web.mp3, 0501-web.mp3  # 供線上獨立播放器使用之標準 MP3
```

---

## 四、題組一至題組五既有盤點結果整合

本節整合 [CTK_PRACTICAL_REFERENCE_01_AUDIT_2026-12-06.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_PRACTICAL_REFERENCE_01_AUDIT_2026-12-06.md)（共 133 檔、31.93 MB、11 份 PDF、27 個 HTML、1 個外部 CSS、2 個 JS、73 張圖、3 個音訊，均經 Chromium 無頭瀏覽器驗證 HTTP 200 與 0 破圖），並統一採用正式名稱與**原始參考版／修正教學版分離策略**：

| 正式名稱 | 試題編號 | 主題名稱 | 講義 PDF | 網頁與素材規模 | 原始參考版已知差異／瑕疵（將於介面明確標示，不冒充官方唯一答案） | 修正教學版規劃變更（詳實記錄修改原因） |
| :--- | :--- | :--- | :-: | :--- | :--- | :--- |
| **題組一** | `17300-104301` | 校園社團介紹網 | 2 冊（12 頁） | 5 HTML、1 CSS、5 圖 | Logo `href="./"` 於 `file://` 不相容；`guitar_learning.html` 10 連結為空 `href=""`；採 Flexbox 與 `0104.png`；含 `00kmtiger` 佔位字 | 保留原始參考版不動；修正教學版改用 `href="./index.html"`、`href="#"`、移除個人測試字樣並附註解 |
| **題組二** | `17300-104302` | 運動廣場連結網 | 3 冊（15 頁） | 9 HTML（含 `health_css.html`）、1 JS、12 圖、8 TXT | 4 張大圖達 18.80 MiB；`msgboard.html` 結尾誤植 `</from>`；`swimming.html` 雙斜線 `../images//0207.png`；`basketball.html` 亂碼字 `廣植?與運動人口`；PDF 檔名含 U+F99A | 發布副本大圖等比最佳化（不改原檔）；修正教學版修正 `</form>`、移除雙斜線、還原「廣植參與運動人口」並保留「考場除錯對照紀錄」 |
| **題組三** | `17300-104303` | 國家公園介紹網 | 2 冊（8 頁） | 4 HTML、16 圖、1 音訊、1 TXT | 首頁 `<marquee>` 漏設 `park0301.jpg` 背景；`sheipa.html` 漏設 `.info` 標楷體 13px 藍粗斜體且殘留 `[345]`；`yangmingshan.html` 含相容表意字 | 修正教學版補上跑馬燈背景 `park0301.jpg`、補齊 `sheipa.html` `.info` 規格樣式並移除 `[345]`、正規化 Unicode 文字 |
| **題組四** | `17300-104304` | 網路行銷購物網 | 2 冊（11 頁） | 6 HTML、9 圖、1 音訊 | `main.html` 置根目錄（講義為 `others/main.html`）；子頁 `<title>` 皆為 `Document`；`<audio autoplay>` 遭現代瀏覽器靜音暫停；含 `Thumbs.db`；PDF 檔名含 U+F937/FA08 | 過濾 `Thumbs.db`；修正教學版補齊各頁語意 `<title>`、註記 `others/main.html` 路徑對照與瀏覽器互動播放提示 |
| **題組五** | `17300-104305` | 書曼的旅遊相簿 | 2 冊（8 頁） | 3 HTML、1 JS、31 圖、1 音訊、3 PSD | 含 3 個 `.psd`（1.70 MB）與 `Thumbs.db`；`album5.html` 殘留 2 筆 `console.log` 且無謂載入 jQuery；`main.html` 置根目錄；PDF 檔名含 U+F983 | 過濾 `.psd`/`Thumbs.db`；修正教學版移除除錯 `console.log` 與未使用之 jQuery 載入並記錄修改原因 |

---

## 五、網站正式名稱錯誤清單及更正紀錄

已針對 `frontend/src`、`frontend/index.html` 與既有報告執行全面遞迴檢查（涵蓋學生術科教室、術科教材首頁、實作練習頁、麵包屑、評測彈窗、教師後台、管理後台、學習進度頁與資料註解），逐項人工確認並修正 **10 處**非標準顯示名稱，全程保留 `taskId = 1..5` 路由參數與官方試題編號（`17300-104301～104305`）不動：

| # | 檔案位置 | 原文（錯誤／縮寫） | 更正後內容（正式統一名稱） | 類型 |
| :-: | :--- | :--- | :--- | :--- |
| 1 | [practicalTasksData.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/data/practicalTasksData.ts#L8-L22) | *（無集中對照函式）* | 新增 `PRACTICAL_TASK_GROUP_LABELS` 與 `formatPracticalTaskGroupLabel(taskNumber)`，統一輸出 `題組一`、`題組二`、`題組三`、`題組四`、`題組五` | 共用格式化工具 |
| 2 | [StudentPracticalHubPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/student/practical/StudentPracticalHubPage.tsx#L79) | `題組 {activeTaskId} (...)`（呈現「題組 1」） | `{formatPracticalTaskGroupLabel(activeTaskId)} (...)`（呈現「題組一」） | 學生術科教室麵包屑 |
| 3 | [PracticalSandboxPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/student/practical/PracticalSandboxPage.tsx#L802-L806) | `taskTitle={`題組${selectedTaskId}：${project.taskTitle}`}`（呈現重複前綴「題組1：題組一：校園社團介紹網」） | 自動避免重複前綴並改用 `formatPracticalTaskGroupLabel(selectedTaskId)`（呈現「題組一：校園社團介紹網 (104301)」） | 沙箱評測彈窗標題 |
| 4 | [AdminDashboardPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/AdminDashboardPage.tsx#L2303-L2307) | `題組 {task.taskNumber}：{task.title}`（呈現「題組 1：...」） | 使用 `formatPracticalTaskGroupLabel(task.taskNumber)`（呈現「題組一：...」） | 管理後台術科清單 |
| 5 | [TeacherDashboardPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/TeacherDashboardPage.tsx#L2684-L2688) | `題組 {p.taskNumber}：{p.taskTitle}`（呈現「題組 1：...」） | 使用 `formatPracticalTaskGroupLabel(p.taskNumber)`（呈現「題組一：...」） | 教師後台學生進度 |
| 6 | [LearningProgressPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/public/LearningProgressPage.tsx#L461) | `subText="涵蓋官方題組一至五實作驗證"` | `subText="涵蓋官方題組一至題組五實作驗證"` | 學習進度總覽副標 |
| 7 | [officialPracticalRules.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/data/officialPracticalRules.ts#L14) | `題組 1~5`（第 14、942 行） | `題組一、題組二、題組三、題組四、題組五`／`題組一至題組五` | 前端資料規格註解 |
| 8 | [practicalTeachingModules.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/data/practicalTeachingModules.ts#L5) | `涵蓋題組 1 至題組 5` | `涵蓋題組一、題組二、題組三、題組四、題組五` | 教學模組規格註解 |
| 9 | [unifiedPracticalCurriculumData.ts](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/data/unifiedPracticalCurriculumData.ts#L4) | `涵蓋題組 1 至題組 5` | `涵蓋題組一、題組二、題組三、題組四、題組五` | 教材資料庫註解 |
| 10 | [CTK_PRACTICAL_REFERENCE_01_AUDIT_2026-12-06.md](file:///c:/Users/user/Documents/CODE-TO-KNOW/docs/reports/CTK_PRACTICAL_REFERENCE_01_AUDIT_2026-12-06.md#L241) | `題組 1～題組 5 快速切換列` | `題組一至題組五快速切換列（題組一、題組二、題組三、題組四、題組五）` | 既有盤點報告 |

- **更正後驗證結果：**
  - 全站重新掃描：禁用寫法殘留數 = **0**。
  - 前端編譯建置（`cd frontend; npm run build`）：**PASS（`tsc && vite build` 零錯誤）**。
  - 後端術科評測與前端整合測試（`static-evaluation-engine`、`official-practical-rules`、`sandbox-evaluation-frontend-integration`）：**3 檔 41/41 PASS**。

---

## 六、`CTK-RESOURCE-01` 完整功能規格（10 項必要功能）

下一開發批次（實作 Wave）須於學生術科教室（`StudentPracticalHubPage`）與學科資源中心一次實作以下 10 項完整功能：

1. **題組一至題組五講義學習：** 頂部固定完整切換列（`題組一`、`題組二`、`題組三`、`題組四`、`題組五`），串接既有 13 大教學模組與 11 冊講義目錄，提供步驟進度紀錄與重點標記。
2. **PDF 線上閱讀：** 支援同一題組多冊切換（如題組二 1/2/3 冊）與學科 6 份官方 PDF 線上閱讀；提供內嵌檢視、縮放、頁碼導引、新分頁原檔開啟與下載降級方案（確保行動端正常瀏覽）。
3. **互動式操作圖解（Hotspot Interactive Layout Map）：**
   - 為「題組一」至「題組五」各建立 `1024×768` SVG／Overlay 互動式版面分區圖（如 `header/logo`、`marquee`、`menu`、`iframe/content`、`update`、`footer` 及子頁互動區）。
   - 使用者點選任一網頁區塊時，右側說明面板**即時聯動顯示**：該區塊官方尺寸與色碼規格、對應檔案與程式碼行段、常見扣分地雷與考場檢查點，並可一鍵跳至對應原始碼分頁。
4. **參考答案程式碼檢視及一鍵複製：** 左側完整檔案樹（標註資料夾層級與素材清單），點選任一檔案即可檢視行號、語法高亮程式碼，提供「一鍵複製（含複製成功提示）」與「差異提示標記」；介面明顯標示「**教學參考範例（非官方唯一標準答案）**」。
5. **HTML、CSS、JavaScript 分頁：** 針對目前檢視檔案或整個題組提供 `HTML` / `CSS` / `JavaScript` 三大分類分頁（含自動從單檔內嵌 `<style>`／`<script>` 抽離預覽分頁之輔助視圖，讓題組二至題組五無外部 `.css` 時仍能以 CSS／JS 分頁專注學習）。
6. **完整實際網頁預覽：** 透過獨立發布靜態路徑 `<iframe src="/practical-ref/<edition>/setX/index.html" sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups">` 完整保留 HTML、CSS、IMAGES、JS、AUDIO 相對路徑；內建子頁快速跳轉與 `1024×768` 響應式等比縮放切換器。
7. **新分頁獨立預覽：** 提供「新分頁開啟完整成品（`target="_blank" rel="noopener noreferrer"`）」按鈕，支援直接檢視原尺寸 `1024×768` 網頁並進行瀏覽器 DevTools 觀察。
8. **原始參考版與修正教學版分開呈現：**
   - 頂部提供明確版本切換器：**「原始參考版（Original Reference）」** vs **「修正教學版（Corrected Teaching）」**。
   - 預設可切換比對兩版之網頁預覽與程式碼；選擇「修正教學版」時，自動展開 **《修改紀錄與教學原因表》**（逐項列出修改檔案、行號、原因與對照的官方試題規定）。
9. **PDF 與 MP3 配對及播放：**
   - 學科區整合 90006～90009 PDF 閱讀與內建 HTML5 音訊播放器（支援倍速 `0.75x～2.0x`、進度條拖曳、快進退 15 秒、章節標記），並針對跨版次 `PROBABLE` 配對顯示明確「**版次差異提醒徽章**（例如 `PDF A10 / 語音 A19`）」。
   - 術科區整合題組三（`park.mp3`）、題組四（`0401.mp3`）、題組五（`0501.mp3`）配對試聽與規格說明，提供手動播放鈕解決現代瀏覽器封鎖 `autoplay` 問題。
10. **原始壓縮檔與解壓後試作檔案下載：**
    - 提供三種下載層級：① 官方原檔 `173003B13.7z`（86.87 MiB，附 SHA-256 校驗碼）；② 各題組獨立素材 ZIP（題組一～題組五一鍵下載）；③ 解壓後檔案樹瀏覽與單一素材檔（`.txt`/圖片/音訊）下載，並顯示檔案大小與路徑教學指引。

---

## 七、資料庫、檔案儲存、權限及前後端整合設計

### 7.1 資料庫 Schema 設計（Prisma / PostgreSQL，後續獨立 Migration）
- `LearningResourceAsset`：`id`, `domain`（`THEORY` / `PRACTICAL`）, `taskNumber`（1..5 可為 null）, `subjectCode`（如 `17300`、`90006`）, `resourceType`（`PDF_HANDOUT` / `PDF_THEORY` / `PDF_OFFICIAL_SPEC` / `AUDIO_MP3` / `ARCHIVE_7Z` / `STARTER_ZIP` / `STARTER_FILE`）, `edition`（`ORIGINAL_REFERENCE` / `CORRECTED_TEACHING` / `OFFICIAL_RAW`）, `displayName`, `storagePath`, `mimeType`, `bytes`, `sha256`, `versionTag`, `isPublished`, `createdAt`。
- `PdfAudioPairing`：`id`, `pdfAssetId`, `audioAssetId`（nullable）, `matchStatus`（`CONFIRMED` / `PROBABLE` / `UNMATCHED` / `MANUAL_REVIEW`）, `evidenceNote`, `versionMismatchWarning`, `verifiedByUserId`, `verifiedAt`。
- `PracticalEditionChangelog`：`id`, `taskNumber`, `filePath`, `changeType`, `beforeSummary`, `afterSummary`, `reason`, `specReference`。
- `ResourceDownloadAudit`（Append-Only）：`id`, `userId`, `assetId`, `ipHash`, `downloadedAt`（防止濫用與追蹤熱門教材）。

### 7.2 檔案儲存分層（零汙染 Git 與原始資料唯讀保護）
- **輕量互動靜態網頁發布副本（~8 MB 內，已壓縮題組二大圖與過濾 `.psd`/系統檔）：** 放於 `frontend/public/practical-ref/{original,teaching}/set1..set5/`（與既有原始五資料夾完全分離）。
- **大檔案二進位資源（`173003B13.7z`、11 冊＋9 份 PDF、轉檔後 4 份學科 MP3 與題組素材 ZIP）：** 存於 Supabase Staging 獨立 Storage Bucket，後端核發限時 Signed URL（TTL 15 分鐘）供閱讀、串流播放與下載。
- **原始五組資料夾與 `173003B13/`、`173003B13.7z`、`90006~90009*.mp3`：** 永久維持本機／冷歸檔唯讀，絕不覆蓋。

### 7.3 RBAC 權限設計（後端強制驗權，絕不信任前端角色）

| 功能／端點 | 訪客（未登入） | 學生（STUDENT） | 教師（TEACHER） | 管理員（ADMIN） |
| :--- | :-: | :-: | :-: | :-: |
| 教材索引與互動圖解預覽 | 公開摘要 | 完整存取 | 完整存取 | 完整存取 |
| 參考程式碼檢視／複製／雙版預覽 | 僅示範或需登入 | 完整存取 | 完整存取 | 完整存取 |
| PDF 閱讀與 MP3 串流（Signed URL） | 拒絕（401） | 允許（限速） | 允許 | 允許 |
| `173003B13` 壓縮檔／素材包下載 | 拒絕（401） | 允許（限速＋稽核） | 允許 | 允許 |
| PDF/MP3 配對審核狀態修改／版本發布 | 拒絕（403） | 拒絕（403） | 檢視差異報告 | **允許寫入＋審計日誌** |

### 7.4 前後端整合介面規劃
- **後端 REST API（`/api/resources/*`）：**
  - `GET /api/resources/catalog?domain=PRACTICAL&taskNumber=1`（回傳統一 `題組一`～`題組五` 資源清單、配對狀態與版本修改紀錄）
  - `GET /api/resources/assets/:id/signed-url?disposition=inline|attachment`（驗證登入＋權限＋限流後回傳限時 Signed URL，不暴露 Storage Service Key）
  - `PATCH /api/admin/resources/pairings/:id`（管理員更新 `MANUAL_REVIEW`／`PROBABLE` 配對核定狀態）
- **前端路由與元件擴充：**
  - 於 [StudentPracticalHubPage.tsx](file:///c:/Users/user/Documents/CODE-TO-KNOW/frontend/src/pages/student/practical/StudentPracticalHubPage.tsx) 擴充第 5 檢視模式 `subView = 'resources'`（路由 `#student/practical/resources?task=1&edition=original`），整合：`PracticalTaskSwitcher`、`InteractiveLayoutHotspotMap`、`PdfHandoutReader`、`ReferenceCodeTabs`（HTML/CSS/JS 分頁＋一鍵複製）、`LiveReferencePreviewFrame`（雙版本切換＋新分頁預覽）、`AudioPairingPlayer` 與 `StarterKitDownloadPanel`。
  - 於學科練習中心新增「官方題庫 PDF 與語音有聲書專區」，對接 `173003A17`、`90006`～`90009`、`90011`。

---

## 八、完整驗收測試清單（下一實作批次之 DoD 基準）

1. **命名一致性驗收：** 全站所有頁面、麵包屑、按鈕、彈窗與後台僅出現 `題組一`、`題組二`、`題組三`、`題組四`、`題組五`，自動化掃描禁用詞為 0。
2. **原始資料零異動驗收：** 原始五組資料夾、`173003B13.7z`、`173003B13/` 與原始 `.mp3` 之 SHA-256 前後 100% 相同。
3. **雙版本預覽與互動驗收：** Chromium 實測「原始參考版」與「修正教學版」5 組×2 版 = 10 套成品均 HTTP 200、0 破圖、子頁與新分頁預覽正常；「修正教學版」每項異動皆有對應修改紀錄。
4. **互動圖解與程式碼分頁驗收：** 五組互動熱區點擊均即時切換右側說明；HTML／CSS／JS 分頁切換正確且「一鍵複製」驗證成功。
5. **PDF／MP3 播放相容性驗收：** 轉檔後 Web MP3 經真實瀏覽器 `<audio>` 驗證可播放且支援 `Range` 進度拖曳；跨版次配對皆顯示明確人工提示徽章。
6. **下載完整性與權限驗收：** 未登入呼叫 Signed URL 回傳 `401`；登入後下載之 `173003B13.7z` 與各題組 ZIP 檔案數與 SHA-256 與盤點清單 100% 一致；管理端點非 ADMIN 回傳 `403`。
7. **響應式與無迴歸驗收：** 桌面（1440px）、平板（768px）、手機（390px）皆無破版；既有的 `frontend build`、後端 576+ 離線測試與 Staging Smoke Test 全數通過。

---

## 九、人工確認項目（請使用者於下一開發批次前拍板）

1. **`90006`～`90009` 跨版次 PDF／MP3 配對（P-01～P-04）：** 4 份共同科目音檔（`A19`/`A18`/`A15`/`A12`）與現行 PDF（`A10`/`A19`/`A16`/`A11`）存在版次落差，且實際格式為 727.74 MiB 未壓縮 RIFF/WAV。請確認：① 是否同意先以 `PROBABLE（附版次差異提醒）` 上架並由老師後續抽聽核定？② 是否同意對「發布副本」轉檔為 64～96 kbps 標準 MP3（保留原檔不動）以支援跨瀏覽器流暢播放？
2. **`119003B16.pdf`（11900 電腦軟體設計丙級術科試題本）：** 此檔非 17300 網頁設計職類，請確認是否排除於 17300 專區之外（僅保留本機歸檔）？
3. **`CodeToolKit` 目錄確認：** 專案工作區內並無名為 `CodeToolKit/` 的獨立資料夾，本次已完整盤點工作區根目錄全部 6 份學科 PDF、4 份學科音檔與 `173003B13`。若您電腦其他路徑另有獨立的 `CodeToolKit` 資料夾未放入專案，請確認是否需補行匯入？
4. **題組二發布副本 4 張大圖最佳化（18.80 MiB）：** 確認允許針對「發布副本」（不動原始資料夾與 `173003B13` 原檔）將 `0202A~0205A.png` 壓縮至 Web 最佳尺寸以提升學生預覽速度，而下載區仍提供未壓縮官方原圖。
5. **共通科目（`90006`～`90009`、`90011` 共 519 題）匯入範圍：** 確認下一批次是否將此 5 份 PDF 同步解析匯入學科題庫資料表（含 `90011` 的 29 張附圖），或先以 PDF 閱讀＋語音播放為主、題庫匯入獨立排程？
6. **大檔案雲端儲存方案：** `173003B13.7z`（86.87 MiB）＋轉檔後音檔（~95 MiB）合計約 185 MiB，請確認是否統一存放於獨立 Supabase Staging Storage Bucket（經後端 Signed URL 派發），不納入 Git 版本庫。
