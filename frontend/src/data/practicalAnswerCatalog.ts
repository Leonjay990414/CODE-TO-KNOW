/**
 * 網頁設計丙級（17300）五大題組參考解答與素材實證目錄
 * 所有檔案名稱、圖片尺寸、檔案大小、HTML 結構與修正差異皆逐檔核對自：
 *   - 題組一答案/答案 ~ 題組五答案/答案
 *   - 173003B13/17300網頁設計丙級檢定用檔案-(應檢人參考用)/素材
 *   - backend/data/practical-ref/original & teaching
 */

export type AssetChangeType = 'COMPOSITE' | 'RESIZED' | 'AUTHORED' | 'REUSED';

export interface PracticalSubPageEntry {
  relPath: string;
  title: string;
  role: string;
  targetFrameOrWindow: string;
}

export interface PracticalAssetComparisonEntry {
  id: string;
  label: string;
  changeType: AssetChangeType;
  rawFileName: string;
  rawRelPath: string;
  rawThumbUrl: string;
  rawFormat: string;
  rawDimensions: string;
  rawSizeText: string;
  outputFileName: string;
  outputRelPath: string;
  outputThumbUrl: string;
  outputFormat: string;
  outputDimensions: string;
  outputSizeText: string;
  purpose: string;
  processingSteps: string[];
  commonMistakes: string[];
  verifiedNote: string;
}

export interface ZoneEnrichmentMeta {
  hotspotId: string;
  relatedFiles: string[];
  relatedAssets: string[];
  syntaxSnippet: string;
  stepNumber: number;
  stepTitleHint: string;
}

export interface CodeSectionAnnotation {
  title: string;
  selectorOrTag: string;
  mappedZoneId?: string;
  explanation: string;
  pitfallType: 'OFFICIAL_SPEC' | 'TEACHER_REF_NOTE';
  pitfallNote: string;
}

export interface PracticalFileAnnotationSpec {
  filePath: string;
  summary: string;
  mappedZoneIds: string[];
  highlights: CodeSectionAnnotation[];
}

export interface PracticalAnswerGroupSpec {
  taskNumber: 1 | 2 | 3 | 4 | 5;
  taskCode: string;
  groupLabel: string;
  title: string;
  sourceAnswerFolder: string;
  staticMirrorBasePath: string;
  entryFile: string;
  homepageTitle: string;
  fileSummary: {
    htmlCount: number;
    cssCount: number;
    jsCount: number;
    imageCount: number;
    audioCount: number;
    txtCount: number;
  };
  subPages: PracticalSubPageEntry[];
  assetComparisons: PracticalAssetComparisonEntry[];
  zoneEnrichments: Record<string, ZoneEnrichmentMeta>;
  codeAnnotations: Record<string, PracticalFileAnnotationSpec>;
}

const P_BASE = (taskNumber: number) => `/practical/10430${taskNumber}/answer`;
const R_BASE = (taskNumber: number) => `/practical/raw-compare/10430${taskNumber}`;

export const PRACTICAL_ANSWER_GROUP_SPECS: Record<number, PracticalAnswerGroupSpec> = {
  1: {
    taskNumber: 1,
    taskCode: '17300-104301',
    groupLabel: '題組一',
    title: '校園社團介紹網',
    sourceAnswerFolder: '題組一答案/答案',
    staticMirrorBasePath: P_BASE(1),
    entryFile: 'index.html',
    homepageTitle: '國立科技高中─校園社團介紹網',
    fileSummary: { htmlCount: 5, cssCount: 1, jsCount: 0, imageCount: 5, audioCount: 0, txtCount: 0 },
    subPages: [
      { relPath: 'index.html', title: '國立科技高中─校園社團介紹網', role: '主框架頁 (Header + Left Menu + Marquee + iframe + Footer)', targetFrameOrWindow: '_top' },
      { relPath: 'main.html', title: 'Document (主內容預設頁)', role: '校長圖像與歡迎詞、背景圖 0101.jpg', targetFrameOrWindow: 'iframe name="myFrame"' },
      { relPath: 'guitar_history.html', title: '吉他社社史', role: '社史介紹與子頁導覽列 (回首頁須 target="_top")', targetFrameOrWindow: 'iframe name="myFrame"' },
      { relPath: 'guitar_event.html', title: '吉他社近期活動公告', role: '活動日期錨點與 Top 返回連結', targetFrameOrWindow: 'iframe name="myFrame"' },
      { relPath: 'guitar_learning.html', title: '吉他社教學內容', role: '10 項教學課程列表與 hover 效果', targetFrameOrWindow: 'iframe name="myFrame"' },
    ],
    assetComparisons: [
      {
        id: 't1-logo',
        label: '網站頂端橫幅看板 (Logo)',
        changeType: 'COMPOSITE',
        rawFileName: 'logo2.png（另有 logo1.png、logo3.jpg）',
        rawRelPath: '17300-104301/logo2.png',
        rawThumbUrl: `${R_BASE(1)}/logo2.png`,
        rawFormat: 'PNG',
        rawDimensions: '1000 × 65 px',
        rawSizeText: '66.3 KB (67,892 B)',
        outputFileName: 'logo.png',
        outputRelPath: 'images/logo.png',
        outputThumbUrl: `${P_BASE(1)}/images/logo.png`,
        outputFormat: 'PNG',
        outputDimensions: '1000 × 65 px',
        outputSizeText: '28.6 KB (29,277 B)',
        purpose: '放置於 Header (1000×65 框內實放 994×60) 並連結回首頁。',
        processingSteps: [
          '依題目版面規範以 logo2.png 為基準畫布尺寸（1000 × 65 px），搭配標誌圖案與標題文字製作為 images/logo.png。',
          '解答版於 index.html 以 <img src="./images/logo.png" width="994px" height="60px"> 嵌入，預留 1px 邊框線寬。',
        ],
        commonMistakes: [
          '直接放入 2000×2000 的 logo1.png 而未製作 1000×65 橫幅，導致 Header 被撐爆。',
          '未加 <a> 超連結回首頁，或點擊圖片在 iframe 內開啟而非 _top。',
        ],
        verifiedNote: '題組一答案 images/logo.png 實際尺寸為 1000×65 px（與 B13 logo2.png 同尺寸，經老師教學編輯合成後匯出）。',
      },
      {
        id: 't1-principal',
        label: '主畫面校長人像圖片',
        changeType: 'AUTHORED',
        rawFileName: '0102.jpg / 0103.jpg（原始人像素材）',
        rawRelPath: '17300-104301/0102.jpg',
        rawThumbUrl: `${R_BASE(1)}/0102.jpg`,
        rawFormat: 'JPG（原素材）',
        rawDimensions: '350 × 300 px',
        rawSizeText: '18.6 KB (19,006 B)',
        outputFileName: '0104.png',
        outputRelPath: 'images/0104.png',
        outputThumbUrl: `${P_BASE(1)}/images/0104.png`,
        outputFormat: 'PNG',
        outputDimensions: '350 × 300 px',
        outputSizeText: '77.6 KB (79,463 B)',
        purpose: '於 main.html 中顯示校長照片並搭配 0101.jpg 重複背景。',
        processingSteps: [
          '於影像軟體開啟人像素材，依題組指定尺寸（350 × 300 px）完成去背/外框處理後轉存為 PNG 格式（0104.png）。',
          'main.html 透過 CSS 設定 img { width: 250px; height: 250px; } 控制顯示比例。',
        ],
        commonMistakes: [
          '存成 JPG 導致無法保留透明背景，使底下的 0101.jpg 方格紋被白底遮住。',
          '檔名未依題目存放於 images/0104.png 或未縮小顯示為 250×250。',
        ],
        verifiedNote: '比對 B13 素材（僅含 0101.jpg、0102.jpg、0103.jpg）與解答 images/0104.png 確認尺寸同為 350×300 px，格式轉為 PNG。',
      },
      {
        id: 't1-bg-menu',
        label: '網格背景 0101.jpg 與選單鈕 menu1 / menu2',
        changeType: 'REUSED',
        rawFileName: '0101.jpg, menu1.png, menu2.png',
        rawRelPath: '17300-104301/menu1.png',
        rawThumbUrl: `${P_BASE(1)}/images/menu1.png`,
        rawFormat: 'JPG / PNG',
        rawDimensions: '100×100 / 200×35 px',
        rawSizeText: '946 B / 70.5 KB',
        outputFileName: 'images/0101.jpg, menu1.png, menu2.png',
        outputRelPath: 'images/menu1.png',
        outputThumbUrl: `${P_BASE(1)}/images/menu2.png`,
        outputFormat: 'JPG / PNG',
        outputDimensions: '100×100 / 200×35 px',
        outputSizeText: '946 B / 72.8 KB',
        purpose: '子頁底紋重複平鋪與左側六社團 CSS :hover 按鈕變色效果。',
        processingSteps: [
          '直接沿用 B13 官方素材檔，未修改尺寸。',
          'css/style.css 透過 .menu { background-image: url("../images/menu1.png"); } 與 .menu:hover { background-image: url("../images/menu2.png"); } 切換狀態。',
        ],
        commonMistakes: [
          '將 css/style.css 中的圖片路徑錯寫為 ./images/menu1.png（少寫 ../ 退回上一層），導致 CSS 在 css/ 資料夾內找不到圖片。',
        ],
        verifiedNote: '經檔案逐位元比對，images/0101.jpg、menu1.png、menu2.png 與 B13 原始檔大小與位元完全一致。',
      },
    ],
    zoneEnrichments: {
      't1-top': {
        hotspotId: 't1-top',
        relatedFiles: ['index.html', 'css/style.css'],
        relatedAssets: ['images/logo.png'],
        syntaxSnippet: '<div class="header"><a href="./index.html"><img src="./images/logo.png" width="994px" height="60px"></a></div>',
        stepNumber: 1,
        stepTitleHint: '建立整體 1024×768 框架與 Header Logo 連結',
      },
      't1-aside': {
        hotspotId: 't1-aside',
        relatedFiles: ['index.html', 'css/style.css'],
        relatedAssets: ['images/menu1.png', 'images/menu2.png'],
        syntaxSnippet: '.menu:hover { background-image: url("../images/menu2.png"); } /* 吉他社 target="myFrame" */',
        stepNumber: 2,
        stepTitleHint: '製作左側 215px 社團選單與 hover 換圖',
      },
      't1-marquee': {
        hotspotId: 't1-marquee',
        relatedFiles: ['index.html', 'css/style.css'],
        relatedAssets: [],
        syntaxSnippet: 'marquee { font-family: "標楷體"; font-size: 24px; color: #0000FF; }',
        stepNumber: 3,
        stepTitleHint: '設定右側 29px 藍色標楷體跑馬燈',
      },
      't1-content': {
        hotspotId: 't1-content',
        relatedFiles: ['main.html', 'guitar_history.html', 'guitar_event.html', 'guitar_learning.html'],
        relatedAssets: ['images/0101.jpg', 'images/0104.png'],
        syntaxSnippet: '<iframe src="./main.html" frameborder="0" name="myFrame"></iframe>',
        stepNumber: 4,
        stepTitleHint: '完成 main.html 與吉他社三頁互動連結',
      },
      't1-footer': {
        hotspotId: 't1-footer',
        relatedFiles: ['index.html', 'css/style.css'],
        relatedAssets: [],
        syntaxSnippet: '.footer { width: 1024px; height: 20px; font-family: "標楷體"; font-size: 16px; text-align: center; }',
        stepNumber: 5,
        stepTitleHint: '配置 Footer 維護資訊並驗收 768px 總高',
      },
    },
    codeAnnotations: {
      'index.html': {
        filePath: 'index.html',
        summary: '題組一全站骨架，透過 Flexbox 配置 left/right 欄位，並載入 css/style.css。',
        mappedZoneIds: ['t1-top', 't1-aside', 't1-marquee', 't1-content', 't1-footer'],
        highlights: [
          {
            title: '外部樣式表引入',
            selectorOrTag: '<link rel="stylesheet" href="./css/style.css">',
            mappedZoneId: 't1-top',
            explanation: '將全站尺寸與邊框抽離至 css/style.css，維持主頁結構簡潔。',
            pitfallType: 'OFFICIAL_SPEC',
            pitfallNote: '若採用外部 CSS，務必注意 css/style.css 內 url("../images/...") 與 index.html 相對基準層級不同。',
          },
          {
            title: 'Logo 回首頁連結與原版差異',
            selectorOrTag: '<a href="./">',
            mappedZoneId: 't1-top',
            explanation: '原版參考解答寫為 href="./"，在本機伺服器預設 index.html 時可運作，但在本機檔案總管開啟可能只開資料夾列表。',
            pitfallType: 'TEACHER_REF_NOTE',
            pitfallNote: '教學修正版已改為明確 href="./index.html"，且將頁尾網頁設計及維護標示統一為 CODE TO KNOW。',
          },
          {
            title: '吉他社切換 iframe target',
            selectorOrTag: '<a href="./guitar_history.html" target="myFrame">',
            mappedZoneId: 't1-aside',
            explanation: '點選左側選單中的「吉他社」將內容載入右側 <iframe name="myFrame">。',
            pitfallType: 'OFFICIAL_SPEC',
            pitfallNote: 'target 名稱必須與右側 <iframe> 的 name="myFrame" 完全一致（區分大小寫與空白）。',
          },
        ],
      },
      'css/style.css': {
        filePath: 'css/style.css',
        summary: '定義 1024×768 總容器尺寸、黑色 1px 隔線、選單滑鼠移入變圖及標楷體樣式。',
        mappedZoneIds: ['t1-top', 't1-aside', 't1-marquee', 't1-content', 't1-footer'],
        highlights: [
          {
            title: 'calc() 運算符號空白規定',
            selectorOrTag: 'width: calc(100% - 215px);',
            mappedZoneId: 't1-content',
            explanation: '計算右側寬度與剩餘高度（768px - 65px - 20px），避免雙重 1px 邊框擠出捲軸。',
            pitfallType: 'OFFICIAL_SPEC',
            pitfallNote: 'CSS calc() 中減號兩側「必須」各留一個半形空白，寫成 100%-215px 會直接失效。',
          },
          {
            title: '選單背景圖片上層路徑',
            selectorOrTag: "background-image: url('../images/menu1.png');",
            mappedZoneId: 't1-aside',
            explanation: '因為 style.css 位於 css/ 子資料夾，須先 ../ 回到根目錄再進入 images/。',
            pitfallType: 'OFFICIAL_SPEC',
            pitfallNote: '最常見 0 分失誤之一：在 CSS 內誤寫 ./images/menu1.png，導致考場按鈕背景全部空白。',
          },
        ],
      },
      'guitar_history.html': {
        filePath: 'guitar_history.html',
        summary: '吉他社社史子頁，示範 iframe 內頁與跨頁 / 回首頁的 target 差異。',
        mappedZoneIds: ['t1-content'],
        highlights: [
          {
            title: '子頁回首頁須用 target="_top"',
            selectorOrTag: '<a href="./index.html" target="_top">',
            mappedZoneId: 't1-content',
            explanation: '從 iframe 內部「回社團介紹首頁」必須跳出外層框架重新載入全站，其他三個吉他社內頁則維持在同一 iframe 內切換。',
            pitfallType: 'OFFICIAL_SPEC',
            pitfallNote: '忘記加上 target="_top" 會導致整個網站首頁被塞進右側小 iframe 框中形成「畫中畫」套娃。',
          },
        ],
      },
    },
  },

  2: {
    taskNumber: 2,
    taskCode: '17300-104302',
    groupLabel: '題組二',
    title: '運動廣場連結網',
    sourceAnswerFolder: '題組二答案/答案',
    staticMirrorBasePath: P_BASE(2),
    entryFile: 'index.html',
    homepageTitle: '勞動部勞動力發展署─運動廣場連結網',
    fileSummary: { htmlCount: 9, cssCount: 0, jsCount: 1, imageCount: 12, audioCount: 0, txtCount: 8 },
    subPages: [
      { relPath: 'index.html', title: '勞動部勞動力發展署─運動廣場連結網', role: '全站主殼 (90px Header + 25px Menu + Content iframe + 45px Footer)', targetFrameOrWindow: '_top' },
      { relPath: 'results/main.html', title: 'Document (首頁內容區)', role: '最新消息表格 (#news) + 四小圖切大圖互動輪播展示 (#photo)', targetFrameOrWindow: 'iframe name="iframe"' },
      { relPath: 'results/health.html', title: 'Document (健康天地)', role: 'JS 分頁切換四類健康文章', targetFrameOrWindow: 'iframe name="iframe"' },
      { relPath: 'results/basketball.html', title: 'Document (籃球介紹)', role: '籃球運動圖文介紹頁', targetFrameOrWindow: 'iframe name="iframe"' },
      { relPath: 'results/baseball.html', title: 'Document (棒球介紹)', role: '棒球運動圖文介紹頁', targetFrameOrWindow: 'iframe name="iframe"' },
      { relPath: 'results/swimming.html', title: 'Document (游泳介紹)', role: '游泳介紹（背景含 0207.png，教學版已修補雙斜線）', targetFrameOrWindow: 'iframe name="iframe"' },
      { relPath: 'results/msgboard.html', title: 'Document (訪客留言)', role: '訪客意見表單（原版結尾標籤拼為 </from>）', targetFrameOrWindow: 'iframe name="iframe"' },
      { relPath: 'results/reference.html', title: 'Document (資料來源)', role: '參考資料連結說明', targetFrameOrWindow: 'iframe name="iframe"' },
    ],
    assetComparisons: [
      {
        id: 't2-photos',
        label: '四張高解析奧運/世大運主題大圖 (0202A ~ 0205A)',
        changeType: 'RESIZED',
        rawFileName: '0202A.png (3110×1980, 11.6 MB) / 0203A.png (2301×1534, 5.8 MB)',
        rawRelPath: '17300-104302/0202A.png',
        rawThumbUrl: `${P_BASE(2)}/images/0202B.png`,
        rawFormat: 'PNG (超高解析原檔)',
        rawDimensions: '最高 3110 × 1980 px',
        rawSizeText: '11.6 MB / 5.8 MB / 1.2 MB',
        outputFileName: 'images/0202A.png ~ 0205A.png',
        outputRelPath: 'images/0202A.png',
        outputThumbUrl: `${P_BASE(2)}/images/0202A.png`,
        outputFormat: 'PNG (網頁最佳化尺寸)',
        outputDimensions: '1024 × 652 / 1024 × 683 / 800 × 582 / 800 × 531 px',
        outputSizeText: '124 KB ~ 247 KB',
        purpose: '點擊 results/main.html 下方 4 張縮圖 (0202B~0205B, 120×80) 時替換顯示大圖 #big (570×340)。',
        processingSteps: [
          '依網頁最佳化原則將原尺寸超過 3000px / 11MB 的 0202A/0203A 等比縮圖為 1024px 寬度後輸出（本平台預覽靜態庫採此最佳化版本以維持快速載入；原始題組二答案仍完整保留未動）。',
          '於 results/main.html 設定 #big { width: 570px; height: 340px; } 搭配 JS 替換 img.src。',
        ],
        commonMistakes: [
          '未確認相對路徑 ../images/0202A.png（results/ 子目錄須先回上一層）。',
          '同時遺漏 B 與 A 檔名規則替換錯誤，造成點擊縮圖後大圖破圖。',
        ],
        verifiedNote: '本平台比對 173003B13（0202A 為 3110×1980, 11,605,204 B）與平台預覽優化檔（1024×652, 218,547 B），縮圖檔 0202B~0205B 皆為 120×80 px。',
      },
      {
        id: 't2-logo-thumb',
        label: '運動廣場 Logo、Icon 與分頁主圖',
        changeType: 'REUSED',
        rawFileName: 'logo.png, 0201.png, 0206.png, 0207.png',
        rawRelPath: '17300-104302/logo.png',
        rawThumbUrl: `${P_BASE(2)}/images/logo.png`,
        rawFormat: 'PNG',
        rawDimensions: 'logo:180×90 / 0201:10×10 / 0206:180×120 / 0207:432×287',
        rawSizeText: '322 B ~ 278 KB',
        outputFileName: 'images/logo.png, 0201.png, 0206.png, 0207.png',
        outputRelPath: 'images/logo.png',
        outputThumbUrl: `${P_BASE(2)}/images/0207.png`,
        outputFormat: 'PNG',
        outputDimensions: '與原始素材尺寸相同',
        outputSizeText: '與原始檔一致',
        purpose: '頁首標誌、最新消息清單圖示 (0201.png)、運動專題圖 (0206/0207)。',
        processingSteps: [
          '直接沿用 B13 官方 PNG 檔並分類置於 images/ 目錄下。',
        ],
        commonMistakes: [
          'results/swimming.html 原版答案誤寫 url("../images//0207.png")（雙斜線），教學修正版已正規化為 ../images/0207.png。',
        ],
        verifiedNote: '題組二共有 12 張 PNG 與 8 份 txt 文字稿、1 份 jquery-2.1.4.min.js。',
      },
    ],
    zoneEnrichments: {
      't2-top': {
        hotspotId: 't2-top',
        relatedFiles: ['index.html'],
        relatedAssets: ['images/logo.png'],
        syntaxSnippet: '.title { font-size: 52px; color: #fff; font-family: "標楷體"; text-shadow: 10px 10px 15px #333; }',
        stepNumber: 1,
        stepTitleHint: '設定 Top 90px 文字陰影與 25px 七按鈕導覽列',
      },
      't2-main-left': {
        hotspotId: 't2-main-left',
        relatedFiles: ['results/main.html', 'others/jquery-2.1.4.min.js'],
        relatedAssets: ['images/0201.png'],
        syntaxSnippet: '<div id="news"><h1>最新消息</h1><table>...</table></div>',
        stepNumber: 2,
        stepTitleHint: '實作最新消息奇偶列背景與小圖 0201.png',
      },
      't2-sidebar': {
        hotspotId: 't2-sidebar',
        relatedFiles: ['results/main.html', 'results/health.html', 'results/basketball.html', 'results/baseball.html', 'results/swimming.html', 'results/msgboard.html', 'results/reference.html'],
        relatedAssets: ['images/0202A.png', 'images/0202B.png', 'images/0206.png', 'images/0207.png'],
        syntaxSnippet: "$('.small').click(function () { $('#big').attr('src', $(this).attr('src').replace('B', 'A')); });",
        stepNumber: 3,
        stepTitleHint: '串接縮圖切換大圖與健康天地／運動子頁',
      },
      't2-footer': {
        hotspotId: 't2-footer',
        relatedFiles: ['index.html'],
        relatedAssets: [],
        syntaxSnippet: '<div id="footer">網頁設計及維護：...</div> /* 高度 45px，總高 90+25+608+45 = 768px */',
        stepNumber: 4,
        stepTitleHint: '確認四層總高恰好 768px 與留言板表單檢查',
      },
    },
    codeAnnotations: {
      'index.html': {
        filePath: 'index.html',
        summary: '利用 Table 配置頂部 Logo 與標題、7 格選單連結列，並於 #content 嵌入 20px 內距的 iframe。',
        mappedZoneIds: ['t2-top', 't2-footer'],
        highlights: [
          {
            title: '標題文字陰影效果',
            selectorOrTag: 'text-shadow: 10px 10px 15px #333;',
            mappedZoneId: 't2-top',
            explanation: '標題「運動廣場連結網」須使用標楷體 52px 白字並加上陰影。',
            pitfallType: 'OFFICIAL_SPEC',
            pitfallNote: '若誤把文字當圖片或忘記設 border-collapse: collapse，表格邊界會變寬破壞總高度。',
          },
          {
            title: 'box-sizing 與 20px 內距計算',
            selectorOrTag: 'box-sizing: border-box; height: calc(768px - 90px - 25px - 45px); padding: 20px;',
            mappedZoneId: 't2-main-left',
            explanation: '內容框包含 20px padding，必須使用 border-box 或同步扣除 40px 才不會撐出整體 768px。',
            pitfallType: 'OFFICIAL_SPEC',
            pitfallNote: '常見扣分：只記得減 90/25/45 卻忘記 padding-top + padding-bottom 的 40px 佔高。',
          },
        ],
      },
      'results/main.html': {
        filePath: 'results/main.html',
        summary: '包含左側最新消息表格（280×460）與右側活動相片縮圖切換（590×460）。',
        mappedZoneIds: ['t2-main-left', 't2-sidebar'],
        highlights: [
          {
            title: '四小圖換大圖互動機制',
            selectorOrTag: 'big.src = small.src.replace("B", "A")',
            mappedZoneId: 't2-sidebar',
            explanation: '點擊 0202B~0205B 四張小圖時，透過更換檔名英文字母 B→A 切換上方大圖。',
            pitfallType: 'TEACHER_REF_NOTE',
            pitfallNote: 'results/*.html 位於子目錄，因此引入圖片與 jQuery 皆須使用 ../images/ 與 ../others/。',
          },
        ],
      },
      'results/msgboard.html': {
        filePath: 'results/msgboard.html',
        summary: '訪客留言表單頁面（教學檢視重點：結尾關閉標籤修正）。',
        mappedZoneIds: ['t2-sidebar'],
        highlights: [
          {
            title: '原版關閉標籤拼字錯誤',
            selectorOrTag: '</from> → </form>',
            mappedZoneId: 't2-sidebar',
            explanation: '原始參考解答中將表單結束標籤誤拼為 </from>（教學修正版已修正為 </form>）。',
            pitfallType: 'TEACHER_REF_NOTE',
            pitfallNote: 'HTML 拼字錯誤在實作時不會立即白畫面，但容易在 W3C 驗證或自動化檢查扣分。',
          },
        ],
      },
    },
  },

  3: {
    taskNumber: 3,
    taskCode: '17300-104303',
    groupLabel: '題組三',
    title: '國家公園介紹網',
    sourceAnswerFolder: '題組三答案/答案',
    staticMirrorBasePath: P_BASE(3),
    entryFile: 'index.html',
    homepageTitle: '國家公園介紹網',
    fileSummary: { htmlCount: 4, cssCount: 0, jsCount: 0, imageCount: 16, audioCount: 1, txtCount: 1 },
    subPages: [
      { relPath: 'index.html', title: '國家公園介紹網', role: 'Top (65px) + Left 選單與下載 (200px) + Marquee (800×29) + Main iframe + Footer', targetFrameOrWindow: '_top' },
      { relPath: 'others/main.html', title: 'Document (台灣地圖影像地圖首頁)', role: '使用 park0306.jpg 與 <map><area> 熱點連結陽明山／雪霸', targetFrameOrWindow: 'iframe name="iframe"' },
      { relPath: 'park/yangmingshan.html', title: 'Document (陽明山國家公園)', role: '陽明山介紹（標楷體 13px 藍色粗斜體 + 回首頁 _top）', targetFrameOrWindow: 'iframe name="iframe"' },
      { relPath: 'park/sheipa.html', title: 'Document (雪霸國家公園)', role: '雪霸介紹（原版漏設樣式與殘字 [345]，教學版已修復）', targetFrameOrWindow: 'iframe name="iframe"' },
    ],
    assetComparisons: [
      {
        id: 't3-gif',
        label: '頂端國家公園動態 GIF 橫幅 (park0307.gif)',
        changeType: 'AUTHORED',
        rawFileName: '未直接附於 B13（由題組三多張園景素材製作）',
        rawRelPath: '17300-104303/park0307.jpg',
        rawThumbUrl: `${P_BASE(3)}/images/park0307.jpg`,
        rawFormat: 'JPG (靜態風景原圖之一)',
        rawDimensions: '150 × 107 px',
        rawSizeText: '21.6 KB',
        outputFileName: 'images/park0307.gif',
        outputRelPath: 'images/park0307.gif',
        outputThumbUrl: `${P_BASE(3)}/images/park0307.gif`,
        outputFormat: 'GIF (動態橫幅)',
        outputDimensions: '91 × 65 px',
        outputSizeText: '17.4 KB (17,783 B)',
        purpose: '題組三 index.html 頂部 #top 區域之動態標題標誌圖，點擊可回首頁。',
        processingSteps: [
          '依題組三規格製作高 65px 之動態 GIF 圖示並命名為 park0307.gif 置於 images/。',
          '於 index.html #top 置中嵌入並以 <a href="./index.html"> 包覆。',
        ],
        commonMistakes: [
          '忘記將 GIF 尺寸高度控制為 65px（與 #top 區域相同），造成版面高度溢出。',
        ],
        verifiedNote: '經盤點 B13 素材，17300-104303 目錄不含 park0307.gif 與 park0314.jpg，此二檔為解答製作之成品圖檔。',
      },
      {
        id: 't3-park0314',
        label: '雪霸國家公園頁面圖片 (park0314.jpg)',
        changeType: 'AUTHORED',
        rawFileName: '無同名 B13 原始檔（新增編修輸出）',
        rawRelPath: '17300-104303/national_park.jpg',
        rawThumbUrl: `${P_BASE(3)}/images/national_park.jpg`,
        rawFormat: 'JPG',
        rawDimensions: '452 × 631 px',
        rawSizeText: '62.2 KB',
        outputFileName: 'images/park0314.jpg',
        outputRelPath: 'images/park0314.jpg',
        outputThumbUrl: `${P_BASE(3)}/images/park0314.jpg`,
        outputFormat: 'JPG',
        outputDimensions: '340 × 280 px',
        outputSizeText: '24.5 KB (25,106 B)',
        purpose: '於 park/sheipa.html 中呈現雪霸國家公園主圖片。',
        processingSteps: [
          '將雪霸園區圖片編修裁切為 340 × 280 px 之 park0314.jpg，供 sheipa.html 相對路徑 ../images/park0314.jpg 載入。',
        ],
        commonMistakes: [
          'sheipa.html 位於 park/ 子資料夾，圖片路徑若漏掉 ../ 將無法顯示。',
        ],
        verifiedNote: '真實檔案尺寸驗證：park0314.jpg 為 340×280 px、25,106 B。',
      },
      {
        id: 't3-map-marquee',
        label: '台灣影像地圖 (park0306.jpg) 與跑馬燈背景 (park0301.jpg)',
        changeType: 'REUSED',
        rawFileName: 'park0306.jpg, park0301.jpg, park0302~0305.jpg',
        rawRelPath: '17300-104303/park0306.jpg',
        rawThumbUrl: `${P_BASE(3)}/images/park0306.jpg`,
        rawFormat: 'JPG',
        rawDimensions: '322×219 / 800×600 px',
        rawSizeText: '23.3 KB / 48.3 KB',
        outputFileName: 'images/park0306.jpg, park0301.jpg',
        outputRelPath: 'images/park0301.jpg',
        outputThumbUrl: `${P_BASE(3)}/images/park0301.jpg`,
        outputFormat: 'JPG',
        outputDimensions: '322×219 / 800×600 px',
        outputSizeText: '23.3 KB / 48.3 KB',
        purpose: 'others/main.html 使用 park0306.jpg 繪製 <map> 熱區；index.html 跑馬燈區依題意須搭配 park0301.jpg 背景。',
        processingSteps: [
          '保留 B13 原始圖檔，於 <area shape="rect" ...> 與 <area shape="poly" ...> 標註北部陽明山與中北部雪霸熱區座標。',
        ],
        commonMistakes: [
          '原版解答漏設 marquee 背景圖 park0301.jpg；教學修正版已依官方規範補回 background: url("./images/park0301.jpg")。',
        ],
        verifiedNote: 'park0301.jpg (800×600) 與 park0306.jpg (322×219) 皆與 B13 原始檔位元一致。',
      },
    ],
    zoneEnrichments: {
      't3-top': {
        hotspotId: 't3-top',
        relatedFiles: ['index.html'],
        relatedAssets: ['images/park0307.gif'],
        syntaxSnippet: '<div id="top"><a href="./index.html"><img src="./images/park0307.gif"></a></div>',
        stepNumber: 1,
        stepTitleHint: '設定 Top 1000×65 與 GIF 回首頁連結',
      },
      't3-left': {
        hotspotId: 't3-left',
        relatedFiles: ['index.html'],
        relatedAssets: ['images/park0302.jpg', 'images/park0303.jpg', 'images/park0304.jpg', 'images/park0305.jpg', 'others/park.mp3'],
        syntaxSnippet: '<a href="./others/park.mp3" download>檔案下載</a> /* Left img:hover { filter: hue-rotate(120deg); } */',
        stepNumber: 2,
        stepTitleHint: '製作左側選單按鈕與 park.mp3 下載連結',
      },
      't3-marquee': {
        hotspotId: 't3-marquee',
        relatedFiles: ['index.html'],
        relatedAssets: ['images/park0301.jpg'],
        syntaxSnippet: 'marquee { width: 800px; height: 29px; background: url("./images/park0301.jpg"); }',
        stepNumber: 3,
        stepTitleHint: '補齊跑馬燈規格與 park0301.jpg 背景圖',
      },
      't3-map-yms': {
        hotspotId: 't3-map-yms',
        relatedFiles: ['others/main.html', 'park/yangmingshan.html'],
        relatedAssets: ['images/park0306.jpg', 'images/park0302.jpg'],
        syntaxSnippet: '<area shape="rect" coords="..." href="../park/yangmingshan.html">',
        stepNumber: 4,
        stepTitleHint: '配置台灣地圖 rect 熱區與陽明山子頁',
      },
      't3-map-sheipa': {
        hotspotId: 't3-map-sheipa',
        relatedFiles: ['others/main.html', 'park/sheipa.html'],
        relatedAssets: ['images/park0314.jpg'],
        syntaxSnippet: '<area shape="poly" coords="..." href="../park/sheipa.html">',
        stepNumber: 5,
        stepTitleHint: '配置雪霸 poly 熱區並檢查子頁樣式',
      },
    },
    codeAnnotations: {
      'index.html': {
        filePath: 'index.html',
        summary: '採用左右浮動欄 (#left 200px + #right 800px) 搭配 1000×65 #top 與 clear:both 的 1000×20 #footer。',
        mappedZoneIds: ['t3-top', 't3-left', 't3-marquee'],
        highlights: [
          {
            title: '跑馬燈遺漏背景圖差異',
            selectorOrTag: 'marquee { width: 800px; height: 29px; }',
            mappedZoneId: 't3-marquee',
            explanation: '原版參考解答尚未設定 background: url("./images/park0301.jpg")，本平台教學修正版已補回。',
            pitfallType: 'OFFICIAL_SPEC',
            pitfallNote: '垂直置中須設定 vertical-align: middle 以消除 <marquee> 下方預設幽靈空白，否則整體會超過 768px。',
          },
          {
            title: '音檔下載須含 download 屬性',
            selectorOrTag: '<a href="./others/park.mp3" download>檔案下載</a>',
            mappedZoneId: 't3-left',
            explanation: '加上 download 屬性避免瀏覽器直接開新分頁播放音檔而非觸發下載對話框。',
            pitfallType: 'TEACHER_REF_NOTE',
            pitfallNote: '官方原檔 others/park.mp3 與題組四 0401.mp3 實際檔頭為 M4A 封裝；本系統已備妥相容試聽檔案。',
          },
        ],
      },
      'park/sheipa.html': {
        filePath: 'park/sheipa.html',
        summary: '雪霸國家公園介紹子頁，是原版解答與教學修正版最明顯的實作差異範例。',
        mappedZoneIds: ['t3-map-sheipa'],
        highlights: [
          {
            title: '未套用藍色斜體樣式與殘字 [345]',
            selectorOrTag: '.info { text-align: left; }',
            mappedZoneId: 't3-map-sheipa',
            explanation: '對照陽明山頁面（13px 標楷體 bold italic blue），原版雪霸頁忘記補上文字樣式且文末誤留維基百科註腳 [345]。',
            pitfallType: 'TEACHER_REF_NOTE',
            pitfallNote: '考場複製貼上文章後務必檢查是否有殘留註腳符號與一致的字級顏色設定。',
          },
        ],
      },
    },
  },

  4: {
    taskNumber: 4,
    taskCode: '17300-104304',
    groupLabel: '題組四',
    title: '網路行銷購物網',
    sourceAnswerFolder: '題組四答案/答案',
    staticMirrorBasePath: P_BASE(4),
    entryFile: 'index.html',
    homepageTitle: '網路行銷購物網',
    fileSummary: { htmlCount: 6, cssCount: 0, jsCount: 0, imageCount: 9, audioCount: 1, txtCount: 0 },
    subPages: [
      { relPath: 'index.html', title: '網路行銷購物網', role: '頂看板 (120px) + 跑馬燈 (30px) + 主框架 (540px) + 頁尾 (78px) + 背景樂 0401.mp3', targetFrameOrWindow: '_top' },
      { relPath: 'main.html', title: 'Document (商品分類表格總覽)', role: '3×3 商品陳列表格，連結 purchase.html 與 target="_blank" 皮件詳情頁', targetFrameOrWindow: 'iframe name="iframe"' },
      { relPath: 'results/purchase.html', title: 'Document (流行皮件訂購單)', role: '單選 radio + 送出表單 JS alert 確認金額', targetFrameOrWindow: 'iframe name="iframe"' },
      { relPath: 'results/leather1.html', title: 'Document (真皮皮包詳情)', role: '男用真皮皮包完整規格介紹，新分頁開啟', targetFrameOrWindow: '_blank' },
      { relPath: 'results/leather2.html', title: 'Document (真皮短夾詳情)', role: '男用真皮短夾完整規格介紹，新分頁開啟', targetFrameOrWindow: '_blank' },
      { relPath: 'results/message.html', title: 'Document (訪客留言版)', role: '公司基本資訊表 + 意見留言表單', targetFrameOrWindow: 'iframe name="iframe"' },
    ],
    assetComparisons: [
      {
        id: 't4-bg-strips',
        label: '看板底紋 0401.jpg 與頁面背景圖 0402.jpg',
        changeType: 'REUSED',
        rawFileName: '0401.jpg (25×120) / 0402.jpg (80×80)',
        rawRelPath: '17300-104304/0401.jpg',
        rawThumbUrl: `${P_BASE(4)}/images/0401.jpg`,
        rawFormat: 'JPG',
        rawDimensions: '25 × 120 px / 80 × 80 px',
        rawSizeText: '2.2 KB / 1.3 KB',
        outputFileName: 'images/0401.jpg, images/0402.jpg',
        outputRelPath: 'images/0402.jpg',
        outputThumbUrl: `${P_BASE(4)}/images/0402.jpg`,
        outputFormat: 'JPG',
        outputDimensions: '25 × 120 px / 80 × 80 px',
        outputSizeText: '2,265 B / 1,288 B',
        purpose: '0401.jpg 用於 #top 水平重複底圖；0402.jpg 用於 #marquee 與 #content 背景底紋。',
        processingSteps: [
          '直接將 B13 官方素材複製至 images/，透過 CSS background: url("./images/0401.jpg") 與 url("./images/0402.jpg") 自動平鋪。',
        ],
        commonMistakes: [
          '僅設定了 #content 背景圖而忘記 #marquee 也要套用 0402.jpg，導致上方 30px 出現白底斷層。',
        ],
        verifiedNote: '經比對，題組四 9 張 JPG 圖片（0401~0409.jpg）與 B13 素材檔尺寸與位元組數完全一致。',
      },
      {
        id: 't4-products',
        label: '精品商品照片與按鈕圖 (0403~0409.jpg)',
        changeType: 'REUSED',
        rawFileName: '0403.jpg ~ 0409.jpg',
        rawRelPath: '17300-104304/0403.jpg',
        rawThumbUrl: `${P_BASE(4)}/images/0403.jpg`,
        rawFormat: 'JPG',
        rawDimensions: '332×332 ~ 694×417 (返回鈕 0409: 76×44)',
        rawSizeText: '2 KB ~ 85.6 KB',
        outputFileName: 'images/0403.jpg ~ 0409.jpg',
        outputRelPath: 'images/0404.jpg',
        outputThumbUrl: `${P_BASE(4)}/images/0404.jpg`,
        outputFormat: 'JPG',
        outputDimensions: '原始解析度未更動',
        outputSizeText: '與官方 B13 一致',
        purpose: '於 main.html 表格與 purchase.html 以 img { height: 150px; } 等比例縮放展示。',
        processingSteps: [
          '在 main.html 與 purchase.html 統一透過 CSS 限制圖片高度 150px，保留原始檔置於 images/。',
        ],
        commonMistakes: [
          '在 main.html 點擊 0403 / 0404 必須設定 target="_blank" 開新分頁顯示 leather1.html / leather2.html，不可用 target="iframe"。',
        ],
        verifiedNote: '0409.jpg (76×44) 用作 leather1.html / leather2.html 底部的回頂/關閉按鈕圖片。',
      },
    ],
    zoneEnrichments: {
      't4-top': {
        hotspotId: 't4-top',
        relatedFiles: ['index.html'],
        relatedAssets: ['images/0401.jpg'],
        syntaxSnippet: '#top { height: 120px; background: url("./images/0401.jpg"); } #top a { display: block; line-height: 120px; }',
        stepNumber: 1,
        stepTitleHint: '製作 1024×120 看板與全寬 clickable 連結',
      },
      't4-marquee': {
        hotspotId: 't4-marquee',
        relatedFiles: ['index.html'],
        relatedAssets: ['images/0402.jpg', 'music/0401.mp3'],
        syntaxSnippet: '<audio src="./music/0401.mp3" autoplay></audio> /* + #marquee bg 0402.jpg */',
        stepNumber: 2,
        stepTitleHint: '配置跑馬燈與 20 分關鍵背景音樂 0401.mp3',
      },
      't4-grid': {
        hotspotId: 't4-grid',
        relatedFiles: ['main.html', 'results/purchase.html', 'results/leather1.html', 'results/leather2.html'],
        relatedAssets: ['images/0403.jpg', 'images/0404.jpg', 'images/0405.jpg', 'images/0406.jpg', 'images/0407.jpg', 'images/0408.jpg', 'images/0409.jpg'],
        syntaxSnippet: '<a href="./results/leather1.html" target="_blank"><img src="./images/0403.jpg"></a>',
        stepNumber: 3,
        stepTitleHint: '建立 3×3 商品表格與 target="_blank" 介紹頁',
      },
      't4-footer': {
        hotspotId: 't4-footer',
        relatedFiles: ['index.html', 'results/message.html'],
        relatedAssets: [],
        syntaxSnippet: '#footer a:visited { color: #f99; } /* target="iframe" 至 message.html */',
        stepNumber: 4,
        stepTitleHint: '設定 #660 頁尾 :visited 狀態與訪客留言連結',
      },
    },
    codeAnnotations: {
      'index.html': {
        filePath: 'index.html',
        summary: '採用上中下四區塊架構，總高嚴格吻合 120 + 30 + 540 + 78 = 768px，內含音樂註解提醒。',
        mappedZoneIds: ['t4-top', 't4-marquee', 't4-footer'],
        highlights: [
          {
            title: '背景音樂 0401.mp3 與自動播放權限',
            selectorOrTag: '<audio src="./music/0401.mp3" autoplay></audio>',
            mappedZoneId: 't4-marquee',
            explanation: '原檔內特別註記「不要忘記音樂，20 分喔」；現代 Chrome 因自動播放政策有時須先互動點擊首頁才會出聲。',
            pitfallType: 'OFFICIAL_SPEC',
            pitfallNote: '請確認音檔放置於 ./music/0401.mp3 且瀏覽器測試環境（如 Edge/Chrome）確認音訊正常。',
          },
          {
            title: 'Footer 已拜訪連結顏色 #FF9999',
            selectorOrTag: '#footer a:visited { color: #f99; }',
            mappedZoneId: 't4-footer',
            explanation: '點過「訪客留言版」後連結須呈現 #f99；評審前須注意瀏覽紀錄狀態。',
            pitfallType: 'TEACHER_REF_NOTE',
            pitfallNote: '同時必須注意 target="iframe" 是否正確對應中間框架 name。',
          },
        ],
      },
      'main.html': {
        filePath: 'main.html',
        summary: '3×3 商品陳列總表（欄寬 200 / 300 / 300 px，列高 150px）。',
        mappedZoneIds: ['t4-grid'],
        highlights: [
          {
            title: '區分 iframe 內載與 _blank 新分頁',
            selectorOrTag: 'purchase.html (target="iframe") vs leather1/2.html (target="_blank")',
            mappedZoneId: 't4-grid',
            explanation: '文字「流行皮件」在原本的 iframe 內開啟訂購表單；右側兩張真皮照片則另開新分頁顯示商品詳情。',
            pitfallType: 'OFFICIAL_SPEC',
            pitfallNote: '混淆 target="iframe" 與 target="_blank" 是題組四極易被扣分的設計點。',
          },
        ],
      },
    },
  },

  5: {
    taskNumber: 5,
    taskCode: '17300-104305',
    groupLabel: '題組五',
    title: '書曼的旅遊相簿',
    sourceAnswerFolder: '題組五答案/答案',
    staticMirrorBasePath: P_BASE(5),
    entryFile: 'index.html',
    homepageTitle: '書曼的旅遊相簿',
    fileSummary: { htmlCount: 3, cssCount: 0, jsCount: 1, imageCount: 30, audioCount: 1, txtCount: 0 },
    subPages: [
      { relPath: 'index.html', title: '書曼的旅遊相簿', role: 'Left 150px 雙態按鈕側欄 + 0501.mp3 + Right 874px 跑馬燈與 iframe', targetFrameOrWindow: '_top' },
      { relPath: 'main.html', title: 'Document (相片合成牆與 .mask 熱點)', role: '顯示合成 GIF album5/0510a.gif，並透過絕對定位 .mask 連結至蘭嶼相簿', targetFrameOrWindow: 'iframe name="iframe"' },
      { relPath: 'album5/album5.html', title: 'Document (蘭嶼賞魚電子相簿)', role: '上方 400×300 大圖 + 下方 5 張 60×45 縮圖點擊即時換圖', targetFrameOrWindow: 'iframe name="iframe"' },
    ],
    assetComparisons: [
      {
        id: 't5-0510a',
        label: '首頁相簿動畫合圖 (album5/0510a.gif 與 0511a~0551a.jpg)',
        changeType: 'COMPOSITE',
        rawFileName: '0509.jpg (底圖) + 0511.jpg~0551.jpg (5 張 400×300 景點照)',
        rawRelPath: '17300-104305/0509.jpg',
        rawThumbUrl: `${P_BASE(5)}/images/0509.jpg`,
        rawFormat: 'JPG (191×151 / 400×300)',
        rawDimensions: '191 × 151 / 400 × 300 px',
        rawSizeText: '12.7 KB / 26~114 KB',
        outputFileName: 'album5/0510a.gif (+ 0511a~0551a.jpg)',
        outputRelPath: 'album5/0510a.gif',
        outputThumbUrl: `${P_BASE(5)}/album5/0510a.gif`,
        outputFormat: 'GIF (610×300 動態拼貼)',
        outputDimensions: '610 × 300 px',
        outputSizeText: '62.5 KB (64,018 B)',
        purpose: '在 main.html 呈現 6 格旅遊相簿主牆並以 CSS .mask (191×152, top:9px, right:4px) 覆蓋右上格「蘭嶼賞魚去」超連結。',
        processingSteps: [
          '將 5 張大圖（0511~0551.jpg）依右上格比例縮為 191 × 151 px 的 0511a.jpg ~ 0551a.jpg（對應題組五 answers/album5/ 資料夾內輸出）。',
          '於寬 610 × 高 300 px 版面中結合 0509.jpg 與五組縮圖合成製作為動態 album5/0510a.gif。',
          '於 main.html 搭配 position: relative 與 .mask 絕對定位連結至 ./album5/album5.html。',
        ],
        commonMistakes: [
          '忘記將 .mask 的尺寸對齊右上角「蘭嶼」圖塊位置，導致點擊錯誤區域無法跳轉。',
          'album5.html 位於 album5/ 子目錄，換圖 JS 中的圖片相對路徑須用 ../images/0551.jpg。',
        ],
        verifiedNote: '題組五答案 album5/ 目錄實測含有 0510a.gif (610×300) 與 0511a~0551a.jpg (均 191×151)。原檔另附 .psd 原稿（本平台不暴露編輯檔，保留結構說明）。',
      },
      {
        id: 't5-0508gif',
        label: '左側欄標題動態 GIF (images/0508.gif)',
        changeType: 'AUTHORED',
        rawFileName: '範例0508.gif (題庫參考樣本)',
        rawRelPath: '17300-104305/範例0508.gif',
        rawThumbUrl: `${R_BASE(5)}/sample0508.gif`,
        rawFormat: 'GIF (參考樣式)',
        rawDimensions: '125 × 20 px',
        rawSizeText: '5.4 KB (5,556 B)',
        outputFileName: 'images/0508.gif',
        outputRelPath: 'images/0508.gif',
        outputThumbUrl: `${P_BASE(5)}/images/0508.gif`,
        outputFormat: 'GIF (實際製作成果)',
        outputDimensions: '125 × 20 px',
        outputSizeText: '5.7 KB (5,872 B)',
        purpose: '放置於左側欄最上方顯示「書曼的旅遊相簿」文字逐字／閃爍動畫。',
        processingSteps: [
          '依範例0508.gif 尺寸規格（125 × 20 px）製作並匯出為 images/0508.gif。',
        ],
        commonMistakes: [
          '誤把參考用的「範例0508.gif」直接當成品檔名引用，應確認正式檔案命名為 ./images/0508.gif。',
        ],
        verifiedNote: '比對 B13「範例0508.gif」(5,556 B) 與解答「images/0508.gif」(5,872 B) 同為 125×20 px。',
      },
      {
        id: 't5-rollover',
        label: '六組滑鼠翻轉導覽按鈕 (0501b/r ~ 0506b/r.gif)',
        changeType: 'REUSED',
        rawFileName: '0501b/r.gif ~ 0506b/r.gif, 0507.jpg',
        rawRelPath: '17300-104305/0501b.gif',
        rawThumbUrl: `${P_BASE(5)}/images/0501b.gif`,
        rawFormat: 'GIF / JPG',
        rawDimensions: '120 × 30 px / 120 × 120 px',
        rawSizeText: '~2.5 KB / 41.1 KB',
        outputFileName: 'images/0501b/r ~ 0506b/r.gif',
        outputRelPath: 'images/0501r.gif',
        outputThumbUrl: `${P_BASE(5)}/images/0501r.gif`,
        outputFormat: 'GIF',
        outputDimensions: '120 × 30 px',
        outputSizeText: '~2.5 KB',
        purpose: 'index.html 透過 mouseenter/mouseleave 事件依 index + 1 將 b 圖換成紅色滑過態 r 圖。',
        processingSteps: [
          '保留 B13 原始 b/r 圖片對，確保六顆圖片按鈕皆具備 class="img" 並依順序排列於 DOM 中。',
        ],
        commonMistakes: [
          '因 B13 題組五未附帶 jquery-2.1.4.min.js，解答特別註記若要用 jQuery 須從題組二複製；實作採用原生 JS querySelectorAll 更輕量無依賴。',
        ],
        verifiedNote: '按鈕 0501~0506 僅 0505b.gif (蘭嶼賞魚去) 連結至 ./album5/album5.html 與 0506b.gif (回首頁) 連結 ./index.html。',
      },
    ],
    zoneEnrichments: {
      't5-nav': {
        hotspotId: 't5-nav',
        relatedFiles: ['index.html'],
        relatedAssets: ['images/0508.gif', 'images/0507.jpg', 'images/0501b.gif', 'images/0501r.gif', 'music/0501.mp3'],
        syntaxSnippet: "document.querySelectorAll('.img').forEach((img, index) => { img.addEventListener('mouseenter', () => { img.src = `./images/050${index + 1}r.gif` }) })",
        stepNumber: 1,
        stepTitleHint: '建立左側 150px 導覽按鈕與 JS b/r 換圖',
      },
      't5-header': {
        hotspotId: 't5-header',
        relatedFiles: ['index.html'],
        relatedAssets: [],
        syntaxSnippet: 'marquee { width: calc(1024px - 150px); height: 50px; line-height: 50px; vertical-align: middle; }',
        stepNumber: 2,
        stepTitleHint: '設定右側 874px 紅色標楷體跑馬燈',
      },
      't5-album': {
        hotspotId: 't5-album',
        relatedFiles: ['main.html', 'album5/album5.html'],
        relatedAssets: ['album5/0510a.gif', 'images/0551.jpg', 'images/0552.jpg', 'images/0553.jpg', 'images/0554.jpg', 'images/0555.jpg'],
        syntaxSnippet: '.mask { width: 191px; height: 152px; position: absolute; top: 9px; right: 4px; }',
        stepNumber: 3,
        stepTitleHint: '配置 main.html .mask 熱點與 album5 縮圖換大圖',
      },
    },
    codeAnnotations: {
      'index.html': {
        filePath: 'index.html',
        summary: '左側 150px 放置雙態按鈕與音樂，右側 874px 含跑馬燈與內嵌 36px padding 之相簿內容區。',
        mappedZoneIds: ['t5-nav', 't5-header', 't5-album'],
        highlights: [
          {
            title: '原生 JS 滑入換圖取代 jQuery 相依',
            selectorOrTag: 'img.addEventListener("mouseenter", ...)',
            mappedZoneId: 't5-nav',
            explanation: '原版解答同時留有註解掉的 jQuery 與原生 JS 寫法，提醒考生題組五素材本身無附 jQuery。',
            pitfallType: 'TEACHER_REF_NOTE',
            pitfallNote: '若複製按鈕列時把非導覽圖也加上 class="img"，會導致 index + 1 對應錯圖片檔名！',
          },
          {
            title: '禁止投機使用 CSS filter 替代圖片',
            selectorOrTag: '/* filter: hue-rotate(120deg); 註解警告 */',
            mappedZoneId: 't5-nav',
            explanation: '解答檔註解提醒不可只靠 CSS filter 變色應付滑鼠移入效果，應確實替換為官方 0501r~0506r.gif。',
            pitfallType: 'OFFICIAL_SPEC',
            pitfallNote: '按鈕僅第 5 顆「蘭嶼賞魚去」連向 ./album5/album5.html (target="iframe")，第 6 顆為回首頁。',
          },
        ],
      },
      'main.html': {
        filePath: 'main.html',
        summary: '透過 position: relative 外框與絕對定位 .mask 覆蓋 0510a.gif 右上格建立可點擊熱點。',
        mappedZoneIds: ['t5-album'],
        highlights: [
          {
            title: '透明遮罩 .mask 熱點定位',
            selectorOrTag: '<a href="./album5/album5.html" class="mask"></a>',
            mappedZoneId: 't5-album',
            explanation: '寬 191×高 152 位於 top: 9px, right: 4px，正好貼合拼貼圖上的蘭嶼照片位置。',
            pitfallType: 'TEACHER_REF_NOTE',
            pitfallNote: '因本頁即運行於 index.html 的 iframe 內，點擊此連結不需再換視窗，直接切換至 album5.html。',
          },
        ],
      },
      'album5/album5.html': {
        filePath: 'album5/album5.html',
        summary: '蘭嶼賞魚電子相簿：上方 400×300 大圖區 #big + 下方 5 張 60×45 縮圖點擊替換大圖。',
        mappedZoneIds: ['t5-album'],
        highlights: [
          {
            title: '子目錄圖片相對路徑與除錯清理',
            selectorOrTag: 'src="../images/0551.jpg"',
            mappedZoneId: 't5-album',
            explanation: 'album5.html 位於 album5/ 內，圖片皆須加上 ../images/。原版尚留有 console.log 與多餘 jQuery 引入，教學修正版已清除。',
            pitfallType: 'TEACHER_REF_NOTE',
            pitfallNote: '縮圖須設定 border: medium solid #00f，hover 時變為 #0ff 並加上 cursor: pointer。',
          },
        ],
      },
    },
  },
};

export function getPracticalAnswerSpec(taskNumber: number): PracticalAnswerGroupSpec {
  return PRACTICAL_ANSWER_GROUP_SPECS[taskNumber] || PRACTICAL_ANSWER_GROUP_SPECS[1];
}
