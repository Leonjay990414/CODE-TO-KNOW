/**
 * 網頁設計丙級 (173003) 核心資訊科技名詞與干擾項知識百科
 * 用於支撐 605 題深度教學解析與 2,420 個選項之精確語意對比，嚴禁「此選項錯誤」等空泛說明。
 */

import { TERM_KB_EXTENDED } from './kb_terms_extended.mjs';

export const TERM_KB = [
  ...TERM_KB_EXTENDED,
  // === 網路協定與通訊埠 ===
  {
    match: /^(http|超文字傳輸協定)$/i,
    concept: 'HTTP（超文字傳輸協定）',
    role: '全球資訊網（WWW）用來向網頁伺服器請求並傳送 HTML 文件與多媒體資源的應用層明文協定，預設使用 TCP Port 80。',
    contrast: '相較於 HTTPS（Port 443）不具備 TLS/SSL 加密；亦不同於專門傳檔的 FTP（Port 20/21）。',
    whenApplicable: '題目詢問一般未加密網頁瀏覽協定或通訊埠 80 時選用。',
  },
  {
    match: /^(https|安全超文字傳輸協定)$/i,
    concept: 'HTTPS（安全超文字傳輸協定）',
    role: '在 HTTP 下結合 SSL/TLS 加密傳輸與身分驗證機制的協定，預設通訊埠為 TCP Port 443，能防止竊聽與中間人竄改。',
    contrast: '常與 Port 80 的 HTTP（無加密）或專為電子商務信用卡設計的 SET 協定混淆。',
    whenApplicable: '題目詢問加密網頁傳輸、Port 443 或網銀/會員登入安全性時選用。',
  },
  {
    match: /^(ftp|ftp server|檔案傳輸伺服器)$/i,
    concept: 'FTP（檔案傳輸協定／伺服器）',
    role: '專門用於本機與遠端伺服器間雙向檔案上傳（put）與下載（get）的應用層協定，預設指令埠為 Port 21（資料埠為 20），匿名登入帳號為 anonymous。',
    contrast: '雖可用於網站維護傳檔，但本身不是網頁伺服引擎（Web Server），也不負責網域翻譯（DNS）。',
    whenApplicable: '題目詢問遠端檔案傳輸協定、Port 21、anonymous 帳號或 put/pwd/get 指令時選用。',
  },
  {
    match: /^(smtp)$/i,
    concept: 'SMTP（簡單郵件傳輸協定）',
    role: '負責「外寄」及伺服器間轉送電子郵件的協定，預設通訊埠為 TCP Port 25。',
    contrast: '初學者最常把 SMTP（寄信，Port 25）與 POP3/IMAP（收信，Port 110/143）搞反。',
    whenApplicable: '題目詢問「寄信／外寄郵件伺服器」或通訊埠 25 時選用。',
  },
  {
    match: /^(pop|pop3)$/i,
    concept: 'POP3（郵局協定第 3 版）',
    role: '負責用戶端從郵件伺服器「內收／下載」電子郵件的協定，預設 Port 110，下載後預設可能從伺服器刪除或僅留本機複本。',
    contrast: 'POP3 管收信，SMTP 才管寄信；若需多裝置雲端同步信件夾狀態則常見 IMAP（Port 143）。',
    whenApplicable: '題目詢問「內收／收信伺服器」或通訊埠 110 時選用。',
  },
  {
    match: /^(imap)$/i,
    concept: 'IMAP（網際網路訊息存取協定）',
    role: '允許電子郵件用戶端在遠端伺服器上直接同步管理信匣與讀取信件的收信協定。',
    contrast: '屬於收信端協定，並不負責對外發送郵件（外寄由 SMTP 負責）。',
    whenApplicable: '題目詢問保留伺服器信件目錄結構之收信協定時選用。',
  },
  {
    match: /^(dns|dns server|網域名稱伺服器)$/i,
    concept: 'DNS（網域名稱系統／伺服器）',
    role: '負責將人類易記的主機名稱（例如 www.wda.gov.tw）解析翻譯為電腦連線所需的 IP 位址，預設埠號為 53。',
    contrast: 'DNS 管「網名轉 IP」，而 DHCP 才管「自動分配 IP 位址」；兩者功能完全不同。',
    whenApplicable: '題目詢問主機名稱翻譯 IP 位址、網域名稱查詢或 Port 53 時選用。',
  },
  {
    match: /^(dhcp|dhcp server)$/i,
    concept: 'DHCP（動態主機配置協定）',
    role: '自動為區域網路內連網設備配發 IP 位址、子網路遮罩、預設閘道與 DNS 位址，免除手動輸入衝突。',
    contrast: '負責配發 IP 與網路組態，與翻譯網名的 DNS 及轉送網頁的 Proxy Server 不同。',
    whenApplicable: '題目詢問「自動配置 IP 位址」之協定或伺服器時選用。',
  },
  {
    match: /^(ssh|port 22|22)$/i,
    concept: 'SSH（安全外殼協定／Port 22）',
    role: '以加密通道進行遠端主機登入與指令管理的安全協定（對應工具如 PuTTY / PieTTY），預設通訊埠 22。',
    contrast: '可取代明文傳輸、容易被嗅探密碼的 Telnet（Port 23）。',
    whenApplicable: '題目詢問安全遠端登入協定或 Port 22 時選用。',
  },
  {
    match: /^(telnet)$/i,
    concept: 'Telnet（遠端登入協定）',
    role: '早期網路提供文字介面的遠端終端機連線協定，預設通訊埠為 Port 23；因採明文傳輸，現今實務多被 SSH 取代。',
    contrast: '用於遠端指令操控，而非網頁檔案傳送（FTP）或電子商務交易通道。',
    whenApplicable: '題目詢問傳統遠端登入服務或 Port 23 時選用。',
  },
  {
    match: /^(proxy|proxy server|代理伺服器)$/i,
    concept: 'Proxy Server（代理伺服器）',
    role: '代表內部用戶端向外部網路請求網頁並具「網頁快取（Cache）與過濾控管」功能的伺服器，可減輕對外頻寬負載。',
    contrast: '常與負責網域解析的 DNS 或單純封包轉送 NAT 混淆。',
    whenApplicable: '題目詢問「暫存／備份使用者曾拜訪之網頁」或代理存取控管時選用。',
  },
  {
    match: /^(nat)$/i,
    concept: 'NAT（網路位址轉譯）',
    role: '將區網內多台裝置使用的虛擬／私有 IP（如 192.168.x.x）轉譯對應至對外的合法實體 IP 以連上網際網路。',
    contrast: 'NAT 專責私有與公有 IP 轉換，並不提供網頁快取或網名翻譯。',
    whenApplicable: '題目詢問區網共用單一實體 IP 上網之機制時選用。',
  },
  {
    match: /^(tcp\/ip|tcp|ip)$/i,
    concept: 'TCP/IP 通訊協定家族',
    role: '網際網路與 Windows/Linux 預設的標準核心通訊協定組合，其中 IP 負責位址識別與封包路由，TCP 負責可靠連線傳輸。',
    contrast: 'TCP/IP 為傳輸基礎層架構協定，並非 URL 通訊協定前綴或特定應用程式層工具。',
    whenApplicable: '題目詢問網際網路核心標準協定、Windows 預設協定或四層封包傳輸時選用。',
  },
  {
    match: /^(ipx\/spx|netbeui|appletalk|ppp)$/i,
    concept: '早期或特定領域區域網路協定',
    role: 'IPX/SPX 為早期 Novell NetWare 協定、NetBEUI 為早期微軟小型區網不可路由協定、AppleTalk 為早期麥金塔區網協定、PPP 為點對點撥接協定。',
    contrast: '現今網際網路已統一採用 TCP/IP，上述多屬歷史過渡協定。',
    whenApplicable: '題目詢問早期特定平台區網協定或撥接點對點協定 PPP 時選用。',
  },
  {
    match: /^(url|全球資源定位法)$/i,
    concept: 'URL（全球資源定位法／網址）',
    role: '用來精確標示網際網路資源所在位址的字串標準（結構如 通訊協定://主機名稱:埠號/路徑/檔名）。',
    contrast: 'URL 是定位字串規範，而 WWW 是服務體系、HTTP 是傳送協定、DNS 才是名稱解析服務。',
    whenApplicable: '題目詢問網址標準格式與英文簡稱時選用。',
  },
  {
    match: /^(www|world wide web)$/i,
    concept: 'WWW（全球資訊網）',
    role: '透過超連結將網際網路上的文字、圖片與影音文件串連呈現的大型瀏覽服務系統。',
    contrast: 'WWW 是資訊服務應用系統名稱，常與其背後所使用的傳輸協定 HTTP 混淆。',
    whenApplicable: '題目詢問 World Wide Web 全名或網頁瀏覽體系概念時選用。',
  },
  {
    match: /^(wep|ssl|tls|set)$/i,
    concept: '資訊安全加密／交易標準協定',
    role: 'WEP 為早期無線網路加密技術；SSL/TLS 為傳輸層加密協定（支撐 HTTPS）；SET 為 Visa/MasterCard 聯合制定之信用卡安全電子交易協定。',
    contrast: '需區分「無線 Wi-Fi 加密（WEP）」、「網頁傳輸通道加密（SSL/TLS）」與「電子支付信用卡標準（SET）」。',
    whenApplicable: '依題幹描述之無線安全、通道加密或信用卡交易安全選用對應標準。',
  },

  // === 網域與機構 ===
  {
    match: /^\.?(com|edu|gov|org|idv|mil|net|game|tw|jp|cn|hk)/i,
    concept: '頂級網域名稱（TLD / ccTLD）',
    role: '.com 代表商業公司機構、.edu 代表教育學術單位、.gov 代表政府機關、.org 代表非營利／財團法人組織、.idv 代表個人、.mil 代表軍方、.tw 代表臺灣地區國碼。',
    contrast: '考試常故意將 .org 誤稱為商業機構，或混淆個人 .idv 與教育 .edu。',
    whenApplicable: '根據題目詢問的單位性質（公司/政府/學校/組織/個人/國家代碼）選擇對應後綴。',
  },
  {
    match: /(twnic|台灣網路資訊中心)/i,
    concept: 'TWNIC（財團法人台灣網路資訊中心）',
    role: '我國專責管理 .tw 網域名稱註冊解析及台灣地區 IP 位址分配的法人機構。',
    contrast: '工研院（ITRI）偏技術研發、資策會（III）偏產業推廣、數位發展部（MODA）為政府主管機關。',
    whenApplicable: '題目詢問台灣地區網域名稱核發管理機構時選用。',
  },
  {
    match: /(tanet|台灣學術網路)/i,
    concept: 'TANet（臺灣學術網路）',
    role: '我國教育部建置，提供全國大專校院及中小學教學研究連線之骨幹學術網路。',
    contrast: 'HiNet（中華電信）、SeedNet 均屬商業 ISP，TANet 才是國內最大學術網路。',
    whenApplicable: '題目詢問國內最大學術網際網路服務機構時選用。',
  },

  // === 網路連線、寬頻與硬體設備 ===
  {
    match: /^(lan|區域網路)$/i,
    concept: 'LAN（區域網路）',
    role: '涵蓋單一建築、辦公室或校園內小範圍的高速私有網路（Local Area Network）。',
    contrast: '範圍排序由小到大為：LAN（區域）< MAN（都會）< WAN（廣域，如網際網路 Internet）。',
    whenApplicable: '題目詢問辦公室、教室或建築內部的網路類型時選用。',
  },
  {
    match: /^(man|都會網路)$/i,
    concept: 'MAN（都會網路）',
    role: '涵蓋整座城市範圍、串聯多個區域網路之中型骨幹網路（Metropolitan Area Network）。',
    contrast: '範圍介於區域網路 LAN 與廣域網路 WAN 之間。',
    whenApplicable: '題目詢問跨越城區／都會區範圍的網路簡稱時選用。',
  },
  {
    match: /^(wan|廣域網路)$/i,
    concept: 'WAN（廣域網路）',
    role: '跨越城市、國家甚至全球的長距離大規模網路（Wide Area Network），網際網路 Internet 即屬此類。',
    contrast: '常於中英對照是非題被刻意與「區域網路 LAN」對調當成誘答項。',
    whenApplicable: '題目詢問網際網路所屬網路範圍或 Wide Area Network 時選用。',
  },
  {
    match: /^(isdn|整體服務數位網路)$/i,
    concept: 'ISDN（整體服務數位網路）',
    role: '在傳統電話銅線網路上以數位訊號同時整合語音、數據與影像傳輸的網路標準。',
    contrast: '屬於傳統窄頻整合數位線路，速度遠低於後續出現的 ADSL 與光纖寬頻。',
    whenApplicable: '題目詢問 Integrated Services Digital Network 簡稱或對應中文時選用。',
  },
  {
    match: /^(adsl|非對稱數位用戶線路)$/i,
    concept: 'ADSL（非對稱數位用戶線路）',
    role: '利用既有的家用電話雙絞線傳輸寬頻訊號，且「下載頻寬大於上傳頻寬」，可透過分歧器同時講電話與上網。',
    contrast: '因為透過電話線且頻率分開，並非不能同時講電話；另 56K 撥接才屬窄頻。',
    whenApplicable: '題目詢問電話線路傳輸且上下傳速度不對稱之寬頻技術時選用。',
  },
  {
    match: /^(hub|集線器)$/i,
    concept: 'Hub（集線器）',
    role: '運作於 OSI 第 1 層（實體層）的星狀拓樸集線設備，將收到訊號廣播至所有埠口（共享碰撞網域）。',
    contrast: 'Hub 屬實體層無智慧轉發；Switch 屬第 2 層（資料鏈結層）依 MAC 轉發；Router 屬第 3 層（網路層）依 IP 選路。',
    whenApplicable: '題目詢問 OSI 實體層設備、星狀集線或無 MAC 轉發能力裝置時選用。',
  },
  {
    match: /^(switch|交換器|l2 switch)/i,
    concept: 'Switch（網路交換器，L2）',
    role: '運作於 OSI 第 2 層（資料鏈結層），透過記錄 MAC 位址表將訊框精準送往目標埠口，大幅減少碰撞。',
    contrast: '第 2 層看 MAC（Switch/Bridge），第 3 層才看 IP 與路徑選擇（Router）。',
    whenApplicable: '題目詢問 OSI 資料鏈結層運作設備時選用。',
  },
  {
    match: /^(router|路由器)$/i,
    concept: 'Router（路由器）',
    role: '運作於 OSI 第 3 層（網路層），能連接不同 IP 子網路並依據路由表進行跨網段最佳路徑選擇（Routing）。',
    contrast: 'Switch/Bridge 不具跨網段 IP 路徑選擇能力；Hub 更僅作電氣訊號廣播。',
    whenApplicable: '題目詢問「連接多組 TCP/IP 網路並具路徑選擇能力」或 OSI 網路層設備時選用。',
  },
  {
    match: /^(bridge|橋接器)$/i,
    concept: 'Bridge（橋接器）',
    role: '運作於 OSI 資料鏈結層（第 2 層），負責連接兩個相同協定的區域網路網段並依 MAC 過濾訊框。',
    contrast: '僅能串接兩網段，不像路由器（Router）能在複雜網路層選路。',
    whenApplicable: '題目詢問區網分段過濾訊框或區網連接設備時選用。',
  },
  {
    match: /^(repeater|中繼器)$/i,
    concept: 'Repeater（中繼器／訊號再生器）',
    role: '運作於 OSI 實體層，用於放大與再生衰減之電氣／光學訊號，以延長同網段傳輸距離。',
    contrast: '不能跨不同網路協定或進行路由判斷（與路由器完全不同）。',
    whenApplicable: '題目詢問訊號超過 100 公尺衰減需再生訊號，或誤稱中繼器可串接異質網路（錯誤敘述）時出現。',
  },
  {
    match: /^(modem|數據機)$/i,
    concept: 'Modem（調變／解調器，數據機）',
    role: '負責將電腦的「數位訊號」調變為可在電話線/同軸線傳輸的「類比訊號」，及將類比還原為數位（Modulation/Demodulation）。',
    contrast: '數位與類比轉換核心設備，不是用來將字碼轉成 Unicode 或掃描圖片的機器。',
    whenApplicable: '題目詢問「數位與類比訊號相互轉換」設備時選用。',
  },
  {
    match: /^(nic|網路卡|nic 卡)$/i,
    concept: 'NIC（網路介面卡）',
    role: '安裝於電腦主機內、燒錄有全球唯一 48 位元 MAC 位址於 ROM 的介面卡，負責主機資料與網路傳輸訊號轉換並協調封包傳送。',
    contrast: 'NIC 是網路卡，不是數位相機用的儲存記憶卡（如 SD 卡、CF 卡）。',
    whenApplicable: '題目詢問主機資料與網路訊號轉換、封包收發協調，或詢問哪項「不是」記憶卡時選用。',
  },

  // === HTML5 標籤與網頁設計 ===
  {
    match: /^<?html>?$/i,
    concept: '<html> 文件根元素',
    role: 'HTML 文件最外層的根元素（Root Element），宣告網頁文件範圍的開始與結束（包含 <head> 與 <body>）。',
    contrast: '<!DOCTYPE html> 是文件型別宣告而非標籤元素；<head> 與 <body> 為其內層子元素。',
    whenApplicable: '題目詢問 HTML 文件根元素或起迄結構標記時選用。',
  },
  {
    match: /^<?head>?$/i,
    concept: '<head> 文件標頭區',
    role: '存放網頁元資料（meta charset/viewport）、網頁標題 <title>、外部樣式 <link> 與腳本載入，內容不直接顯示於頁面主視覺區。',
    contrast: '設定檔案資訊與資源引入，網頁主視覺內文則是寫在 <body> 裡。',
    whenApplicable: '題目詢問宣告文件開頭標頭資訊部分時選用。',
  },
  {
    match: /^<?body>?$/i,
    concept: '<body> 文件主體區',
    role: '包含所有會實際顯示在瀏覽器可視視窗內的文字、圖片、表格、超連結與互動內容。',
    contrast: '頁面標題 <title> 屬於 <head>，真正主體內容區才是 <body>。',
    whenApplicable: '題目詢問網頁主體內容標記時選用。',
  },
  {
    match: /^<?title>?$/i,
    concept: '<title> 文件標題標籤',
    role: '設定網頁名稱，會顯示在「瀏覽器視窗標題列或分頁標籤」，亦作為加入書籤名稱與搜尋引擎索引依據；對頁面載入速度沒有加速效果。',
    contrast: '標題不會提升網頁開啟與執行速度，切勿與效能優化技術混淆。',
    whenApplicable: '題目詢問瀏覽器分頁文字設定或搜尋引擎資料庫網站名稱時選用。',
  },
  {
    match: /^<?nav>?$/i,
    concept: '<nav> 導覽區塊語意標籤',
    role: 'HTML5 專用於封裝網頁核心主導覽、側邊欄目錄與重要跳轉超連結集合的語意元素。',
    contrast: '與無語意的 <div> 不同，可讓螢幕報讀器與搜尋引擎識別主要導航區。',
    whenApplicable: '題目詢問 HTML5 主導覽連結群組標籤時選用。',
  },
  {
    match: /^<?article>?$/i,
    concept: '<article> 獨立內容標籤',
    role: 'HTML5 用於標示可獨立存在、可完整分發閱讀的內容單元（如一篇新聞文章、部落格貼文或評論）。',
    contrast: '<section> 偏向區段分類分章，獨立文章本體應選 <article>。',
    whenApplicable: '題目詢問「標示獨立內容」的 HTML5 語意元素時選用。',
  },
  {
    match: /^<?footer>?$/i,
    concept: '<footer> 頁尾區塊標籤',
    role: '標示網頁或區塊底部的作者資訊、版權宣告、隱私權政策與聯絡連結。',
    contrast: '側邊輔助欄為 <aside>，頁首為 <header>，頁尾版權聯絡資訊專用 <footer>。',
    whenApplicable: '題目詢問「版權聲明、隱私權政策與擁有者資訊」之標籤時選用。',
  },
  {
    match: /^<?aside>?$/i,
    concept: '<aside> 側邊附屬內容標籤',
    role: '標示與主內容相關性較低或屬於補充性質的側邊欄、廣告欄或參考連結區。',
    contrast: '並非網頁頁尾版權專屬標籤（頁尾使用 <footer>）。',
    whenApplicable: '題目詢問側欄或邊欄語意標籤時選用。',
  },
  {
    match: /^<?section>?$/i,
    concept: '<section> 主題區段標籤',
    role: '用於將網頁內容依邏輯主題區分章節，通常內部配有標題元素。',
    contrast: '適合切分頁面章節段落，獨立可離線閱讀之單篇文章仍以 <article> 為優先。',
    whenApplicable: '題目詢問有明確主題之內容分節容器時選用。',
  },
  {
    match: /^<?canvas>?$/i,
    concept: '<canvas> 點陣繪圖畫布',
    role: 'HTML5 提供一塊可搭配 JavaScript 2D/WebGL API 即時繪製圖形、文字、漸層與互動動畫的畫布區域。',
    contrast: '<figure> 用於包裹插圖說明，<progress> 與 <output> 用於進度條與計算輸出。',
    whenApplicable: '題目詢問網頁中可繪圖形、填色漸層與動畫之繪圖區時選用。',
  },
  {
    match: /^<?video>?$/i,
    concept: '<video> 原生視訊播放標籤',
    role: 'HTML5 原生視訊標籤，免外掛即可播放 MP4、WebM、Ogg 等標準視訊格式（搭配多 <source> 時瀏覽器只會播放第一個支援成功的格式，不會輪播全部）。',
    contrast: '聲音播放需使用 <audio>，視訊播放才是 <video>；WAV 屬純音訊而非 HTML5 視訊格式。',
    whenApplicable: '題目詢問瀏覽器原生免外掛播放視訊標籤時選用。',
  },
  {
    match: /^<?audio>?$/i,
    concept: '<audio> 原生音訊播放標籤',
    role: 'HTML5 原生聲音標籤，支援 MP3、Ogg、WAV 等音訊；需明確設定 autoplay 才會自動播放，若僅設定 controls 僅出現控制列。',
    contrast: '與 <img>（僅顯示圖片，完全無法播放聲音）及 <video>（播放影像）不同。',
    whenApplicable: '題目詢問免外掛播放聲音或背景音效語法時選用。',
  },
  {
    match: /^<?embed>?$/i,
    concept: '<embed> 外部多媒體與外掛嵌入標籤',
    role: 'HTML5 用於將外部應用程式、插件互動元件或多媒體資源嵌入文件中的空元素標籤。',
    contrast: '純影音首選標準仍為 <video>/<audio>，外掛插件嵌入則對應 <embed>。',
    whenApplicable: '題目詢問嵌入外掛程式（Plug-in）元素時選用。',
  },
  {
    match: /^<?pre>?$/i,
    concept: '<pre> 預先格式化文字標籤',
    role: '保留原始碼中撰寫的所有連續空白字元、縮排與換行符號，並以等寬字體原樣呈現在畫面上。',
    contrast: '一般 <p> 或 <body> 會把連續空白與換行壓縮合併成單一空白，<pre> 則忠實保留排版。',
    whenApplicable: '題目詢問「保留原本空白與換行字元排版」之標籤時選用。',
  },
  {
    match: /^<?code>?$/i,
    concept: '<code> 程式碼語意標籤',
    role: 'HTML5 用於標記行內或段落電腦程式碼片段之標準語意元素，預設採等寬字體呈現。',
    contrast: '<cite> 表示作品引用名稱，<p> 表示普通文字段落，<div> 僅為無語意排版區塊。',
    whenApplicable: '題目詢問最適合顯示程式碼片段之 HTML5 標籤時選用。',
  },
  {
    match: /^<?hr>?$/i,
    concept: '<hr> 水平分隔線（主題分隔）',
    role: '在 HTML5 中代表段落主題轉換的水平分隔線元素，依然屬於 W3C 推薦使用的標準標籤（空元素）。',
    contrast: '相較於已被 HTML5 廢棄的表現型舊標籤 <font>、<bgsound>、<center>，<hr> 仍保留合法語意用途。',
    whenApplicable: '題目詢問插入水平線，或詢問「何者並非 W3C 廢棄推薦不使用的標籤」時選用。',
  },
  {
    match: /^<?(font|bgsound|center)>?$/i,
    concept: 'HTML5 已廢棄／不推薦使用之表現型舊標籤',
    role: '<font>（字型顏色大小）、<bgsound>（IE 專有背景音）、<center>（舊式置中）在現代標準皆改交由 CSS（font-*、text-align）與 <audio> 取代。',
    contrast: '屬於 W3C 明定淘汰的標籤群，設計現代網頁時應改寫為 CSS 與標準標籤。',
    whenApplicable: '題目詢問何者應改由 CSS 控制或已遭 HTML5 淘汰時出現。',
  },
  {
    match: /^(table|<table|表格)$/i,
    concept: '<table> 資料表格標籤',
    role: '用來建立列（<tr>）與儲存格（<td>/<th>）的結構化表格容器。',
    contrast: '建立結構化資料表格專用，不應用來代替 CSS 做整頁排版，亦不同於定位區塊 <div>。',
    whenApplicable: '題目詢問插入或製作表格之 HTML 原始碼標記時選用。',
  },
  {
    match: /^(_blank|_self|_top|_parent)$/i,
    concept: '超連結 target 開啟目標框架屬性',
    role: '_blank 開新分頁／視窗；_self 在目前所在視窗／框架開啟（預設值）；_top 跳脫所有框架占滿整個視窗；_parent 在上一層父框架開啟。',
    contrast: '選項中若出現 _home 則屬自創不存在的保留關鍵字！',
    whenApplicable: '依題意要求「開新視窗（_blank）」或「原視窗開啟（_self）」選擇對應保留字。',
  },

  // === CSS3 與排版屬性 ===
  {
    match: /^(margin|外距|邊界)$/i,
    concept: 'CSS margin（外距／外部邊界）',
    role: '設定元素邊框（border）外側與相鄰其他元素之間的外距離；區塊定寬搭配 margin: 0 auto 可水平置中。',
    contrast: '最常與 padding（內容與邊框之間的內部留白）混淆！口訣：「p 在裡（內距），m 在外（外邊界）」。',
    whenApplicable: '題目詢問設定元素外部邊界或區塊距離時選用。',
  },
  {
    match: /^(padding|內距|留白)$/i,
    concept: 'CSS padding（內距／內部留白）',
    role: '設定元素內容區（content）與自身邊框線（border）之間的內部留白範圍。',
    contrast: '與 border（外框線本體）及 margin（邊框外緣空間）區分清楚；area 則不是 CSS 屬性。',
    whenApplicable: '題目詢問「內容與邊框之間的留白範圍」時選用。',
  },
  {
    match: /^(color|字體顏色)$/i,
    concept: 'CSS color 前景文字顏色屬性',
    role: '正式設定網頁文字色彩的 CSS 屬性名稱即為 color（如 color: #00F;）。',
    contrast: 'CSS 規範中並沒有 font-color、text-color 或 foreground-color 這些屬性（均為常見誘答偽屬性）。',
    whenApplicable: '題目詢問設定字體顏色的正確 CSS 屬性名稱時選用。',
  },
  {
    match: /:active/i,
    concept: 'CSS :active 偽類選擇器',
    role: '代表超連結或可互動元件「正在被滑鼠點擊按下（作用中）」瞬間所套用的狀態樣式。',
    contrast: '需記住 LVHA 四態順序：:link（未點過原始連結）-> :visited（已造訪點選過）-> :hover（游標懸停移入）-> :active（按下作用中）。',
    whenApplicable: '題目詢問「作用中的超連結」樣式狀態時選用。',
  },
  {
    match: /:visited/i,
    concept: 'CSS :visited 偽類選擇器',
    role: '代表使用者已經點擊造訪過（瀏覽紀錄中有紀錄）的超連結狀態樣式。',
    contrast: '與 :active（點擊當下作用中）及 :hover（滑鼠移到上方）明確區別。',
    whenApplicable: '題目詢問「點選過的超連結」顏色設定時選用。',
  },
  {
    match: /:hover/i,
    concept: 'CSS :hover 偽類選擇器',
    role: '當滑鼠游標懸停移動到該元素或超連結上方（尚未點擊）時觸發的互動樣式。',
    contrast: '不同於 :active（左鍵按下不放）與 JS 的 onMouseOver 事件概念相近但屬純 CSS 控制。',
    whenApplicable: '題目詢問「滑鼠游標移到連結上方時變色」之效果時選用。',
  },
  {
    match: /^(opacity)/i,
    concept: 'CSS opacity 不透明度屬性',
    role: '取值範圍為 0.0（完全透明）～ 1.0（完全不透明）；若要呈「70% 透明」代表僅剩 30% 不透明，故寫成 opacity: 0.3。',
    contrast: '極高頻陷阱題！「70% 透明」≠ opacity: 0.7（0.7 是 70% 不透明＝僅 30% 透明）！也不應寫成整數 70 或 30。',
    whenApplicable: '題目計算透明度換算 1 - 透明度百分比 時務必反向換算。',
  },
  {
    match: /@font-face/i,
    concept: 'CSS @font-face 網路字型載入規則',
    role: '允許網頁設計師指定遠端伺服器上的自訂字型檔（如 .woff2/.ttf）下載供瀏覽器顯示，使用者電腦無須預先安裝該字型。',
    contrast: 'font-family 只是依序呼叫系統既有字型名稱，真正負責下載雲端字型檔的是 @font-face。',
    whenApplicable: '題目詢問「無需考慮用戶端電腦是否安裝字型，直接載入網路字型」時選用。',
  },
  {
    match: /@media|media queries/i,
    concept: 'CSS Media Queries（@media 媒體查詢）',
    role: '偵測裝置螢幕寬度、解析度與直橫向方向（orientation），動態套用對應斷點樣式，為 RWD 響應式網頁的核心技術。',
    contrast: 'Flexbox 與 Box Model 負責單一容器彈性／尺寸計算，跨斷點偵測換版則依靠 @media。',
    whenApplicable: '題目詢問偵測媒體尺寸與方向、或 RWD 依寬度切換樣式關鍵語法時選用。',
  },
  {
    match: /^(em|rem|%|百分比)$/i,
    concept: 'CSS 相對度量單位',
    role: 'em/rem 依據父層或根字級大小動態縮放，% 依據父容器尺寸按比例縮放，適用於流體與 RWD 響應式設計。',
    contrast: '相對單位不同於絕對長度單位（px 像素、pt 點、in 英吋、cm 公分）。',
    whenApplicable: '題目詢問可隨容器自動縮放之比例設定，或詢問何者「不是」絕對度量單位時選用。',
  },
  {
    match: /^(px|pt|in|cm)$/i,
    concept: 'CSS 絕對／固定物理度量單位',
    role: 'px（螢幕像素）、pt（印刷點 1/72 英吋）、in（英吋）、cm（公分）均不依父元素字級縮放。',
    contrast: '相對單位 em 與 % 會依上下文變動，以上則為固定基準單位。',
    whenApplicable: '需搭配固定尺寸設計題目，或在分辨絕對 vs 相對單位時識別。',
  },

  // === 圖形、影音與壓縮檔案格式 ===
  {
    match: /^\.?gif/i,
    concept: 'GIF 點陣圖檔格式（GIF89a）',
    role: '無失真 LZW 壓縮點陣圖（非向量圖！），最高僅支援 256 色（8-bit 索引色），支援單色透明背景、交錯式掃描（檔案會略大而非一樣）及多格動態圖片動畫，非常適合小型圖示或按鈕。',
    contrast: '不支援全彩照片（應改用 JPG/PNG24），且「不是」向量檔（向量為 SVG/AI/WMF）。',
    whenApplicable: '題目詢問網頁小型按鈕圖示、唯一支援多格動畫的傳統點陣格式、或僅 256 色無失真格式時選用。',
  },
  {
    match: /^\.?(jpg|jpeg)/i,
    concept: 'JPG / JPEG 點陣圖檔格式',
    role: '採用破壞性（失真）壓縮的點陣影像格式，支援 24 位元真全彩（1,677 萬色）且壓縮率高，最適合網頁攝影照片；但不支援透明背景也不支援動畫，亦非向量格式。',
    contrast: '考試常誘答成「JPG 支援透明色」或「JPG 是向量圖片」，兩者皆錯！',
    whenApplicable: '題目詢問「無法設成透明色」、「破壞性壓縮」、「適合攝影真彩圖片」時選用。',
  },
  {
    match: /^\.?png/i,
    concept: 'PNG 可攜式網路圖形格式',
    role: '支援全彩顯示與多階層半透明（Alpha Channel）、採無失真壓縮，瀏覽器廣泛原生支援，但不原生作為多格動畫標準格式（傳統考試以 GIF 為主）。',
    contrast: '兼具高畫質無失真與透明背景優點，可替代有版權限制或色數不足之靜態 GIF。',
    whenApplicable: '題目詢問支援透明色且支援全彩無失真網頁圖檔時選用。',
  },
  {
    match: /^\.?svg/i,
    concept: 'SVG 可縮放向量圖形',
    role: '以 XML 數學路徑描述的標準網頁向量圖格式，放大縮小均保持邊緣銳利不失真。',
    contrast: '屬於「向量圖」（同類如 .ai、.wmf、PDF 內嵌路徑），與 JPG/GIF/BMP/PNG 點陣像素格式完全不同。',
    whenApplicable: '題目詢問網頁標準向量圖檔副檔名時選用。',
  },
  {
    match: /^\.?(tif|tiff|bmp|psd|wmf|dwg)/i,
    concept: '專業排版／印刷／作業系統原生影像與繪圖檔',
    role: 'TIFF/TIF 為高畫質印刷出版格式（體積大、網頁瀏覽器普遍不直接內嵌）、BMP 為未壓縮點陣檔體積龐大、PSD 為 Photoshop 分層工程檔、DWG 為 AutoCAD 工程製圖檔。',
    contrast: '除極少數特定企業外，均不適合直接放上網頁供大眾快速瀏覽。',
    whenApplicable: '題目詢問「最不適合使用於網頁上之圖形格式」或問何者「非網頁文件」時選用。',
  },
  {
    match: /^\.?(wav|mp3|wma|midi|mid|ogg|aac)/i,
    concept: '數位聲音／音效格式',
    role: 'WAV 為未壓縮（極大、最不利網路傳輸速度）波形音檔；MP3/WMA/OGG/AAC 均為壓縮音訊（其中 MP3 為純音效，非視訊影音檔）；MIDI 為樂器指令序碼（體積最小但無真實人聲）。',
    contrast: '特別區分：「.mp3」是純音效而不是「視訊影音檔」，「.wav」最不利網路速度，「.rar」則是壓縮檔而非音效檔。',
    whenApplicable: '依題意詢問最不利網頁傳輸（WAV）、非視訊（MP3）、或非音效檔（RAR）選擇。',
  },
  {
    match: /^\.?(mp4|webm|avi|wmv|fla|swf)/i,
    concept: '視訊影音與多媒體元件格式',
    role: 'MP4 與 WebM（及 Ogg）屬 HTML5 原生標準視訊格式；AVI 早期未廣泛壓縮檔案極龐大最不利網頁傳輸；FLA 為 Flash 原始專案編輯檔（Media Player 無法播放）；SWF 為 Flash 編譯輸出檔。',
    contrast: '分辨瀏覽器原生視訊（MP4/WebM/Ogg）vs 舊式桌面/過時外掛檔（AVI/FLA/SWF）。',
    whenApplicable: '依 HTML5 視訊標準或 Media Player 支援限制選用。',
  },

  // === 作業系統、指令與快速鍵 ===
  {
    match: /^(ipconfig|ifconfig|ping|tracert|netstat)$/i,
    concept: '作業系統網路診斷 CLI 指令',
    role: 'ipconfig（Windows 查看本機 IP 組態）、ifconfig（Linux 查看網卡 IP）、ping（測試端到端封包是否連通）、tracert（追蹤封包經過路由器路徑）、netstat（檢視目前連線埠號統計）。',
    contrast: '高頻必考成對題：Windows 查 IP 用 ipconfig，Linux 查 IP 用 ifconfig；測連通用 ping，看路徑用 tracert。',
    whenApplicable: '依題目指定的 OS（Windows/Linux）與目的（看 IP / 測連通 / 看路徑）對應選出正確指令。',
  },
  {
    match: /(printscreen|shift\+del|ctrl\+shift|ctrl\+space|drag)/i,
    concept: 'Windows 常用管理與快速鍵操作',
    role: 'PrintScreen 擷取「全螢幕」；Alt+PrintScreen 擷取「作用中目前視窗」；Shift+Del 直接永久刪除不進資源回收筒；Ctrl+Space 開關中文輸入法；Ctrl+Shift 切換多種輸入法；同磁碟拖曳＝搬移、跨磁碟拖曳＝複製、Ctrl+Shift+拖曳＝建立捷徑。',
    contrast: '切記 Alt+PrintScreen 與 PrintScreen、Ctrl+Shift 與 Ctrl+Space、以及「同磁碟搬移／跨磁碟複製」兩兩對照規則。',
    whenApplicable: '遇到擷圖、永久刪除、輸入法切換或拖曳行為題時對照上述精確規則。',
  },

  // === 資訊安全與電子商務 ===
  {
    match: /(防火牆|firewall)/i,
    concept: '網路防火牆（Firewall）',
    role: '架設於內網與外網邊界，依據規則管制過濾封包進出流向、記錄存取日誌（Log）；但無法阻擋內部人員惡意破壞，也無法單憑本身防禦所有電子郵件/隨身碟引入之病毒。',
    contrast: '常考迷思：「防火牆能防任何病毒」或「能防止內網員工內部侵害」皆屬錯誤認知；選購著重安全、效能、價格，而非設備體積。',
    whenApplicable: '題目詢問內外網路封包邊界過濾裝置或其功能限制時選用。',
  },
  {
    match: /(邏輯炸彈|特洛伊木馬|間諜程式|勒索軟體|開機型病毒|檔案型病毒|混合型病毒)/i,
    concept: '惡意程式與電腦病毒分類',
    role: '邏輯炸彈（Logic Bomb）：藏於程式內等待特定條件觸發（如員工離職姓名被刪）後發作破壞；特洛伊木馬：偽裝成正常軟體誘騙下載開啟後門；間諜程式：隱匿竊取使用者資料；勒索軟體：加密綁架檔案勒索贖金（應立刻斷網隔離）；開機型/檔案型/混合型為傳統病毒寄生載入分類。',
    contrast: '開機型寄生開機磁區（開機即入記憶體），檔案型寄生執行檔（執行時才載入 RAM），邏輯炸彈強調「特定條件觸發報復」。',
    whenApplicable: '依題目描述的攻擊觸發條件或感染位置精確辨識。',
  },
  {
    match: /(b2b2c|b2b|b2c|c2c|c2b|o2o|omo)/i,
    concept: '電子商務商業模式代碼',
    role: 'B2B（企業對企業供應鏈）、B2C（企業直接賣給消費者）、C2C（消費者對消費者拍賣）、C2B（消費者集體議價或反向客製給企業）、B2B2C（廠商進駐平台透過平台賣給消費者）、O2O（線上行銷導流至線下消費）、OMO（線上線下會員資料完全融合）。',
    contrast: '注意題幹是「上下游廠商之間（B2B）」或「商城多廠商入駐（B2B2C）」或「會員線上下打通（OMO）」。',
    whenApplicable: '根據交易雙方角色身分代號配對。',
  },
  {
    match: /(iaas|paas|saas|caas)/i,
    concept: '雲端運算三層標準服務模式（NIST）',
    role: 'IaaS（基礎架構即服務：虛擬主機/網路/儲存，如 AWS EC2）、PaaS（平台即服務：開發執行環境，如 Heroku）、SaaS（軟體即服務：免安裝直接使用的網頁應用程式，如 Gmail、YouTube）。NIST 規範中並不包含所謂 CaaS。',
    contrast: 'YouTube/Gmail 等直接給終端消費者操作的功能屬 SaaS；NIST 部署模式則為公有雲、私有雲、社群雲、混合雲（不含自創企業雲 Business Cloud）。',
    whenApplicable: '遇到 Gmail/YouTube 等服務歸類（SaaS）或 NIST 定義識別題時選用。',
  },

  // === 電腦與應用軟體 / 語言 / 瀏覽器 / 伺服器 ===
  {
    match: /^(mariadb|oracle|access|dbms|資料庫軟體)$/i,
    concept: '關聯式資料庫與管理系統（DBMS）',
    role: 'MariaDB、Oracle 與 Access 皆屬於資料庫軟體／DBMS（其中 Access 雖同屬 Office 家族，卻不像 Word/Excel/PowerPoint 可直接另存為標準完整靜態網頁專案，主要管理資料表關聯、查詢與安全性）。',
    contrast: 'DBMS 提供資料一致性、獨立性與安全性，但本身「不會加速網路底層封包傳輸」。',
    whenApplicable: '題目詢問 MariaDB/Oracle 軟體類型，或問何者無法直接另存為網頁時（Access）選用。',
  },
  {
    match: /^(after effects|premiere|maya|animation desk|gif animator)$/i,
    concept: '視訊剪輯、特效與動畫製作軟體',
    role: 'Premiere（視訊剪輯）、After Effects（動態視訊特效與合成）、Maya（3D 建模動畫工具）、Animation Desk（手繪逐格動畫）、Gif Animator（製作多格動態及透明 GIF 圖檔）。',
    contrast: '需區分專業剪輯（Premiere）、特效合成（After Effects）、3D 動畫（Maya）與 GIF 小動畫製作（Gif Animator）。',
    whenApplicable: '依題目點名的專業影音／動畫軟體名稱配對所屬類別。',
  },
  {
    match: /^(photoshop|illustrator|photocap|photoimpact|painter|gimp|xnview)$/i,
    concept: '數位影像編修、向量繪圖與看圖軟體',
    role: 'Photoshop/PhotoImpact/PhotoCap/GIMP 為點陣影像處理軟體（Photoshop 魔術棒可快速選取相近底色去背）；Illustrator 為向量美工繪圖軟體（.ai）；Painter 為數位藝術彩繪軟體；XnView 為看圖／秀圖管理工具。',
    contrast: 'GIMP 是影像修圖軟體而非網頁編排開發工具；XnView 專司看圖而非 ZIP/RAR/7-Zip 壓縮檔。',
    whenApplicable: '題目詢問特定美工影像軟體定位、魔術棒去背或看圖軟體時選用。',
  },
  {
    match: /^(dreamweaver|google web designer|visual studio code|sublime text|bootstrap studio|pingendo)$/i,
    concept: '網頁設計與網站開發工具',
    role: 'Dreamweaver（可視化網站製作及管理，<style> 建內部樣式、Ctrl+拖曳連續繪製對應 <div> 之 AP 元素、「新增行為」實為產生 JavaScript）、Google Web Designer、VS Code、Sublime Text 皆為網頁編撰工具。',
    contrast: 'Chrome/Edge/Opera/Firefox 屬於「網頁瀏覽器」，GIMP 屬於修圖軟體，兩者都不是網頁設計軟體；Notepad（記事本）則是純文字編輯器而非「所見即所得（WYSIWYG）」。',
    whenApplicable: '題目分辨網頁製作軟體、WYSIWYG 工具或瀏覽器區別時選用。',
  },
  {
    match: /^(apache|nginx|iis|xampp|filezilla|putty|pietty)$/i,
    concept: '網站伺服器與伺服器管理連線工具',
    role: 'IIS、Apache、Nginx（及打包整合 Apache+MariaDB+PHP 的 XAMPP）可用來架設 Web 網站伺服器；FileZilla Server 則為專門架設 FTP 檔案伺服器，無法直接作為 Web HTTP 網頁伺服器；PuTTY/PieTTY 為 SSH/Telnet 遠端連線終端工具。',
    contrast: 'Web 伺服器（Apache/IIS/Nginx）vs FTP 傳檔伺服器（FileZilla）vs SSH 連線終端工具（PuTTY）。',
    whenApplicable: '題目詢問 Web 架站軟體（如 XAMPP/IIS）或何者無法架設 Web Server（FileZilla Server）時選用。',
  },
  {
    match: /^(javascript|php|asp\.?net|asp|jsp|servlet|applet|cgi|python|c#|visual basic|vb\.net|basic|fortran|cobol)$/i,
    concept: '網頁前後端程式語言與傳統通用語言',
    role: 'JavaScript 運行於用戶端瀏覽器呈現互動行為（非傳統伺服端腳本）；PHP（<? 開頭）、ASP.NET（<% 開頭）、JSP、Servlet（Java 伺服器端程式）運行於伺服端處理表單與資料庫；Applet 嵌於用戶端；BASIC/FORTRAN/COBOL 為早期桌面或科學商業語言，無法處理現代網頁動態效果。',
    contrast: '務必區分「用戶端（Client：HTML/CSS/JS/Applet/ActiveX）」與「伺服端（Server：PHP/ASP.NET/JSP/Servlet）」。',
    whenApplicable: '題目詢問 Client vs Server 端程式、網頁表單支援語言或腳本起始符號時選用。',
  },
  {
    match: /^(chrome|firefox|edge|safari|opera|internet explorer|sniffer|fedora)$/i,
    concept: '網際網路瀏覽器與非瀏覽器干擾項',
    role: 'Chrome、Edge、Firefox、Safari、Opera 皆為常見 WWW 網頁瀏覽器；而 Sniffer 屬於網路封包側錄分析軟體、Fedora 屬於 Linux 作業系統發行版、Opera 雖是瀏覽器但並非 CMS 內容管理系統（XOOPS/WordPress/Moodle/Joomla 才是 CMS）。',
    contrast: '小心陷阱：「瀏覽器」vs「CMS（XOOPS/Moodle/Joomla/WordPress）」vs「OS（Fedora）」vs「封包監聽工具（Sniffer）」。',
    whenApplicable: '題目詢問哪個「不是瀏覽器」或「不屬於 CMS」時快速剔除分辨。',
  },
  {
    match: /^(windows|linux|unix|solaris|ms-?dos|mac os|ios|android|swap)/i,
    concept: '作業系統（OS）特性與分類',
    role: 'Windows（檔名不區分大小寫、支援即時即插即用 Plug&Play、工作管理員看 CPU/程序但不可看遠端共用連線）、Linux/Unix/Solaris（區分檔名大小寫、支援多人多工）、MS-DOS（單人單工、無長檔名、無遠端登入、非網路作業系統）、Android/iOS（行動裝置 OS，iOS 無法直接安裝於一般實體 x86 PC）。',
    contrast: '特別區分：「Windows」檔名不分大小寫；「Linux/Unix」檔名區分大小寫；「MS-DOS」不支援長檔名也非 NOS。',
    whenApplicable: '遇到作業系統檔案大小寫區分、多人多工或行動系統限制題時選用。',
  },

  // === 硬體 / 記憶體 / 儲存 / 邏輯 / 編碼 ===
  {
    match: /(sram|dram|ddr|ram|快取|cache|rom|prom|eeprom|flash|bios|韌體|虛擬記憶體)/i,
    concept: '電腦記憶體階層與特性',
    role: '存取速度由快至慢：L1 Cache > L2 Cache > RAM（主記憶體 DDR/DRAM/SRAM，斷電即消失揮發）> SSD / Flash Memory（非揮發、以區塊寫入、免燒錄器即可更新）> HDD > 光碟。將系統軟體存入 ROM/PROM/EPROM 即稱為「韌體（Firmware）」。',
    contrast: 'Cache 最快（特別是 L1 > L2）；RAM 斷電消失；Flash ROM 非揮發可重複區塊擦寫；「DROM」為不存在的干擾名稱。',
    whenApplicable: '題目比較記憶體存取速度最快／最慢、揮發性或韌體定義時選用。',
  },
  {
    match: /(cpu|alu|gpu|register|匯流排|位址|dma|irq|週邊|ssd|hdd|磁軌|磁區|磁柱|磁帶|循序存取)/i,
    concept: 'CPU 結構、匯流排與儲存設備存取',
    role: 'CPU 由控制單元與 ALU 組成；匯流排僅分為「位址、資料、控制」三種（無「程式匯流排」），64 位元電腦即指「資料匯流排」寬度 64 位元。磁碟同心圓稱為「磁軌（Track）」；磁帶屬「循序存取」（HDD/SSD/DVD 為直接/隨機存取）；SSD 為速度最快的輔助記憶體。',
    contrast: '匯流排無「程式匯流排」；週邊設備不含主機心臟 CPU；介面卡衝突需檢查 I/O 位址、IRQ 中斷與 DMA 通道。',
    whenApplicable: '遇到電腦基本組成、三種匯流排、磁帶循序或 SSD 速度比較時選用。',
  },
  {
    match: /^(ascii|big-?5|unicode|ebcdic|bcd|同位|parity)/i,
    concept: '字元與數值編碼系統',
    role: 'ASCII 採 7 位元編碼（佔 1 Byte，常見文數交換碼）；BIG-5 為繁體中文內碼（每中文字佔 2 Bytes）；UNICODE 涵蓋世界各國所有文字（解決跨語系亂碼）；Parity bit 為額外加上的同位檢查位元。',
    contrast: '記憶「BIG-5 是繁中內碼（非外碼）」，涵蓋全球萬國多語系文字唯有 UNICODE。',
    whenApplicable: '題目詢問涵蓋各國文字內碼（UNICODE）、ASCII 位元數（7-bit）或同位檢查位元時選用。',
  },
  {
    match: /^(macfee|mcafee|pc-?cillin|norton|防毒|病毒|virus|備份|不斷電|ups|滅火)/i,
    concept: '資安防護工具、機房電力與災害對策',
    role: 'McAfee、PC-cillin、Norton 屬於商業防毒安全軟體（Norton 非自由軟體）；不斷電系統（UPS）同時防護電源斷電造成資料與實體設備受損；機房電氣火災應採「二氧化碳（CO₂）滅火器」避免導電及毀損主機板（嚴禁用水或泡沫）；資料備份應存於異地而非同一部電腦不同磁碟。',
    contrast: '防範資料遺失最積極日常工作是「定期備份」；機房滅火絕不能噴水或泡沫；格式化硬碟只會刪光資料不能保護資料！',
    whenApplicable: '遇到資安防毒、UPS 功能、異地備份與機房火災處置題時選用。',
  },

  // === 通訊埠號精確表 ===
  {
    match: /^(21|22|23|25|53|80|110|443)$/,
    concept: 'TCP/UDP 常見預設通訊埠號（Port）',
    role: 'Port 21：FTP（檔案傳輸）；Port 22：SSH（安全遠端連線）；Port 23：Telnet（明文遠端登入）；Port 25：SMTP（外寄郵件）；Port 53：DNS（網域名稱解析）；Port 80：HTTP（明文網頁瀏覽）；Port 110：POP3（收信）；Port 443：HTTPS（SSL/TLS 加密網頁）。',
    contrast: '考試最常將 21(FTP)、22(SSH)、23(Telnet)、25(SMTP)、53(DNS)、80(HTTP)、443(HTTPS) 混作四個選項。',
    whenApplicable: '依照題幹詢問的通訊協定名稱對應唯一標準預設 Port 號。',
  },

  // === 電腦軟體大類 ===
  {
    match: /^(簡報軟體|簡報編輯軟體|powerpoint|impress)$/i,
    concept: '簡報製作軟體',
    role: '如 Microsoft PowerPoint 或 LibreOffice Impress，用於編排投影片簡報與多媒體展示。',
    contrast: '屬於應用軟體中的簡報編輯類，不同於試算表（Excel）、文書處理（Word）或視訊/資料庫系統。',
    whenApplicable: '題目詢問 PowerPoint / Impress 軟體分類時選用。',
  },
  {
    match: /^(系統軟體)$/i,
    concept: '系統軟體（System Software）',
    role: '負責管理與控制電腦硬體資源、提供其他應用程式運行環境的底層軟體（代表為 Windows、Linux、macOS、Unix 作業系統）。',
    contrast: 'Photoshop、Word、Dreamweaver 等特定任務工具均屬「應用軟體」，而非系統軟體。',
    whenApplicable: '題目詢問作業系統（如 Linux / Windows）所屬軟體大類時選用。',
  },
  {
    match: /^(文書編輯軟體|文書處理|word|writer|wordpad|notepad)$/i,
    concept: '文書編輯與純文字軟體',
    role: 'Word / Writer 用於排版文件並可另存網頁（.htm）；WordPad/Notepad 為輕量編輯器，均不具資料庫查詢引擎，Notepad 亦不屬所見即所得（WYSIWYG）網頁工具。',
    contrast: 'WordPad 不能架設部落格或動態網站管理，與 WordPress / Dreamweaver 功能迥異。',
    whenApplicable: '題目詢問 Word 軟體分類或詢問何者無法製作部落格／非 WYSIWYG 網頁編輯器時選用。',
  },
  {
    match: /^(視訊編輯軟體|視訊特效軟體|圖形編輯軟體|影像處理軟體|繪圖軟體|彩繪軟體)$/i,
    concept: '影音與美工圖形影像軟體分類',
    role: '視訊編輯/特效（Premiere / After Effects）處理動態影片；影像處理（Photoshop / PhotoCap / PhotoImpact）編修點陣照片；向量美工/彩繪（Illustrator / Painter）處理繪圖。',
    contrast: '應依目標軟體的專長（影片 vs 照片 vs 向量向量圖 vs 網頁開發）區分選擇。',
    whenApplicable: '軟體工具對照分類題時對應正確創作領域。',
  },
  {
    match: /^(網頁設計軟體|多媒體軟體|試算表軟體|專案管理軟體|程式語言|腳本語言)$/i,
    concept: '開發與專業辦公應用分類',
    role: 'Dreamweaver/Google Web Designer 屬網頁設計軟體；Excel 屬試算表軟體；Project 屬專案管理軟體；Python/C#/VB.NET 屬程式語言；JavaScript 屬前端腳本語言（Script）。',
    contrast: '腳本與程式語言直接參與邏輯撰寫，而系統軟體僅管理底層裝置排程。',
    whenApplicable: '對照軟體名稱（Excel / Project / Dreamweaver / JavaScript）與所屬職能類別時選用。',
  },

  // === OSI 七層、傳輸模式與網路拓樸 ===
  {
    match: /^(實體層|資料鏈結層|網路層|傳輸層|會議層|交談層|表現層|應用層)$/,
    concept: 'OSI 七層開放式系統連結參考模型',
    role: 'L1 實體層（電氣訊號/線纜/Hub/Repeater）；L2 資料鏈結層（MAC 位址/訊框/Switch/Bridge）；L3 網路層（IP 定址與路由選路/Router）；L4 傳輸層（TCP/UDP 可靠分段）；L5 會議/交談層（連線對話管控）；L7 應用層（HTTP/Line/IG/Email 直接對使用者服務）。',
    contrast: '常考三層設備對應：「L1 實體層 = Hub/線纜」、「L2 資料鏈結層 = MAC/Switch」、「L3 網路層 = IP/Router」。',
    whenApplicable: '題目詢問與硬體最相關層（實體層）、路徑選擇（網路層）、MAC（資料鏈結層）或 Line/IG 所在層（應用層）時選用。',
  },
  {
    match: /^(單工|半雙工|全雙工|多工|simplex|half-?duplex|full-?duplex)/i,
    concept: '資料傳輸方向雙工模式',
    role: '單工（Simplex）：僅單方向傳送（如電視台廣播至家中電視）；半雙工（Half-duplex）：雙方皆可傳送但同一時間只能單向（如無線對講機）；全雙工（Full-duplex）：兩端可同時發送並同時接收資料。',
    contrast: '「多工（Multiplexing）」指在同一通道合併傳輸多組訊號，與單向（單工）／雙向（半/全雙工）維度不同。',
    whenApplicable: '題目詢問單向傳輸（單工）、不可同時（半雙工）或同時雙向傳輸（全雙工）時選用。',
  },
  {
    match: /^(星狀網路|環狀網路|網狀網路|匯流排狀網路|同軸電纜|光纖電纜|雙絞線)/i,
    concept: '網路拓樸結構與傳輸媒介特性',
    role: '星狀拓樸以中央 Hub/Switch 彙集所有節點；網狀拓樸具高度容錯與多路徑互連（即 Internet 本身拓樸）；光纖電纜（尤以單模光纖）以光速傳輸且衰減最小、距離最遠；同軸電纜（RG-58）與雙絞線（RJ-45 接頭）距離較短。',
    contrast: '不存在「球狀網路」這種標準拓樸！網際網路為多路徑交織的網狀（Mesh）拓樸。',
    whenApplicable: '題目詢問 Hub 網路拓樸（星狀）、Internet 拓樸（網狀）或最遠距離介質（單模光纖）時選用。',
  },

  // === 資訊系統、企業內外網與開放資料格式 ===
  {
    match: /^(intranet|extranet|internet|isp|icp|mis|dss|erp|cms|xml|json|dhtml|html5?|網頁檔案名稱|目錄名稱|通訊協定名稱|伺服器網域名稱)/i,
    concept: '網路領域架構、企業資訊系統與網頁資料規範',
    role: 'Intranet（企業內部網路）、Extranet（企業外部協力網）、Internet（全球網際網路）；ISP（連網供應商如 HiNet）vs ICP（內容供應商）；MIS（管理資訊系統）、DSS（決策支援系統）；XML（可擴展標記語言）、JSON（Open Data 最常用 key-value/陣列輕量資料格式，電話含前導 0 應存字串不可用整數！）。',
    contrast: '電話號碼如 0422595700 在 JSON 若用整數型別會遺失開頭的 0，故必須以字串存儲。',
    whenApplicable: '題目詢問資料交換格式、企業系統英文縮寫或 URL 各段組成名稱時選用。',
  },

  // === 硬體輸出入設備與 JS 運算子與 CSS/SQL 符號 ===
  {
    match: /^(印表機|鍵盤|滑鼠|掃描器|讀卡機|顯示器|螢幕|隨身碟|數位板|光筆|觸摸式螢幕|輸入設備|輸出設備|輸入媒體|輸出媒體|儲存設備)$/i,
    concept: '電腦輸出入（I/O）設備與媒體定位',
    role: '鍵盤/讀卡機/條碼閱讀機僅為「輸入設備」；傳統印表機僅為「輸出設備」（無法輸入）；觸控螢幕與隨身碟可同時支援「輸入與輸出」；QR Code 本身為資料載體屬「輸入媒體」。',
    contrast: '注意區分「設備（Device，機器本身如條碼閱讀機/鍵盤）」與「媒體（Media，乘載資料本體如 QR Code/磁帶）」。',
    whenApplicable: '題目辨別只能輸入（讀卡機）、只能輸出（印表機）或設備 vs 媒體歸類時選用。',
  },
  {
    match: /^(賦值運算子|算數運算子|比較運算子|邏輯運算子)$/,
    concept: 'JavaScript 運算子四大核心分類',
    role: '賦值運算子（`=` 將右側值指派給左側變數）；算數運算子（`+`, `-`, `*`, `/`, `%`）；比較運算子（`>`, `<`, `==`, `===`）；邏輯運算子（`&&`, `||`, `!`）。',
    contrast: '切勿混淆「賦值 `=`（把值給變數）」與「相等比較 `==` / `===`」以及大於 `>`。',
    whenApplicable: '依題幹列出之 JS 運算符號選擇對應運算子分類名稱。',
  },
  {
    match: /^[#.;，：!@%?&=*]$/,
    concept: '網頁語法專用標記／分隔／選擇器符號',
    role: '`.` 在 CSS 中為 class 類別選擇器前綴（亦為 IPv4 位址分隔符）；`#` 在 CSS 中為 id 選擇器前綴，並在 HTML href="#" 中作為空（虛）連結；`<!-- -->` 為 HTML 註解；`<?` 為 PHP 起始標記、`<%` 為 ASP.NET 起始標記。',
    contrast: 'CSS class 用點（.）、id 才用井字（#）；href 空連結用 `#`；IPv4 用 `.` 而 IPv6 用 `:`。',
    whenApplicable: '題目詢問 CSS class（.）或 HTML 空連結（#）或伺服端起始標記符號時對應選出。',
  },
];

export function matchOptionTerm(rawOptionText) {
  const cjkCompact = String(rawOptionText || '')
    .replace(/([\u4e00-\u9fff])\s+([\u4e00-\u9fff])/g, '$1$2')
    .replace(/([A-Za-z])\s+([A-Za-z])/g, '$1$2');
  const cleaned = cjkCompact
    .replace(/[（）()「」""\s]+/g, ' ')
    .trim();
  for (const entry of TERM_KB) {
    if (entry.match.test(cleaned) || entry.match.test(cjkCompact) || entry.match.test(rawOptionText)) {
      return entry;
    }
  }
  const upperWords = cleaned.match(/\b[A-Za-z0-9.+_-]{2,}\b/g) || [];
  for (const w of upperWords) {
    for (const entry of TERM_KB) {
      if (entry.match.test(w)) return entry;
    }
  }
  return null;
}
