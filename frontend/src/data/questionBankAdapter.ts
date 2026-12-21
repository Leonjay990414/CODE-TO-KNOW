/**
 * 智慧題庫平台 — 通用題庫資料配接器 (Generic Question Bank Adapter)
 * 已解除對舊版 17300 網頁設計丙級 JSON 題庫與官方解析分塊的靜態依賴。
 * 目前改以「明確標示為示範資料」之通用跨科目題庫提供離線展示與介面契約相容。
 */

import {
  DEMO_GENERIC_QUESTIONS,
  GenericQuestionItem,
  getDemoSubjectSummaries,
} from './genericQuestionBank';
import type { QuestionOption } from './theoryQuestionsData';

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
  isDemo?: boolean;
  aiHints?: {
    level1Focus: string;
    level2Strategy: string;
    level3Boundary: string;
    level4Breakdown: string;
  };
}

function toSectionCode(index: number): '01' | '02' | '03' | '04' {
  const bucket = (index % 2) + 1;
  return `0${bucket}` as '01' | '02' | '03' | '04';
}

function mapDemoToModel(raw: GenericQuestionItem, idx: number): TheoryQuestionModel {
  const ans = (['A', 'B', 'C', 'D'].includes(raw.correctAnswer) ? raw.correctAnswer : 'A') as
    | 'A'
    | 'B'
    | 'C'
    | 'D';
  const sectionCode = toSectionCode(idx);

  return {
    id: raw.id,
    officialNumber: idx + 1,
    officialSection: sectionCode,
    subjectCode: raw.subjectCode,
    sectionName: raw.subject,
    category: raw.category,
    question: raw.content,
    options: raw.options,
    correctAnswer: ans,
    explanation: raw.explanation,
    officialPage: 1,
    sourceDoc: raw.sourceMaterial,
    isVerified: false,
    hasDetailedExplanation: Boolean(raw.explanation),
    difficulty: raw.difficulty,
    isDemo: true,
    keyRule: raw.tags.join(' · '),
    aiHints: {
      level1Focus: `先鎖定「${raw.category}」核心觀念與題幹關鍵字。`,
      level2Strategy: '比較各選項是否符合題意條件，排除明顯不合理或風險較高的做法。',
      level3Boundary: '注意題目是否詢問最佳實務、前置步驟或最主要目的。',
      level4Breakdown: raw.explanation,
    },
  };
}

function buildDeepExplanation(model: TheoryQuestionModel): QuestionDeepExplanation {
  const correctOpt = model.options.find((o) => o.key === model.correctAnswer);
  return {
    questionId: model.id,
    officialNumber: model.officialNumber,
    officialSection: model.officialSection,
    officialPage: model.officialPage,
    officialSource: model.sourceDoc || '示範題庫（非官方考題）',
    chapter: model.category,
    correctAnswer: model.correctAnswer,
    correctAnswerText: correctOpt?.text || '',
    conceptTag: model.keyRule || model.category,
    examPoint: `${model.sectionName}｜${model.category}`,
    correctAnalysis: model.explanation,
    distractorAnalysis: model.options
      .filter((o) => o.key !== model.correctAnswer)
      .map((o) => ({
        key: o.key,
        text: o.text,
        concept: model.category,
        reason: '此選項不符合本題核心條件或最佳實務。',
        confusionNote: '作答時可回到題幹限定詞重新比對。',
        whenApplicable: '若情境條件改變時才可能適用，本題不選。',
      })),
    practicalApplication: `可套用於「${model.sectionName}」相關實務與自主複習情境。`,
    memoryTip: `重點標籤：${model.keyRule || model.category}`,
    relatedConcepts: [model.sectionName, model.category],
    status: 'DRAFT',
    reviewReason: '此為通用平台示範資料解析（非官方檢定題目）。',
    source: 'generic-demo-bank',
    version: 'demo-v1',
  };
}

const demoExplanationMap = new Map<string, QuestionDeepExplanation>();

export const ALL_OFFICIAL_THEORY_QUESTIONS: TheoryQuestionModel[] = DEMO_GENERIC_QUESTIONS.map(
  (item, idx) => {
    const model = mapDemoToModel(item, idx);
    demoExplanationMap.set(model.id, buildDeepExplanation(model));
    return model;
  }
);

/**
 * 跨科目通用題庫（預設空陣列，避免與示範主清單重複計算）
 * 使用者可透過上傳教材／AI 建題或後端 API 載入自己的個人／班級題庫。
 */
export const COMMON_THEORY_QUESTIONS: TheoryQuestionModel[] = [];

export async function loadOfficialSectionExplanationsAsync(_section: string): Promise<void> {
  // 已改為通用示範解析，無需載入舊版官方 JSON 分塊
}

export async function loadCommonSubjectExplanationsAsync(_subjectCode: string): Promise<void> {
  // 已改為通用示範解析，無需載入舊版共同科目 JSON 分塊
}

export async function loadDeepExplanationByIdAsync(
  questionId: string
): Promise<QuestionDeepExplanation | undefined> {
  if (!questionId) return undefined;
  return demoExplanationMap.get(questionId);
}

export function getCachedDeepExplanationById(
  questionId: string
): QuestionDeepExplanation | undefined {
  if (!questionId) return undefined;
  return demoExplanationMap.get(questionId);
}

export function getDeepExplanationByQuestion(
  officialSection?: string,
  officialNumber?: number
): QuestionDeepExplanation | undefined {
  if (!officialSection || !officialNumber) return undefined;
  const match = ALL_OFFICIAL_THEORY_QUESTIONS.find(
    (q) => q.officialSection === officialSection && q.officialNumber === officialNumber
  );
  return match ? demoExplanationMap.get(match.id) : undefined;
}

const demoSummaries = getDemoSubjectSummaries();

export const COMMON_SUBJECTS_LIST = [
  {
    id: 'all_common',
    code: 'ALL_COMMON',
    label: '全部個人與跨科目題庫',
    count: COMMON_THEORY_QUESTIONS.length,
    sourceDoc: '尚未匯入（可由教材上傳與 AI 建題新增）',
  },
];

export const OFFICIAL_SECTIONS_LIST = [
  {
    id: 'all',
    code: '00',
    label: '全部示範題庫（非官方）',
    count: ALL_OFFICIAL_THEORY_QUESTIONS.length,
  },
  ...demoSummaries.map((s, idx) => ({
    id: String(idx + 1).padStart(2, '0'),
    code: s.code,
    label: `${s.title}（示範）`,
    count: s.count,
  })),
];
