/**
 * 智慧題庫平台 — 通用題庫資料結構與示範題庫（明確標示為 DEMO 示範資料）
 * 支援任何科目、分類、題型與權限模型，不含任何 17300 / 網頁設計丙級專屬內容。
 */

export type GenericQuestionType =
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE'
  | 'FILL_IN_BLANK'
  | 'SHORT_ANSWER'
  | 'ESSAY';

export type GenericQuestionDifficulty = 'easy' | 'medium' | 'hard';
export type GenericQuestionVisibility = 'public' | 'private' | 'classroom';

export interface GenericQuestionOption {
  key: 'A' | 'B' | 'C' | 'D';
  text: string;
}

export interface GenericQuestionItem {
  id: string;
  content: string;
  questionType: GenericQuestionType;
  options: GenericQuestionOption[];
  correctAnswer: string;
  explanation: string;
  subject: string;
  subjectCode: string;
  category: string;
  difficulty: GenericQuestionDifficulty;
  tags: string[];
  sourceMaterial: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  visibility: GenericQuestionVisibility;
  isDemo: boolean;
}

export interface GenericSubjectSummary {
  code: string;
  title: string;
  categories: string[];
  count: number;
  isDemo: boolean;
}

/**
 * 明確標示為「示範資料」的通用跨科目題庫（共 6 題，涵蓋 2 個科目與 4 個分類）
 * 用於本機展示與驗證：不同科目分開管理、同科目多分類、詳解顯示、隨機模擬考。
 */
export const DEMO_GENERIC_QUESTIONS: GenericQuestionItem[] = [
  {
    id: 'demo-data-001',
    content: '【示範資料】在整理表格資料時，若希望同時移除完全重複的列並保留第一筆紀錄，最合適的前置步驟為何？',
    questionType: 'SINGLE_CHOICE',
    options: [
      { key: 'A', text: '先定義主鍵或比對欄位，再執行去重複操作並保留原資料備份' },
      { key: 'B', text: '直接刪除所有含空白的欄位' },
      { key: 'C', text: '將所有數值轉換為文字後隨機排序' },
      { key: 'D', text: '先匯出為圖片格式再重新輸入' },
    ],
    correctAnswer: 'A',
    explanation: '資料清理前應保留原始備份，並明確定義唯一性比對欄位，才能避免誤刪不同意義的資料列。',
    subject: '資訊素養與資料分析',
    subjectCode: 'DEMO-DATA',
    category: '資料處理基礎',
    difficulty: 'easy',
    tags: ['示範資料', '資料清理', '備份原則'],
    sourceMaterial: '智慧題庫平台通用示範教材（非官方考題）',
    createdBy: 'system-demo',
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
    visibility: 'public',
    isDemo: true,
  },
  {
    id: 'demo-data-002',
    content: '【示範資料】以下哪一項最適合用來比較同一組類別在不同月份的趨勢變化？',
    questionType: 'SINGLE_CHOICE',
    options: [
      { key: 'A', text: '折線圖（Line Chart）' },
      { key: 'B', text: '單一圓餅圖（Pie Chart）' },
      { key: 'C', text: '純文字段落列表' },
      { key: 'D', text: 'QR Code 圖形' },
    ],
    correctAnswer: 'A',
    explanation: '折線圖能清楚呈現連續時間軸上的上升、下降與週期變化；圓餅圖較適合單一時間點的比例分布。',
    subject: '資訊素養與資料分析',
    subjectCode: 'DEMO-DATA',
    category: '資料處理基礎',
    difficulty: 'easy',
    tags: ['示範資料', '資料視覺化'],
    sourceMaterial: '智慧題庫平台通用示範教材（非官方考題）',
    createdBy: 'system-demo',
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
    visibility: 'public',
    isDemo: true,
  },
  {
    id: 'demo-data-003',
    content: '【示範資料】為了降低帳號遭密碼外洩波及的風險，下列哪項做法最有效？',
    questionType: 'SINGLE_CHOICE',
    options: [
      { key: 'A', text: '啟用多因素驗證（MFA）並為不同服務設定獨立高強度密碼' },
      { key: 'B', text: '所有網站都使用同一組方便記憶的生日密碼' },
      { key: 'C', text: '將密碼寫在共用試算表以便團隊查詢' },
      { key: 'D', text: '關閉瀏覽器所有安全性提示' },
    ],
    correctAnswer: 'A',
    explanation: 'MFA 能在密碼外洩時多加一層身分驗證，而獨立高強度密碼可防止單一服務外洩造成撞庫攻擊。',
    subject: '資訊素養與資料分析',
    subjectCode: 'DEMO-DATA',
    category: '資訊安全常識',
    difficulty: 'medium',
    tags: ['示範資料', '帳號安全', 'MFA'],
    sourceMaterial: '智慧題庫平台通用示範教材（非官方考題）',
    createdBy: 'system-demo',
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
    visibility: 'public',
    isDemo: true,
  },
  {
    id: 'demo-data-004',
    content: '【示範資料】收到不明寄件者要求立即點擊連結並輸入驗證碼的電子郵件時，應優先如何處理？',
    questionType: 'SINGLE_CHOICE',
    options: [
      { key: 'A', text: '不點擊連結，改由官方 App 或自行輸入網址查證' },
      { key: 'B', text: '先輸入帳號密碼測試是否為真' },
      { key: 'C', text: '直接轉寄給所有同事協助測試' },
      { key: 'D', text: '回覆信件詢問對方是否為詐騙' },
    ],
    correctAnswer: 'A',
    explanation: '釣魚信常利用緊急語氣誘使點擊偽造登入頁，應透過獨立且可信任的官方管道查證。',
    subject: '資訊素養與資料分析',
    subjectCode: 'DEMO-DATA',
    category: '資訊安全常識',
    difficulty: 'easy',
    tags: ['示範資料', '防釣魚', '社交工程'],
    sourceMaterial: '智慧題庫平台通用示範教材（非官方考題）',
    createdBy: 'system-demo',
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
    visibility: 'public',
    isDemo: true,
  },
  {
    id: 'demo-eng-001',
    content: '【示範資料】Choose the best word to complete the sentence: "Before submitting the report, please ______ all the figures carefully."',
    questionType: 'SINGLE_CHOICE',
    options: [
      { key: 'A', text: 'verify' },
      { key: 'B', text: 'ignore' },
      { key: 'C', text: 'delay' },
      { key: 'D', text: 'borrow' },
    ],
    correctAnswer: 'A',
    explanation: '句意為「在提交報告前，請仔細核實所有數據」，verify 表示「核實、查證」，符合語境。',
    subject: '英語閱讀與溝通',
    subjectCode: 'DEMO-ENG',
    category: '商務溝通',
    difficulty: 'easy',
    tags: ['示範資料', '字彙', '商務英語'],
    sourceMaterial: '智慧題庫平台通用示範教材（非官方考題）',
    createdBy: 'system-demo',
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
    visibility: 'public',
    isDemo: true,
  },
  {
    id: 'demo-eng-002',
    content: '【示範資料】What is the main purpose of an executive summary at the beginning of a proposal?',
    questionType: 'SINGLE_CHOICE',
    options: [
      { key: 'A', text: 'To give readers a concise overview of the key goals and recommendations' },
      { key: 'B', text: 'To list every minor footnote in full detail' },
      { key: 'C', text: 'To replace the need for any supporting data' },
      { key: 'D', text: 'To hide potential project risks from decision-makers' },
    ],
    correctAnswer: 'A',
    explanation: 'Executive summary（執行摘要）的核心目的是讓決策者快速掌握提案目標、關鍵發現與建議方案。',
    subject: '英語閱讀與溝通',
    subjectCode: 'DEMO-ENG',
    category: '閱讀理解',
    difficulty: 'medium',
    tags: ['示範資料', '閱讀理解', '摘要技巧'],
    sourceMaterial: '智慧題庫平台通用示範教材（非官方考題）',
    createdBy: 'system-demo',
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
    visibility: 'public',
    isDemo: true,
  },
];

export function getDemoSubjectSummaries(
  questions: GenericQuestionItem[] = DEMO_GENERIC_QUESTIONS
): GenericSubjectSummary[] {
  const map = new Map<string, { title: string; categories: Set<string>; count: number }>();
  for (const q of questions) {
    const entry = map.get(q.subjectCode) || {
      title: q.subject,
      categories: new Set<string>(),
      count: 0,
    };
    entry.categories.add(q.category);
    entry.count += 1;
    map.set(q.subjectCode, entry);
  }
  return Array.from(map.entries()).map(([code, info]) => ({
    code,
    title: info.title,
    categories: Array.from(info.categories),
    count: info.count,
    isDemo: true,
  }));
}

export function createEmptyBankState() {
  return {
    questions: [] as GenericQuestionItem[],
    emptyTitle: '尚未建立或匯入題庫',
    emptyDescription: '你可以上傳 PDF／講義教材讓 AI 自動建題，或手動新增個人題庫與選擇示範題庫開始練習。',
    ctaCreateLabel: '建立個人題庫',
    ctaImportLabel: '匯入教材與 AI 建題',
  };
}
