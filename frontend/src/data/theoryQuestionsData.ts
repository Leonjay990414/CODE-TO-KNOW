/**
 * 知趣 ZHIQ - 通用題庫型別定義與靜態示範相容層
 * 已移除所有舊版 17300 / 網頁設計丙級專屬靜態題庫資料，
 * 實際題庫改由後端 PostgreSQL（QuestionBank / QuestionBankItem）及通用示範資料提供。
 */

export interface QuestionOption {
  key: 'A' | 'B' | 'C' | 'D';
  text: string;
}

export interface AIScaffoldingHint {
  level1Focus: string;
  level2Strategy: string;
  level3Boundary: string;
  level4Breakdown: string;
}

export interface TheoryQuestion {
  id: string;
  officialNumber: number;
  chapterId: number;
  chapterName: string;
  category: string;
  question: string;
  codeSnippet?: string;
  options: QuestionOption[];
  correctAnswer: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  keyRule: string;
  difficulty: 'easy' | 'medium' | 'hard';
  aiHints: AIScaffoldingHint;
}

export const OFFICIAL_THEORY_TOTAL_QUESTIONS = 0;
export const OFFICIAL_THEORY_HISTORICAL_MAX = 0;
export const THEORY_QUESTIONS_NOTE =
  '知趣 ZHIQ 採用跨學科通用題庫架構，支援個人題庫、班級題庫、公開題庫與多格式教材 AI 建題。';

export const SAMPLE_THEORY_QUESTIONS: TheoryQuestion[] = [];
