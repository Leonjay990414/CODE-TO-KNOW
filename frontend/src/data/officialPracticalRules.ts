/**
 * CODE TO KNOW (碼上學) - 網頁設計丙級 (17300) 官方術科評測規則庫
 * 
 * 任務代號：CTK-CORE-01-INT-009-B-02
 * 依據規範：
 * 1. 勞動部勞動力發展署技能檢定中心 173003B12 術科試題規範
 * 2. 173003B13 檢定用檔案與素材清單
 * 3. INT-009-A (R2.1 FINAL DECISION) 自動評測與安全防護規格
 * 4. INT-009-B-01 靜態 DOMParser 核心評測引擎
 * 
 * 核心原則：
 * - 嚴格可追溯：所有評測規則均 100% 追溯至勞動部官方試題說明與防呆點。
 * - 無編造規則：未經官方規範證實之檢查項目一律不納入或標記 NEEDS VERIFICATION。
 * - 任務隔離：題組一、題組二、題組三、題組四、題組五獨立命名空間，杜絕跨題混用。
 * - 安全評測：相容靜態 DOMParser 引擎（DOM_QUERY, CODE_REGEX, TEXT_CONTENT, COMPUTED_STYLE），絕不執行 JavaScript。
 */

import {
  TestCaseRule,
  CheckStrategy,
  EvaluationInput,
  EvaluationSummaryDto,
  EvaluationEngineOptions,
  evaluateStaticHtml,
} from '../utils/staticEvaluationEngine';

// ============================================================================
// 一、官方評測規則型別定義 (Official Practical Rule Interfaces)
// ============================================================================

export interface OfficialTaskRule extends TestCaseRule {
  /** 題組數字編號 (1 至 5) */
  taskId: number;
  /** 官方試題代碼 (例如 17300-104301) */
  taskCode: string;
  /** 規則別名 / 繁體中文名稱 (相容 name) */
  ruleName: string;
  /** 詳細規則說明與官方標準 */
  description: string;
  /** 評測策略別名 (相容 strategy) */
  evaluationStrategy: CheckStrategy;
  /** 官方規範來源出處 (精確追溯條款) */
  sourceReference: string;
  /** 是否啟用此評測規則 */
  enabled: boolean;
  /** 是否需要人工評閱介入 (預設 false) */
  manualReviewRequired?: boolean;
}

// ============================================================================
// 二、五大題組官方評測規則定義
// ============================================================================

/**
 * 題組一：17300-104301 校園社團介紹網
 * 官方出處：勞動部 173003B12 試題 104301
 */
export const TASK_104301_RULES: OfficialTaskRule[] = [
  {
    ruleId: 'RULE-104301-LAYOUT',
    name: '首頁全站版面容器建立',
    ruleName: '首頁全站版面容器建立',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'FATAL',
    weight: 15,
    taskId: 1,
    taskCode: '17300-104301',
    description: '檢查首頁是否包含全站版面容器 (.layout-container)，符合 1024x768 水平置中基本架構',
    sourceReference: '173003B12 104301 參、測試說明 一、首頁設計 (一) 版面尺寸 1024×768 水平置中',
    enabled: true,
    selector: '.layout-container',
    passMessage: '全站版面容器 (.layout-container) 正確建立',
    failFeedback: {
      title: '缺少首頁版面容器',
      description: '未找到 class="layout-container" 之主要容器標籤。',
      suggestedFixZh: '請建立包裹整個首頁內容的容器，並賦予 class="layout-container"。',
      referenceStepNumber: 1,
    },
  },
  {
    ruleId: 'RULE-104301-HEADER-LOGO',
    name: '網站標題區 Logo 與替代文字',
    ruleName: '網站標題區 Logo 與替代文字',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'CRITICAL',
    weight: 15,
    taskId: 1,
    taskCode: '17300-104301',
    description: '檢查標題區包含 Logo 圖片且具備規範規定之替代文字',
    sourceReference: '173003B12 104301 參、測試說明 一、首頁設計 (二) 網站標題區需有校園社團介紹網主標題',
    enabled: true,
    selector: 'header img, .site-header img',
    attribute: 'alt',
    expectedValue: '國立科技高中校園社團介紹網',
    passMessage: '標題區 Logo 與 alt 屬性「國立科技高中校園社團介紹網」正確無誤',
    failFeedback: {
      title: 'Logo 圖片替代文字不符規範',
      description: '標題區 Logo 的 alt 屬性未設為「國立科技高中校園社團介紹網」。',
      suggestedFixZh: '請在標題區 <img> 標籤加入 alt="國立科技高中校園社團介紹網"。',
      referenceStepNumber: 2,
    },
  },
  {
    ruleId: 'RULE-104301-MARQUEE',
    name: '跑馬燈最新公告文字完全相符',
    ruleName: '跑馬燈最新公告文字完全相符',
    strategy: 'TEXT_CONTENT',
    evaluationStrategy: 'TEXT_CONTENT',
    severity: 'NORMAL',
    weight: 15,
    taskId: 1,
    taskCode: '17300-104301',
    description: '檢查跑馬燈文字無錯字、漏字（官方評分標準：錯漏字每一字扣 1 分）',
    sourceReference: '173003B12 104301 參、測試說明 一、首頁設計 (三) 動態文字廣告區跑馬燈',
    enabled: true,
    selector: '.marquee-bar',
    expectedValue: '歡迎光臨校園社團介紹網，參觀後請支持社團活動並熱烈參與',
    passMessage: '跑馬燈文字內容完全相符，無錯漏字',
    failFeedback: {
      title: '跑馬燈文字不符或有錯漏字',
      description: '跑馬燈文字未完全匹配官方規範文字「歡迎光臨校園社團介紹網，參觀後請支持社團活動並熱烈參與」。',
      suggestedFixZh: '請仔細核對跑馬燈文字，不得有任何錯別字或增刪標點。',
      referenceStepNumber: 3,
    },
  },
  {
    ruleId: 'RULE-104301-IFRAME-CONTENT',
    name: '網頁內容區 iframe 命名與預設頁面',
    ruleName: '網頁內容區 iframe 命名與預設頁面',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'FATAL',
    weight: 20,
    taskId: 1,
    taskCode: '17300-104301',
    description: '檢查網頁內容區包含 iframe 且名稱 name 為 content，預設載入 main.html',
    sourceReference: '173003B12 104301 參、測試說明 一、首頁設計 (五) 網頁內容區嵌入 iframe 名稱為 content',
    enabled: true,
    selector: 'iframe[name="content"]',
    attribute: 'src',
    expectedValue: 'main.html',
    passMessage: '網頁內容區 iframe 正確命名為 content 且預設載入 main.html',
    failFeedback: {
      title: '內容區 iframe 屬性不符合規範',
      description: '未找到 name="content" 且 src="main.html" 的內容展示框架。',
      suggestedFixZh: '請設定 <iframe name="content" src="main.html"></iframe>。',
      referenceStepNumber: 4,
    },
  },
  {
    ruleId: 'RULE-104301-NAV-TARGET',
    name: '吉他社超連結目標導向 content 框架',
    ruleName: '吉他社超連結目標導向 content 框架',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'CRITICAL',
    weight: 15,
    taskId: 1,
    taskCode: '17300-104301',
    description: '檢查選單中吉他社超連結的 target 是否設為 content，避免跳出全頁',
    sourceReference: '173003B12 104301 參、測試說明 二、社團介紹選單 (一) 超連結需連動 content 內容框架',
    enabled: true,
    selector: 'a[href="guitar_history.html"]',
    attribute: 'target',
    expectedValue: 'content',
    passMessage: '吉他社超連結目標正確設為 target="content"',
    failFeedback: {
      title: '選單超連結 target 屬性錯誤',
      description: '吉他社超連結 target 未設為 content，將導致點擊時跳出全頁或於新視窗開啟。',
      suggestedFixZh: '請在吉他社超連結加入 target="content"。',
      referenceStepNumber: 5,
    },
  },
  {
    ruleId: 'RULE-104301-FOOTER-TEXT',
    name: '頁尾版權與網頁設計維護標示',
    ruleName: '頁尾版權與網頁設計維護標示',
    strategy: 'CODE_REGEX',
    evaluationStrategy: 'CODE_REGEX',
    severity: 'NORMAL',
    weight: 10,
    taskId: 1,
    taskCode: '17300-104301',
    description: '檢查頁尾版權區包含「網頁設計及維護」文字規範標示',
    sourceReference: '173003B12 104301 參、測試說明 一、首頁設計 (六) 頁尾區標示網頁設計及維護',
    enabled: true,
    regexPattern: '網頁設計及維護',
    passMessage: '頁尾版權區正確標示「網頁設計及維護」',
    failFeedback: {
      title: '頁尾未標示網頁設計及維護文字',
      description: '頁尾版權區缺乏「網頁設計及維護」等關鍵標示。',
      suggestedFixZh: '請於頁尾區加入「網頁設計及維護：XX○○○」字樣。',
      referenceStepNumber: 6,
    },
  },
  {
    ruleId: 'RULE-104301-HTML-TITLE',
    name: '首頁網頁標題 (Title) 符合規範',
    ruleName: '首頁網頁標題 (Title) 符合規範',
    strategy: 'TEXT_CONTENT',
    evaluationStrategy: 'TEXT_CONTENT',
    severity: 'HINT',
    weight: 10,
    taskId: 1,
    taskCode: '17300-104301',
    description: '檢查首頁 title 標籤為「國立科技高中─校園社團介紹網」',
    sourceReference: '173003B12 104301 參、測試說明 一、首頁設計 首頁網頁標題規定',
    enabled: true,
    selector: 'title',
    expectedValue: '國立科技高中─校園社團介紹網',
    passMessage: '首頁 Title 標籤正確設定',
    failFeedback: {
      title: '網頁標題 (Title) 未符合規範',
      description: '網頁 title 未設定為「國立科技高中─校園社團介紹網」。',
      suggestedFixZh: '請於 <head> 內設定 <title>國立科技高中─校園社團介紹網</title>。',
      referenceStepNumber: 1,
    },
  },
];

/**
 * 題組二：17300-104302 運動廣場連結網
 * 官方出處：勞動部 173003B12 試題 104302
 */
export const TASK_104302_RULES: OfficialTaskRule[] = [
  {
    ruleId: 'RULE-104302-LAYOUT',
    name: '首頁版面主容器建立',
    ruleName: '首頁版面主容器建立',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'FATAL',
    weight: 15,
    taskId: 2,
    taskCode: '17300-104302',
    description: '檢查首頁具備 .layout-container 主版面容器 (1024px 水平置中)',
    sourceReference: '173003B12 104302 參、測試說明 一、首頁設計 (一) 1024×768 水平置中，背景 #FFFFFF',
    enabled: true,
    selector: '.layout-container',
    passMessage: '首頁主容器 (.layout-container) 正確建立',
    failFeedback: {
      title: '缺少首頁版面主容器',
      description: '未找到 class="layout-container" 之容器。',
      suggestedFixZh: '請建立 class="layout-container" 主容器包裹首頁內容。',
      referenceStepNumber: 1,
    },
  },
  {
    ruleId: 'RULE-104302-TITLE-TEXT',
    name: '網站標題文字內容相符',
    ruleName: '網站標題文字內容相符',
    strategy: 'TEXT_CONTENT',
    evaluationStrategy: 'TEXT_CONTENT',
    severity: 'CRITICAL',
    weight: 15,
    taskId: 2,
    taskCode: '17300-104302',
    description: '檢查標題區包含「運動廣場連結網」橫幅主標題文字',
    sourceReference: '173003B12 104302 參、測試說明 一、首頁設計 (二) 網站標題橫幅',
    enabled: true,
    selector: '.header-title, h1',
    expectedValue: '運動廣場連結網',
    passMessage: '網站標題文字「運動廣場連結網」正確設定',
    failFeedback: {
      title: '網站主標題文字錯誤',
      description: '未在標題區找到「運動廣場連結網」字樣。',
      suggestedFixZh: '請於標題區設置 <h1 class="header-title">運動廣場連結網</h1>。',
      referenceStepNumber: 2,
    },
  },
  {
    ruleId: 'RULE-104302-NAV-ITEMS',
    name: '選單區導覽超連結項目建立',
    ruleName: '選單區導覽超連結項目建立',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'CRITICAL',
    weight: 15,
    taskId: 2,
    taskCode: '17300-104302',
    description: '檢查選單區包含導覽超連結標籤',
    sourceReference: '173003B12 104302 參、測試說明 二、選單區 七大主題選單',
    enabled: true,
    selector: '.site-menu a, nav a',
    passMessage: '選單區導覽超連結正確設置',
    failFeedback: {
      title: '選單導覽項目缺失',
      description: '選單區未包含導覽超連結標籤。',
      suggestedFixZh: '請於導覽選單區 (<nav class="site-menu">) 設置七大主題超連結。',
      referenceStepNumber: 3,
    },
  },
  {
    ruleId: 'RULE-104302-NAV-TARGET-CONTENT',
    name: '健康天地超連結指定 target="content"',
    ruleName: '健康天地超連結指定 target="content"',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'CRITICAL',
    weight: 15,
    taskId: 2,
    taskCode: '17300-104302',
    description: '檢查健康天地超連結之 target 是否設為 content',
    sourceReference: '173003B12 104302 參、測試說明 二、選單區 點選選單於 content 內容區呈現',
    enabled: true,
    selector: 'a[href*="health.html"]',
    attribute: 'target',
    expectedValue: 'content',
    passMessage: '健康天地超連結正確設定 target="content"',
    failFeedback: {
      title: '超連結 target 未設為 content',
      description: '點選健康天地超連結未設定於 content 框架呈現。',
      suggestedFixZh: '請加入 target="content" 屬性。',
      referenceStepNumber: 4,
    },
  },
  {
    ruleId: 'RULE-104302-IFRAME-CONTENT',
    name: '內容區 iframe 命名為 content',
    ruleName: '內容區 iframe 命名為 content',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'FATAL',
    weight: 20,
    taskId: 2,
    taskCode: '17300-104302',
    description: '檢查網頁內容區是否包含 iframe name="content"',
    sourceReference: '173003B12 104302 參、測試說明 一、首頁設計 (四) 內容區寬度 1024×460 iframe name="content"',
    enabled: true,
    selector: 'iframe[name="content"]',
    attribute: 'name',
    expectedValue: 'content',
    passMessage: '內容展示 iframe 正確命名為 content',
    failFeedback: {
      title: '內容區 iframe 命名錯誤',
      description: '未找到 name="content" 之 iframe。',
      suggestedFixZh: '請設置 <iframe name="content" ...></iframe>。',
      referenceStepNumber: 5,
    },
  },
  {
    ruleId: 'RULE-104302-FOOTER-MAINTAIN',
    name: '頁尾設計維護標記',
    ruleName: '頁尾設計維護標記',
    strategy: 'CODE_REGEX',
    evaluationStrategy: 'CODE_REGEX',
    severity: 'NORMAL',
    weight: 10,
    taskId: 2,
    taskCode: '17300-104302',
    description: '檢查頁尾包含網頁設計及維護字樣',
    sourceReference: '173003B12 104302 參、測試說明 一、首頁設計 (五) 頁尾區維護與更新日期',
    enabled: true,
    regexPattern: '網頁設計及維護',
    passMessage: '頁尾包含網頁設計及維護標示',
    failFeedback: {
      title: '缺少頁尾維護標記',
      description: '頁尾未包含「網頁設計及維護」標示。',
      suggestedFixZh: '請於頁尾區加入「網頁設計及維護：XX○○○」。',
      referenceStepNumber: 6,
    },
  },
  {
    ruleId: 'RULE-104302-HTML-TITLE',
    name: '網頁 Title 符合官方規定',
    ruleName: '網頁 Title 符合官方規定',
    strategy: 'TEXT_CONTENT',
    evaluationStrategy: 'TEXT_CONTENT',
    severity: 'HINT',
    weight: 10,
    taskId: 2,
    taskCode: '17300-104302',
    description: '檢查網頁 title 為「勞動部勞動力發展署─運動廣場連結網」',
    sourceReference: '173003B12 104302 參、測試說明 一、首頁設計 首頁網頁標題',
    enabled: true,
    selector: 'title',
    expectedValue: '勞動部勞動力發展署─運動廣場連結網',
    passMessage: '網頁 title 符合官方標準',
    failFeedback: {
      title: '網頁標題 (Title) 不符合規範',
      description: '首頁 title 未設為「勞動部勞動力發展署─運動廣場連結網」。',
      suggestedFixZh: '請將 <title> 設為「勞動部勞動力發展署─運動廣場連結網」。',
      referenceStepNumber: 1,
    },
  },
];

/**
 * 題組三：17300-104303 國家公園介紹網
 * 官方出處：勞動部 173003B12 試題 104303
 */
export const TASK_104303_RULES: OfficialTaskRule[] = [
  {
    ruleId: 'RULE-104303-LAYOUT',
    name: '全站版面容器建立',
    ruleName: '全站版面容器建立',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'FATAL',
    weight: 15,
    taskId: 3,
    taskCode: '17300-104303',
    description: '檢查全站版面容器 (.layout-container) 存在',
    sourceReference: '173003B12 104303 參、測試說明 一、首頁設計 (一) 全站版面 1024×768 置中',
    enabled: true,
    selector: '.layout-container',
    passMessage: '全站版面容器正確建立',
    failFeedback: {
      title: '缺少版面容器',
      description: '未找到 class="layout-container" 之容器。',
      suggestedFixZh: '請建立包裹網頁的 .layout-container 容器。',
      referenceStepNumber: 1,
    },
  },
  {
    ruleId: 'RULE-104303-HEADER-BANNER',
    name: '標題區輪播圖片容器',
    ruleName: '標題區輪播圖片容器',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'CRITICAL',
    weight: 15,
    taskId: 3,
    taskCode: '17300-104303',
    description: '檢查標題區包含 banner 輪播圖片元素',
    sourceReference: '173003B12 104303 參、測試說明 一、首頁設計 (二) 網站標題區輪播圖片',
    enabled: true,
    selector: '#banner-img, .carousel-container img',
    passMessage: '標題區輪播圖片元素正確設置',
    failFeedback: {
      title: '缺少輪播圖片元素',
      description: '標題區未找到輪播圖片元素 (#banner-img)。',
      suggestedFixZh: '請設置 <img id="banner-img" ...> 供輪播切換。',
      referenceStepNumber: 2,
    },
  },
  {
    ruleId: 'RULE-104303-MARQUEE',
    name: '跑馬燈詳細文字內容完全相符',
    ruleName: '跑馬燈詳細文字內容完全相符',
    strategy: 'TEXT_CONTENT',
    evaluationStrategy: 'TEXT_CONTENT',
    severity: 'NORMAL',
    weight: 15,
    taskId: 3,
    taskCode: '17300-104303',
    description: '檢查跑馬燈文字為「歡迎進入國家公園介紹網，本網站有詳細的國家公園介紹哦！」',
    sourceReference: '173003B12 104303 參、測試說明 一、首頁設計 (三) 跑馬燈動態文字區',
    enabled: true,
    selector: '.marquee-bar',
    expectedValue: '歡迎進入國家公園介紹網，本網站有詳細的國家公園介紹哦！',
    passMessage: '跑馬燈文字無錯漏字',
    failFeedback: {
      title: '跑馬燈文字錯誤',
      description: '跑馬燈文字未完全匹配官方試題說明。',
      suggestedFixZh: '請核對跑馬燈文字：「歡迎進入國家公園介紹網，本網站有詳細的國家公園介紹哦！」。',
      referenceStepNumber: 3,
    },
  },
  {
    ruleId: 'RULE-104303-SIDEBAR-TABLE',
    name: '左側選單表格結構',
    ruleName: '左側選單表格結構',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'NORMAL',
    weight: 15,
    taskId: 3,
    taskCode: '17300-104303',
    description: '檢查左側選單區使用表格排版國家公園清單',
    sourceReference: '173003B12 104303 參、測試說明 二、選單區 表格排版七列一欄',
    enabled: true,
    selector: '.menu-table tr, aside table tr',
    passMessage: '左側選單表格結構正確建立',
    failFeedback: {
      title: '缺少選單表格結構',
      description: '未在選單區找到表格排版元素。',
      suggestedFixZh: '請於選單區使用 table 排版國家公園選單按鈕。',
      referenceStepNumber: 4,
    },
  },
  {
    ruleId: 'RULE-104303-DOWNLOAD-LINK',
    name: 'park.mp3 檔案下載與 download 屬性',
    ruleName: 'park.mp3 檔案下載與 download 屬性',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'CRITICAL',
    weight: 20,
    taskId: 3,
    taskCode: '17300-104303',
    description: '檢查 park.mp3 下載超連結具備 download 屬性，能正確觸發下載視窗',
    sourceReference: '173003B12 104303 參、測試說明 二、選單區 檔案下載超連結需提供 park.mp3 下載',
    enabled: true,
    selector: 'a[href*="park.mp3"]',
    attribute: 'download',
    passMessage: 'park.mp3 下載連結具備 download 屬性',
    failFeedback: {
      title: '下載連結缺少 download 屬性',
      description: 'a[href*="park.mp3"] 未包含 download 屬性，可能無法彈出下載對話框。',
      suggestedFixZh: '請在下載超連結加入 download 屬性：<a href="park.mp3" download>檔案下載</a>。',
      referenceStepNumber: 5,
    },
  },
  {
    ruleId: 'RULE-104303-IFRAME-CONTENT',
    name: '內容框架 iframe 命名為 content',
    ruleName: '內容框架 iframe 命名為 content',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'FATAL',
    weight: 10,
    taskId: 3,
    taskCode: '17300-104303',
    description: '檢查內容區包含 iframe name="content"',
    sourceReference: '173003B12 104303 參、測試說明 一、首頁設計 (四) 網頁內容區 iframe 命名 content',
    enabled: true,
    selector: 'iframe[name="content"]',
    attribute: 'name',
    expectedValue: 'content',
    passMessage: '內容框架正確命名為 content',
    failFeedback: {
      title: 'iframe 未命名為 content',
      description: '未找到 name="content" 之內容框架。',
      suggestedFixZh: '請設置 <iframe name="content" ...></iframe>。',
      referenceStepNumber: 6,
    },
  },
  {
    ruleId: 'RULE-104303-HTML-TITLE',
    name: '首頁 Title 標籤',
    ruleName: '首頁 Title 標籤',
    strategy: 'TEXT_CONTENT',
    evaluationStrategy: 'TEXT_CONTENT',
    severity: 'HINT',
    weight: 10,
    taskId: 3,
    taskCode: '17300-104303',
    description: '檢查首頁 title 標籤為「國家公園介紹網」',
    sourceReference: '173003B12 104303 參、測試說明 一、首頁設計 首頁網頁標題',
    enabled: true,
    selector: 'title',
    expectedValue: '國家公園介紹網',
    passMessage: '首頁 title 正確設定為「國家公園介紹網」',
    failFeedback: {
      title: '網頁標題錯誤',
      description: '首頁 title 未設為「國家公園介紹網」。',
      suggestedFixZh: '請設定 <title>國家公園介紹網</title>。',
      referenceStepNumber: 1,
    },
  },
];

/**
 * 題組四：17300-104304 網路行銷購物網
 * 官方出處：勞動部 173003B12 試題 104304
 */
export const TASK_104304_RULES: OfficialTaskRule[] = [
  {
    ruleId: 'RULE-104304-AUDIO-AUTOPLAY',
    name: '背景音樂 0401.mp3 自動播放屬性',
    ruleName: '背景音樂 0401.mp3 自動播放屬性',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'CRITICAL',
    weight: 15,
    taskId: 4,
    taskCode: '17300-104304',
    description: '檢查背景音樂具備 autoplay 屬性（官方扣分地雷：背景音樂未自動播放）',
    sourceReference: '173003B12 104304 參、測試說明 一、首頁設計 (一) 自動循環播放背景音樂 0401.mp3',
    enabled: true,
    selector: 'audio[src*="0401.mp3"]',
    attribute: 'autoplay',
    passMessage: '背景音樂 0401.mp3 已具備 autoplay 屬性',
    failFeedback: {
      title: '背景音樂未設定自動播放',
      description: '未在 audio 標籤找到 autoplay 屬性。',
      suggestedFixZh: '請在 audio 標籤加入 autoplay 屬性。',
      referenceStepNumber: 1,
    },
  },
  {
    ruleId: 'RULE-104304-AUDIO-LOOP',
    name: '背景音樂 0401.mp3 循環播放屬性',
    ruleName: '背景音樂 0401.mp3 循環播放屬性',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'NORMAL',
    weight: 10,
    taskId: 4,
    taskCode: '17300-104304',
    description: '檢查背景音樂具備 loop 循環播放屬性',
    sourceReference: '173003B12 104304 參、測試說明 一、首頁設計 (一) 音樂持續循環播放',
    enabled: true,
    selector: 'audio[src*="0401.mp3"]',
    attribute: 'loop',
    passMessage: '背景音樂 0401.mp3 已具備 loop 屬性',
    failFeedback: {
      title: '背景音樂未設定循環播放',
      description: '未在 audio 標籤找到 loop 屬性。',
      suggestedFixZh: '請在 audio 標籤加入 loop 屬性。',
      referenceStepNumber: 1,
    },
  },
  {
    ruleId: 'RULE-104304-LAYOUT',
    name: '首頁全站版面容器建立',
    ruleName: '首頁全站版面容器建立',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'FATAL',
    weight: 15,
    taskId: 4,
    taskCode: '17300-104304',
    description: '檢查首頁具備 .layout-container 主容器',
    sourceReference: '173003B12 104304 參、測試說明 一、首頁設計 (二) 1024×768 水平置中',
    enabled: true,
    selector: '.layout-container',
    passMessage: '首頁全站容器 (.layout-container) 正確建立',
    failFeedback: {
      title: '缺少全站版面容器',
      description: '未找到 class="layout-container" 之容器。',
      suggestedFixZh: '請建立 class="layout-container" 之容器。',
      referenceStepNumber: 2,
    },
  },
  {
    ruleId: 'RULE-104304-MARQUEE',
    name: '跑馬燈特價拍賣文字完全相符',
    ruleName: '跑馬燈特價拍賣文字完全相符',
    strategy: 'TEXT_CONTENT',
    evaluationStrategy: 'TEXT_CONTENT',
    severity: 'NORMAL',
    weight: 15,
    taskId: 4,
    taskCode: '17300-104304',
    description: '檢查跑馬燈文字無錯漏字：「大家來購物網！精品商品特價大拍賣！要買要快！」',
    sourceReference: '173003B12 104304 參、測試說明 一、首頁設計 (三) 跑馬燈文字',
    enabled: true,
    selector: '.marquee-bar',
    expectedValue: '大家來購物網！精品商品特價大拍賣！要買要快！',
    passMessage: '跑馬燈促銷文字全字完全相符',
    failFeedback: {
      title: '跑馬燈文字不符規範',
      description: '跑馬燈文字未完全匹配官方規範文字「大家來購物網！精品商品特價大拍賣！要買要快！」。',
      suggestedFixZh: '請仔細校對跑馬燈文字內容。',
      referenceStepNumber: 3,
    },
  },
  {
    ruleId: 'RULE-104304-PRODUCT-TABLE',
    name: '內容區 3x3 商品展示表格',
    ruleName: '內容區 3x3 商品展示表格',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'CRITICAL',
    weight: 15,
    taskId: 4,
    taskCode: '17300-104304',
    description: '檢查內容區包含商品展示表格 (.product-table)',
    sourceReference: '173003B12 104304 參、測試說明 二、網頁內容區 3×3 表格圖文展示',
    enabled: true,
    selector: '.product-table tr, table.product-table tr',
    passMessage: '內容區商品展示表格正確建立',
    failFeedback: {
      title: '缺少商品展示表格',
      description: '未在內容區找到 class="product-table" 之表格。',
      suggestedFixZh: '請建立 3×3 商品展示表格 (<table class="product-table">)。',
      referenceStepNumber: 4,
    },
  },
  {
    ruleId: 'RULE-104304-BLANK-LINK',
    name: '真皮皮包商品超連結以全新視窗開啟 target="_blank"',
    ruleName: '真皮皮包商品超連結以全新視窗開啟 target="_blank"',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'CRITICAL',
    weight: 15,
    taskId: 4,
    taskCode: '17300-104304',
    description: '檢查皮包超連結是否設定 target="_blank"（官方扣分地雷：未於全新視窗開啟）',
    sourceReference: '173003B12 104304 參、測試說明 二、網頁內容區 點選皮包/短夾以全新視窗開啟',
    enabled: true,
    selector: 'a[href*="leather1.html"]',
    attribute: 'target',
    expectedValue: '_blank',
    passMessage: '真皮皮包超連結已正確設定 target="_blank"',
    failFeedback: {
      title: '皮包超連結未設為全新視窗開啟',
      description: 'a[href*="leather1.html"] 之 target 未設為 "_blank"。',
      suggestedFixZh: '請在超連結加入 target="_blank"。',
      referenceStepNumber: 5,
    },
  },
  {
    ruleId: 'RULE-104304-MESSAGE-LINK',
    name: '頁尾訪客留言版超連結',
    ruleName: '頁尾訪客留言版超連結',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'NORMAL',
    weight: 15,
    taskId: 4,
    taskCode: '17300-104304',
    description: '檢查頁尾包含訪客留言版超連結 (message.html)',
    sourceReference: '173003B12 104304 參、測試說明 三、頁尾區 訪客留言版超連結',
    enabled: true,
    selector: 'a[href*="message.html"]',
    passMessage: '頁尾包含訪客留言版超連結',
    failFeedback: {
      title: '缺少訪客留言版超連結',
      description: '未在頁尾找到指向 message.html 之超連結。',
      suggestedFixZh: '請設置 <a href="results/message.html" target="content">訪客留言版</a>。',
      referenceStepNumber: 6,
    },
  },
];

/**
 * 題組五：17300-104305 書曼的旅遊相簿
 * 官方出處：勞動部 173003B12 試題 104305
 */
export const TASK_104305_RULES: OfficialTaskRule[] = [
  {
    ruleId: 'RULE-104305-AUDIO-AUTOPLAY',
    name: '背景音樂 0501.mp3 自動播放屬性',
    ruleName: '背景音樂 0501.mp3 自動播放屬性',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'CRITICAL',
    weight: 15,
    taskId: 5,
    taskCode: '17300-104305',
    description: '檢查背景音樂具備 autoplay 屬性（官方扣分地雷：背景音樂未自動播放）',
    sourceReference: '173003B12 104305 參、測試說明 一、首頁設計 (一) 自動循環播放背景音樂 0501.mp3',
    enabled: true,
    selector: 'audio[src*="0501.mp3"]',
    attribute: 'autoplay',
    passMessage: '背景音樂 0501.mp3 已具備 autoplay 屬性',
    failFeedback: {
      title: '背景音樂未設定自動播放',
      description: '未在 audio 標籤找到 autoplay 屬性。',
      suggestedFixZh: '請在 audio 標籤加入 autoplay 屬性。',
      referenceStepNumber: 1,
    },
  },
  {
    ruleId: 'RULE-104305-LAYOUT',
    name: '首頁全站版面容器建立',
    ruleName: '首頁全站版面容器建立',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'FATAL',
    weight: 15,
    taskId: 5,
    taskCode: '17300-104305',
    description: '檢查全站版面容器 (.layout-container) 存在',
    sourceReference: '173003B12 104305 參、測試說明 一、首頁設計 (二) 1024×768 水平置中，背景 #FFFFCC',
    enabled: true,
    selector: '.layout-container',
    passMessage: '全站容器 (.layout-container) 正確建立',
    failFeedback: {
      title: '缺少全站版面容器',
      description: '未找到 class="layout-container" 之容器。',
      suggestedFixZh: '請建立包裹網頁的 .layout-container 容器。',
      referenceStepNumber: 2,
    },
  },
  {
    ruleId: 'RULE-104305-MARQUEE',
    name: '跑馬燈旅遊相簿文字完全相符',
    ruleName: '跑馬燈旅遊相簿文字完全相符',
    strategy: 'TEXT_CONTENT',
    evaluationStrategy: 'TEXT_CONTENT',
    severity: 'NORMAL',
    weight: 15,
    taskId: 5,
    taskCode: '17300-104305',
    description: '檢查跑馬燈文字無錯漏字：「歡迎來到書曼的旅遊相簿，本網站有我的旅遊影像紀錄介紹耶！」',
    sourceReference: '173003B12 104305 參、測試說明 一、首頁設計 (三) 跑馬燈動態文字區',
    enabled: true,
    selector: '.marquee-bar',
    expectedValue: '歡迎來到書曼的旅遊相簿，本網站有我的旅遊影像紀錄介紹耶！',
    passMessage: '跑馬燈文字完全相符，無錯漏字',
    failFeedback: {
      title: '跑馬燈文字錯誤',
      description: '跑馬燈文字未完全匹配官方規範文字。',
      suggestedFixZh: '請核對跑馬燈文字：「歡迎來到書曼的旅遊相簿，本網站有我的旅遊影像紀錄介紹耶！」。',
      referenceStepNumber: 3,
    },
  },
  {
    ruleId: 'RULE-104305-SIDEBAR-MENU',
    name: '左側選單導覽區建立',
    ruleName: '左側選單導覽區建立',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'CRITICAL',
    weight: 15,
    taskId: 5,
    taskCode: '17300-104305',
    description: '檢查左側選單導覽容器存在',
    sourceReference: '173003B12 104305 參、測試說明 二、選單區 150px 寬度選單',
    enabled: true,
    selector: '.sidebar-menu, aside',
    passMessage: '左側選單導覽容器正確建立',
    failFeedback: {
      title: '缺少左側選單導覽容器',
      description: '未找到 class="sidebar-menu" 或 <aside> 選單導覽元素。',
      suggestedFixZh: '請建立左側選單導覽容器 (<aside class="sidebar-menu">)。',
      referenceStepNumber: 4,
    },
  },
  {
    ruleId: 'RULE-104305-ALBUM-LINK',
    name: '蘭嶼賞魚去超連結指向 album5.html (target="content")',
    ruleName: '蘭嶼賞魚去超連結指向 album5.html (target="content")',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'CRITICAL',
    weight: 15,
    taskId: 5,
    taskCode: '17300-104305',
    description: '檢查蘭嶼賞魚去超連結連動 content 框架載入 album5/album5.html',
    sourceReference: '173003B12 104305 參、測試說明 二、選單區 點選蘭嶼賞魚去在 content 載入 album5',
    enabled: true,
    selector: 'a[href*="album5.html"]',
    attribute: 'target',
    expectedValue: 'content',
    passMessage: '蘭嶼賞魚去超連結正確設定 target="content"',
    failFeedback: {
      title: '電子相簿超連結 target 錯誤',
      description: '指向 album5.html 的超連結未設定 target="content"。',
      suggestedFixZh: '請在超連結加入 target="content"。',
      referenceStepNumber: 5,
    },
  },
  {
    ruleId: 'RULE-104305-IFRAME-CONTENT',
    name: '內容展示框架 iframe 命名為 content',
    ruleName: '內容展示框架 iframe 命名為 content',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'FATAL',
    weight: 15,
    taskId: 5,
    taskCode: '17300-104305',
    description: '檢查內容相簿框架 iframe 具備 name="content"',
    sourceReference: '173003B12 104305 參、測試說明 一、首頁設計 (四) 網頁內容區 iframe name="content"',
    enabled: true,
    selector: 'iframe[name="content"]',
    attribute: 'name',
    expectedValue: 'content',
    passMessage: '相簿內容框架正確命名為 content',
    failFeedback: {
      title: '內容框架未命名為 content',
      description: '未找到 name="content" 之 iframe。',
      suggestedFixZh: '請設置 <iframe name="content" ...></iframe>。',
      referenceStepNumber: 6,
    },
  },
  {
    ruleId: 'RULE-104305-SHUMAN-PHOTO',
    name: '書曼照片 0507.jpg 圖片標籤',
    ruleName: '書曼照片 0507.jpg 圖片標籤',
    strategy: 'DOM_QUERY',
    evaluationStrategy: 'DOM_QUERY',
    severity: 'NORMAL',
    weight: 10,
    taskId: 5,
    taskCode: '17300-104305',
    description: '檢查選單區包含書曼個人照片 (0507.jpg)',
    sourceReference: '173003B12 104305 參、測試說明 二、選單區 放置書曼照片 0507.jpg',
    enabled: true,
    selector: 'img[src*="0507.jpg"]',
    passMessage: '書曼個人照片 (0507.jpg) 正確設置',
    failFeedback: {
      title: '缺少書曼照片',
      description: '未找到引用 images/0507.jpg 之圖片標籤。',
      suggestedFixZh: '請於選單區加入 <img src="images/0507.jpg" alt="書曼">。',
      referenceStepNumber: 7,
    },
  },
];

// ============================================================================
// 三、官方規則庫索引映射與輔助函式
// ============================================================================

/**
 * 題組編號至規則庫之官方映射表
 */
const TASK_RULES_MAP: Record<number, OfficialTaskRule[]> = {
  1: TASK_104301_RULES,
  2: TASK_104302_RULES,
  3: TASK_104303_RULES,
  4: TASK_104304_RULES,
  5: TASK_104305_RULES,
};

/**
 * 題組代碼 (例如 "17300-104301" 或 "104301") 解析為數字編號 (1~5)
 */
export function normalizeTaskId(taskIdOrCode: number | string): number | undefined {
  if (typeof taskIdOrCode === 'number') {
    return taskIdOrCode >= 1 && taskIdOrCode <= 5 ? taskIdOrCode : undefined;
  }
  const str = String(taskIdOrCode).trim();
  if (['1', '2', '3', '4', '5'].includes(str)) {
    return parseInt(str, 10);
  }
  if (str.includes('104301')) return 1;
  if (str.includes('104302')) return 2;
  if (str.includes('104303')) return 3;
  if (str.includes('104304')) return 4;
  if (str.includes('104305')) return 5;
  return undefined;
}

/**
 * 獲取指定題組之官方評測規則清單
 * @param taskIdOrCode 題組編號 (1~5) 或代碼 (例如 "17300-104301")
 * @param options 選項：enabledOnly (預設 true，僅返回已啟用規則)
 */
export function getOfficialTaskRules(
  taskIdOrCode: number | string,
  options?: { enabledOnly?: boolean }
): OfficialTaskRule[] {
  const normId = normalizeTaskId(taskIdOrCode);
  if (!normId) return [];
  const rules = TASK_RULES_MAP[normId] || [];
  if (options?.enabledOnly === false) {
    return rules;
  }
  return rules.filter((r) => r.enabled);
}

/**
 * 獲取所有官方題組評測規則庫映射表 (題組一至題組五)
 */
export function getAllOfficialTaskRules(): Record<number, OfficialTaskRule[]> {
  return {
    1: [...TASK_104301_RULES],
    2: [...TASK_104302_RULES],
    3: [...TASK_104303_RULES],
    4: [...TASK_104304_RULES],
    5: [...TASK_104305_RULES],
  };
}

/**
 * 根據規則 ID 查詢單一規則定義
 */
export function getOfficialRuleById(ruleId: string): OfficialTaskRule | undefined {
  for (const list of Object.values(TASK_RULES_MAP)) {
    const found = list.find((r) => r.ruleId === ruleId);
    if (found) return found;
  }
  return undefined;
}

/**
 * 便捷評測入口：針對特定題組執行官方規格評測
 * @param taskIdOrCode 題組 ID 或代碼 (1~5 / 104301~104305)
 * @param html 待評測之 HTML 原始碼字串
 * @param options 引擎執行選項 (例如自訂 timeoutMs, strictMode 等)
 */
export async function evaluateTaskHtml(
  taskIdOrCode: number | string,
  html: string,
  options?: EvaluationEngineOptions
): Promise<EvaluationSummaryDto> {
  const normId = normalizeTaskId(taskIdOrCode);
  const rules = normId ? getOfficialTaskRules(normId, { enabledOnly: true }) : [];

  if (!normId || rules.length === 0) {
    return {
      taskId: normId,
      taskCode: normId ? `17300-10430${normId}` : undefined,
      evaluationRunId: `run_${Date.now()}`,
      executionStatus: 'COMPLETED',
      verdict: 'INSUFFICIENT_DATA',
      manualReviewStatus: 'NOT_REQUIRED',
      totalScore: 0,
      passRate: 0,
      passedCount: 0,
      failedCount: 0,
      evaluatedAt: new Date().toISOString(),
      durationMs: 0,
      results: [],
      diagnosticReport: {
        criticalGaps: ['未找到對應題組之官方評測規則 (無效的題組編號或規則庫未載入)'],
        improvementHints: ['請指定合法的題組編號 (1~5 或 104301~104305)'],
      },
    };
  }

  const taskCode = `17300-10430${normId}`;
  const input: EvaluationInput = {
    taskId: normId,
    taskCode,
    html,
    rules,
  };

  return evaluateStaticHtml(input, options);
}
