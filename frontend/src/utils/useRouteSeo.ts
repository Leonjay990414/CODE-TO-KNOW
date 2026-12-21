import { useEffect } from 'react';

export interface RouteSeoConfig {
  title: string;
  description: string;
}

export const ROUTE_SEO_MAP: Record<string, RouteSeoConfig> = {
  home: {
    title: '智慧題庫平台｜AI QUESTION BANK — 通用 AI 教材管理與智慧題庫學習平台',
    description:
      '智慧題庫平台支援各學科、證照與校內考試：上傳教材、AI 解析與自動建題、個人／班級／公開共享題庫、模擬測驗與個人化學習分析。',
  },
  certifications: {
    title: '題庫與考試分類｜智慧題庫平台',
    description: '探索公開共享題庫、各學科分類與證照檢定練習資源。',
  },
  'certification-detail': {
    title: '題庫分類詳情｜智慧題庫平台',
    description: '檢視科目分類結構、練習範圍與題庫說明。',
  },
  'web-design-demo': {
    title: '平台功能示範｜智慧題庫平台',
    description: '體驗教材匯入、AI 候選題目審核與模擬測驗流程。',
  },
  'theory-practice': {
    title: '通用題庫練習｜智慧題庫平台',
    description: '依科目、難度、題型與分類進行自主練習、詳解檢視與錯題本複習。',
  },
  'mock-exam': {
    title: '線上模擬測驗｜智慧題庫平台',
    description: '支援限時隨機抽題、自動批改、詳細解析與成績紀錄診斷。',
  },
  'practical-learning': {
    title: '教材學習中心｜智慧題庫平台',
    description: '集中管理個人與班級學習教材與 AI 輔助練習。',
  },
  'student-practical': {
    title: '個人學習工作區｜智慧題庫平台',
    description: '整合個人題庫、練習進度與複習清單。',
  },
  'resource-hub': {
    title: '教材匯入與 AI 智慧題庫中心｜智慧題庫平台',
    description:
      '上傳 PDF、文件、簡報、試算表與文字教材，透過 AI 解析產生待審核候選題目，區分個人、班級與公開共享題庫。',
  },
  'theory-resources': {
    title: '教材與題庫中心｜智慧題庫平台',
    description: '瀏覽個人與公開教材、PDF 標註閱讀與 AI 題目產生。',
  },
  'practical-resources': {
    title: '教材資源總覽｜智慧題庫平台',
    description: '檢視與管理上傳的教材檔案與匯出資源。',
  },
  'practical-checklist': {
    title: '學習檢核清單｜智慧題庫平台',
    description: '追蹤單元複習與個人學習進度。',
  },
  'pdf-reader': {
    title: '智慧 PDF 閱讀與標註工作台｜智慧題庫平台',
    description:
      '支援 PDF 預覽、縮放、頁碼跳轉、搜尋、螢光筆、底線、畫線、文字註記、書籤與個人註記保存。',
  },
  'code-editor': {
    title: '通用程式碼沙盒編輯器｜智慧題庫平台',
    description: '免安裝環境即可於瀏覽器進行 HTML / CSS 安全沙盒即時預覽與測試。',
  },
  'ai-coach': {
    title: 'AI 個人學習助教｜智慧題庫平台',
    description: '結合教材內容與題庫解析，提供蘇格拉底式觀念引導、錯題分析與學習建議。',
  },
  'learning-progress': {
    title: '學習歷程與成績分析｜智慧題庫平台',
    description: '追蹤各科目正確率、練習時數與弱點複習建議。',
  },
  'student-dashboard': {
    title: '個人會員學習中心｜智慧題庫平台',
    description: '管理個人資料、個人教材、個人題庫、模擬考紀錄與錯題本。',
  },
  'teacher-dashboard': {
    title: '教師班級與教學中心｜智慧題庫平台',
    description: '建立及管理班級、匯入班級教材、審核題目、派發測驗與檢視學習分析。',
  },
  'admin-dashboard': {
    title: '系統管理中心｜智慧題庫平台',
    description: '管理使用者、教師資格、權限、教材與題庫、AI 用量、儲存空間、Google 整合狀態與稽核紀錄。',
  },
  'import-system': {
    title: '題庫匯入與管理系統｜智慧題庫平台',
    description: '支援批次匯入、欄位驗證、去重檢查與解析管理。',
  },
  legal: {
    title: '隱私權、資安、Cookie 政策與法律聲明｜智慧題庫平台',
    description: '檢視平台隱私權保護、資訊安全架構、Cookie 偏好與服務條款。',
  },
  'game-center': {
    title: '互動學習遊戲中心｜智慧題庫平台',
    description: '透過互動挑戰強化知識記憶與應用能力。',
  },
  'code-puzzle': {
    title: '程式語意積木拼圖｜智慧題庫平台',
    description: '以拖曳積木排序方式練習結構與語法邏輯。',
  },
  'css-designer': {
    title: '版面排版互動練習｜智慧題庫平台',
    description: '互動式調整排版與盒模型屬性並即時檢視結果。',
  },
  'bug-hunter': {
    title: '程式除錯挑戰｜智慧題庫平台',
    description: '找出常見程式碼錯誤並訓練快速定位問題能力。',
  },
  'quiz-rush': {
    title: '限時快問快答｜智慧題庫平台',
    description: '限時挑戰題庫觀念題，提升判讀與作答反應速度。',
  },
  'web-builder': {
    title: '版面架構組裝練習｜智慧題庫平台',
    description: '從零組合標準頁面區塊，建立結構化排版觀念。',
  },
  'html-viewer': {
    title: '互動式網頁教材檢視器｜智慧題庫平台',
    description: '安全沙盒內檢視數位教學範例與標註教材。',
  },
  'user-guide': {
    title: '使用指南｜智慧題庫平台 AI QUESTION BANK',
    description:
      '完整說明智慧題庫平台操作方式：教材上傳、AI 建題與審核、個人／班級／公開題庫、PDF 標註、模擬考、錯題本與教師管理。',
  },
};

export const useRouteSeo = (currentRoute: string) => {
  useEffect(() => {
    const config = ROUTE_SEO_MAP[currentRoute] || ROUTE_SEO_MAP['home'];
    if (typeof document === 'undefined') return;
    document.title = config.title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', config.description);
    }
  }, [currentRoute]);
};
