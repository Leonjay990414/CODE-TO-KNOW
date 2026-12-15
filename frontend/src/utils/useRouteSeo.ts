import { useEffect } from 'react';

export interface RouteSeoConfig {
  title: string;
  description: string;
}

export const ROUTE_SEO_MAP: Record<string, RouteSeoConfig> = {
  home: {
    title: '首頁｜碼上學｜CODE TO KNOW 2.0 — 學習開新頁，程式玩出新境界',
    description:
      '碼上學｜CODE TO KNOW 2.0 專注於網頁設計丙級（17300）學科題庫、五大術科沙盒實作、四階 AI 蘇格拉底引導與個人化學習歷程。',
  },
  certifications: {
    title: '證照智慧學習中心｜碼上學 CODE TO KNOW',
    description:
      '收錄國家技術士技能檢定、APCS 與國際認證規劃，提供 17300 題庫練習、術科五大題組版型實作指引。',
  },
  'certification-detail': {
    title: '證照詳細介紹與學習路徑｜碼上學 CODE TO KNOW',
    description:
      '檢視網頁設計丙級（17300）及各證照考試科目結構、學科與術科配分及官方檢定規範導覽。',
  },
  'web-design-demo': {
    title: '17300 網頁設計丙級展示專區｜碼上學 CODE TO KNOW',
    description:
      '快速體驗 17300 網頁設計丙級五大術科版型示範、靜態規則查核與學科解析運作流程。',
  },
  'theory-practice': {
    title: '學科章節題庫練習｜碼上學 CODE TO KNOW',
    description:
      '涵蓋勞動部勞動力發展署 17300 網頁設計丙級及共同科目共 1,124 題官方題庫，精準解析與錯題本複習。',
  },
  'mock-exam': {
    title: '國家檢定全真模擬考｜碼上學 CODE TO KNOW',
    description:
      '嚴格比照勞動部官方檢定規範，80 題單選題、100 分鐘正式倒數計時與即時成績診斷評析。',
  },
  'practical-learning': {
    title: '術科五大題組版型導引｜碼上學 CODE TO KNOW',
    description:
      '收錄 17300 網頁設計丙級 104301～104305 五大題組，提供官方素材解析與分步驟實作教學。',
  },
  'student-practical': {
    title: '學生五大術科實作工作區｜碼上學 CODE TO KNOW',
    description:
      '分步驟教學、安全隔離預覽沙盒、35 項規則查核與五大題組檢核清單整合工作區。',
  },
  'resource-hub': {
    title: '數位教材中心（學科 × 術科）｜碼上學 CODE TO KNOW',
    description:
      '整合專業學科 173003、共用科目 90011、共同科目 90006–90009、PDF 線上標註與術科題組一～五教學與檢核清單。',
  },
  'theory-resources': {
    title: '學科數位教材中心｜碼上學 CODE TO KNOW',
    description:
      '提供 173003、90011、90006–90009 題庫練習、PDF 畫筆／螢光筆／筆記標註與有聲教材整合學習。',
  },
  'practical-resources': {
    title: '術科數位教材中心（題組一～題組五）｜碼上學 CODE TO KNOW',
    description:
      '聚焦單一步驟教學、版型示意圖縮放、完整 ZIP 素材包下載與實作導引。',
  },
  'practical-checklist': {
    title: '術科題組獨立檢核清單｜碼上學 CODE TO KNOW',
    description:
      '依題組一～題組五分別追蹤考場必評點勾選完成度、個人備註與跨裝置同步狀態。',
  },
  'pdf-reader': {
    title: '智慧 PDF 閱讀與雙向題庫工作台｜碼上學 CODE TO KNOW',
    description:
      '支援 PDF 畫筆／螢光筆／箭頭／文字批註、題目框選解析雙向跳轉、批註版 PDF 下載與個人檔案上傳。',
  },
  'code-editor': {
    title: '網頁實務程式碼沙盒編輯器｜碼上學 CODE TO KNOW',
    description:
      '免安裝環境即可直接於瀏覽器進行 HTML5 與 CSS3 安全沙盒即時預覽與 RWD 響應測試。',
  },
  'ai-coach': {
    title: 'AI 四階蘇格拉底學習教練｜碼上學 CODE TO KNOW',
    description:
      '結合教材 RAG 檢索與四階段提示引導，協助學員釐清網頁設計觀念、除錯卡點與自我檢查方向。',
  },
  'learning-progress': {
    title: '個人化學習歷程與研讀分析｜碼上學 CODE TO KNOW',
    description:
      '全面追蹤各考科章節掌握度、刷題時數成長與弱點題型複習建議。',
  },
  'student-dashboard': {
    title: '學生個人學習中心｜碼上學 CODE TO KNOW',
    description:
      '檢視個人帳號設定、班級作業進度、模擬考紀錄與錯題複習任務。',
  },
  'teacher-dashboard': {
    title: '教師教學主控台與班級管理｜碼上學 CODE TO KNOW',
    description:
      '掌握全班模擬考成績落點分析、預估檢定及格率與重點關懷學員追蹤。',
  },
  'admin-dashboard': {
    title: '中央管理與系統維運後台｜碼上學 CODE TO KNOW',
    description:
      '管理平台使用者、教師認證審核、題庫匯入、全站公告、AI 服務狀態與第一方分析數據。',
  },
  'import-system': {
    title: '官方證照題庫匯入與解析管理｜碼上學 CODE TO KNOW',
    description:
      '提供管理員批次匯入官方題庫試題與核對結構化解析內容。',
  },
  legal: {
    title: '隱私權、資安、Cookie 政策與法律聲明｜碼上學 CODE TO KNOW',
    description:
      '檢視碼上學平台之隱私權保護、資訊安全架構、Cookie 同意偏好、服務條款與 AI 教育倫理聲明。',
  },
  'game-center': {
    title: '程式互動遊戲學習中心｜碼上學 CODE TO KNOW',
    description:
      '透過程式拼圖、CSS 設計師、除錯獵人、快問快答與切版大師，寓教於樂熟練前端技術。',
  },
  'code-puzzle': {
    title: 'HTML5 語意積木拼圖遊戲｜碼上學 CODE TO KNOW',
    description:
      '以拖曳積木排序方式練習 HTML5 標籤結構、文件骨架與表單元素語法。',
  },
  'css-designer': {
    title: 'CSS 版面設計師遊戲｜碼上學 CODE TO KNOW',
    description:
      '互動式調整 Flexbox、盒模型與置中對齊屬性，即時檢視目標版面差異。',
  },
  'bug-hunter': {
    title: '程式除錯獵人遊戲｜碼上學 CODE TO KNOW',
    description:
      '比對 17300 常見路徑、target 框架名稱與標籤閉合錯誤，訓練快速定位 Bug 能力。',
  },
  'quiz-rush': {
    title: '17300 學科快問快答｜碼上學 CODE TO KNOW',
    description:
      '限時挑戰網頁設計丙級高頻學科題型，強化記憶反應與題意判讀速度。',
  },
  'web-builder': {
    title: '切版架構大師遊戲｜碼上學 CODE TO KNOW',
    description:
      '從零組合 header、nav、main、footer 等標準區塊，熟練 17300 五大題組版面架構。',
  },
  'html-viewer': {
    title: '互動式網頁教材檢視器｜碼上學 CODE TO KNOW',
    description:
      '安全沙盒內檢視數位教學範例與標註版教材內容。',
  },
  'user-guide': {
    title: '使用指南：如何在 CODE TO KNOW 2.0 有效學習｜碼上學',
    description:
      '完整說明碼上學｜CODE TO KNOW 2.0 平台入口：教材中心、17300 學科題庫與解析、五大術科實作、程式查核、AI 助教、遊戲中心與學習進度追蹤。',
  },
};

export const useRouteSeo = (currentRoute: string) => {
  useEffect(() => {
    const config = ROUTE_SEO_MAP[currentRoute] || ROUTE_SEO_MAP['home'];
    if (typeof document === 'undefined') return;
    document.title = config.title;

    const setMetaTag = (attrName: string, attrVal: string, content: string) => {
      const el = document.querySelector(`meta[${attrName}="${attrVal}"]`);
      if (el) {
        el.setAttribute('content', content);
      }
    };

    setMetaTag('name', 'description', config.description);
    setMetaTag('property', 'og:title', config.title);
    setMetaTag('property', 'og:description', config.description);
    setMetaTag('name', 'twitter:title', config.title);
    setMetaTag('name', 'twitter:description', config.description);
  }, [currentRoute]);
};
