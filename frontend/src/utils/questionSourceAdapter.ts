/**
 * Unified QuestionSource / QuestionBank Adapter
 * Supports:
 * - personal (個人私人題庫)
 * - public (公開題庫)
 * - classroom (班級共享題庫)
 * - material (經授權的教材匯入題庫)
 * - wrong_questions (使用者錯題本)
 * - approved_ai (AI 產生且已人工核准的題目)
 * - demo (離線／訪客示範題庫，明確標示 isDemo)
 */

import { API_BASE_URL } from '../services/api';
import { ALL_OFFICIAL_THEORY_QUESTIONS, type TheoryQuestionModel } from '../data/questionBankAdapter';

export type QuestionSourceType =
  | 'personal'
  | 'public'
  | 'classroom'
  | 'material'
  | 'wrong_questions'
  | 'approved_ai'
  | 'demo';

export interface QuestionBankSummaryDto {
  id: string;
  title: string;
  description: string;
  subject: string;
  visibility: 'private' | 'classroom' | 'public';
  classroomId: string | null;
  ownerId: string;
  tags: string[];
  questionCount: number;
  pendingCandidateCount: number;
}

export interface BankQuestionDto {
  id: string;
  bankId: string;
  content: string;
  questionType: string;
  options: Array<{ key: 'A' | 'B' | 'C' | 'D'; text: string }>;
  correctAnswer: string;
  explanation: string;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  tags: string[];
  sourceMaterial?: string;
  sourcePage?: number | null;
  status: string;
}

export const QUESTION_SOURCE_LABELS: Record<QuestionSourceType, string> = {
  personal: '個人私人題庫',
  public: '公開共享題庫',
  classroom: '班級共享題庫',
  material: '教材匯入題庫',
  wrong_questions: '個人錯題本',
  approved_ai: 'AI 已核准題目',
  demo: '跨學科示範題庫',
};

export async function fetchAccessibleQuestionBanks(
  isAuthenticated: boolean
): Promise<{ banks: QuestionBankSummaryDto[]; persistenceMode: string }> {
  if (!isAuthenticated || !API_BASE_URL) {
    // Anonymous users cannot read private member banks
    return { banks: [], persistenceMode: 'ANONYMOUS_EPHEMERAL' };
  }

  try {
    const res = await fetch(`${API_BASE_URL}/question-banks`, {
      credentials: 'include',
    });
    if (!res.ok) {
      return { banks: [], persistenceMode: 'API_UNAVAILABLE' };
    }
    const json = await res.json();
    return {
      banks: Array.isArray(json?.data?.banks) ? json.data.banks : [],
      persistenceMode: String(json?.data?.persistenceMode || 'UNKNOWN'),
    };
  } catch {
    return { banks: [], persistenceMode: 'API_UNAVAILABLE' };
  }
}

export async function fetchBankQuestionsAsModels(
  bankId: string,
  bankTitle?: string
): Promise<TheoryQuestionModel[]> {
  if (!API_BASE_URL || !bankId) return [];
  try {
    const res = await fetch(`${API_BASE_URL}/question-banks/${encodeURIComponent(bankId)}`, {
      credentials: 'include',
    });
    if (!res.ok) return [];
    const json = await res.json();
    const questions: BankQuestionDto[] = Array.isArray(json?.data?.questions)
      ? json.data.questions
      : [];
    const resolvedTitle = bankTitle || json?.data?.bank?.title || '自訂題庫';
    return questions.map((q, idx) => mapBankQuestionToTheoryModel(q, idx, resolvedTitle));
  } catch {
    return [];
  }
}

export function mapBankQuestionToTheoryModel(
  q: BankQuestionDto,
  idx: number,
  bankTitle: string
): TheoryQuestionModel {
  const ans = (['A', 'B', 'C', 'D'].includes(q.correctAnswer) ? q.correctAnswer : 'A') as
    | 'A'
    | 'B'
    | 'C'
    | 'D';
  return {
    id: q.id,
    officialNumber: idx + 1,
    officialSection: '01',
    sectionName: bankTitle,
    category: q.category || '未分類',
    question: q.content,
    options:
      Array.isArray(q.options) && q.options.length > 0
        ? q.options
        : [
            { key: 'A', text: q.correctAnswer || '參考答案' },
            { key: 'B', text: '其他選項（非選擇題）' },
          ],
    correctAnswer: ans,
    explanation: q.explanation || `參考答案：${q.correctAnswer}`,
    officialPage: q.sourcePage ?? 1,
    sourceDoc: q.sourceMaterial || bankTitle,
    isVerified: true,
    hasDetailedExplanation: Boolean(q.explanation),
    difficulty: q.difficulty || 'medium',
    isDemo: false,
    keyRule: q.tags?.join(' · ') || bankTitle,
  };
}

export function filterAndDrawQuestions(
  pool: TheoryQuestionModel[],
  options: {
    subject?: string;
    difficulty?: 'all' | 'easy' | 'medium' | 'hard';
    count?: number;
    random?: boolean;
  }
): TheoryQuestionModel[] {
  let list = [...pool];
  if (options.subject && options.subject !== 'all') {
    list = list.filter((q) => q.sectionName === options.subject || q.category === options.subject);
  }
  if (options.difficulty && options.difficulty !== 'all') {
    list = list.filter((q) => (q.difficulty || 'medium') === options.difficulty);
  }
  if (options.random) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
  }
  if (options.count && options.count > 0) {
    list = list.slice(0, options.count);
  }
  return list;
}

export function getDemoQuestionPool(): TheoryQuestionModel[] {
  return ALL_OFFICIAL_THEORY_QUESTIONS;
}
