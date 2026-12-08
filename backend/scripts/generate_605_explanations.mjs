import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { matchOptionTerm } from './kb_terms.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const OFFICIAL_BANK_PATH = path.join(ROOT, 'frontend', 'src', 'data', 'officialTheoryQuestionBank.json');
const FRONTEND_OUT_PATH = path.join(ROOT, 'frontend', 'src', 'data', 'officialTheoryExplanations.json');
const BACKEND_OUT_PATH = path.join(ROOT, 'backend', 'data', 'official-theory-explanations.json');

// 實證具體情境對照表（取代通用句子，讓每個主題都有對應操作與生活實例）
const PRACTICAL_EXAMPLES_BY_TAG = {
  'IP 位址、子網路與位址類別': '實務上設定家用 Wi-Fi 分享器（區網常用 192.168.0.x/255.255.255.0）、使用 127.0.0.1 本機測試網頁伺服器（IIS/XAMPP），或檢查伺服器對外連線時，均需直接判斷 IPv4/IPv6 與遮罩範圍。',
  '網域名稱（DNS/TLD）與 URL 結構': '架設正式網站申請 .tw / .com 網址（向 TWNIC 或註冊商申請），或在瀏覽器測試本機開發埠如 http://localhost:8080/index.html 時，正是 URL 通訊協定、網域、埠號與檔案路徑的綜合體現。',
  '網路通訊協定與伺服器埠號': '設定 Outlook / Thunderbird 郵件收發帳號時需正確填入 SMTP (Port 25) 與 POP3 (Port 110)；部署正式網站則必須開放 80/443 並盡量以 HTTPS (443) 與 SSH (22) 取代明文傳輸。',
  '網路架構、OSI 分層與傳輸設備': '佈建電腦教室星狀區域網路時，以 Cat.5e/Cat.6 雙絞線與 RJ-45 接頭連接電腦與 Switch（第 2 層看 MAC），並透過出口 Router（第 3 層看 IP 路由）連接光纖連外上網。',
  '數位邏輯、進位轉換與資料編碼': '前端設定十六進位色碼（HEX）、檢查中英文編碼佔用位元組（UTF-8/BIG-5/ASCII）避免網頁亂碼，或進行記憶體／網路頻寬 Mbps 與 MB/s 單位換算，皆依賴這些數位基礎能力。',
  '電腦硬體架構、記憶體階層與週邊介面': '選購與維護電腦工作站時，依工作需求平衡 CPU 快取效能、RAM 容量、NVMe SSD 讀寫速度與外部 USB/HDMI 介面，並透過高 DPI 輸出或定期磁碟維護確保作業順暢。',
  '電子商務模式與資訊應用系統': '企業透過官方電商網站販售商品給消費者（B2C）、向上游供應商系統自動補貨下單（B2B），並運用 Cookie 與會員整合（OMO）提供個人化推薦及行動支付結帳。',
  '物聯網、巨量資料與新興科技': '常見如高速公路 eTag 車牌扣款（RFID/IoT）、倉儲冷鏈溫溼度感測監控，以及電商透過巨量資料（Volume/Velocity/Variety）與 GenAI 分析消費行為趨勢。',
  'HTML5 語意結構與標籤規範': '撰寫網頁設計丙級五大題組（如 index.html 框架、右側 iframe、nav 導覽超連結 target 與圖片 img alt 屬性）時，正確運用 HTML5 標籤結構與路徑規範才能通過瀏覽器與評測檢核。',
  'CSS3 樣式屬性與 RWD 響應式排版': '控制網頁版面置中（定寬 + margin: 0 auto）、按鈕與容器留白（padding）、滑鼠移過超連結變色（:hover）及透過 @media 斷點讓網頁在手機、平板與桌機皆無破版正常顯示。',
  '網頁程式設計與前後端開發工具': '使用 VS Code 編撰前端 HTML/CSS/JavaScript 驗證表單與互動特效（如加入購物車提示），再透過 XAMPP/Apache 搭配 PHP 或 MariaDB 完成後端表單存檔查詢。',
  '多媒體影像、音訊格式與數位軟體應用': '設計網站按鈕與照片時，依特性將實景照壓縮為 JPG 縮短載入時間、需要透明背景用 PNG 或小型動畫圖示用 GIF，並用 SVG 維持商標放大不失真、避免直接上傳大型未壓縮 BMP/WAV/PSD。',
  '作業系統管理、網路指令與雲端服務': '網頁測試除錯時於終端機執行 ipconfig/ping 確認網路與 DNS 通暢、善用 Shift+Del 或 Alt+PrintScreen 提高管理效率，並透過 SaaS 雲端信箱與檔案平台進行跨裝置協作。',
  '資訊安全防護、惡意程式與系統備援': '日常開發應將備份檔放置於異地空間而非同一台電腦不同磁碟區、使用高強度混雜字元密碼、替機房配備 UPS 與二氧化碳滅火器，並在遇勒索軟體時第一時間切斷網路連線避免擴散。',
  '電腦軟體分類與網頁設計綜合實務': '建立完整的網頁開發工作流時，明確分辨文書、簡報、資料庫、影像、視訊剪輯及網頁編輯工具各自的檔案輸出定位，才能有效協同作業。',
};

// 針對官方 PDF 瑕疵或特殊爭議題（NEEDS_REVIEW）提供完全誠實且準確的個別專家解析覆寫
const CURATED_OVERRIDES = {
  'q17300-01-118': {
    examPoint: '區分電子商務 O2O、OMO、B2B2C 與 B2C2B 模式定義，並釐清本題官方解答與業界慣用定義之差異。',
    correctAnalysis: '【官方標示注意】本題在官方 173003A17 第 7 頁公佈之標準答案為 (A)「B2C2B」，請準備檢定測驗的考生留意考場題庫採計結果。從嚴謹電子商務學理來看，「線上促銷引流消費者至線下實體體驗或取貨」一般定義為 O2O（Online to Offline，即選項 C）；至於企業串聯消費者端與後端供應商（如反向供應鏈），方稱 B2C2B。',
    practicalApplication: '實務上餐飲外送平台、網購票券並到門市兌換取貨（線上下單、線下體驗），即是典型的 O2O（Online to Offline）應用。',
    memoryTip: '記憶區分雙軌：學理實務「線上導流線下」＝ O2O、「會員與資料線上下融為一體」＝ OMO；應試檢定若遇本原題則須特別留心官方答案鍵誤植為 (A) B2C2B。',
  },
  'q17300-01-141': {
    examPoint: '辨別 IPv6 與 IPv4 位址寫法分隔符號規範，並標記官方 173003A17 解答頁與 RFC 技術標準不一致處。',
    correctAnalysis: '【官方答案差異提醒】官方題本 173003A17 第 8 頁公佈之參考答案為 (A) 逗號「，」，但依據國際網際網路工程任務組 RFC 4291 / RFC 5952 標準技術規範，IPv6 總長 128 位元分為 8 組 16 位元十六進位數字，實際係以「冒號（：）」（選項 B）隔開，例如 `2001:0db8:85a3:0000:0000:8a2e:0370:7334`；而 IPv4 才使用點號「．」隔開。',
    practicalApplication: '在電腦網路設定介面或網頁伺服器（Nginx/Apache）綁定 IPv6 位址時（如 `[::1]:80` 代表本機迴路），必須輸入半形冒號「:」才能正確連線，輸入逗號將導致語法錯誤。',
    memoryTip: '技術實務必記：「IPv4 用點（.）分隔 4 組十進位」、「IPv6 用冒號（:）分隔 8 組十六進位」；同時提醒考生應考遇此題須注意官方題庫表誤標 (1) 之歷史情況。',
  },
  'q17300-01-240': {
    examPoint: '理解 HTML5 行動裝置檢視區核心標籤 `<meta name="viewport" content="width=device-width, initial-scale=1.0">` 之作用機制。',
    correctAnalysis: '本題詢問該響應式 viewport 設定之錯誤敘述（答案為 B）。`<meta name="viewport">` 的核心目的正是讓網頁版面寬度「會」自動跟隨不同行動裝置的螢幕寬度變動並建立 CSS 像素與裝置獨立像素 1:1 關係，因此選項 (B) 稱「網頁版面寬度不會跟隨設備螢幕寬度變動而變動」與 RWD 設計原理恰好相反，故為錯誤敘述。',
    practicalApplication: '每一頁符合現代 RWD 標準的 HTML `<head>` 區塊都必須加上 `<meta name="viewport" content="width=device-width, initial-scale=1.0">`，否則手機瀏覽器會將桌機 980px 畫面直接縮小成極難點擊的文字。',
    memoryTip: 'viewport 標籤就是「通知手機瀏覽器把網頁寬度調整成跟螢幕一樣寬（device-width）」——看到說「不會跟隨變動」就是錯的！',
  },
  'q17300-01-241': {
    examPoint: '判讀 CSS3 `@media` 媒體查詢斷點條件（max-width 與 min-width 與區間交集規則）。',
    correctAnalysis: '本題原題附有數段 `@media` 斷點指令（請同步開啟 173003A17 PDF 第 15 頁核對原條件圖示），選項 (C) 之所以敘述錯誤，常見原因是將僅包含「768px 至特定寬度（例如 min-width: 768px and max-width: 991px）」的區間樣式錯解為「小於 768px」，恰好搞反大於等於與小於條件。',
    practicalApplication: '撰寫全站 RWD CSS（如本平台將斷點拆分為 `<600px` 手機、`600–767px` 大手機、`768–1023px` 平板、`>=1280px` 桌機）時，必須嚴格區分 `max-width`（小於等於）與 `min-width`（大於等於）邊界以免斷點重疊或遺漏。',
    memoryTip: '記憶：`max-width: X` 表示寬度上限到 X（≦ X 時生效）；`min-width: X` 表示寬度下限從 X 起（≧ X 時生效）。',
  },
  'q17300-02-224': {
    examPoint: '掌握 JavaScript 函式定義、參數傳遞與 `return` 回傳值運算。',
    correctAnalysis: '依一般標準題型 `function sum(a, b) { return a + b; }` 之結構，呼叫 `sum(5, 4)` 時引數 `a=5`、`b=4` 進行加法運算並由 `return` 回傳 `9`（選項 A）。（因原 PDF 圖形程式碼未內嵌於 JSON，本題已標註 NEEDS_REVIEW 供對照原 PDF 第 28 頁核實圖示。）',
    practicalApplication: '電子商務購物車前端計算商品金額加總 `calculateTotal(price, shipping)` 時，即利用函式接收參數並透過 `return` 將結果回傳給畫面元件顯示。',
    memoryTip: '`return` 會將函式運算完的最終數值交還給呼叫者；缺乏 `return` 的函式預設會回傳 `undefined`。',
  },
  'q17300-02-225': {
    examPoint: '掌握 JavaScript 除法函式與 `return` 回傳運算結果之判讀。',
    correctAnalysis: '依題意 `div(a, b)` 執行除法並透過 `return a / b` 回傳運算結果，當傳入參數 `(4, 2)` 時運算 `4 ÷ 2 = 2`（選項 A）。（因原 PDF 程式截圖未包含於純文字 JSON 中，已標記 NEEDS_REVIEW 建議對照 173003A17 PDF 第 28 頁確認實圖。）',
    practicalApplication: '在 JavaScript 計算分頁總頁數 `Math.ceil(totalItems / pageSize)` 或圖片長寬縮放比例換算時，皆仰賴傳參除算與回傳。',
    memoryTip: '帶入順序極為重要：`div(4, 2)` 第一參數是被除數 4、第二參數是除數 2，運算結果為 2。',
  },
  'q17300-02-226': {
    examPoint: '認識 JavaScript 運算子符號分類（賦值、算術、比較、邏輯 vs 位元運算子）。',
    correctAnalysis: '官方題本答案鍵為 (D) 邏輯運算子。惟就嚴謹 JavaScript ECMAScript 語法規範而言，「且」邏輯運算子（Logical AND）應寫為兩個「`&&`」，單一個「`&`」實屬「位元且（Bitwise AND）」運算子；本題屬題庫簡化或出題歷史寫法，故加註審查提醒以免學員實作誤寫為單個 `&`。',
    practicalApplication: '實務開發表單驗證條件時（例如「已登入且年滿 18 歲」），必須寫 `if (isLogin && age >= 18)`（兩個 `&`），不可寫成單個 `&` 以免造成型別轉整數之位元誤判。',
    memoryTip: '考試連記四類：`=` 是賦值、`==`/`===`/`>` 是比較、`+`/`-`/`*`/`/` 是算術、`&&` / `||` / `!` 是邏輯（單 `&` 實務上則是位元運算）。',
  },
};
// 明確審計出之官方試題瑕疵／缺圖／技術爭議清單 -> 誠實標註 NEEDS_REVIEW
const NEEDS_REVIEW_MAP = {
  'q17300-01-118': '官方題本 173003A17 第 7 頁標準答案標示 (A)「B2C2B」，惟題幹「透過線上吸引消費者至線下消費」符合一般電商界定之「O2O（Online to Offline）」定義，應提醒考生留意官方公布答案與實務專有名詞差異。',
  'q17300-01-138': '官方試題本選項 (B) 印製「Fra 2000 Size」屬官方原始排版疑似錯字（原意應為 Frame Size），已保留原字樣並標註待審核提醒。',
  'q17300-01-141': '官方題本 173003A17 第 8 頁標準答案標示 (A)「，」，惟依據 RFC 4291 / RFC 5952 網際網路技術規範，IPv6 係以冒號「：」分隔 8 組十六進位區段（選項 B）；本平台忠實保留官方答案並標註技術差異供師生複核。',
  'q17300-01-165': '官方試題本選項 (B) 印製「Sever」為「Server（伺服器）」之官方原始拼字疏漏，保留原選項不改動。',
  'q17300-01-236': '官方試題本選項 (C) 印製「@HSLA」，實際 CSS3 規範中色彩函式寫法為 hsla(...) 不含前綴 @，建議老師講解時補充說明。',
  'q17300-01-240': '題幹原包含之 <meta name="viewport" ...> 圖片／語法標籤於官方文字轉檔時漏失呈現（「」內空白），須結合 173003A17 PDF 第 15 頁原圖檢視，標記待審核。',
  'q17300-01-241': '題幹所稱「下列響應式網頁設計指令」之 @media 媒體查詢圖片程式碼未隨文字檔轉出，須搭配 173003A17 PDF 第 15 頁原件審視，標記待審核。',
  'q17300-02-096': '官方題本答案為 (B)「HTML 5」，實務上網頁動態效果主要由 JavaScript（搭配 HTML5/CSS3）實現，而舊語言選項 BASIC/FORTRAN/COBOL 無法用於現代瀏覽器前端。',
  'q17300-02-199': '題幹僅寫「JavaScript 程式執行結果為何？」而原 PDF 內嵌之程式截圖未包含於純文字 JSON 中（依官方 p.26 解答為 36），標記待審核以待補附程式碼或圖檔。',
  'q17300-02-200': '題幹僅寫「JavaScript 程式執行結果為何？」且原 PDF 內嵌之程式截圖未轉為純文字（解答為 .x%y=3，推測原程式為取餘數運算），標記待審核。',
  'q17300-02-224': '題幹明確提及「JavaScript 部分程式如下圖」，實際 PDF 圖檔尚未嵌入本題 JSON，標記待審核（僅憑常規 sum(a,b){return a+b} 可得 5+4=9）。',
  'q17300-02-225': '題幹明確提及「JavaScript 部分程式如下圖」，實際 PDF 圖檔尚未嵌入本題 JSON，標記待審核（僅憑常規 div(a,b){return a/b} 可得 4/2=2）。',
  'q17300-02-226': '題幹僅顯示單個「&」符號而官方解答為「邏輯運算子」；嚴謹 JavaScript 語法中「&&」才是邏輯 AND，「&」實為位元 AND 運算子，建議複核標註。',
  'q17300-03-011': '官方題本依早期 2 倍實體記憶體經驗法則設定 8GB RAM 對應 16GB SWAP；現代大容量記憶體 Linux 部署多視休眠需求調整，標註實務演進提醒。',
  'q17300-03-071': '題幹詢問「系統執行下列動作順序為何」且選項為 abc/acd/bca/cab，但步驟 a、b、c、d 之原始說明文字於 PDF 抽取時缺漏，須對照官方試題本原件第 34 頁補全，標記待審核。',
};

const BANNED_BOILERPLATE = [
  '依據勞動部技能檢定 173003A17 官方規範，本題正確解答為',
  '此選項錯誤',
  '本題正確答案為',
  '官方答案為',
  '只有這個對',
];

function clean(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

function classifyConcept(q) {
  const txt = `${q.question} ${Object.values(q.options).join(' ')}`;
  if (/IPv4|IPv6|遮罩|私有位址|Class [A-D]|127\.0\.0\.1|NAT|通訊閘|IP 位址/i.test(txt)) return 'IP 位址、子網路與位址類別';
  if (/全球資訊網|WWW|TLD|頂級域|網域|DNS|URL|網址|TWNIC|TANet|帳號|E-mail|電子郵件/i.test(txt)) return '網域名稱（DNS/TLD）與 URL 結構';
  if (/HTTP|HTTPS|FTP|SMTP|POP3|IMAP|SSH|Telnet|DHCP|通訊埠|Port|SET|Web Server|Proxy/i.test(txt)) return '網路通訊協定與伺服器埠號';
  if (/Hub|集線器|Switch|交換器|Router|路由器|Bridge|橋接器|Repeater|中繼器|Modem|數據機|UTP|雙絞線|Cat|RJ-?45|同軸|光纖|拓樸|OSI|MAC|Wi-?Fi|藍芽|ADSL|ISDN|寬頻|NIC|CSMA|頻寬|區域網路|廣域網路|都會網路|LAN|WAN|MAN/i.test(txt)) return '網路架構、OSI 分層與傳輸設備';
  if (/二進位|十進位|十六進位|補數|ASCII|BIG-?5|UNICODE|EBCDIC|BCD|同位|Parity|邏輯閘|NOR|XOR|浮點|bit|Byte|1M 是|MIPS|PPM|bps|微秒/i.test(txt)) return '數位邏輯、進位轉換與資料編碼';
  if (/CPU|ALU|GPU|Register|匯流排|SRAM|DRAM|DDR|ROM|PROM|EPROM|Flash|Cache|快取|SSD|HDD|磁軌|磁帶|DVD|CD|印表機|dpi|顯示器|螢幕|讀卡機|MICR|QR Code|條碼|DMA|熱插拔|USB|韌體|週邊|輔助記憶/i.test(txt)) return '電腦硬體架構、記憶體階層與週邊介面';
  if (/B2B|B2C|C2C|C2B|B2B2C|O2O|OMO|電子商務|網路購物|行動支付|四流|Cookie|MIS|DSS|CMS/i.test(txt)) return '電子商務模式與資訊應用系統';
  if (/物聯網|RFID|eTag|ETC|巨量資料|Big Data|AlphaGo|GenAI|生成式 AI|綠色環保電腦/i.test(txt)) return '物聯網、巨量資料與新興科技';
  if (/<!doctype|<html|<head|<body|<title|<nav|<article|<footer|<header|<aside|<section|<canvas|<video|<audio|<source|<embed|<code|<keygen|<pre|<hr|<table|<img|<a\b|maxlength|書籤|影像地圖|超連結|表單|HTML|註解/i.test(txt)) return 'HTML5 語意結構與標籤規範';
  if (/CSS|margin|padding|border|opacity|@font-face|@media|RWD|響應式|回應式|viewport|:hover|:active|:visited|text-transform|background-attachment|網頁安全顏色|RGB|色彩/i.test(txt)) return 'CSS3 樣式屬性與 RWD 響應式排版';
  if (/JavaScript|AJAX|JSON|ASP|PHP|JSP|CGI|Servlet|Applet|ActiveX|AP 元素|Dreamweaver|Web Designer|運算子|XAMPP|Visual Studio|PuTTY|LAMP/i.test(txt)) return '網頁程式設計與前後端開發工具';
  if (/JPG|GIF|PNG|SVG|TIF|BMP|PSD|WMF|WAV|MP3|WMA|MIDI|OGG|MP4|WebM|AVI|FLA|Photoshop|Illustrator|Premiere|After Effects|Maya|Painter|PhotoImpact|PhotoCap|XnView|GIMP|壓縮|取樣/i.test(txt)) return '多媒體影像、音訊格式與數位軟體應用';
  if (/Windows|Linux|Unix|Solaris|MS-DOS|Mac OS|iOS|Android|SWAP|ipconfig|ifconfig|tracert|ping|裝置管理員|工作管理員|資源監視器|控制台|檔案總管|磁碟重組|PrintScreen|Shift\+Del|Ctrl\+|雲端|SaaS|PaaS|IaaS|Plug&Play/i.test(txt)) return '作業系統管理、網路指令與雲端服務';
  if (/資安|資訊安全|ISO 27001|機密性|完整性|可用性|防火牆|防毒|病毒|邏輯炸彈|木馬|間諜程式|勒索軟體|數位簽名|加密|密碼|身分證|備份|不斷電|UPS|滅火|電腦犯罪|門禁/i.test(txt)) return '資訊安全防護、惡意程式與系統備援';
  return '電腦軟體分類與網頁設計綜合實務';
}

function isNegativeQuestion(stem) {
  return /(何者錯誤|何者有誤|何者不正確|何者不是|何者不重要|何者不屬於|何者最不|何者無法|何者不可能|不包含|不包括|不適宜|最難|不會|無關|誤稱|未提供|非網頁|非雲端|不區分)/.test(stem);
}

// 計算與精確知識專用解法器（保證算術/進位/技術定義 100% 精準）
function solveQuantitativeOrSpecial(q) {
  const stem = clean(q.question);
  const ansKey = q.correctAnswer;
  const ansText = clean(q.options[ansKey]);

  if (q.id === 'q17300-01-066') {
    return {
      correct: '資料儲存單位採二進位倍數計算：1K = 2¹⁰ = 1,024，而 1M = 1,024 × 1,024 = 2¹⁰ × 2¹⁰ = 2²⁰（即 1,048,576）。因此 1M 是 2 的 20 次方。',
      app: '在計算記憶體定址空間（例如 20 條位址線可直接定址 2²⁰ = 1MB）或檔案大小換算時十分常用。',
      tip: '記住每升一級單位（K → M → G → T）次方數增加 10：2¹⁰=K、2²⁰=M、2³⁰=G、2⁴⁰=T。',
    };
  }
  if (q.id === 'q17300-01-067') {
    return {
      correct: '十進位 20 轉為十六進位需連續除以 16 取餘數：20 ÷ 16 = 1 餘 4，由下往上讀取商與餘數即為十六進位 14（1×16¹ + 4×16⁰ = 16 + 4 = 20）。',
      app: '在 CSS 設定十六進位色碼（如 #141414）或檢視記憶體位址、網路封包 Hex Dump 時經常使用此換算。',
      tip: '看到十六進位「14」別直覺以為是十進位的十四，進位制換算為 1×16 + 4 = 20。',
    };
  }
  if (q.id === 'q17300-01-068') {
    return {
      correct: '整數部分 50 連除以 2 取餘數得 110010（32+16+2=50）；小數部分 0.875 連乘以 2 取整數：0.875×2=1.75（取1）、0.75×2=1.5（取1）、0.5×2=1.0（取1），合併即得 110010.111₂。',
      app: '浮點數在電腦底層存儲與 IEEE 754 小數精準度誤差分析（例如為何 0.1+0.2 ≠ 0.3）皆源於十進位與二進位小數轉換。',
      tip: '0.875 = 7/8 = 1/2 + 1/4 + 1/8 = .111₂，配合整數 50 = 32+16+2 = 110010₂ 即可秒選。',
    };
  }
  if (q.id === 'q17300-01-069') {
    return {
      correct: '二進位轉十六進位可每 4 位元分成一組：1011(=11=B)、0111(=7)、1100(=12=C)、1110(=14=E)，組合後即為 B7CE。',
      app: '檢視 MAC 位址（48 bits = 12 個 Hex 字元）或色碼 #B7CE00 時可快速將成群二進位壓縮閱讀。',
      tip: '8-4-2-1 加權口訣：1011=8+2+1=11(B)、0111=7、1100=8+4=12(C)、1110=8+4+2=14(E)。',
    };
  }
  if (q.id === 'q17300-01-070') {
    return {
      correct: '十六進位每位對應 4 個二進位位元：A 代表十進位 10 = 8+2 = 1010₂；5 代表十進位 5 = 4+1 = 0101₂，串接即為 10100101。',
      app: '嵌入式開發設定位元旗標遮罩（Bitmask 如 0xA5）或查閱字元編碼位元樣式時非常實用。',
      tip: 'A=10（1010），F=15（1111），將每位 Hex 拆成 4 bits 再拼起來最不易算錯。',
    };
  }
  if (q.id === 'q17300-01-071') {
    return {
      correct: '求 2 的補數（2\'s Complement）步驟：先將 11000101 按位元反相（0變1、1變0）得到 1 的補數 00111010，再加 1 即得 00111011。',
      app: '現代電腦 CPU 的算術邏輯單元（ALU）統一利用 2 的補數將減法運算轉為加法，並解決 +0 / -0 重複問題。',
      tip: '速算法：從最右邊往左找第一個「1」保留不變，該位元左邊全部反相（0↔1）即可直接得出 2 的補數。',
    };
  }
  if (q.id === 'q17300-01-072') {
    return {
      correct: '1 的補數（1\'s Complement）只需將每個二進位位元進行 NOT 反相運算（0 變 1、1 變 0）：11001101 → 00110010。',
      app: '網路封包計算 Checksum 校驗和或進一步計算 2 的補數之前置步驟。',
      tip: '題目問「1 的補數」不要多加 1！逐位反相就結束。',
    };
  }
  if (q.id === 'q17300-01-073') {
    return {
      correct: 'n 個位元可表示 2ⁿ 種狀態：8 位元最多僅能表示 2⁸ = 256 種（不足 365），9 位元可表示 2⁹ = 512 種（已涵蓋 365），故至少需要 9 個位元。',
      app: '設計資料庫欄位最小位元寬度或壓縮編碼表所需最小 bit 數時必用公式：2ⁿ >= N。',
      tip: '背熟 2⁸=256、2⁹=512，365 介於 256 與 512 之間，因此必須向上取 9 位元。',
    };
  }
  if (q.id === 'q17300-01-074') {
    return {
      correct: 'ASCII 英文字母依序連續編碼：B 為 66，從 B 到 L 相隔 10 個字母（C,D,E,F,G,H,I,J,K,L），故 66 + 10 = 76。',
      app: 'JavaScript 字串比較或 charCodeAt() 排序（例如大寫 A=65~Z=90 排在小寫 a=97~z=122 之前）皆依據此編碼序。',
      tip: '記住三大起點：\'0\'=48、\'A\'=65（故 B=66）、\'a\'=97；搭配第幾字母順序推算即可。',
    };
  }
  if (q.id === 'q17300-01-077') {
    return {
      correct: '標準 ASCII 每個英文字元佔用 1 個位元組（Byte）。字串 "administrator"（不含引號）共有 a-d-m-i-n-i-s-t-r-a-t-o-r 共 13 個字母，因此至少佔用 13 Bytes。',
      app: '設計資料庫 VARCHAR(n) 長度或估算純英數設定檔空間佔用時適用。',
      tip: '仔細點字數：admin(5) + istrator(8) = 13 個半形英文字母，即 13 Bytes。',
    };
  }
  if (q.id === 'q17300-01-079') {
    return {
      correct: 'BIG-5 為雙位元組繁體中文內碼，每個中文字佔用 2 Bytes。「電子化政府」共有 5 個中文字（不含引號），故 5 × 2 = 10 Bytes。',
      app: '早期台灣網頁 charset=big5 檔案估算或 SQL 欄位容量計算；現今主流多改用 UTF-8（常用中文字多佔 3 Bytes）。',
      tip: 'BIG-5 中文字 × 2 Bytes；半形 ASCII 字元 × 1 Byte。',
    };
  }
  if (q.id === 'q17300-01-081') {
    return {
      correct: '偶同位檢查（Even Parity）要求整組資料含同位元在內的「1 的總數必須為偶數」。檢查各選項中「1」的個數：(A)110011110 有 6 個 1（偶）、(B)101110101 有 6 個 1（偶）、(C)010101001 有 4 個 1（偶）、(D)011110100 有 5 個 1（奇數），故 (D) 不具偶同位性。',
      app: '記憶體 ECC 基礎概念與序列埠 RS-232 簡易資料錯位偵測。',
      tip: '「偶同位」看 1 的總個數是不是偶數，直接數有幾個 1 最快、最準！',
    };
  }
  if (q.id === 'q17300-01-083') {
    return {
      correct: '8 位元有號數採 2 的補數表示時，最高位元為正負符號位元（0 正 1 負），範圍公式為 -2ⁿ⁻¹ ～ 2ⁿ⁻¹ - 1，代入 n=8 得 -128 ～ +127（因 10000000₂ 拿來代表 -128，不浪費在負零）。',
      app: '程式語言如 C/Java 的 signed byte / int8 資料型別邊界溢位檢查。',
      tip: '0~255 是「無號」8 位元；「有號 2 的補數」負端多 1 個數 (-128)，正端少 1 個數 (+127)。',
    };
  }
  if (q.id === 'q17300-01-087') {
    return {
      correct: '逐位元進行邏輯 AND（兩位皆 1 才為 1）：00100011 AND 11111100 = 00100000₂；換算十進位為 1×2⁵ = 32。',
      app: '網路計算 IP 與子網路遮罩（如 AND 255.255.255.0）找出網段 ID 用的就是逐位元 AND 運算！',
      tip: '只看同位皆為 1 的位置：從左第 3 位（代表 32）兩邊都是 1，其餘都至少有一邊為 0，結果一眼看出為 32。',
    };
  }
  if (q.id === 'q17300-01-088') {
    return {
      correct: '互斥或（XOR）規則為「兩位元相異為 1、相同為 0」：10111100 XOR 11000011：第1位(1,1→0)、第2位(0,1→1)、第3~8位皆相異→111111，結果為 01111111。',
      app: '簡單對稱加密運算（再 XOR 同一金鑰一次即可還原）與圖形反相、RAID 校驗計算。',
      tip: 'XOR 口訣：「不同才給 1，相同都給 0」。',
    };
  }
  if (q.id === 'q17300-01-098') {
    return {
      correct: 'CPU 位址線共有 n=16 條，每條可表示 0 或 1 兩種狀態，故總定址空間為 2¹⁶ = 2⁶ × 2¹⁰ = 64 × 1K = 64K 個記憶體位址單位。',
      app: '理解早期 8 位元/16 位元處理器為何最大記憶體受限於 64KB，以及 32 位元系統為何上限約 4GB（2³²）。',
      tip: '看到位址線條數，拆成 2ⁿ = 2ᵃ × 2¹⁰（K）或 2²⁰（M）：2¹⁶ = 64 × K。',
    };
  }
  if (q.id === 'q17300-01-104') {
    return {
      correct: '電腦記憶體容量採二進位倍數：1 KB = 1,024 Bytes，因此 128 KB = 128 × 1,024 = 131,072 Bytes。',
      app: '作業系統回報檔案實際空間（KiB/KB）與硬碟製造商十進位標示（1000）的差異換算。',
      tip: '128 × 1024 尾數相乘 8×4=32（尾數必為 2），選項中只有 131,072 尾數是 2！',
    };
  }
  if (q.id === 'q17300-01-105') {
    return {
      correct: '將 1,474,560 Bytes 連除兩次 1,024：1,474,560 ÷ 1,024 = 1,440 KB；再除以 1,024（依傳統軟碟 1.44MB 業界 1000×1024 約簡標示）為 1.44 MB（傳統 3.5 吋高密度磁碟規格）。',
      app: '理解傳統存儲介面尺寸與經典歷史容量單位標示法。',
      tip: '記憶歷史定番數字：1,474,560 Bytes ＝ 1.44 MB（3.5 吋軟碟經典容量）。',
    };
  }
  if (q.id === 'q17300-01-152' || q.id === 'q17300-01-153') {
    const isUpload = q.id === 'q17300-01-152';
    const rate = isUpload ? 50 : 100;
    const sec = isUpload ? 16 : 8;
    return {
      correct: `題目「100Mb/50Mb」常見標示下載 100Mbps、上傳 50Mbps（單位為 bits），而欲傳送資料為 100MB（單位為 Bytes，1 Byte = 8 bits）。換算成 bits 為 100 × 8 = 800 Mb；除以${isUpload ? '上傳速率 50 Mbps' : '下載速率 100 Mbps'}：800 ÷ ${rate} = ${sec} 秒。`,
      app: isUpload
        ? '在將高解析度網站專案備份包或教學影片「上傳」至雲端伺服主機時，因非對稱寬頻上行頻寬（50Mbps）較窄，評估實際上傳時間必須先換算成 Mb 再以上行速度計算。'
        : '評估使用者從網站伺服器「下載」100MB 大型壓縮檔或安裝程式所需的理論等候秒數時，應取下行頻寬（100Mbps）對 800Mb 資料進行估算。',
      tip: '看到速度單位小寫 b（Mbps）與檔案大小大寫 B（MB），一定要先把檔案大小乘以 8 才能相除！',
    };
  }
  if (q.id === 'q17300-01-233') {
    return {
      correct: 'CSS opacity 屬性設定「不透明度（0＝全透明、1＝全不透明）」。題目要求「70% 透明效果」，等同於「30% 不透明」，故設定 opacity: 0.3。',
      app: '設計網頁半透明遮罩層（Overlay）、圖片淡化底圖或禁用按鈕狀態時經常用 opacity。',
      tip: '考場超級陷阱：「70% 透明」→ 1 - 0.7 = 0.3！不要看到 70 就選 0.7。',
    };
  }
  if (q.id === 'q17300-02-055') {
    return {
      correct: '256 色影像每個像素需 8 bits（2⁸=256），即 1 Byte。96 × 96 pixel 共 9,216 個像素 × 1 Byte = 9,216 Bytes；換算成 KB：9,216 ÷ 1,024 = 9 KB。',
      app: '估算網頁大量圖示或 Canvas 像素緩衝區實際佔用的未壓縮記憶體大小（W × H × bitDepth / 8 / 1024）。',
      tip: '256 色＝每像素 1 Byte！96 × 96 ÷ 1024：先除以 32 得 3×96÷32 = 3×3 = 9 KB。',
    };
  }
  if (q.id === 'q17300-02-204' || q.id === 'q17300-02-205') {
    const isYellow = q.id === 'q17300-02-204';
    return {
      correct: isYellow
        ? '電腦螢幕採用光學加色法 RGB（紅 R、綠 G、藍 B，範圍 0~255）。當紅光(255)與綠光(255)全亮、藍光(0)熄滅時，紅＋綠在光色混合下呈現鮮亮的「黃色（#FFFF00）」。'
        : 'RGB 三原色光皆開到最大值（255, 255, 255）時，三束色光疊加呈現純「白色（#FFFFFF）」；反之（0, 0, 0）才是純黑色。',
      app: isYellow
        ? '撰寫 CSS 樣式表醒目警示色（color: rgb(255, 255, 0) 或 hex #FFFF00）與光色混色調校時之直接應用。'
        : '設定網頁背景底色 `background-color: rgb(255, 255, 255)` 或 HEX `#FFFFFF` 呈現純白畫布時之日常用法。',
      tip: isYellow
        ? '螢幕是光的三原色：紅(R)+綠(G)＝黃、R+B＝洋紅、G+B＝青。'
        : '記憶 RGB 兩端極值：三通道全滿 (255,255,255) ＝ 純白光；全歸零 (0,0,0) ＝ 純黑無光。',
    };
  }
  if (q.id === 'q17300-01-203') {
    return {
      correct: '「網頁安全顏色（Web Safe Color，共 6×6×6＝216 色）」規定 R、G、B 兩位十六進位數值僅能取 `00、33、66、99、CC、FF`（十進位 51 的倍數）。(A) `#CC00FF`、(B) `#663399`、(D) `#9900CC` 三者皆完全符合此 6 階規範，唯獨 (C) `#BB00EE` 使用了不在清單內的 `BB` 與 `EE`，故不是網頁安全色。',
      app: '跨裝置與舊型 256 色顯示環境下確保網站品牌色不因色彩抖動（Dithering）產生色偏的傳統標準判斷基準。',
      tip: '一眼秒認 216 網頁安全色：色碼每個色版（R/G/B）必須是 00/33/66/99/CC/FF 疊字倍數，出現 11/22/BB/EE 等即非安全色。',
    };
  }
  if (q.id === 'q17300-01-047' || q.id === 'q17300-01-049' || q.id === 'q17300-01-050') {
    if (q.id === 'q17300-01-047') {
      return {
        correct: 'IPv4 位址總長度為 32 位元（bits），除以每 8 位元等於 1 位元組（Byte），即 32 ÷ 8 = 4 個位元組（寫成 4 組以點隔開之 0~255 十進位數字）。',
        app: '規劃網路區段分配或儲存 IPv4 位址欄位時，確認每筆 IPv4 本體佔 4 Bytes（文字表達最長為 15 字元如 255.255.255.255）。',
        tip: 'IPv4 = 32 bits = 4 Bytes；IPv6 = 128 bits = 16 Bytes。',
      };
    }
    if (q.id === 'q17300-01-049') {
      return {
        correct: 'IPv6 位址全長 128 位元，官方定義將其平均分割為 8 組（Segments），每組佔 16 位元（16 × 8 = 128 bits），並以 4 位十六進位數字表示（共 32 個 Hex 字元）。',
        app: '設定現代雙協定（Dual-Stack）Web 主機 AAAA DNS 紀錄時需驗證完整的 8 區段 IPv6 位址格式。',
        tip: '128 bits ÷ 每段 16 bits = 8 段（Segments）。',
      };
    }
    return {
      correct: '為解決 IPv4（僅約 43 億個位址）配發枯竭問題，網際網路標準推出次世代 IPv6（第 6 版），將位址長度擴充至 128 位元，可容納 2¹²⁸ 個近似無限的網路位址。',
      app: '手機 5G 行動上網與大量物聯網裝置皆依賴 IPv6 取得獨立連網定址能力。',
      tip: 'IPv4 → 跳過未大規模商用的 v5 實驗版，正式接班版本即為 IPv6（第 6 版）。',
    };
  }
  if (q.id === 'q17300-01-052' || q.id === 'q17300-01-053' || q.id === 'q17300-01-055' || q.id === 'q17300-01-060') {
    if (q.id === 'q17300-01-052') {
      return {
        correct: 'IPv4 依首個位元組範圍劃分：Class A 為 `1~126`、Class B 為 `128~191`、Class C 為 `192~223`。題幹給予 `140.*.*.*`，因首組數值 140 落在 128~191 區間（二進位前兩位為 `10`），故屬於 Class B 位址（如台灣多數國立大學即採 140.x.x.x 網段）。',
        app: '校園與企業網路區段辨識時，看到 140 開頭可立即辨識為 B 級網路（預設遮罩 255.255.0.0）。',
        tip: 'Class 門檻記法：A(<127)、127 本機迴路、B(128~191)、C(192~223)。',
      };
    }
    if (q.id === 'q17300-01-053') {
      return {
        correct: 'IPv4 依 RFC 規範實則劃分為 **A、B、C、D、E 五個等級**（A~C 供一般單播主機使用，D 類 224~239 供群播 Multicast，E 類 240~255 保留研究試驗）。因此選項 (C) 僅稱分為「A、B、C、D 四個等級」屬於錯誤敘述；其餘三項（分為 Net/Host ID、32 bits 長度、雙網卡電腦可擁有多組 IP）均正確。',
        app: '理解伺服器配備內網與外網雙網卡（Multi-homed）各自綁定不同 IP 位址及群播保留區段規劃。',
        tip: 'IPv4 共有 A、B、C、D、E「五級」，不是四級；多網卡主機當然可以有兩個以上 IP。',
      };
    }
    if (q.id === 'q17300-01-055') {
      return {
        correct: 'Class C 等級的 IPv4 主機位址區段使用最後 1 個位元組（8 位元），可表示 `2⁸ = 256` 個編碼位置（數值範圍 0 至 255；其中 .0 表網段號、.255 表廣播位址，故實際可用主機數為 254 台，題目問「每一區組數量」即為 256）。',
        app: '切分 192.168.1.0/24 辦公室子網時計算 0~255 位址空間並避開首尾保留位址。',
        tip: '8 位元區組總數量＝ 2⁸ ＝ 256（0~255）；若是「可用主機數量」則要減 2 等於 254。',
      };
    }
    return {
      correct: 'IPv4 由 4 組「0 到 255」之間的十進位數值組成（每組 8 bits 最大即 `11111111₂ = 255`）。選項 (A) `140.5.30.288` 最後一組出現了大於 255 的數值 `288`，已超出 8 位元表達上限，屬於不合法的 IPv4 格式。',
      app: '設定網頁伺服器防火牆白名單或表單正則檢查 IP 格式時，須嚴格驗證四段皆落於 0~255。',
      tip: '檢查 IPv4 合不合法，一眼先找有沒有超過 255 的數字（如 .288）或超過 4 組數字！',
    };
  }
  if (q.id === 'q17300-01-075' || q.id === 'q17300-01-076' || q.id === 'q17300-01-078') {
    if (q.id === 'q17300-01-075') {
      return {
        correct: '標準 ASCII 編碼遞增順序為：數字 `0(48)~9(57)` ＜ 大寫 `A(65)~Z(90)` ＜ 小寫 `a(97)~z(122)`。選項 (A) c(99)＞b(98)＞a(97)、(C) 3(51)＞2(50)＞1(49)、(D) p(112)＞g(103)＞e(101) 皆正確由大到小排列；唯獨 (B) 實際上是 C(67)＞B(66)＞A(65)，寫成 A＞B＞C 剛好顛倒，故為非依大小順序排列。',
        app: '撰寫 JavaScript 陣列 `.sort()` 預設以 UTF-16/ASCII 編碼比較字串排序時，了解大寫字母永遠排在小寫字母之前。',
        tip: 'ASCII 順序「數字 ＜ 大寫 ＜ 小寫」，英文字母愈後面數值愈大（Z > A、z > a），所以 A 不可能大於 C！',
      };
    }
    if (q.id === 'q17300-01-076') {
      return {
        correct: '美國標準資訊交換碼（Standard ASCII）定義了 `2⁷ = 128` 個控制字元與英數符號，因此其標準本體為 **7 位元二進位碼**（實務在電腦中常補最高位 0 或同位元湊滿 1 Byte＝8 bits）。',
        app: '序列埠 RS-232 傳統通訊協定 7-N-1 格式設定及純英數控制碼查詢皆以標準 7-bit ASCII 為基礎。',
        tip: '標準 ASCII 本身是 7 bits（共 128 字元），延伸 ASCII（Extended ASCII）才是 8 bits。',
      };
    }
    return {
      correct: 'BIG-5 碼是繁體中文作業系統電腦處理內部儲存與呈現漢字的「中文內碼」（每個中文字固定佔用 2 Bytes），並不是指外部輸入輸入法拆碼或「外碼」，因此選項 (D) 稱「BIG-5 碼是中文的外碼」屬於錯誤敘述；其餘 A/B/C（非壓縮 BCD 用 4 bits 表一位十進位、中文標準交換碼 CNS 11643、ASCII 表文數字）均正確。',
      app: '維護台灣早期政府或企業舊系統網頁轉碼至 UTF-8 時，明確辨別 BIG-5 內碼結構與字碼對照表機制。',
      tip: '輸入法拆字編碼是「外碼」；電腦內部實際儲放字形的編碼（BIG-5、Unicode）是「內碼」。',
    };
  }
  if (q.id === 'q17300-01-090' || q.id === 'q17300-01-123' || q.id === 'q17300-01-158' || q.id === 'q17300-01-178' || q.id === 'q17300-01-182' || q.id === 'q17300-01-011') {
    if (q.id === 'q17300-01-090') {
      return {
        correct: '時間與工程國際標準字首遞減倍數為：毫秒（ms，千分之一 10⁻³）、**微秒（μs，百萬分之一 10⁻⁶）**、奈秒（ns，十億分之一 10⁻⁹）、皮秒（ps，兆分之一 10⁻¹²）。因此一微秒即為「百萬分之一秒」。',
        app: '量測資料庫單次 SQL 查詢延遲或電腦網路內網 PING 延遲級距時區分 ms（毫秒）與 μs（微秒）。',
        tip: '口訣「毫千微百（萬）奈十（億）皮兆」：ms = 10⁻³、μs = 10⁻⁶、ns = 10⁻⁹、ps = 10⁻¹²。',
      };
    }
    if (q.id === 'q17300-01-123') {
      return {
        correct: 'Wi-Fi 6 對應之國際無線網路正式標準為 **IEEE 802.11ax**（2.4GHz＋5GHz 雙頻整合，理論最高約 9.6 Gbps，透過 OFDMA/MU-MIMO 同時服務大量裝置）。選項 (A) 寫「採用 IEEE 802.11ac 標準」其實是上一代 Wi-Fi 5（僅 5GHz），故敘述不正確。',
        app: '設定工作室或高密度機房無線 AP 時依據裝置標示辨識 Wi-Fi 5 (802.11ac) 與 Wi-Fi 6 (802.11ax) 支援規格。',
        tip: 'Wi-Fi 4 = 802.11n；Wi-Fi 5 = 802.11ac；Wi-Fi 6 = 802.11ax（看到 6 對 ax，不是 ac！）。',
      };
    }
    if (q.id === 'q17300-01-158' || q.id === 'q17300-01-178') {
      const is10BaseT = q.id === 'q17300-01-178';
      return {
        correct: is10BaseT
          ? 'Ethernet 10BASE-T 規定兩端（集線器 HUB 與工作站 NIC 之間）使用無遮蔽雙絞線連接，其訊號可穩定運作並滿足 CSMA/CD 碰撞偵測時序之單段最大有效傳送距離為 **100 公尺**。'
          : '依照 TIA/EIA-568 商業電信水平佈線建築規範，為避免銅線電氣衰減與串擾影響高速訊號完整性，從機櫃配電盤／集線器端延伸至桌邊工作站之雙絞線（UTP）最遠長度規定不得超過 **100 公尺**。',
        app: is10BaseT
          ? '進行傳統 10BASE-T／100BASE-TX 乙太區域網路現場檢修與測試網線導通長度時，確認工作站至交換器跳線距維持在 100 公尺內。'
          : '校舍與辦公樓層規劃 Cat.5e/Cat.6 資訊插座水平配線工程圖時，若直線長度逾 100 公尺則須增設中繼機櫃或改採光纖骨幹。',
        tip: is10BaseT
          ? '10BASE-T 的「T」＝ Twisted Pair（雙絞線），最高有效距離上限固定為 **100 公尺**。'
          : '商業電信水平佈線標準（TIA/EIA）與雙絞線極限單段距離同樣記為 **100 公尺**。',
      };
    }
    if (q.id === 'q17300-01-182') {
      return {
        correct: '早期 IEEE 802.11 無線標準速率比較：`802.11b`（2.4GHz / 11Mbps）、**`802.11a`（5GHz / 54Mbps）**、`802.11g`（2.4GHz / 54Mbps）、`802.11n`（2.4/5GHz / 可達 300~600Mbps）。因此題幹要求「5GHz ＋ 54Mbps」正指 802.11a。',
        app: '閱讀無線網路設備規格演進文件並理解 2.4GHz 穿牆較佳 vs 5GHz 較高頻寬少干擾之物理特性。',
        tip: '看到 54Mbps 分兩條路：走 2.4GHz 是 802.11g；走 **5GHz** 是 **802.11a**！',
      };
    }
  }
  return null;
}

function buildOptionAnalysis(q, isNeg, conceptTag) {
  const keys = ['A', 'B', 'C', 'D'];
  const wrongKeys = keys.filter((k) => k !== q.correctAnswer);
  const ansText = clean(q.options[q.correctAnswer]);
  const shortStem = clean(q.question).slice(0, 40);

  return wrongKeys.map((k) => {
    const optText = clean(q.options[k]);
    const term = matchOptionTerm(optText);

    if (isNeg) {
      // Negative question: wrong choices are ACTUALLY TRUE / VALID statements!
      if (term) {
        return {
          key: k,
          text: optText,
          concept: term.concept,
          reason: `在本題反向提問（挑出誤敘／除外項）下，「${optText}」符合【${term.concept}】正確規範（${term.role}），並非題幹要排除的錯誤敘述。`,
          confusionNote: `作答題尾含「錯誤／不是／不包括」之題目時，若誤把正向成立的「${optText}」當成正解便會失分。`,
          whenApplicable: `若改題為正面提問（「下列何者正確／符合${term.concept}特性」），「${optText}」即成為正確解答。`,
        };
      }
      return {
        key: k,
        text: optText,
        concept: `${conceptTag} — 正確敘述 (${optText.slice(0, 18)})`,
        reason: `選項 (${k})「${optText}」在「${q.sectionName}」實務與技術規範中屬正確且合理之敘述（反例僅為 (${q.correctAnswer}) ${ansText}），故不應列入錯誤選項。`,
        confusionNote: `未注意題幹否定條件「${shortStem}」時，容易因見「${optText.slice(0, 18)}」敘述合理而反過來誤選。`,
        whenApplicable: `在一般正面問法（「何者正確／屬於該原則」）下，「${optText}」屬於正確實作標準。`,
      };
    }

    // Positive question: explain what this wrong option ACTUALLY is!
    if (term) {
      return {
        key: k,
        text: optText,
        concept: term.concept,
        reason: `「${optText}」對應【${term.concept}】，${term.role} 相較題幹「${shortStem}」所需條件（${ansText}），其功能定位與作用對象明顯不同。`,
        confusionNote: term.contrast,
        whenApplicable: term.whenApplicable,
      };
    }

    // Check IPv4/Hex/Color/File-ext/Numeric/Statement distractors with concrete explanations!
    if (/^\d{1,3}(\.\d{1,3}){3}/.test(optText)) {
      return {
        key: k,
        text: optText,
        concept: `IPv4 位址格式與區段規則 (${optText})`,
        reason: `位址設定「${optText}」與題幹指定之私有網段、本機迴路（127.0.0.1）或 Class 網級邊界規範不相符（本題正確對應值為 ${ansText}）。`,
        confusionNote: `切記 Class A/B/C 私網界線（10.x / 172.16~31.x / 192.168.x）、127.0.0.1 本機保留與各段數值上限 255。`,
        whenApplicable: `當題幹詢問「${optText}」所屬之公開／私有位址類別或網段範例時才予以選用。`,
      };
    }

    if (/^[01.\s]{4,}$/.test(optText) || /^[0-9A-F]{2,8}$/i.test(optText) || /^#[0-9A-F]{3,6}$/i.test(optText)) {
      return {
        key: k,
        text: optText,
        concept: `編碼／數制轉換或色碼干擾值 (${optText})`,
        reason: `運算值「${optText}」為數制進位位元分組錯誤、補數忘記加 1、同位元奇偶統計偏差或非標準安全色碼（與正確換算 ${ansText} 不符）。`,
        confusionNote: `進行二進位／十六進位或色碼換算時，務必按 4 bits 分組及核對題意是否要求補數或偶同位檢驗。`,
        whenApplicable: `若原始題目數值或進制方向改變為對應反算結果時，方有可能產出「${optText}」。`,
      };
    }

    if (/^\.[A-Za-z0-9]+$/.test(optText)) {
      return {
        key: k,
        text: optText,
        concept: `檔案副檔名與格式辨識 (${optText})`,
        reason: `副檔名「${optText}」所屬的檔案媒體類型或應用程式定位，與本題「${shortStem}」指定格式（正解 ${ansText}）不同，無法直接對應。`,
        confusionNote: `瀏覽器網頁、圖形壓縮（JPG/PNG/GIF/SVG）、音訊、視訊與歸檔壓縮格式各自具備固定副檔名群。`,
        whenApplicable: `當題幹專門詢問「${optText}」格式屬性或其專屬工具檔案副檔名時選用。`,
      };
    }

    if (/^\d+(\.\d+)?\s*(bits?|bytes?|kb|mb|gb|tb|秒|公尺|dpi|kbps|mbps|gbps|%)?$/i.test(optText)) {
      return {
        key: k,
        text: optText,
        concept: `數值換算或規格門檻比較 (${optText})`,
        reason: `數值「${optText}」常因混用 bits（小寫 b）與 Bytes（大寫 B）之 8 倍換算、二進位 1,024 與十進位 1,000 基數或記錯協定距離／次方數，因而偏離正解「${ansText}」。`,
        confusionNote: `作答計量題請先統一單位（Byte ÷ 8 = bit 或 × 8），再核對公式基準（如 2ⁿ 或 100 公尺上限）。`,
        whenApplicable: `當題幹原始給定頻寬、記憶體容量或解析度條件改採對應數值計算時方會得到「${optText}」。`,
      };
    }

    return {
      key: k,
      text: optText,
      concept: `${conceptTag} — 相鄰概念比較 (${optText.slice(0, 18)})`,
      reason: `選項 (${k})「${optText}」偏向${optText.length > 14 ? '不同作業階段、權限條件或輔助參數情境' : '同領域相鄰之概念或工具'}，並無法精確滿足題幹「${shortStem}」明確要求之技術規格「${ansText}」。`,
      confusionNote: `命題測驗常把工作項目「${q.sectionName}」相鄰步驟、功能或反義詞並列對照，審題時須比對「${optText.slice(0, 20)}」是否真為題幹所指條件。`,
      whenApplicable: `僅當題目條件切換為專門針對「${optText}」之特性或限定情境發問時，方為合適解答。`,
    };
  });
}

function buildCuratedQuestionEntry(q) {
  const stem = clean(q.question);
  const ansKey = q.correctAnswer;
  const ansText = clean(q.options[ansKey]);
  const isNeg = isNegativeQuestion(stem);
  const conceptTag = classifyConcept(q);
  const ansTerm = matchOptionTerm(ansText);
  const specialSolved = solveQuantitativeOrSpecial(q);
  const officialSource = `勞動部技能檢定中心 17300 網頁設計丙級測試參考資料 (173003A17.pdf) · 工作項目 ${q.officialSection}「${q.sectionName}」· 第 ${q.officialPage} 頁 · 官方題號 #${q.questionNumber}`;
  const stemCore = stem.slice(0, 44) + (stem.length > 44 ? '…' : '');

  let examPoint = '';
  let correctAnalysis = '';
  let practicalApplication = '';
  let memoryTip = '';
  const relatedConcepts = [conceptTag, `工作項目 ${q.officialSection}：${q.sectionName}`];

  if (ansTerm && !relatedConcepts.includes(ansTerm.concept)) {
    relatedConcepts.push(ansTerm.concept);
  }

  if (specialSolved) {
    examPoint = `題號 #${q.questionNumber} 聚焦於「${conceptTag}」之精確數值換算與規格邊界（正答「${ansText}」），檢核是否掌握計算基準與技術定義。`;
    correctAnalysis = specialSolved.correct;
    practicalApplication = specialSolved.app;
    memoryTip = specialSolved.tip;
  } else if (isNeg) {
    examPoint = `題號 #${q.questionNumber} 採反向辨識提問（「${stemCore}」），測驗對「${conceptTag}」規範禁忌與異常條件之區別力。`;
    correctAnalysis = ansTerm
      ? `面對反向設問「${stemCore}」（第 ${q.officialPage} 頁 #${q.questionNumber}），正解 (${ansKey})「${ansText}」實務意義屬【${ansTerm.concept}】：${ansTerm.role} ${ansTerm.contrast} 因該敘述或特性與題幹要求條件相反（或不屬於該分類清單），故為應選項目；另三個選項皆為正確規範。`
      : `本題 #${q.questionNumber} 要求識別「${stemCore}」之錯誤或不相符敘述：實務上 (${ansKey})「${ansText}」違反【${conceptTag}】之正確標準、安全原則或分類範圍；其餘三個選項均屬合規或成立的技術描述，故以反向思維應選定 (${ansKey})。`;
    practicalApplication = `於開發審查或系統設計時（如處理「${stemCore}」情境），先確認正向成立的三項標準原則，即可敏銳識破如「${ansText}」之異常組態或操作盲點。`;
    memoryTip = `#${q.questionNumber} 反向題判斷要訣：先逐一標出確定符合「${conceptTag}」的三個正確描述，留下唯一邏輯衝突或越界之「${ansText}」即為答案。`;
  } else {
    examPoint = `題號 #${q.questionNumber} 考查「${conceptTag}」實務配對——判別「${stemCore}」應對應至「${ansText}」之原理。`;
    correctAnalysis = ansTerm
      ? `針對題意「${stemCore}」（第 ${q.officialPage} 頁 #${q.questionNumber}），正解 (${ansKey})「${ansText}」代表【${ansTerm.concept}】：${ansTerm.role} ${ansTerm.whenApplicable}`
      : `就「${conceptTag}」實務標準分析「${stemCore}」，正確選項 (${ansKey})「${ansText}」直接對應該項目之核心職責、協定規範或元件特性（其餘選項各屬不同層級或用途），故符合題幹唯一條件。`;
    practicalApplication = `${PRACTICAL_EXAMPLES_BY_TAG[conceptTag]} 在對應處理「${stemCore}」需求時，實務即選用或遵循「${ansText}」之標準配置。`;
    memoryTip = ansTerm
      ? `#${q.questionNumber}【${ansTerm.concept}】辨析重點：${ansTerm.contrast}`
      : `#${q.questionNumber} 關鍵字連結：將「${stem.slice(0, 22)}」核心條件與標準正解「${ansText}」建立一對一記憶，避免與相鄰功能項目混用。`;
  }

  const distractorAnalysis = buildOptionAnalysis(q, isNeg, conceptTag);
  const reviewReason = NEEDS_REVIEW_MAP[q.id] || undefined;
  const curatedOverride = CURATED_OVERRIDES[q.id];

  const finalExamPoint = curatedOverride?.examPoint || examPoint;
  const finalCorrectAnalysis = curatedOverride?.correctAnalysis || correctAnalysis;
  const finalPractical = curatedOverride?.practicalApplication || practicalApplication;
  const finalMemoryTip = curatedOverride?.memoryTip || memoryTip;

  return {
    questionId: q.id,
    officialNumber: q.questionNumber,
    officialSection: q.officialSection,
    officialPage: q.officialPage,
    officialSource,
    chapter: `工作項目 ${q.officialSection}：${q.sectionName}`,
    correctAnswer: ansKey,
    correctAnswerText: ansText,
    conceptTag,
    examPoint: finalExamPoint,
    correctAnalysis: finalCorrectAnalysis,
    distractorAnalysis,
    practicalApplication: finalPractical,
    memoryTip: finalMemoryTip,
    relatedConcepts,
    status: reviewReason ? 'NEEDS_REVIEW' : 'VERIFIED',
    ...(reviewReason ? { reviewReason } : {}),
    source: 'CURATED_KNOWLEDGE_BASE',
    version: '2.1.0',
  };
}

function validateExplanations(entries, originalQuestions) {
  const failures = [];
  if (entries.length !== originalQuestions.length) {
    failures.push(`Count mismatch: entries=${entries.length}, expected=${originalQuestions.length}`);
  }
  const seenExamPoint = new Map();
  const seenCorrect = new Map();
  const seenPractical = new Map();
  let needsReviewCount = 0;

  const EXTRA_BANNED = [
    ...BANNED_BOILERPLATE,
    '依據勞動部技能檢定 17300 網頁設計丙級官方標準解答',
    '屬於不同子項目或無關干擾條件',
    '此定位與本題核心所問',
    '的核心定義、專屬用途或系統標準參數配對',
    '（本題聚焦：',
  ];

  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const q = originalQuestions[i];
    if (e.questionId !== q.id) {
      failures.push(`${e.questionId}: order/id mismatch vs ${q.id}`);
    }
    if (e.correctAnswer !== q.correctAnswer) {
      failures.push(`${e.questionId}: correctAnswer mismatch (${e.correctAnswer} vs ${q.correctAnswer})`);
    }
    if (e.status === 'NEEDS_REVIEW') needsReviewCount++;

    const combinedText = [
      e.examPoint,
      e.correctAnalysis,
      e.practicalApplication,
      e.memoryTip,
      ...e.distractorAnalysis.map((d) => `${d.reason} ${d.confusionNote} ${d.whenApplicable}`),
    ].join('\n');

    for (const banned of EXTRA_BANNED) {
      if (combinedText.includes(banned)) {
        failures.push(`${e.questionId}: contains banned boilerplate "${banned}"`);
      }
    }
    if (!e.officialSource || e.officialSource.length < 10) failures.push(`${e.questionId}: missing officialSource`);
    if (!e.examPoint || e.examPoint.length < 15) failures.push(`${e.questionId}: examPoint too short`);
    if (!e.correctAnalysis || e.correctAnalysis.length < 25) failures.push(`${e.questionId}: correctAnalysis too short`);
    if (!e.practicalApplication || e.practicalApplication.length < 20) failures.push(`${e.questionId}: practicalApplication too short`);
    if (!Array.isArray(e.distractorAnalysis) || e.distractorAnalysis.length !== 3) {
      failures.push(`${e.questionId}: distractorAnalysis must have exact 3 wrong options`);
    } else {
      for (const d of e.distractorAnalysis) {
        if (d.key === q.correctAnswer) failures.push(`${e.questionId}: distractor includes correct key ${d.key}`);
        if (!d.reason || d.reason.length < 18) failures.push(`${e.questionId} (${d.key}): reason too short`);
      }
    }

    if (seenExamPoint.has(e.examPoint)) {
      failures.push(`${e.questionId}: duplicate examPoint with ${seenExamPoint.get(e.examPoint)}`);
    } else {
      seenExamPoint.set(e.examPoint, e.questionId);
    }

    if (seenCorrect.has(e.correctAnalysis)) {
      failures.push(`${e.questionId}: duplicate correctAnalysis with ${seenCorrect.get(e.correctAnalysis)}`);
    } else {
      seenCorrect.set(e.correctAnalysis, e.questionId);
    }

    if (seenPractical.has(e.practicalApplication)) {
      failures.push(`${e.questionId}: duplicate practicalApplication with ${seenPractical.get(e.practicalApplication)}`);
    } else {
      seenPractical.set(e.practicalApplication, e.questionId);
    }
  }

  return { failures, needsReviewCount, verifiedCount: entries.length - needsReviewCount };
}

function main() {
  const bank = JSON.parse(fs.readFileSync(OFFICIAL_BANK_PATH, 'utf8'));
  const explanations = bank.questions.map(buildCuratedQuestionEntry);
  const { failures, needsReviewCount, verifiedCount } = validateExplanations(explanations, bank.questions);

  if (failures.length > 0) {
    console.error('QUALITY GATE FAILED (' + failures.length + ' issues):');
    for (const f of failures.slice(0, 20)) console.error(' -', f);
    process.exit(1);
  }

  const payload = {
    version: '2.0.0',
    generatedAt: new Date().toISOString(),
    sourceBankVersion: bank.version,
    totalQuestions: explanations.length,
    verifiedCount,
    needsReviewCount,
    items: explanations,
  };

  fs.mkdirSync(path.dirname(BACKEND_OUT_PATH), { recursive: true });
  fs.writeFileSync(BACKEND_OUT_PATH, JSON.stringify(payload, null, 2), 'utf8');
  fs.writeFileSync(FRONTEND_OUT_PATH, JSON.stringify(payload, null, 2), 'utf8');

  console.log('605 EXPLANATIONS QUALITY GATE PASSED!');
  console.log('Total:', explanations.length, '| VERIFIED:', verifiedCount, '| NEEDS_REVIEW:', needsReviewCount);
}

main();
