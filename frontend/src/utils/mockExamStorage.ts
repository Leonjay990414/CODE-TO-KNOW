/**
 * CODE TO KNOW (碼上學) - 勞動部 17300 網頁設計丙級 全真學科模擬測驗管理模組
 * 負責：隨機/分層抽題 (80 題)、倒數計時計算、作答暫存、本機考試歷程、成績結算與錯題本連動
 * 嚴格遵守：帳號隔離、毀損容錯、不侵入清空他人 LocalStorage、防重複累計
 */

import { ALL_OFFICIAL_THEORY_QUESTIONS, TheoryQuestionModel } from '../data/questionBankAdapter';
import { recordWrongAttempt, recordCorrectAttempt } from './wrongQuestionsStorage';

export interface SectionBreakdownItem {
  sectionId: string;
  sectionName: string;
  total: number;
  correct: number;
  percentage: number;
}

export interface ExamPresentedOption {
  optionId: string;
  displayLabel: string;
  key: string;
  originalKey?: string;
  text: string;
}

export type MockExamDurationMode = 'official_100' | 'practice_60' | 'sprint_30';
export type MockExamTopicScope = 'all' | '01' | '02' | '03' | '04';
export type MockExamQuestionTypeFilter = 'single_choice' | 'all_types';

export interface MockExamDrawOptions {
  questionCount?: number;
  topicScope?: MockExamTopicScope;
}

export interface MockExamSessionOptions extends MockExamDrawOptions {
  shuffleOptions?: boolean;
  durationMinutes?: number;
  questionType?: MockExamQuestionTypeFilter;
}

export interface MockExamSession {
  schemaVersion: number;
  sessionId: string;
  attemptId?: string;
  randomSeed?: string;
  paperTitle?: string;
  paperVersionId?: string | null;
  sourceVersionLabel?: string | null;
  assignmentId?: string | null;
  pointsPerQuestion?: number;
  passingScore?: number;
  isLiveDatabase?: boolean;
  userId: string;
  mode: MockExamDurationMode;
  strategy: 'stratified' | 'random';
  topicScope?: MockExamTopicScope;
  questionTypeFilter?: MockExamQuestionTypeFilter;
  shuffleOptions?: boolean;
  durationMinutes: number;
  startedAt: string; // ISO String
  expiresAt: string; // ISO String
  questions: Array<
    TheoryQuestionModel & {
      questionType?: string;
      subjectCode?: string | null;
      subjectTitle?: string | null;
      chapter?: string | null;
      categoryTag?: string | null;
      sourceName?: string | null;
      explanationStatus?: string | null;
      structuredExplanation?: any;
      presentedOptions?: ExamPresentedOption[];
      correctOptionIds?: string[];
      selectedOptionIds?: string[];
    }
  >;
  answers: Record<string, string>;
  markedForReview: Record<string, boolean>;
  isSubmitted: boolean;
  submittedAt?: string;
  score?: number; // 0 - 100
  correctCount?: number;
  wrongCount?: number;
  unansweredCount?: number;
  isPassed?: boolean;
  sectionBreakdown?: Record<string, SectionBreakdownItem>;
  wrongSynced?: boolean;
}

const STORAGE_ACTIVE_PREFIX = 'ctk_mock_exam_active';
const STORAGE_HISTORY_PREFIX = 'ctk_mock_exam_history';
const STORAGE_LAST_FIRST_PREFIX = 'ctk_mock_last_first_qid';
const CURRENT_SCHEMA_VERSION = 2;

export function getLastFirstQuestionId(userId: string): string | undefined {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return undefined;
    const safeUserId = userId && userId.trim() !== '' ? userId.trim() : 'guest-anonymous';
    const val = window.localStorage.getItem(`${STORAGE_LAST_FIRST_PREFIX}:${safeUserId}`);
    return val && val.trim() ? val.trim() : undefined;
  } catch {
    return undefined;
  }
}

export function saveLastFirstQuestionId(userId: string, questionId: string | undefined): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage || !questionId) return;
    const safeUserId = userId && userId.trim() !== '' ? userId.trim() : 'guest-anonymous';
    window.localStorage.setItem(`${STORAGE_LAST_FIRST_PREFIX}:${safeUserId}`, questionId);
  } catch {
    // ignore storage quota errors
  }
}

export function getActiveMockExamKey(userId: string): string {
  const safeUserId = userId && userId.trim() !== '' ? userId.trim() : 'guest-anonymous';
  return `${STORAGE_ACTIVE_PREFIX}:${safeUserId}`;
}

export function getMockExamHistoryKey(userId: string): string {
  const safeUserId = userId && userId.trim() !== '' ? userId.trim() : 'guest-anonymous';
  return `${STORAGE_HISTORY_PREFIX}:${safeUserId}`;
}

/**
 * Fisher-Yates 洗牌演算法（純函式，不修改來源陣列）
 */
function shuffleArray<T>(array: readonly T[]): T[] {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }
  return copy;
}

/**
 * 依策略與範圍抽取指定題數（預設 80 題）之不重複官方試題
 * @param strategy 'stratified' (依 4 大工作項目比例 31/31/9/9 等比例抽題) | 'random' (隨機抽取)
 */
export function drawMockExamQuestions(
  strategy: 'stratified' | 'random' = 'stratified',
  excludeFirstQuestionId?: string,
  options?: MockExamDrawOptions
): TheoryQuestionModel[] {
  const topicScope: MockExamTopicScope = options?.topicScope || 'all';
  const requestedCount = Math.max(1, Math.round(options?.questionCount || 80));

  const scopedPool =
    topicScope === 'all'
      ? ALL_OFFICIAL_THEORY_QUESTIONS
      : ALL_OFFICIAL_THEORY_QUESTIONS.filter((q) => q.officialSection === topicScope);

  if (topicScope === 'all' && scopedPool.length < 80 && requestedCount >= 80) {
    throw new Error(`題庫總題數不足 80 題 (目前僅 ${scopedPool.length} 題)，無法建立正式模擬測驗`);
  }

  const targetCount = Math.min(requestedCount, scopedPool.length);
  let result: TheoryQuestionModel[];

  if (topicScope !== 'all' || strategy === 'random') {
    result = shuffleArray(scopedPool).slice(0, targetCount);
  } else {
    // 分層抽題 (全真 80 題基準為 01:31, 02:31, 03:9, 04:9；若選其他題數則依權重等比例縮放)
    const sec01 = ALL_OFFICIAL_THEORY_QUESTIONS.filter((q) => q.officialSection === '01');
    const sec02 = ALL_OFFICIAL_THEORY_QUESTIONS.filter((q) => q.officialSection === '02');
    const sec03 = ALL_OFFICIAL_THEORY_QUESTIONS.filter((q) => q.officialSection === '03');
    const sec04 = ALL_OFFICIAL_THEORY_QUESTIONS.filter((q) => q.officialSection === '04');

    const ratio = targetCount / 80;
    const n03 = Math.max(1, Math.round(9 * ratio));
    const n04 = Math.max(1, Math.round(9 * ratio));
    const remaining = Math.max(2, targetCount - n03 - n04);
    const n01 = Math.ceil(remaining / 2);
    const n02 = remaining - n01;

    if (sec01.length < n01 || sec02.length < n02 || sec03.length < n03 || sec04.length < n04) {
      result = shuffleArray(scopedPool).slice(0, targetCount);
    } else {
      const picked01 = shuffleArray(sec01).slice(0, n01);
      const picked02 = shuffleArray(sec02).slice(0, n02);
      const picked03 = shuffleArray(sec03).slice(0, n03);
      const picked04 = shuffleArray(sec04).slice(0, n04);
      result = shuffleArray([...picked01, ...picked02, ...picked03, ...picked04]);
    }
  }

  // Ensure consecutive draws do not start with the exact same first question
  if (excludeFirstQuestionId && result.length > 1 && result[0].id === excludeFirstQuestionId) {
    const swapIdx = 1 + Math.floor(Math.random() * (result.length - 1));
    const first = result[0];
    result[0] = result[swapIdx];
    result[swapIdx] = first;
  }

  return result;
}

/**
 * 計算剩餘秒數（依伺服器/本機真實時間差計算，不受元件重複渲染影響）
 */
export function calculateRemainingSeconds(session: MockExamSession): number {
  if (session.isSubmitted) return 0;
  const expiresMs = new Date(session.expiresAt).getTime();
  const nowMs = Date.now();
  const diffSecs = Math.floor((expiresMs - nowMs) / 1000);
  return Math.max(0, diffSecs);
}

/**
 * 建立全新模擬測驗 Session
 */
export function createMockExamSession(
  userId: string,
  mode: MockExamDurationMode = 'official_100',
  strategy: 'stratified' | 'random' = 'stratified',
  excludeFirstQuestionId?: string,
  customOptions?: MockExamSessionOptions
): MockExamSession {
  const defaultDuration = mode === 'official_100' ? 100 : mode === 'practice_60' ? 60 : 30;
  const durationMinutes = customOptions?.durationMinutes ?? defaultDuration;
  const topicScope: MockExamTopicScope = customOptions?.topicScope ?? 'all';
  const shuffleOptions = customOptions?.shuffleOptions ?? true;
  const questionTypeFilter: MockExamQuestionTypeFilter = customOptions?.questionType ?? 'single_choice';

  const now = new Date();
  const expires = new Date(now.getTime() + durationMinutes * 60 * 1000);
  const randomSeed = `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const rawQuestions = drawMockExamQuestions(strategy, excludeFirstQuestionId, {
    questionCount: customOptions?.questionCount,
    topicScope,
  });
  const LABELS = ['A', 'B', 'C', 'D'];

  const questions = rawQuestions.map((q) => {
    const arrangedOpts = shuffleOptions ? shuffleArray(q.options) : [...q.options];
    const presentedOptions: ExamPresentedOption[] = arrangedOpts.map((opt, idx) => ({
      optionId: `${q.id}::opt::${opt.key}`,
      displayLabel: LABELS[idx] || String(idx + 1),
      key: opt.key,
      originalKey: opt.key,
      text: opt.text,
    }));
    const correctOptionIds = [`${q.id}::opt::${q.correctAnswer}`];
    return {
      ...q,
      questionType: 'SINGLE_CHOICE',
      presentedOptions,
      correctOptionIds,
    };
  });

  const pointsPerQuestion =
    questions.length > 0 ? Math.round((100 / questions.length) * 1000) / 1000 : 1.25;

  const scopeTitle =
    topicScope === 'all' ? '勞動部 17300 網頁設計丙級學科模擬試卷' : `17300 工作項目 ${topicScope} 專題模擬試卷`;

  const session: MockExamSession = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    sessionId: `exam_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
    randomSeed,
    paperTitle: `${scopeTitle}（${questions.length} 題 · ${durationMinutes} 分鐘）`,
    pointsPerQuestion,
    passingScore: 60,
    userId: userId && userId.trim() !== '' ? userId.trim() : 'guest-anonymous',
    mode,
    strategy,
    topicScope,
    questionTypeFilter,
    shuffleOptions,
    durationMinutes,
    startedAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    questions,
    answers: {},
    markedForReview: {},
    isSubmitted: false,
  };

  saveActiveMockExam(session);
  saveLastFirstQuestionId(session.userId, session.questions[0]?.id);
  return session;
}

/**
 * 讀取目前正在進行或最新完成的 MockExamSession
 */
export function getActiveMockExam(userId: string): MockExamSession | null {
  const key = getActiveMockExamKey(userId);
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as MockExamSession;
    if (!parsed || !parsed.sessionId || !Array.isArray(parsed.questions)) {
      return null;
    }

    // 若未提交且時間已逾時，自動在讀取時結算
    if (!parsed.isSubmitted && calculateRemainingSeconds(parsed) <= 0) {
      return evaluateMockExam(parsed);
    }

    return parsed;
  } catch (err) {
    console.warn(`[MockExam] 讀取進行中測驗失敗 (${key}):`, err);
    return null;
  }
}

/**
 * 儲存目前正在進行中的 MockExamSession
 */
export function saveActiveMockExam(session: MockExamSession): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    const key = getActiveMockExamKey(session.userId);
    window.localStorage.setItem(key, JSON.stringify(session));
    return true;
  } catch (err) {
    console.warn('[MockExam] 寫入進行中測驗失敗:', err);
    return false;
  }
}

/**
 * 清除目前進行中之暫存（例如考完點選離開回到儀表板）
 */
export function clearActiveMockExam(userId: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const key = getActiveMockExamKey(userId);
    window.localStorage.removeItem(key);
  } catch (err) {
    console.warn('[MockExam] 清除進行中暫存失敗:', err);
  }
}

/**
 * 結算成績與評分邏輯
 * 80 題單選，每題 1.25 分，滿分 100 分，及格標準 60.00 分
 */
export function evaluateMockExam(session: MockExamSession): MockExamSession {
  if (session.isSubmitted && session.score !== undefined) {
    return session; // 已結算過，直接回傳，防止重複計分
  }

  const questions = session.questions;
  const answers = session.answers;
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;

  const sectionStats: Record<string, { name: string; total: number; correct: number }> = {
    '01': { name: '工作項目 01：作業準備', total: 0, correct: 0 },
    '02': { name: '工作項目 02：應用軟體安裝及使用', total: 0, correct: 0 },
    '03': { name: '工作項目 03：系統軟體安裝及使用', total: 0, correct: 0 },
    '04': { name: '工作項目 04：資訊及安全', total: 0, correct: 0 },
  };

  questions.forEach((q) => {
    const sec = q.officialSection;
    if (sectionStats[sec]) {
      sectionStats[sec].total += 1;
    }

    const rawAns = answers[q.id];
    const selectedTokens = rawAns
      ? rawAns.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const presented = q.presentedOptions || [];
    const optById = new Map(presented.map((o) => [o.optionId, o]));

    const resolvedCanonicalKeys = selectedTokens
      .map((tok) => optById.get(tok)?.originalKey || tok.toUpperCase())
      .filter(Boolean)
      .sort()
      .join(',');

    const expectedCanonical = String(q.correctAnswer || '')
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
      .sort()
      .join(',');

    if (!rawAns || selectedTokens.length === 0) {
      unansweredCount += 1;
    } else if (resolvedCanonicalKeys === expectedCanonical) {
      correctCount += 1;
      if (sectionStats[sec]) {
        sectionStats[sec].correct += 1;
      }
    } else {
      wrongCount += 1;
    }
  });

  const pts = session.pointsPerQuestion ?? 1.25;
  const passScore = session.passingScore ?? 60;
  const score = Math.round(correctCount * pts * 100) / 100;
  const isPassed = score >= passScore;

  const sectionBreakdown: Record<string, SectionBreakdownItem> = {};
  Object.keys(sectionStats).forEach((key) => {
    const st = sectionStats[key];
    sectionBreakdown[key] = {
      sectionId: key,
      sectionName: st.name,
      total: st.total,
      correct: st.correct,
      percentage: st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0,
    };
  });

  const updatedSession: MockExamSession = {
    ...session,
    isSubmitted: true,
    submittedAt: new Date().toISOString(),
    score,
    correctCount,
    wrongCount,
    unansweredCount,
    isPassed,
    sectionBreakdown,
  };

  saveActiveMockExam(updatedSession);
  saveMockExamToHistory(updatedSession);

  return updatedSession;
}

/**
 * 讀取本機測驗歷史紀錄
 */
export function getMockExamHistory(userId: string): MockExamSession[] {
  const key = getMockExamHistoryKey(userId);
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn('[MockExam] 讀取測驗歷史紀錄失敗:', err);
    return [];
  }
}

/**
 * 寫入測驗歷史紀錄（最多保留最近 20 場）
 */
export function saveMockExamToHistory(session: MockExamSession): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const key = getMockExamHistoryKey(session.userId);
    const existing = getMockExamHistory(session.userId);

    // 依 sessionId 去重，避免重複寫入
    const filtered = existing.filter((item) => item.sessionId !== session.sessionId);
    const newList = [session, ...filtered].slice(0, 20);

    window.localStorage.setItem(key, JSON.stringify(newList));
  } catch (err) {
    console.warn('[MockExam] 儲存測驗歷史紀錄失敗:', err);
  }
}

/**
 * 考後同步錯題至錯題本 (wrongQuestionsStorage)
 * 防重複機制：單場測驗只同步一次 (wrongSynced 旗標)
 */
export function syncMockExamWrongQuestions(userId: string, session: MockExamSession): number {
  if (!session.isSubmitted || session.wrongSynced) {
    return 0; // 避免重複增加錯誤計數
  }

  let newlySyncedCount = 0;
  const questions = session.questions;
  const answers = session.answers;

  questions.forEach((q) => {
    const rawAns = answers[q.id];
    const selectedTokens = rawAns
      ? rawAns.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const presented = q.presentedOptions || [];
    const optById = new Map(presented.map((o) => [o.optionId, o]));
    const resolvedCanonical = selectedTokens
      .map((tok) => optById.get(tok)?.originalKey || optById.get(tok)?.key || tok.toUpperCase())
      .filter(Boolean)
      .sort()
      .join(',');
    const expectedCanonical = String(q.correctAnswer || '')
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
      .sort()
      .join(',');

    // 使用者有作答且答錯，或者未作答，皆視為需要複習之錯題
    if (!rawAns || resolvedCanonical !== expectedCanonical) {
      const optMap = {
        A: q.options.find((o) => o.key === 'A')?.text || '',
        B: q.options.find((o) => o.key === 'B')?.text || '',
        C: q.options.find((o) => o.key === 'C')?.text || '',
        D: q.options.find((o) => o.key === 'D')?.text || '',
      };

      recordWrongAttempt(userId, {
        questionId: q.id,
        certificationId: 'web-design-c',
        officialSection: q.officialSection,
        officialNumber: q.officialNumber,
        officialPage: q.officialPage,
        chapterId: parseInt(q.officialSection, 10),
        topic: q.sectionName,
        question: q.question,
        options: optMap,
        userSelectedAnswer: resolvedCanonical || '未作答',
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        source: 'mock_exam',
      });
      newlySyncedCount += 1;
    } else if (resolvedCanonical === expectedCanonical) {
      // 若曾答錯但在模擬考答對，增加連續答對並判定是否掌握
      recordCorrectAttempt(userId, q.id);
    }
  });

  // 更新 session 狀態為已同步
  session.wrongSynced = true;
  saveActiveMockExam(session);
  return newlySyncedCount;
}
