import { useEffect } from 'react';

export interface RouteSeoConfig {
  title: string;
  description: string;
}

export const ROUTE_SEO_MAP: Record<string, RouteSeoConfig> = {
  'home': {
    title: '首頁｜碼上學｜CODE TO KNOW — 學習開新頁，程式玩出新境界',
    description: '碼上學｜CODE TO KNOW 專注於網頁設計丙級（17300）學科題庫、五大術科沙盒實作、四階思考引導與個人化學習歷程。',
  },
  'certifications': {
    title: '證照智慧學習中心｜碼上學 CODE TO KNOW',
    description: '收錄國家技術士技能檢定、APCS 與國際權威認證，提供題庫刷題、術科五大題組版型實作指引。',
  },
  'theory-practice': {
    title: '學科章節題庫練習｜碼上學 CODE TO KNOW',
    description: '涵蓋勞動部勞動力發展署 17300 網頁設計丙級 605 題官方最新學科題庫，精準解析與錯題本複習。',
  },
  'mock-exam': {
    title: '國家檢定全真模擬考｜碼上學 CODE TO KNOW',
    description: '嚴格比照勞動部官方檢定規範，80 題單選題、100 分鐘正式倒數計時與即時成績診斷評析。',
  },
  'practical': {
    title: '術科五大題組版型導引｜碼上學 CODE TO KNOW',
    description: '收錄 17300 網頁設計丙級 104301~104305 五大題組，提供官方素材解析與分步實作教學。',
  },
  'resource-hub': {
    title: '數位教材中心（學科 × 術科）｜碼上學 CODE TO KNOW',
    description: '整合專業學科 173003、共用科目 90011、共同科目 90006–90009、PDF 線上標註與術科題組一～五教學與檢核清單。',
  },
  'theory-resources': {
    title: '學科數位教材中心｜碼上學 CODE TO KNOW',
    description: '提供 173003、90011、90006–90009 題庫練習、PDF 畫筆／螢光筆／筆記標註與有聲教材整合學習。',
  },
  'practical-resources': {
    title: '術科數位教材中心（題組一～題組五）｜碼上學 CODE TO KNOW',
    description: '聚焦單一步驟教學、版型示意圖縮放、完整 ZIP 素材包下載與實作導引。',
  },
  'practical-checklist': {
    title: '術科題組獨立檢核清單｜碼上學 CODE TO KNOW',
    description: '依題組一～題組五分別追蹤考場必評點勾選完成度、個人備註與跨裝置同步狀態。',
  },
  'pdf-reader': {
    title: '智慧 PDF 閱讀與雙向題庫工作台｜碼上學 CODE TO KNOW',
    description: '支援 PDF 畫筆／螢光筆／箭頭／文字批註、題目框選解析雙向跳轉、批註版 PDF 下載與個人檔案上傳。',
  },
  'code-editor': {
    title: '網頁實務程式碼沙盒編輯器｜碼上學 CODE TO KNOW',
    description: '免安裝環境即可直接於瀏覽器進行 HTML5 與 CSS3 安全沙盒即時預覽與 RWD 響應測試。',
  },
  'learning-progress': {
    title: '個人化學習歷程與研讀分析｜碼上學 CODE TO KNOW',
    description: '全面追蹤各考科章節掌握度、刷題時數成長與弱點題型複習建議。',
  },
  'teacher-dashboard': {
    title: '教師教學主控台與班級管理｜碼上學 CODE TO KNOW',
    description: '掌握全班模擬考成績落點分析、預估檢定及格率與重點關懷學員追蹤。',
  },
  'games': {
    title: '程式互動遊戲學習中心｜碼上學 CODE TO KNOW',
    description: '透過程式拼圖、CSS 設計師、除錯獵人、快問快答與切版大師，寓教於樂熟練前端技術。',
  },
  'user-guide': {
    title: '使用指南 如何開始在 CODE TO KNOW 有效學習｜碼上學',
    description: '完整說明碼上學｜CODE TO KNOW 平台入口：教材中心、17300 學科題庫與解析、五大術科實作、程式查核、AI 教練、遊戲中心與學習進度追蹤。',
  },
};

export const useRouteSeo = (currentRoute: string) => {
  useEffect(() => {
    const config = ROUTE_SEO_MAP[currentRoute] || ROUTE_SEO_MAP['home'];
    document.title = config.title;

    const setMetaTag = (attrName: string, attrVal: string, content: string) => {
      let el = document.querySelector(`meta[${attrName}="${attrVal}"]`);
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
