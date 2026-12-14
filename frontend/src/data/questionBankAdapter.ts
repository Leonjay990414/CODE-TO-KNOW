/**
 * CODE TO KNOW (碼上學) - 官方全量學科題庫資料配接器 (Question Bank Adapter)
 * 採按需分塊載入深度解析 (Code-Split Explanations + LRU Cache)，避免一次解析 4.5MB+ 解析包阻塞主執行緒。
 */

import officialBankJson from './officialTheoryQuestionBank.json';
import commonBankJson from './commonTheoryQuestionBank.json';
import { SAMPLE_THEORY_QUESTIONS, TheoryQuestion, QuestionOption } from './theoryQuestionsData';

export interface DistractorAnalysisEntry {
  key: 'A' | 'B' | 'C' | 'D';
  text: string;
  concept: string;
  reason: string;
  confusionNote: string;
  whenApplicable: string;
}

export interface QuestionDeepExplanation {
  questionId: string;
  officialNumber: number;
  officialSection: '01' | '02' | '03' | '04';
  officialPage: number;
  officialSource?: string;
  chapter?: string;
  correctAnswer?: string;
  correctAnswerText?: string;
  conceptTag: string;
  examPoint: string;
  correctAnalysis: string;
  distractorAnalysis: DistractorAnalysisEntry[];
  practicalApplication: string;
  memoryTip: string;
  relatedConcepts: string[];
  status: 'VERIFIED' | 'NEEDS_REVIEW' | 'DRAFT';
  reviewReason?: string | null;
  source: string;
  version: string | number;
}

export interface TheoryQuestionModel {
  id: string;
  officialNumber: number;
  officialSection: '01' | '02' | '03' | '04';
  subjectCode?: string;
  sectionName: string;
  category: string;
  question: string;
  options: QuestionOption[];
  correctAnswer: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  deepExplanation?: QuestionDeepExplanation;
  officialPage: number;
  sourceDoc?: string;
  hasImageOptions?: boolean;
  hasImageRef?: boolean;
  isVerified: boolean;
  hasDetailedExplanation: boolean;
  codeSnippet?: string;
  keyRule?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  aiHints?: {
    level1Focus: string;
    level2Strategy: string;
    level3Boundary: string;
    level4Breakdown: string;
  };
}

// 建立 5 題精選題快速索引
const sampleMap = new Map<number, TheoryQuestion>();
SAMPLE_THEORY_QUESTIONS.forEach((q) => {
  sampleMap.set(q.officialNumber, q);
});

// LRU Cache（保留最近載入的最多 600 筆深度解析，避免無限制擴張記憶體）
const MAX_DEEP_EXPLANATION_CACHE = 600;
const deepExplanationCache = new Map<string, QuestionDeepExplanation>();
const chunkPromises = new Map<string, Promise<void>>();
const loadedChunks = new Set<string>();

function setCachedExplanation(id: string, item: QuestionDeepExplanation): void {
  if (deepExplanationCache.has(id)) {
    deepExplanationCache.delete(id);
  } else if (deepExplanationCache.size >= MAX_DEEP_EXPLANATION_CACHE) {
    const oldestKey = deepExplanationCache.keys().next().value;
    if (oldestKey !== undefined) {
      deepExplanationCache.delete(oldestKey);
    }
  }
  deepExplanationCache.set(id, item);
}

const OFFICIAL_CHUNK_LOADERS: Record<string, () => Promise<{ items: QuestionDeepExplanation[] }>> = {
  '01': () => import('./explanations/official-01.json') as Promise<{ items: QuestionDeepExplanation[] }>,
  '02': () => import('./explanations/official-02.json') as Promise<{ items: QuestionDeepExplanation[] }>,
  '03': () => import('./explanations/official-03.json') as Promise<{ items: QuestionDeepExplanation[] }>,
  '04': () => import('./explanations/official-04.json') as Promise<{ items: QuestionDeepExplanation[] }>,
};

const COMMON_CHUNK_LOADERS: Record<string, () => Promise<{ items: QuestionDeepExplanation[] }>> = {
  '90006': () => import('./explanations/common-90006.json') as Promise<{ items: QuestionDeepExplanation[] }>,
  '90007': () => import('./explanations/common-90007.json') as Promise<{ items: QuestionDeepExplanation[] }>,
  '90008': () => import('./explanations/common-90008.json') as Promise<{ items: QuestionDeepExplanation[] }>,
  '90009': () => import('./explanations/common-90009.json') as Promise<{ items: QuestionDeepExplanation[] }>,
  '90011': () => import('./explanations/common-90011.json') as Promise<{ items: QuestionDeepExplanation[] }>,
};

async function loadChunkOnce(
  chunkKey: string,
  loader: (() => Promise<{ items: QuestionDeepExplanation[] }>) | undefined
): Promise<void> {
  if (!loader || loadedChunks.has(chunkKey)) return;
  const inflight = chunkPromises.get(chunkKey);
  if (inflight) return inflight;

  const task = loader()
    .then((mod) => {
      const items = Array.isArray(mod?.items) ? mod.items : [];
      for (const exp of items) {
        if (exp?.questionId) {
          setCachedExplanation(exp.questionId, exp);
        }
      }
      loadedChunks.add(chunkKey);
    })
    .finally(() => {
      chunkPromises.delete(chunkKey);
    });

  chunkPromises.set(chunkKey, task);
  return task;
}

export async function loadOfficialSectionExplanationsAsync(section: string): Promise<void> {
  const sec = section.padStart(2, '0');
  await loadChunkOnce(`official-${sec}`, OFFICIAL_CHUNK_LOADERS[sec]);
}

export async function loadCommonSubjectExplanationsAsync(subjectCode: string): Promise<void> {
  const code = String(subjectCode || '').trim();
  await loadChunkOnce(`common-${code}`, COMMON_CHUNK_LOADERS[code]);
}

export async function loadDeepExplanationByIdAsync(
  questionId: string
): Promise<QuestionDeepExplanation | undefined> {
  if (!questionId) return undefined;
  const cached = deepExplanationCache.get(questionId);
  if (cached) {
    setCachedExplanation(questionId, cached);
    return cached;
  }

  const mOfficial = questionId.match(/^q17300-(\d{2})-\d+/);
  if (mOfficial) {
    await loadOfficialSectionExplanationsAsync(mOfficial[1]);
    return deepExplanationCache.get(questionId);
  }

  const mCommon = questionId.match(/^q(\d{5})-/);
  if (mCommon) {
    await loadCommonSubjectExplanationsAsync(mCommon[1]);
    return deepExplanationCache.get(questionId);
  }

  return undefined;
}

export function getCachedDeepExplanationById(questionId: string): QuestionDeepExplanation | undefined {
  if (!questionId) return undefined;
  const cached = deepExplanationCache.get(questionId);
  if (cached) {
    setCachedExplanation(questionId, cached);
  }
  return cached;
}

export function getDeepExplanationByQuestion(
  officialSection?: string,
  officialNumber?: number
): QuestionDeepExplanation | undefined {
  if (!officialSection || !officialNumber) return undefined;
  const key = `q17300-${officialSection.padStart(2, '0')}-${String(officialNumber).padStart(3, '0')}`;
  return getCachedDeepExplanationById(key);
}

/**
 * 完整轉換後的 605 題官方學科試題集（基礎題目資料與即時動態解析連結）
 */
export const ALL_OFFICIAL_THEORY_QUESTIONS: TheoryQuestionModel[] = (
  officialBankJson.questions as Array<{
    id: string;
    officialSection: string;
    sectionName: string;
    category: string;
    questionNumber: number;
    question: string;
    options: { A: string; B: string; C: string; D: string };
    correctAnswer: string;
    officialPage: number;
    isVerified: boolean;
  }>
).map((raw) => {
  const sample = sampleMap.get(raw.questionNumber);
  const opts: QuestionOption[] = [
    { key: 'A', text: raw.options.A },
    { key: 'B', text: raw.options.B },
    { key: 'C', text: raw.options.C },
    { key: 'D', text: raw.options.D },
  ];

  const ans = (['A', 'B', 'C', 'D'].includes(raw.correctAnswer) ? raw.correctAnswer : 'A') as
    | 'A'
    | 'B'
    | 'C'
    | 'D';

  const assembledExplanation =
    sample?.explanation ||
    `考查「${raw.sectionName}」核心觀念：請核對正解 (${ans})「${raw.options[ans]}」之技術定位與應用條件。`;

  return {
    id: raw.id,
    officialNumber: raw.questionNumber,
    officialSection: raw.officialSection as '01' | '02' | '03' | '04',
    subjectCode: '17300',
    sectionName: raw.sectionName,
    category: raw.category,
    question: raw.question,
    options: opts,
    correctAnswer: ans,
    explanation: assembledExplanation,
    officialPage: raw.officialPage,
    sourceDoc: '173003A17.pdf',
    isVerified: raw.isVerified,
    hasDetailedExplanation: true,
    codeSnippet: sample?.codeSnippet,
    keyRule: sample?.keyRule,
    difficulty: sample?.difficulty || 'medium',
    aiHints: sample?.aiHints,
  };
});

/**
 * 共同科目與資訊相關職類共用題庫（90006~90009 + 90011，共 519 題）
 */
export const COMMON_THEORY_QUESTIONS: TheoryQuestionModel[] = (
  commonBankJson.questions as Array<{
    id: string;
    subjectCode: string;
    subjectName: string;
    officialSection: string;
    sectionName: string;
    questionNumber: number;
    question: string;
    options: { A: string; B: string; C: string; D: string };
    correctAnswer: string;
    pdfPage: number;
    sourceDoc: string;
    hasImageOptions?: boolean;
    hasImageRef?: boolean;
    isVerified: boolean;
  }>
).map((raw) => {
  const ans = (['A', 'B', 'C', 'D'].includes(raw.correctAnswer) ? raw.correctAnswer : 'A') as
    | 'A'
    | 'B'
    | 'C'
    | 'D';
  const assembledExplanation = `考查 ${raw.subjectCode}「${raw.sectionName}」重點條文（${raw.sourceDoc} 第 ${raw.pdfPage} 頁 #${raw.questionNumber}）：正確答案為 (${ans})「${raw.options[ans]}」。`;

  return {
    id: raw.id,
    officialNumber: raw.questionNumber,
    officialSection: (['01', '02', '03', '04'].includes(raw.officialSection)
      ? raw.officialSection
      : '01') as '01' | '02' | '03' | '04',
    subjectCode: raw.subjectCode,
    sectionName: raw.subjectName,
    category: `${raw.subjectCode} · ${raw.subjectName}`,
    question: raw.question,
    options: [
      { key: 'A', text: raw.options.A },
      { key: 'B', text: raw.options.B },
      { key: 'C', text: raw.options.C },
      { key: 'D', text: raw.options.D },
    ],
    correctAnswer: ans,
    explanation: assembledExplanation,
    officialPage: raw.pdfPage,
    sourceDoc: raw.sourceDoc,
    hasImageOptions: Boolean(raw.hasImageOptions),
    hasImageRef: Boolean(raw.hasImageRef),
    isVerified: raw.isVerified,
    hasDetailedExplanation: true,
    difficulty: 'medium',
  };
});

export const COMMON_SUBJECTS_LIST = [
  {
    id: 'all_common',
    code: 'ALL_COMMON',
    label: '全部共同科目與共用題庫',
    count: COMMON_THEORY_QUESTIONS.length,
    sourceDoc: '90006~90011 PDF',
  },
  ...commonBankJson.subjects.map((s) => ({
    id: s.code,
    code: s.code,
    label: s.title,
    count: s.count,
    sourceDoc: s.sourceDoc,
  })),
];

/**
 * 官方四大工作項目清單與各科題數統計
 */
export const OFFICIAL_SECTIONS_LIST = [
  { id: 'all', code: '00', label: '全部官方學科試題', count: ALL_OFFICIAL_THEORY_QUESTIONS.length },
  { id: '01', code: '01', label: '工作項目 01：作業準備', count: 236 },
  { id: '02', code: '02', label: '工作項目 02：應用軟體安裝及使用', count: 233 },
  { id: '03', code: '03', label: '工作項目 03：系統軟體安裝及使用', count: 71 },
  { id: '04', code: '04', label: '工作項目 04：資訊及安全', count: 65 },
];
