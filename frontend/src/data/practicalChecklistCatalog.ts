import { PRACTICAL_GROUP_METAS } from './ctkResourceCatalog';
import { getOfficialTaskRules } from './officialPracticalRules';
import { getTaskCurriculum } from './unifiedPracticalCurriculumData';

export interface PracticalChecklistItemDef {
  itemKey: string;
  taskNumber: number;
  title: string;
  detail: string;
  sourceRef: string;
  priority: 'FATAL' | 'CRITICAL' | 'MUST';
  referenceStepNumber?: number;
}

export interface TaskLayoutZone {
  label: string;
  dimensions: string;
  hint: string;
  area: 'header' | 'aside' | 'main' | 'marquee' | 'footer' | 'full';
}

export const PRACTICAL_BLUEPRINT_ZONES: Record<number, {
  canvasSize: string;
  zones: TaskLayoutZone[];
}> = {
  1: {
    canvasSize: '1024 × 768 px（水平置中定寬框架 + iframe 內容頁）',
    zones: [
      { area: 'header', label: '頂端標題圖區 (Header)', dimensions: '1000 × 65 px', hint: '放置標題圖片 logo，超連結回首頁 (_top)' },
      { area: 'aside', label: '左側社團選單 + 更新日期', dimensions: '215 × 683 px (215×658 + 215×25)', hint: '放置吉他/熱舞/棒球/羽球/足球/童軍按鈕與最新更新日期' },
      { area: 'marquee', label: '右側跑馬燈區 (Marquee)', dimensions: '770 × 29 px', hint: '顯示歡迎光臨校園社團介紹網文字訊息' },
      { area: 'main', label: '右側主內容區 (iframe name="mymain")', dimensions: '770 × 654 px', hint: '預設載入 main.html，點選社團切換對應介紹頁' },
      { area: 'footer', label: '頁尾區 (Footer)', dimensions: '1000 × 20 px', hint: '顯示網頁設計及維護：XXＯＯＯ、最近更新日期' },
    ],
  },
  2: {
    canvasSize: '1024 × 768 px（雙行選單列 + main 區塊）',
    zones: [
      { area: 'header', label: '頂端運動廣場標誌區', dimensions: '1024 × 91 px', hint: '頂部左 Logo + 網站主標題運動廣場連結網' },
      { area: 'marquee', label: '主導覽選單列 (Nav)', dimensions: '1024 × 25 px', hint: '首頁／健康天地／籃球介紹／棒球介紹／游泳介紹／訪客留言／資料來源' },
      { area: 'main', label: '中央內容展示框 (iframe / results)', dimensions: '1024 × 607 px', hint: '呈現各運動項目介紹與訪客留言表單頁面' },
      { area: 'footer', label: '頁尾授權宣告列 (Footer)', dimensions: '1024 × 45 px', hint: '顯示訪客留言提示與版權維護資訊' },
    ],
  },
  3: {
    canvasSize: '1024 × 768 px（雙欄導覽與公園展示架）',
    zones: [
      { area: 'header', label: '上方國家公園橫幅區', dimensions: '1000 × 65 px', hint: '網站主視覺橫幅與回首頁連結' },
      { area: 'aside', label: '左側目錄導覽區 + 檔案下載', dimensions: '200 × 683 px', hint: '陽明山／雪霸／太魯閣／玉山導覽及導覽手冊下載按鈕' },
      { area: 'marquee', label: '跑馬燈導覽公告列', dimensions: '800 × 29 px', hint: '歡迎進入國家公園介紹網公告文字' },
      { area: 'main', label: '右側主展示區 (iframe)', dimensions: '800 × 654 px', hint: '首頁台灣地圖熱點與各園區照片文字介紹' },
      { area: 'footer', label: '底部維護列', dimensions: '1000 × 20 px', hint: '版權聲明與更新日期（背景音樂 park.mp3 依考題要求設定）' },
    ],
  },
  4: {
    canvasSize: '1024 × 768 px（頂端招牌 + 雙區跑馬燈 + 主頁區）',
    zones: [
      { area: 'header', label: '網站看板橫幅區 (Banner)', dimensions: '1024 × 120 px', hint: '流行精品購物網主招牌（需製作複合漸層或指定圖片）' },
      { area: 'marquee', label: '跑馬燈廣告與導覽列', dimensions: '1024 × 30 px', hint: '促銷訊息跑馬燈與分類頁切換' },
      { area: 'main', label: '商品櫥窗與結果展示區 (iframe / table)', dimensions: '1024 × 560 px', hint: '男裝／女裝／皮件／鞋子分類與價格表格、背景音效 0401.mp3' },
      { area: 'footer', label: '聯絡與維護頁尾', dimensions: '1024 × 58 px', hint: '顯示電子郵件超連結與考場維護者資訊' },
    ],
  },
  5: {
    canvasSize: '1024 × 768 px（左導覽電子相簿 + 右主相框區）',
    zones: [
      { area: 'aside', label: '左側旅遊目錄區 (Navigation Sidebar)', dimensions: '150 × 700 px', hint: '金門／卡帕多奇亞／蘭嶼／峇里島／北極等景點與背景音樂 0501.mp3' },
      { area: 'header', label: '右側上方書曼簽名標題區', dimensions: '874 × 50 px', hint: '書曼的旅遊相簿跑馬燈標題列' },
      { area: 'main', label: '右側相簿主內容區 (iframe album)', dimensions: '874 × 650 px', hint: '縮圖切換大圖顯示、旅遊心得與相片排版' },
      { area: 'footer', label: '全域底部維護宣告', dimensions: '1024 × 68 px', hint: '考生資料與更新日期註記' },
    ],
  },
};

export function getCanonicalGroupMeta(taskNumber: number) {
  return (
    PRACTICAL_GROUP_METAS.find((m) => m.taskNumber === taskNumber) || PRACTICAL_GROUP_METAS[0]
  );
}

export function getChecklistItemsForTask(taskNumber: number): PracticalChecklistItemDef[] {
  const curriculum = getTaskCurriculum(taskNumber);
  const officialRules = getOfficialTaskRules(taskNumber, { enabledOnly: true });

  const items: PracticalChecklistItemDef[] = [];

  curriculum.versionA.selfChecklist.forEach((line, idx) => {
    items.push({
      itemKey: `self-${taskNumber}-${idx + 1}`,
      taskNumber,
      title: line,
      detail: `源自 ${curriculum.officialDocReference} — 考生實作必備自我檢查項目。`,
      sourceRef: curriculum.officialDocReference,
      priority: 'MUST',
      referenceStepNumber: Math.min(curriculum.versionA.steps.length, idx + 1),
    });
  });

  officialRules.forEach((rule) => {
    items.push({
      itemKey: `rule-${rule.ruleId}`,
      taskNumber,
      title: rule.ruleName,
      detail: `${rule.description}｜建議修正：${rule.failFeedback.suggestedFixZh}`,
      sourceRef: rule.sourceReference,
      priority: rule.severity === 'FATAL' ? 'FATAL' : rule.severity === 'CRITICAL' ? 'CRITICAL' : 'MUST',
      referenceStepNumber: rule.failFeedback.referenceStepNumber,
    });
  });

  return items;
}
