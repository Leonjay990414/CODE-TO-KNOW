/**
 * CODE TO KNOW (碼上學) - 網頁設計丙級 (17300) 五大術科題組互動式實戰步驟課程
 *
 * 依據：專案內建正式參考教材 backend/data/practical-ref/original/set1..set5 及
 * OFFICIAL_PRACTICAL_TASKS 規格（不得編造考題或未經確認之正式模擬時限）。
 * 每個題組皆拆解為 20 個實際操作步驟，共 100 步驟。
 */

import type { PracticalTaskCurriculum, PracticalTrainingStep } from '../utils/practicalTrainingEngine';

function makeTask1Steps(): PracticalTrainingStep[] {
  return [
    {
      stepNumber: 1,
      title: '建立 HTML5 DOCTYPE 與語系',
      purpose: '避免瀏覽器進入 Quirks Mode，確保 CSS 盒模型精確運算。',
      instructions: '在 index.html 最頂端宣告 <!DOCTYPE html> 與 <html> 根元素。',
      referenceHint: '第一行必須為 <!DOCTYPE html>，接著加上 <html lang="zh-Hant-TW">。',
      exampleCode: '<!DOCTYPE html>\n<html lang="zh-Hant-TW">\n<head>\n</head>\n<body>\n</body>\n</html>',
      fileTarget: 'index.html',
      checks: [
        { type: 'dom-selector', label: '包含 html 根元素', selector: 'html' },
        { type: 'dom-selector', label: '包含 head 元素', selector: 'head' },
        { type: 'dom-selector', label: '包含 body 元素', selector: 'body' },
      ],
    },
    {
      stepNumber: 2,
      title: '設定 UTF-8 編碼 Meta',
      purpose: '確保中文社團名稱與跑馬燈文字不產生亂碼。',
      instructions: '於 <head> 內加入 <meta charset="UTF-8">。',
      referenceHint: '使用 meta charset 屬性指定 UTF-8。',
      exampleCode: '<head>\n  <meta charset="UTF-8">\n</head>',
      fileTarget: 'index.html',
      checks: [{ type: 'dom-attr-equals', label: 'meta charset 為 UTF-8', selector: 'meta[charset]', attr: 'charset', expected: 'UTF-8' }],
    },
    {
      stepNumber: 3,
      title: '設定 viewport Meta 標籤',
      purpose: '與正式參考檔 set1/index.html 保持一致的檢視埠設定。',
      instructions: '於 <head> 內加入 viewport meta 標籤。',
      referenceHint: 'content="width=device-width, initial-scale=1.0"',
      exampleCode: '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
      fileTarget: 'index.html',
      checks: [{ type: 'dom-attr-contains', label: '包含 viewport meta', selector: 'meta[name="viewport"]', attr: 'content', expected: 'width=device-width' }],
    },
    {
      stepNumber: 4,
      title: '設定正式頁面標題 title',
      purpose: '符合題組一規定之網站標題。',
      instructions: '將 <title> 設為「國立科技高中─校園社團介紹網」。',
      referenceHint: '注意全形破折號「─」。',
      exampleCode: '<title>國立科技高中─校園社團介紹網</title>',
      fileTarget: 'index.html',
      checks: [{ type: 'dom-text-includes', label: 'title 含「國立科技高中─校園社團介紹網」', selector: 'title', expected: '國立科技高中─校園社團介紹網' }],
    },
    {
      stepNumber: 5,
      title: '連結外部樣式表 style.css',
      purpose: '分離結構與樣式，對齊正式檔 set1/index.html。',
      instructions: '在 <head> 內加入 <link rel="stylesheet" href="./css/style.css">。',
      referenceHint: '確認 rel="stylesheet" 與 href 指向 ./css/style.css。',
      exampleCode: '<link rel="stylesheet" href="./css/style.css">',
      fileTarget: 'index.html',
      checks: [{ type: 'dom-attr-contains', label: '連結 style.css', selector: 'link[rel="stylesheet"]', attr: 'href', expected: 'style.css' }],
    },
    {
      stepNumber: 6,
      title: '建立頁首 header 容器',
      purpose: '承載頂端 LOGO 標題區（1000px × 65px）。',
      instructions: '在 <body> 內建立 class="header" 的區塊。',
      referenceHint: '可使用 <div class="header"> 或 <header class="header">。',
      exampleCode: '<div class="header">\n  <a href="./index.html"><img src="./images/logo.png" alt="國立科技高中校園社團介紹網"></a>\n</div>',
      fileTarget: 'index.html',
      checks: [{ type: 'dom-selector', label: '存在 .header 區塊', selector: '.header' }],
    },
    {
      stepNumber: 7,
      title: '加入首頁 LOGO 圖片與 alt 文字',
      purpose: '確保標題圖檔路徑與無障礙替代文字正確。',
      instructions: '在 .header 內放置 <img> 指向 ./images/logo.png 並填寫 alt。',
      referenceHint: 'alt 屬性應說明「國立科技高中校園社團介紹網」。',
      exampleCode: '<img src="./images/logo.png" alt="國立科技高中校園社團介紹網">',
      fileTarget: 'index.html',
      checks: [
        { type: 'dom-attr-contains', label: 'LOGO 圖片指向 logo.png', selector: '.header img', attr: 'src', expected: 'logo.png' },
        { type: 'dom-attr-contains', label: '含替代文字 alt', selector: '.header img', attr: 'alt', expected: '校園社團' },
      ],
    },
    {
      stepNumber: 8,
      title: '建立回首頁超連結包覆 LOGO',
      purpose: '點選標題圖片時能安全返回首頁 index.html。',
      instructions: '以 <a href="./index.html"> 包覆 header 內之 LOGO 圖片。',
      referenceHint: '建議明確使用 ./index.html 避免本機目錄開啟錯誤。',
      exampleCode: '<a href="./index.html"><img src="./images/logo.png" alt="國立科技高中校園社團介紹網"></a>',
      fileTarget: 'index.html',
      checks: [{ type: 'dom-attr-contains', label: 'header 連結指向 index.html', selector: '.header a', attr: 'href', expected: 'index.html' }],
    },
    {
      stepNumber: 9,
      title: '合成 logo.png 視覺確認（人工）',
      purpose: '題組一要求以 logo1.png、logo2.png、logo3.jpg 合成標題圖。',
      instructions: '確認合成後之 logo.png 尺寸與文字對齊符合試題視覺規範。',
      referenceHint: '圖檔視覺美觀與合成細節無法以 DOM 單純自動判斷，請人工確認。',
      exampleCode: '<!-- 確認 ./images/logo.png 已由素材合成且寬高符合 994x60 -->',
      fileTarget: 'images/logo.png',
      manualReviewRequired: true,
      checks: [{ type: 'manual-review', label: 'LOGO 合成影像尺寸與清晰度' }],
    },
    {
      stepNumber: 10,
      title: '建立主要版面容器與左側選單',
      purpose: '區隔左側社團選單（215px）與右側內容區（770px）。',
      instructions: '建立包含社團選單區的容器與導覽元素。',
      referenceHint: '可使用 class="aside"、"sidebar" 或 <nav>。',
      exampleCode: '<div class="container">\n  <div class="aside">\n    <nav class="menu">社團介紹</nav>\n  </div>\n</div>',
      fileTarget: 'index.html',
      checks: [{ type: 'dom-text-includes', label: '包含「社團介紹」標題文字', expected: '社團介紹' }],
    },
    {
      stepNumber: 11,
      title: '設定社團選單項目清單',
      purpose: '完整呈現題目規定的六個社團名稱。',
      instructions: '依序建立吉他社、熱舞社、棒球社、羽球社、足球社、童軍社。',
      referenceHint: '留意名稱不可有錯別字。',
      exampleCode: '<a href="./guitar_history.html" target="myFrame">吉他社</a>\n<span>熱舞社</span>\n<span>棒球社</span>\n<span>羽球社</span>\n<span>足球社</span>\n<span>童軍社</span>',
      fileTarget: 'index.html',
      checks: [
        { type: 'dom-text-includes', label: '含吉他社', expected: '吉他社' },
        { type: 'dom-text-includes', label: '含熱舞社', expected: '熱舞社' },
        { type: 'dom-text-includes', label: '含棒球社', expected: '棒球社' },
        { type: 'dom-text-includes', label: '含羽球社', expected: '羽球社' },
        { type: 'dom-text-includes', label: '含足球社', expected: '足球社' },
        { type: 'dom-text-includes', label: '含童軍社', expected: '童軍社' },
      ],
    },
    {
      stepNumber: 12,
      title: '設定吉他社連結與 target 屬性',
      purpose: '點選吉他社時於右側內容 iframe 內切換，不覆蓋整個視窗。',
      instructions: '將吉他社 <a> 的 href 設為 ./guitar_history.html，target 設為 myFrame。',
      referenceHint: 'target 名稱必須與右側 <iframe> 的 name 完全相同。',
      exampleCode: '<a href="./guitar_history.html" target="myFrame">吉他社</a>',
      fileTarget: 'index.html',
      checks: [
        { type: 'dom-attr-contains', label: '吉他社連結指向 guitar_history.html', selector: 'a[target]', attr: 'href', expected: 'guitar_history.html' },
        { type: 'dom-attr-equals', label: 'target 設為 myFrame', selector: 'a[target]', attr: 'target', expected: 'myFrame' },
      ],
    },
    {
      stepNumber: 13,
      title: '建立最近更新日期區塊',
      purpose: '依題組一規格顯示「最近更新日期：YYYY/MM/DD」。',
      instructions: '在左側選單下方加入「最近更新日期：」文字與日期。',
      referenceHint: '格式例：最近更新日期：2027/01/01。',
      exampleCode: '<div class="update">最近更新日期：2027/01/01</div>',
      fileTarget: 'index.html',
      checks: [{ type: 'dom-text-includes', label: '包含「最近更新日期」', expected: '最近更新日期' }],
    },
    {
      stepNumber: 14,
      title: '建立右側跑馬燈 marquee',
      purpose: '呈現校園社團歡迎公告，由右向左平滑捲動。',
      instructions: '加入 <marquee> 並填入「歡迎光臨校園社團介紹網，參觀後請支持社團活動並熱烈參與」。',
      referenceHint: '請逐字核對，考場錯漏字每字扣 1 分。',
      exampleCode: '<marquee behavior="scroll" direction="left">歡迎光臨校園社團介紹網，參觀後請支持社團活動並熱烈參與</marquee>',
      fileTarget: 'index.html',
      checks: [
        { type: 'dom-selector', label: '包含 marquee 元素', selector: 'marquee' },
        { type: 'dom-text-includes', label: '跑馬燈文字完全相符', selector: 'marquee', expected: '歡迎光臨校園社團介紹網，參觀後請支持社團活動並熱烈參與' },
      ],
    },
    {
      stepNumber: 15,
      title: '建立右側內容 iframe',
      purpose: '預設載入 main.html，並接收社團子頁面的 target 切換。',
      instructions: '建立 <iframe src="./main.html" name="myFrame"></iframe>。',
      referenceHint: 'iframe 的 name 須與步驟 12 連結的 target 一致。',
      exampleCode: '<iframe src="./main.html" name="myFrame" frameborder="0"></iframe>',
      fileTarget: 'index.html',
      checks: [
        { type: 'dom-attr-contains', label: 'iframe 預設載入 main.html', selector: 'iframe', attr: 'src', expected: 'main.html' },
        { type: 'dom-attr-equals', label: 'iframe name 為 myFrame', selector: 'iframe', attr: 'name', expected: 'myFrame' },
      ],
    },
    {
      stepNumber: 16,
      title: '設定 1024px 版面置中 CSS',
      purpose: '確保網頁寬度固定 1024px 並水平置中。',
      instructions: '在 <style> 或 CSS 中設定 width: 1024px 與 margin: auto / 0 auto。',
      referenceHint: '可套用於 body 或主要容器。',
      exampleCode: '<style>\n  body { width: 1024px; margin: 0 auto; }\n</style>',
      fileTarget: 'css/style.css',
      checks: [
        { type: 'css-rule', label: '設定 width: 1024px', pattern: 'width\\s*:\\s*1024px' },
        { type: 'css-rule', label: '設定水平置中 margin auto', pattern: 'margin\\s*:[^;]*auto' },
      ],
    },
    {
      stepNumber: 17,
      title: '建立頁尾 footer 版權宣告',
      purpose: '符合題組一規定「網頁設計及維護：」資訊。',
      instructions: '於版面最下方加入含「網頁設計及維護：」文字的頁尾元素。',
      referenceHint: '可使用 <footer> 或 <div class="footer">。',
      exampleCode: '<footer class="footer">網頁設計及維護：XX○○○</footer>',
      fileTarget: 'index.html',
      checks: [{ type: 'dom-text-includes', label: '包含「網頁設計及維護：」', expected: '網頁設計及維護：' }],
    },
    {
      stepNumber: 18,
      title: '建立吉他社子頁返回頂層連結',
      purpose: '確保子頁面「回社團介紹首頁」不會造成巢狀 iframe。',
      instructions: '建立 <a href="./index.html" target="_top">回社團介紹首頁</a>。',
      referenceHint: 'target="_top" 可跳出 iframe 回到最上層視窗。',
      exampleCode: '<a href="./index.html" target="_top">回社團介紹首頁</a>',
      fileTarget: 'guitar_history.html',
      checks: [
        { type: 'dom-attr-equals', label: 'target 設為 _top', selector: 'a[target="_top"]', attr: 'target', expected: '_top' },
        { type: 'dom-text-includes', label: '含「回社團介紹首頁」', expected: '回社團介紹首頁' },
      ],
    },
    {
      stepNumber: 19,
      title: '吉他社近期活動表格與錨點',
      purpose: '確認活動表使用 <table> 與頁內 Top 錨點。',
      instructions: '建立活動 <table> 與 <a href="#pageTop">TOP</a> 或回到頂端連結。',
      referenceHint: '需含 <table> 與 <tr> 結構。',
      exampleCode: '<a id="pageTop"></a>\n<table><tr><td>日期</td><td>活動名稱</td></tr></table>\n<a href="#pageTop">TOP</a>',
      fileTarget: 'guitar_event.html',
      checks: [
        { type: 'dom-selector', label: '含 table 表格元素', selector: 'table' },
        { type: 'dom-selector', label: '含 tr 列元素', selector: 'tr' },
      ],
    },
    {
      stepNumber: 20,
      title: '全站畫面與校長照合成總檢（人工）',
      purpose: '對照正式參考頁檢查排版、menu1/menu2 懸停與 0104 校長合成圖。',
      instructions: '在預覽區逐項點選吉他社三子頁與回首頁，人工確認視覺完全無破圖。',
      referenceHint: '此步驟需配合實際渲染畫面進行人工複核。',
      exampleCode: '<!-- 人工檢核清單：1024px 置中、跑馬燈、iframe 切換、0104 圖檔無失真 -->',
      fileTarget: 'index.html',
      manualReviewRequired: true,
      checks: [{ type: 'manual-review', label: '全站視覺與互動人工終檢' }],
    },
  ];
}

function makeStandardizedSteps(
  taskId: number,
  meta: {
    code: string;
    title: string;
    lang: string;
    marqueeText?: string;
    iframeName: string;
    iframeSrc: string;
    hasTable: boolean;
    hasAudio?: string;
    hasScript?: boolean;
    primaryBg: string;
    extraSectionLabel: string;
    extraSnippet: string;
    extraSelector: string;
    subpageLink: string;
    subpageLabel: string;
  }
): PracticalTrainingStep[] {
  return [
    {
      stepNumber: 1,
      title: '建立 HTML5 文件宣告',
      purpose: `確保題組 ${meta.code} 於標準模式渲染。`,
      instructions: '建立 <!DOCTYPE html>、<html>、<head>、<body>。',
      referenceHint: '建議加上 lang="zh-TW"。',
      exampleCode: `<!DOCTYPE html>\n<html lang="${meta.lang}">\n<head></head>\n<body></body>\n</html>`,
      fileTarget: 'index.html',
      checks: [
        { type: 'dom-selector', label: '含 html', selector: 'html' },
        { type: 'dom-selector', label: '含 head', selector: 'head' },
        { type: 'dom-selector', label: '含 body', selector: 'body' },
      ],
    },
    {
      stepNumber: 2,
      title: '設定 UTF-8 字元編碼',
      purpose: '防止繁體中文標題與表格亂碼。',
      instructions: '加入 <meta charset="UTF-8">。',
      referenceHint: '置於 <head> 最前。',
      exampleCode: '<meta charset="UTF-8">',
      fileTarget: 'index.html',
      checks: [{ type: 'dom-attr-equals', label: 'charset 為 UTF-8', selector: 'meta[charset]', attr: 'charset', expected: 'UTF-8' }],
    },
    {
      stepNumber: 3,
      title: '設定 viewport Meta',
      purpose: '對齊官方參考檔 set 結構。',
      instructions: '加入 <meta name="viewport" content="width=device-width, initial-scale=1.0">。',
      referenceHint: '確認 content 含 width=device-width。',
      exampleCode: '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
      fileTarget: 'index.html',
      checks: [{ type: 'dom-attr-contains', label: 'viewport 含 width=device-width', selector: 'meta[name="viewport"]', attr: 'content', expected: 'width=device-width' }],
    },
    {
      stepNumber: 4,
      title: `設定頁面標題「${meta.title}」`,
      purpose: '與正式參考 HTML <title> 完全一致。',
      instructions: `將 <title> 設為「${meta.title}」。`,
      referenceHint: '注意標點符號與破折號。',
      exampleCode: `<title>${meta.title}</title>`,
      fileTarget: 'index.html',
      checks: [{ type: 'dom-text-includes', label: `title 含「${meta.title}」`, selector: 'title', expected: meta.title }],
    },
    {
      stepNumber: 5,
      title: '建立 <style> 區塊與 1024px 主容器',
      purpose: '建立官方規定之 #main 1024×768px 置中版型。',
      instructions: '在 <style> 設定 #main 寬度 1024px 與 margin: auto。',
      referenceHint: '正式檔使用 #main { width: 1024px; height: 768px; margin: auto; }。',
      exampleCode: '<style>\n  #main { width: 1024px; height: 768px; margin: auto; }\n</style>',
      fileTarget: 'index.html',
      checks: [
        { type: 'css-rule', label: '設定 #main 寬度 1024px', pattern: 'width\\s*:\\s*1024px' },
        { type: 'css-rule', label: '設定水平置中 margin auto', pattern: 'margin\\s*:[^;]*auto' },
      ],
    },
    {
      stepNumber: 6,
      title: '設定背景色與全域樣式',
      purpose: '符合題組配色規範。',
      instructions: `設定頁面背景樣式（參考：${meta.primaryBg}）。`,
      referenceHint: '於 body 或 #main 規則中加入 background 屬性。',
      exampleCode: `<style>\n  body { background: ${meta.primaryBg}; }\n</style>`,
      fileTarget: 'index.html',
      checks: [{ type: 'css-rule', label: '含 background 設定', pattern: 'background(-color)?\\s*:' }],
    },
    {
      stepNumber: 7,
      title: '建立 #main 主區塊',
      purpose: '包覆頁首、選單、內容與頁尾四大區域。',
      instructions: '在 <body> 內建立 id="main" 的 div 容器。',
      referenceHint: '<div id="main">...</div>',
      exampleCode: '<div id="main"></div>',
      fileTarget: 'index.html',
      checks: [{ type: 'dom-selector', label: '存在 #main 容器', selector: '#main' }],
    },
    {
      stepNumber: 8,
      title: '建立頂端標題區 #top',
      purpose: '承載題組橫幅標題或標誌圖檔。',
      instructions: '在 #main 內建立 id="top" 區塊。',
      referenceHint: '<div id="top">...</div>',
      exampleCode: '<div id="top">...</div>',
      fileTarget: 'index.html',
      checks: [{ type: 'dom-selector', label: '存在 #top 區域', selector: '#top' }],
    },
    {
      stepNumber: 9,
      title: '設定回首頁連結',
      purpose: '點選網站標題區可返回首頁。',
      instructions: '在 #top 內加入指向 ./index.html 的 <a>。',
      referenceHint: '避免使用空 href="#"。',
      exampleCode: `<div id="top"><a href="./index.html">${meta.title}</a></div>`,
      fileTarget: 'index.html',
      checks: [{ type: 'dom-attr-contains', label: '含 index.html 返回連結', selector: '#top a', attr: 'href', expected: 'index.html' }],
    },
    {
      stepNumber: 10,
      title: `建立${meta.extraSectionLabel}`,
      purpose: '建置本題組核心導覽／展示區塊。',
      instructions: `建立符合題組 ${taskId} 規格的 ${meta.extraSectionLabel}。`,
      referenceHint: '可使用對應 HTML 元素與 class/id。',
      exampleCode: meta.extraSnippet,
      fileTarget: 'index.html',
      checks: [{ type: 'dom-selector', label: `存在 ${meta.extraSectionLabel}`, selector: meta.extraSelector }],
    },
    {
      stepNumber: 11,
      title: '設定子頁面導覽超連結與 target',
      purpose: `點選導覽後於 iframe (${meta.iframeName}) 內切換子頁。`,
      instructions: `建立 <a href="${meta.subpageLink}" target="${meta.iframeName}">${meta.subpageLabel}</a>。`,
      referenceHint: 'target 屬性必須與下方 iframe 的 name 完全相符。',
      exampleCode: `<a href="${meta.subpageLink}" target="${meta.iframeName}">${meta.subpageLabel}</a>`,
      fileTarget: 'index.html',
      checks: [
        { type: 'dom-attr-contains', label: `連結指向 ${meta.subpageLink}`, selector: 'a[target]', attr: 'href', expected: meta.subpageLink },
        { type: 'dom-attr-equals', label: `target 為 ${meta.iframeName}`, selector: 'a[target]', attr: 'target', expected: meta.iframeName },
      ],
    },
    {
      stepNumber: 12,
      title: `建立內容框架 iframe (${meta.iframeName})`,
      purpose: '預設載入題組主要內容子頁面。',
      instructions: `建立 <iframe src="${meta.iframeSrc}" name="${meta.iframeName}"></iframe>。`,
      referenceHint: '確認 src 路徑與 name 拼字完全一致。',
      exampleCode: `<iframe src="${meta.iframeSrc}" name="${meta.iframeName}" frameborder="0"></iframe>`,
      fileTarget: 'index.html',
      checks: [
        { type: 'dom-attr-contains', label: `iframe src 指向 ${meta.iframeSrc}`, selector: 'iframe', attr: 'src', expected: meta.iframeSrc },
        { type: 'dom-attr-equals', label: `iframe name 為 ${meta.iframeName}`, selector: 'iframe', attr: 'name', expected: meta.iframeName },
      ],
    },
    {
      stepNumber: 13,
      title: meta.marqueeText ? '加入跑馬燈公告文字' : '設定表格 border-collapse 樣式',
      purpose: meta.marqueeText ? '依規定呈現跑馬燈宣傳訊息。' : '確保運動廣場表格框線合併無雙線間隙。',
      instructions: meta.marqueeText
        ? `加入 <marquee>${meta.marqueeText}</marquee>。`
        : '在 <style> 加入 table { border-collapse: collapse; width: 100%; }。',
      referenceHint: meta.marqueeText ? '注意文字完整無錯漏。' : '使用 border-collapse: collapse。',
      exampleCode: meta.marqueeText
        ? `<marquee>${meta.marqueeText}</marquee>`
        : '<style>\n  table { width: 100%; border-collapse: collapse; }\n</style>',
      fileTarget: 'index.html',
      checks: meta.marqueeText
        ? [{ type: 'dom-selector', label: '包含 marquee 元素', selector: 'marquee' }]
        : [{ type: 'css-rule', label: '包含 border-collapse: collapse', pattern: 'border-collapse\\s*:\\s*collapse' }],
    },
    {
      stepNumber: 14,
      title: meta.hasTable ? '建立 table 排版與儲存格結構' : '建立商品／展示超連結與圖片 alt',
      purpose: meta.hasTable ? '對齊正式參考檔的表格結構。' : '確保無表格頁面的圖文結構與替代文字完整。',
      instructions: meta.hasTable
        ? '加入包含 <tr> 與 <td> 的 <table>。'
        : '加入帶有 alt 屬性的 <img> 圖片標籤。',
      referenceHint: meta.hasTable ? '需同時包含 table、tr、td。' : 'img 必須有非空 src 與 alt。',
      exampleCode: meta.hasTable
        ? '<table>\n  <tr><td>項目內容</td></tr>\n</table>'
        : '<img src="./images/0401.jpg" alt="網路行銷購物網">',
      fileTarget: 'index.html',
      checks: meta.hasTable
        ? [
            { type: 'dom-selector', label: '含 table', selector: 'table' },
            { type: 'dom-selector', label: '含 tr', selector: 'tr' },
            { type: 'dom-selector', label: '含 td', selector: 'td' },
          ]
        : [{ type: 'dom-selector', label: '含 img 圖片元素', selector: 'img[alt]' }],
    },
    {
      stepNumber: 15,
      title: meta.hasAudio ? `整合音檔素材 (${meta.hasAudio})` : '確認圖片素材路徑與 alt',
      purpose: meta.hasAudio ? '題組素材規定提供背景音樂／下載連結。' : '確認題組二所有運動圖示路徑正確。',
      instructions: meta.hasAudio
        ? `在頁面中提供 <audio> 或下載連結指向 ${meta.hasAudio}。`
        : '在頁面中加入 <img> 並填寫正確相對路徑與 alt。',
      referenceHint: meta.hasAudio ? '可使用 <audio controls src="..."> 或 <a> 下載連結。' : '例：./images/logo.png。',
      exampleCode: meta.hasAudio
        ? `<audio controls src="${meta.hasAudio}"></audio>`
        : '<img src="./images/logo.png" alt="運動廣場連結網">',
      fileTarget: 'index.html',
      checks: meta.hasAudio
        ? [{ type: 'dom-text-includes', label: `引用 ${meta.hasAudio.split('/').pop()}`, expected: meta.hasAudio.split('/').pop() || 'mp3' }]
        : [{ type: 'dom-selector', label: '含 img 並帶 alt 屬性', selector: 'img[alt]' }],
    },
    {
      stepNumber: 16,
      title: meta.hasScript ? '引入 jQuery 與相簿互動腳本' : '撰寫 hover 互動樣式',
      purpose: meta.hasScript ? '支援題組五書曼旅遊相簿切換效果。' : '提升選單滑鼠移入回饋。',
      instructions: meta.hasScript
        ? '加入 <script src="./jquery-2.1.4.min.js"></script> 與互動函式。'
        : '在 CSS 中加入 :hover 樣式規則。',
      referenceHint: meta.hasScript ? '確認 script 標籤正確閉合。' : '例：a:hover { color: #0000FF; }',
      exampleCode: meta.hasScript
        ? '<script src="./jquery-2.1.4.min.js"></script>\n<script>function showImg(n) { return n; }</script>'
        : '<style>\n  a:hover { background: #FFFF00; }\n</style>',
      fileTarget: 'index.html',
      checks: meta.hasScript
        ? [{ type: 'js-pattern', label: '含 script 標籤與函式', pattern: '<script[^>]*>[\\s\\S]*' }]
        : [{ type: 'css-rule', label: '含 :hover 互動規則', pattern: ':hover\\s*\\{' }],
    },
    {
      stepNumber: 17,
      title: '建立頁尾版權與設計維護宣告',
      purpose: '符合丙級術科全題組共同頁尾格式要求。',
      instructions: '在頁面下方加入「網頁設計及維護：」文字。',
      referenceHint: '可使用 <div id="footer"> 或 <footer>。',
      exampleCode: '<div id="footer">網頁設計及維護：XX○○○</div>',
      fileTarget: 'index.html',
      checks: [{ type: 'dom-text-includes', label: '含「網頁設計及維護：」', expected: '網頁設計及維護：' }],
    },
    {
      stepNumber: 18,
      title: '子頁連結相對路徑檢查',
      purpose: '避免考場伺服器或本機 file:// 開啟子頁面時 404。',
      instructions: '確認所有 <a> 與 <iframe> 的相對路徑均使用 ./ 或合法相對目錄。',
      referenceHint: '勿寫死 C:\\Users\\... 本機絕對路徑。',
      exampleCode: `<a href="${meta.subpageLink}" target="${meta.iframeName}">${meta.subpageLabel}</a>`,
      fileTarget: 'index.html',
      checks: [{ type: 'dom-attr-contains', label: '連結為相對路徑', selector: 'a[href]', attr: 'href', expected: './' }],
    },
    {
      stepNumber: 19,
      title: '預覽排版與色彩對比檢查（人工）',
      purpose: '確認視覺比例、文字對齊、無溢出與捲軸。',
      instructions: '觀察即時預覽視窗，確認與題本參考樣式一致且無文字截斷。',
      referenceHint: '視覺對齊須由教師或學生人工複核。',
      exampleCode: '<!-- 人工檢核：寬度 1024px、圖片比例、字體大小、色系 -->',
      fileTarget: 'index.html',
      manualReviewRequired: true,
      checks: [{ type: 'manual-review', label: '預覽排版與視覺比例複核' }],
    },
    {
      stepNumber: 20,
      title: '題組最終繳交前總檢查（人工）',
      purpose: '確認資料夾結構、檔名大小寫與素材完整性。',
      instructions: '逐項確認主目錄、images、子頁面連結、音樂與版權日期。',
      referenceHint: '完成後可切換至「正式計時模擬模式」挑戰。',
      exampleCode: '<!-- 人工終檢完成 -->',
      fileTarget: 'index.html',
      manualReviewRequired: true,
      checks: [{ type: 'manual-review', label: '最終檔名與連結人工總檢' }],
    },
  ];
}

export const PRACTICAL_STEP_CURRICULA: PracticalTaskCurriculum[] = [
  {
    taskId: 1,
    taskCode: '104301',
    examCode: '17300-104301',
    title: '題組一：校園社團介紹網',
    defaultExamMinutes: 120,
    examTimeConfirmed: false,
    examTimeNote: '正式模擬時限尚待教師確認（目前提供可自訂分鐘欄位）',
    steps: makeTask1Steps(),
  },
  {
    taskId: 2,
    taskCode: '104302',
    examCode: '17300-104302',
    title: '題組二：運動廣場連結網',
    defaultExamMinutes: 120,
    examTimeConfirmed: false,
    examTimeNote: '正式模擬時限尚待教師確認（目前提供可自訂分鐘欄位）',
    steps: makeStandardizedSteps(2, {
      code: '104302',
      title: '勞動部勞動力發展署─運動廣場連結網',
      lang: 'zh-TW',
      iframeName: 'sports',
      iframeSrc: './results/main.html',
      hasTable: true,
      primaryBg: '#42413C',
      extraSectionLabel: '運動選單表格區塊',
      extraSnippet: '<table id="menu"><tr><td><a href="./results/baseball.html" target="sports">棒球天地</a></td></tr></table>',
      extraSelector: 'table',
      subpageLink: './results/baseball.html',
      subpageLabel: '棒球天地',
    }),
  },
  {
    taskId: 3,
    taskCode: '104303',
    examCode: '17300-104303',
    title: '題組三：國家公園介紹網',
    defaultExamMinutes: 120,
    examTimeConfirmed: false,
    examTimeNote: '正式模擬時限尚待教師確認（目前提供可自訂分鐘欄位）',
    steps: makeStandardizedSteps(3, {
      code: '104303',
      title: '國家公園介紹網',
      lang: 'zh-TW',
      marqueeText: '歡迎光臨國家公園介紹網，本網站有詳細的國家公園介紹哦！',
      iframeName: 'parkFrame',
      iframeSrc: './park/yangmingshan.html',
      hasTable: true,
      hasAudio: './others/park.mp3',
      primaryBg: '#FFFFCC',
      extraSectionLabel: '國家公園選單區塊',
      extraSnippet: '<div id="left"><a href="./park/yangmingshan.html" target="parkFrame">陽明山國家公園</a></div>',
      extraSelector: '#left',
      subpageLink: './park/yangmingshan.html',
      subpageLabel: '陽明山國家公園',
    }),
  },
  {
    taskId: 4,
    taskCode: '104304',
    examCode: '17300-104304',
    title: '題組四：網路行銷購物網',
    defaultExamMinutes: 120,
    examTimeConfirmed: false,
    examTimeNote: '正式模擬時限尚待教師確認（目前提供可自訂分鐘欄位）',
    steps: makeStandardizedSteps(4, {
      code: '104304',
      title: '網路行銷購物網',
      lang: 'zh-TW',
      marqueeText: '大家來購物網！精品商品特價大拍賣！',
      iframeName: 'shopFrame',
      iframeSrc: './main.html',
      hasTable: false,
      hasAudio: './music/0401.mp3',
      primaryBg: '#FFFFFF',
      extraSectionLabel: '商品分類選單區塊',
      extraSnippet: '<div id="marquee"><marquee>大家來購物網！精品商品特價大拍賣！</marquee></div>',
      extraSelector: '#marquee',
      subpageLink: './results/leather1.html',
      subpageLabel: '流行皮件',
    }),
  },
  {
    taskId: 5,
    taskCode: '104305',
    examCode: '17300-104305',
    title: '題組五：書曼的旅遊相簿',
    defaultExamMinutes: 120,
    examTimeConfirmed: false,
    examTimeNote: '正式模擬時限尚待教師確認（目前提供可自訂分鐘欄位）',
    steps: makeStandardizedSteps(5, {
      code: '104305',
      title: '書曼的旅遊相簿',
      lang: 'zh-TW',
      marqueeText: '歡迎來到書曼的旅遊相簿，本網站有我的旅遊照片紀錄！',
      iframeName: 'albumFrame',
      iframeSrc: './main.html',
      hasTable: true,
      hasAudio: './music/0501.mp3',
      hasScript: true,
      primaryBg: '#333333',
      extraSectionLabel: '左側旅遊相簿選單 (#left)',
      extraSnippet: '<div id="left"><a href="./album5/album5.html" target="albumFrame">金門逍遙遊</a></div>',
      extraSelector: '#left',
      subpageLink: './album5/album5.html',
      subpageLabel: '金門逍遙遊',
    }),
  },
];

export function getPracticalCurriculum(taskId: number): PracticalTaskCurriculum {
  return PRACTICAL_STEP_CURRICULA.find((c) => c.taskId === taskId) || PRACTICAL_STEP_CURRICULA[0];
}
