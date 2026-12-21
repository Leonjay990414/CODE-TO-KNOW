import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';
import { logAuditEvent } from '../../utils/audit.js';
import { sanitizeAiPrompt } from '../ai/ai.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CANDIDATE_ROOTS = [
  path.resolve(__dirname, '../../../..'),
  path.resolve(__dirname, '../../..'),
  process.cwd(),
  path.resolve(process.cwd(), '..'),
];
const ROOT =
  CANDIDATE_ROOTS.find((dir) =>
    fs.existsSync(path.join(dir, 'backend', 'data', 'official-theory-explanations.json'))
  ) || path.resolve(__dirname, '../../../..');

export interface DistractorAnalysisItem {
  key: 'A' | 'B' | 'C' | 'D';
  text: string;
  concept: string;
  reason: string;
  confusionNote: string;
  whenApplicable: string;
}

export interface QuestionDeepExplanationDto {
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
  distractorAnalysis: DistractorAnalysisItem[];
  practicalApplication: string;
  memoryTip: string;
  relatedConcepts: string[];
  status: 'VERIFIED' | 'NEEDS_REVIEW' | 'DRAFT';
  reviewReason?: string | null;
  source: 'CURATED_KNOWLEDGE_BASE' | 'ADMIN_EDITED' | 'AI_DRAFT' | string;
  version: number;
  updatedAt?: string;
}

interface RawOfficialQuestion {
  id: string;
  officialSection: '01' | '02' | '03' | '04';
  sectionName: string;
  category: string;
  questionNumber: number;
  question: string;
  options: Record<'A' | 'B' | 'C' | 'D', string>;
  correctAnswer: 'A' | 'B' | 'C' | 'D';
  officialPage: number;
}

interface CachedKnowledgeData {
  questionsByKey: Map<string, RawOfficialQuestion>;
  explanationsByKey: Map<string, QuestionDeepExplanationDto>;
  allExplanations: QuestionDeepExplanationDto[];
}

let cachedKb: CachedKnowledgeData | null = null;

function loadKnowledgeBase(): CachedKnowledgeData {
  if (cachedKb) return cachedKb;

  const bankPath = path.join(ROOT, 'frontend', 'src', 'data', 'officialTheoryQuestionBank.json');
  const expPath = path.join(ROOT, 'backend', 'data', 'official-theory-explanations.json');

  if (!fs.existsSync(bankPath) || !fs.existsSync(expPath)) {
    cachedKb = {
      questionsByKey: new Map<string, RawOfficialQuestion>(),
      explanationsByKey: new Map<string, QuestionDeepExplanationDto>(),
      allExplanations: [],
    };
    return cachedKb;
  }

  const bankJson = JSON.parse(fs.readFileSync(bankPath, 'utf8')) as {
    questions: RawOfficialQuestion[];
  };
  const expJson = JSON.parse(fs.readFileSync(expPath, 'utf8')) as {
    items: Array<Omit<QuestionDeepExplanationDto, 'version'> & { version: string | number }>;
  };

  const questionsByKey = new Map<string, RawOfficialQuestion>();
  for (const q of bankJson.questions) {
    questionsByKey.set(q.id, q);
  }

  const explanationsByKey = new Map<string, QuestionDeepExplanationDto>();
  const allExplanations: QuestionDeepExplanationDto[] = [];

  for (const item of expJson.items) {
    const normalized: QuestionDeepExplanationDto = {
      ...item,
      version: typeof item.version === 'number' ? item.version : 2,
    };
    explanationsByKey.set(normalized.questionId, normalized);
    allExplanations.push(normalized);
  }

  cachedKb = { questionsByKey, explanationsByKey, allExplanations };
  return cachedKb;
}

function mergeExplanationWithDbRecord(
  base: QuestionDeepExplanationDto,
  dbRec?: {
    conceptTag: string;
    examPoint: string;
    correctAnalysis: string;
    distractorAnalysisJson: unknown;
    practicalApplication: string;
    memoryTip: string;
    relatedConceptsJson: unknown;
    officialSource?: string | null;
    status: string;
    reviewReason: string | null;
    source: string;
    version: number;
    updatedAt: Date;
  } | null
): QuestionDeepExplanationDto {
  if (!dbRec) return base;
  return {
    ...base,
    conceptTag: dbRec.conceptTag,
    examPoint: dbRec.examPoint,
    correctAnalysis: dbRec.correctAnalysis,
    distractorAnalysis: Array.isArray(dbRec.distractorAnalysisJson)
      ? (dbRec.distractorAnalysisJson as DistractorAnalysisItem[])
      : base.distractorAnalysis,
    practicalApplication: dbRec.practicalApplication,
    memoryTip: dbRec.memoryTip,
    relatedConcepts: Array.isArray(dbRec.relatedConceptsJson)
      ? (dbRec.relatedConceptsJson as string[])
      : base.relatedConcepts,
    officialSource: dbRec.officialSource || base.officialSource,
    status: (dbRec.status as QuestionDeepExplanationDto['status']) || base.status,
    reviewReason: dbRec.reviewReason,
    source: dbRec.source,
    version: dbRec.version,
    updatedAt: dbRec.updatedAt.toISOString(),
  };
}

export class QuestionExplanationService {
  private async resolveExplanationPair(questionKey: string) {
    const kb = loadKnowledgeBase();
    const rawQuestion = kb.questionsByKey.get(questionKey);
    const baseExp = kb.explanationsByKey.get(questionKey);

    if (!rawQuestion || !baseExp) {
      throw new NotFoundError(`找不到官方題目解析：${questionKey}`, 'QUESTION_EXPLANATION_NOT_FOUND');
    }

    let dbRec = null;
    try {
      dbRec = await prisma.questionExplanationRecord.findUnique({
        where: { questionKey },
      });
    } catch {
      // Graceful offline fallback when DB table is unavailable in unit context
    }

    const explanation = mergeExplanationWithDbRecord(baseExp, dbRec);
    return { rawQuestion, explanation, kb };
  }

  private async loadStudentRealRecords(
    userId: string,
    rawQuestion: RawOfficialQuestion,
    explanation: QuestionDeepExplanationDto,
    kb: CachedKnowledgeData
  ) {
    let previousWrongCount = 0;
    let consecutiveCorrectCount = 0;
    let masteryStatus: string | null = null;
    let lastUserAnswer: string | null = null;
    let lastAttemptAt: string | null = null;
    let sameWorkItemAccuracyPct: number | null = null;
    let sameWorkItemCompleted = 0;
    let sameConceptWrongCount = 0;
    let personalNote: string | null = null;

    try {
      const targetSubjectCode = `17300-${rawQuestion.officialSection}`;

      // 1. All wrong records for THIS user ONLY (strict ownership isolation)
      const [allUserWrong, unitProg, resourceNote] = await Promise.all([
        prisma.wrongQuestionRecord.findMany({
          where: { userId },
          include: {
            question: {
              select: {
                id: true,
                officialNumber: true,
                subject: { select: { code: true } },
              },
            },
          },
        }),
        prisma.unitProgress.findFirst({
          where: {
            userId,
            subject: { code: targetSubjectCode },
          },
        }),
        prisma.userResourceAnnotation.findUnique({
          where: {
            userId_assetKey_pageNumber: {
              userId,
              assetKey: `qnote::${rawQuestion.id}`,
              pageNumber: 1,
            },
          },
        }),
      ]);

      for (const wq of allUserWrong) {
        const wqNum = wq.question?.officialNumber;
        const wqSub = wq.question?.subject?.code;
        if (wqNum === rawQuestion.questionNumber && wqSub === targetSubjectCode) {
          previousWrongCount = wq.wrongCount;
          consecutiveCorrectCount = wq.consecutiveCorrectCount;
          masteryStatus = wq.masteryStatus;
          lastUserAnswer = wq.lastUserAnswer;
          lastAttemptAt = wq.lastAttemptAt.toISOString();
        }
        // Check if this wrong question shares same conceptTag in 605 bank
        if (wqNum && wqSub?.startsWith('17300-')) {
          const sec = wqSub.slice('17300-'.length);
          const candidateKey = `q17300-${sec}-${String(wqNum).padStart(3, '0')}`;
          const candidateExp = kb.explanationsByKey.get(candidateKey);
          if (candidateExp && candidateExp.conceptTag === explanation.conceptTag) {
            sameConceptWrongCount += wq.wrongCount;
          }
        }
      }

      if (unitProg) {
        sameWorkItemCompleted = unitProg.completedQuestions;
        sameWorkItemAccuracyPct = Math.round(unitProg.accuracyRate * 100);
      }

      if (resourceNote?.personalNote) {
        personalNote = resourceNote.personalNote;
      }
    } catch {
      // Safe fallback if DB isn't active
    }

    return {
      previousWrongCount,
      consecutiveCorrectCount,
      masteryStatus,
      lastUserAnswer,
      lastAttemptAt,
      sameWorkItemAccuracyPct,
      sameWorkItemCompleted,
      sameConceptWrongCount,
      personalNote,
    };
  }

  private getRecommendedSiblings(
    rawQuestion: RawOfficialQuestion,
    explanation: QuestionDeepExplanationDto,
    kb: CachedKnowledgeData
  ) {
    const siblings = kb.allExplanations
      .filter(
        (item) =>
          item.questionId !== rawQuestion.id &&
          item.conceptTag === explanation.conceptTag
      )
      .slice(0, 4);

    if (siblings.length < 3) {
      for (const item of kb.allExplanations) {
        if (
          item.questionId !== rawQuestion.id &&
          item.officialSection === rawQuestion.officialSection &&
          !siblings.some((s) => s.questionId === item.questionId)
        ) {
          siblings.push(item);
          if (siblings.length >= 4) break;
        }
      }
    }

    return siblings.map((s) => {
      const q = kb.questionsByKey.get(s.questionId);
      return {
        questionId: s.questionId,
        officialNumber: s.officialNumber,
        officialSection: s.officialSection,
        conceptTag: s.conceptTag,
        question: q?.question || '',
      };
    });
  }

  async getPublicDeepExplanation(questionKey: string) {
    const { rawQuestion, explanation, kb } = await this.resolveExplanationPair(questionKey);
    const recommendedQuestions = this.getRecommendedSiblings(rawQuestion, explanation, kb);
    return {
      question: {
        id: rawQuestion.id,
        officialNumber: rawQuestion.questionNumber,
        officialSection: rawQuestion.officialSection,
        sectionName: rawQuestion.sectionName,
        question: rawQuestion.question,
        options: rawQuestion.options,
        correctAnswer: rawQuestion.correctAnswer,
        officialPage: rawQuestion.officialPage,
      },
      explanation,
      recommendedQuestions,
      personalization: null,
    };
  }

  async analyzeForStudent(
    userId: string,
    questionKey: string,
    input: { selectedAnswer?: 'A' | 'B' | 'C' | 'D'; timeSpentSeconds?: number }
  ) {
    const { rawQuestion, explanation, kb } = await this.resolveExplanationPair(questionKey);
    const history = await this.loadStudentRealRecords(userId, rawQuestion, explanation, kb);
    const recommendedQuestions = this.getRecommendedSiblings(rawQuestion, explanation, kb);

    const selected = input.selectedAnswer;
    const isWrong = Boolean(selected && selected !== rawQuestion.correctAnswer);
    const selectedDistractor = selected
      ? explanation.distractorAnalysis.find((d) => d.key === selected) || null
      : null;

    const narrativeParts: string[] = [];

    if (selected && isWrong) {
      narrativeParts.push(
        `你本次作答誤選了 (${selected})「${rawQuestion.options[selected]}」，而官方正確解答為 (${rawQuestion.correctAnswer})「${rawQuestion.options[rawQuestion.correctAnswer]}」。`
      );
      if (selectedDistractor) {
        narrativeParts.push(
          `錯題觀念解析（${selectedDistractor.concept}）：${selectedDistractor.reason} ${selectedDistractor.confusionNote}`
        );
      }
    } else if (selected && !isWrong) {
      if (history.previousWrongCount > 0) {
        narrativeParts.push(
          `你本次答對了！根據雲端學習紀錄，你曾在本題累計答錯 ${history.previousWrongCount} 次（目前連續答對 ${history.consecutiveCorrectCount} 次），代表你對「${explanation.conceptTag}」的觀念已顯著釐清。`
        );
      } else {
        narrativeParts.push(
          `你本次選擇 (${selected}) 答案正確！建議可一併檢視下方其他三個干擾選項的比較分析，強化考場辨別速度。`
        );
      }
    }

    if (history.previousWrongCount > 0 && isWrong) {
      narrativeParts.push(
        `【個人歷史錯題提醒】你之前已在本題答錯 ${history.previousWrongCount} 次${
          history.lastUserAnswer ? `（上次誤選 ${history.lastUserAnswer}）` : ''
        }，代表尚未完全克服此混淆點。`
      );
    }

    if (history.sameConceptWrongCount > 0) {
      narrativeParts.push(
        `【同概念紀錄統計】從你登入帳號的資料庫紀錄觀察，在「${explanation.conceptTag}」相關題型累計共有 ${history.sameConceptWrongCount} 次歷史錯誤紀錄。建議先閱讀本題「記憶重點」與各選項差異，再完成下方推薦的同概念題目重練。`
      );
    }

    if (history.sameWorkItemAccuracyPct !== null) {
      narrativeParts.push(
        `工作項目 ${rawQuestion.officialSection}（${rawQuestion.sectionName}）目前雲端累計作答 ${history.sameWorkItemCompleted} 題，平均正確率為 ${history.sameWorkItemAccuracyPct}%。`
      );
    }

    if (history.personalNote) {
      narrativeParts.push(`【你的個人筆記摘要】：${history.personalNote}`);
    }

    if (narrativeParts.length === 0) {
      narrativeParts.push(
        `目前帳號尚未累積「${explanation.conceptTag}」的歷史錯題紀錄，本次將作為個人雲端學習基準，系統後續會依據作答表現動態追蹤掌握度。`
      );
    }

    return {
      question: {
        id: rawQuestion.id,
        officialNumber: rawQuestion.questionNumber,
        officialSection: rawQuestion.officialSection,
        sectionName: rawQuestion.sectionName,
        question: rawQuestion.question,
        options: rawQuestion.options,
        correctAnswer: rawQuestion.correctAnswer,
        officialPage: rawQuestion.officialPage,
      },
      explanation,
      recommendedQuestions,
      personalization: {
        mode: 'AUTHENTICATED_CLOUD' as const,
        selectedAnswer: selected || null,
        isWrong,
        selectedDistractor,
        history,
        personalizedNarrative: narrativeParts.join('\n\n'),
        actionSuggestion: isWrong
          ? `建議步驟：(1) 對照「${selectedDistractor?.concept || '錯誤選項'}」與正解「${
              rawQuestion.options[rawQuestion.correctAnswer]
            }」的定位差異；(2) 利用下方 AI 追問確認疑問；(3) 立即演練同概念推薦題目驗證掌握度。`
          : '維持連續答對節奏，可點選下方「再出一道類似題目」檢驗同概念遷移能力。',
      },
    };
  }

  async answerFollowup(
    userId: string,
    questionKey: string,
    input: { prompt: string; selectedAnswer?: 'A' | 'B' | 'C' | 'D' }
  ) {
    const { rawQuestion, explanation, kb } = await this.resolveExplanationPair(questionKey);
    const history = await this.loadStudentRealRecords(userId, rawQuestion, explanation, kb);
    const recommendedQuestions = this.getRecommendedSiblings(rawQuestion, explanation, kb);

    const { sanitizedPrompt } = sanitizeAiPrompt(input.prompt);
    const p = sanitizedPrompt;
    const chosen = input.selectedAnswer;
    const chosenDist = chosen
      ? explanation.distractorAnalysis.find((d) => d.key === chosen)
      : undefined;

    let reply = '';

    if (/類似|出題|出一道|練習/i.test(p)) {
      const sib = recommendedQuestions[0];
      if (sib) {
        const sibRaw = kb.questionsByKey.get(sib.questionId);
        reply = sibRaw
          ? `為你從同概念「${explanation.conceptTag}」挑出真實勞動部題庫練習題（標示為官方同概念題組練習）：\n\n**題號 #${sibRaw.questionNumber}（工作項目 ${sibRaw.officialSection}）：** ${sibRaw.question}\n(A) ${sibRaw.options.A}\n(B) ${sibRaw.options.B}\n(C) ${sibRaw.options.C}\n(D) ${sibRaw.options.D}\n\n💡 你可以先用剛才學到的「${explanation.memoryTip}」自己思考選哪一個，再點擊下方推薦題號 #${sibRaw.questionNumber} 跳過去作答與驗證解析！`
          : '目前同概念尚無其他未見題目，建議切換工作項目練習更多題目。';
      } else {
        reply = `目前資料庫無額外同概念鄰近題號，建議重讀本題「記憶重點」：${explanation.memoryTip}`;
      }
    } else if (/之前|為什麼一直錯|錯題|紀錄|歷史/i.test(p)) {
      if (history.previousWrongCount === 0 && history.sameConceptWrongCount === 0) {
        reply = `依據你登入帳號的真實雲端紀錄，你目前**尚未累積**本題（#${rawQuestion.questionNumber}）或「${explanation.conceptTag}」的歷史錯題。\n\n不過你可以參考本題「工作項目 ${rawQuestion.officialSection}」既有作答正確率（${
          history.sameWorkItemAccuracyPct !== null ? `${history.sameWorkItemAccuracyPct}%` : '尚無統計資料'
        }），並將容易混淆的關鍵字記錄於個人筆記。`;
      } else {
        reply = `根據你個人的雲端作答資料庫統計（僅限本人資料）：\n• 本題（#${rawQuestion.questionNumber}）過去累計錯誤次數：**${history.previousWrongCount} 次**${
          history.lastUserAnswer ? `（曾誤選 ${history.lastUserAnswer}）` : ''
        }\n• 「${explanation.conceptTag}」同概念題型累計錯題數：**${history.sameConceptWrongCount} 次**\n• 工作項目 ${rawQuestion.officialSection} 目前正確率：**${
          history.sameWorkItemAccuracyPct !== null ? `${history.sameWorkItemAccuracyPct}%` : '待建立'
        }**\n\n重複錯題最常見的盲點正是混淆「${
          chosenDist ? chosenDist.concept : explanation.distractorAnalysis[0]?.concept || '相近名詞'
        }」與正解差異：${chosenDist ? chosenDist.confusionNote : explanation.memoryTip}`;
      }
    } else if (/我選|不對|為何錯|為什麼錯/i.test(p)) {
      if (chosen && chosen !== rawQuestion.correctAnswer && chosenDist) {
        reply = `你選的 **(${chosen}) ${chosenDist.text}** 代表的是「**${chosenDist.concept}**」：\n• **為何本題不成立**：${chosenDist.reason}\n• **常見混淆點**：${chosenDist.confusionNote}\n• **什麼時候才該選 (${chosen})**：${chosenDist.whenApplicable}`;
      } else {
        reply = `本題三個錯誤選項分別對應不同概念：\n${explanation.distractorAnalysis
          .map((d) => `• **(${d.key}) ${d.text}**（${d.concept}）：${d.reason}`)
          .join('\n')}`;
      }
    } else if (/簡單|白話|直白|好懂/i.test(p)) {
      reply = `用一句最白話的方式記住這題：\n\n**記憶口訣**：${explanation.memoryTip}\n\n**生活例子**：${explanation.practicalApplication}`;
    } else if (/例子|實例|實際應用|舉例/i.test(p)) {
      reply = `**實務生活應用舉例**：\n${explanation.practicalApplication}\n\n（對照本題正解 **(${rawQuestion.correctAnswer}) ${rawQuestion.options[rawQuestion.correctAnswer]}**，遇到相似實作場景時就能立刻判斷。）`;
    } else if (/差在哪|差別|比較|區分/i.test(p)) {
      reply = `【概念精準對照（${explanation.conceptTag}）】\n\n✅ **正解 (${rawQuestion.correctAnswer}) ${rawQuestion.options[rawQuestion.correctAnswer]}**：\n${explanation.correctAnalysis}\n\n❌ **干擾選項比較**：\n${explanation.distractorAnalysis
        .map((d) => `• **(${d.key}) ${d.text}**：${d.confusionNote}（適用情境：${d.whenApplicable}）`)
        .join('\n')}`;
    } else {
      reply = `**針對題目 #${rawQuestion.questionNumber}「${explanation.examPoint}」回覆你的提問**：\n\n**核心正解原則**：${explanation.correctAnalysis}\n\n**容易搞混的對照重點**：${
        chosenDist ? chosenDist.confusionNote : explanation.memoryTip
      }\n\n**實務例子**：${explanation.practicalApplication}`;
    }

    return {
      questionKey,
      prompt: sanitizedPrompt,
      reply,
      groundedInRealHistory: true,
      historySnapshot: history,
    };
  }

  async listAdminExplanations(query: {
    status: 'ALL' | 'VERIFIED' | 'NEEDS_REVIEW' | 'DRAFT';
    section: 'ALL' | '01' | '02' | '03' | '04';
    search?: string;
    page: number;
    limit: number;
  }) {
    const kb = loadKnowledgeBase();
    const dbOverrides = await prisma.questionExplanationRecord.findMany({
      orderBy: { updatedAt: 'desc' },
    });
    const dbMap = new Map(dbOverrides.map((r) => [r.questionKey, r]));

    const mergedAll = kb.allExplanations.map((base) => {
      const q = kb.questionsByKey.get(base.questionId)!;
      const merged = mergeExplanationWithDbRecord(base, dbMap.get(base.questionId));
      return {
        questionId: base.questionId,
        officialNumber: base.officialNumber,
        officialSection: base.officialSection,
        sectionName: q.sectionName,
        question: q.question,
        options: q.options,
        correctAnswer: q.correctAnswer,
        explanation: merged,
      };
    });

    // Include PostgreSQL QuestionExplanationRecord entries not backed by legacy JSON
    const extraDbRecords = dbOverrides.filter((r) => !kb.explanationsByKey.has(r.questionKey));
    for (const rec of extraDbRecords) {
      const safeSection = (
        rec.officialSection && ['01', '02', '03', '04'].includes(rec.officialSection)
          ? rec.officialSection
          : '01'
      ) as '01' | '02' | '03' | '04';
      const safeNumber = rec.officialNumber ?? 0;
      const baseFallback: QuestionDeepExplanationDto = {
        questionId: rec.questionKey,
        officialNumber: safeNumber,
        officialSection: safeSection,
        officialPage: 1,
        source: 'POSTGRESQL_RECORD',
        conceptTag: rec.conceptTag,
        examPoint: rec.examPoint,
        correctAnalysis: rec.correctAnalysis,
        distractorAnalysis: (Array.isArray(rec.distractorAnalysisJson)
          ? rec.distractorAnalysisJson
          : []) as unknown as DistractorAnalysisItem[],
        practicalApplication: rec.practicalApplication,
        memoryTip: rec.memoryTip,
        relatedConcepts: Array.isArray(rec.relatedConceptsJson)
          ? (rec.relatedConceptsJson as string[])
          : [],
        status: rec.status as QuestionDeepExplanationDto['status'],
        version: rec.version,
        updatedAt: rec.updatedAt.toISOString(),
      };
      mergedAll.push({
        questionId: rec.questionKey,
        officialNumber: safeNumber,
        officialSection: safeSection,
        sectionName: rec.conceptTag || '通用題庫',
        question: rec.examPoint || rec.questionKey,
        options: { A: '', B: '', C: '', D: '' },
        correctAnswer: 'A',
        explanation: mergeExplanationWithDbRecord(baseFallback, rec),
      });
    }

    const summary = {
      total: mergedAll.length,
      verifiedCount: mergedAll.filter((m) => m.explanation.status === 'VERIFIED').length,
      needsReviewCount: mergedAll.filter((m) => m.explanation.status === 'NEEDS_REVIEW').length,
      draftCount: mergedAll.filter((m) => m.explanation.status === 'DRAFT').length,
    };

    const kw = (query.search || '').trim().toLowerCase();
    const filtered = mergedAll.filter((item) => {
      if (query.status !== 'ALL' && item.explanation.status !== query.status) return false;
      if (query.section !== 'ALL' && item.officialSection !== query.section) return false;
      if (!kw) return true;
      return (
        item.question.toLowerCase().includes(kw) ||
        String(item.officialNumber) === kw ||
        item.explanation.conceptTag.toLowerCase().includes(kw) ||
        item.questionId.toLowerCase().includes(kw)
      );
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / query.limit));
    const page = Math.min(totalPages, Math.max(1, query.page));
    const items = filtered.slice((page - 1) * query.limit, page * query.limit);

    return {
      summary,
      pagination: { page, limit: query.limit, total, totalPages },
      items,
    };
  }

  async updateAdminExplanation(
    actorId: string,
    questionKey: string,
    input: {
      conceptTag?: string;
      examPoint?: string;
      correctAnalysis?: string;
      distractorAnalysis?: DistractorAnalysisItem[];
      practicalApplication?: string;
      memoryTip?: string;
      relatedConcepts?: string[];
      status?: 'VERIFIED' | 'NEEDS_REVIEW' | 'DRAFT';
      reviewReason?: string | null;
    },
    ipAddress?: string,
    userAgent?: string
  ) {
    if (Object.keys(input).length === 0) {
      throw new BadRequestError('至少需提供一項解析更新欄位', 'EMPTY_EXPLANATION_UPDATE');
    }

    const { rawQuestion, explanation } = await this.resolveExplanationPair(questionKey);
    const nextStatus = input.status || explanation.status;

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.questionExplanationRecord.findUnique({
        where: { questionKey },
      });

      const nextVersion = existing ? existing.version + 1 : explanation.version + 1;
      const now = new Date();

      const row = await tx.questionExplanationRecord.upsert({
        where: { questionKey },
        update: {
          conceptTag: input.conceptTag ?? explanation.conceptTag,
          examPoint: input.examPoint ?? explanation.examPoint,
          correctAnalysis: input.correctAnalysis ?? explanation.correctAnalysis,
          distractorAnalysisJson: (input.distractorAnalysis ??
            explanation.distractorAnalysis) as unknown as Prisma.InputJsonValue,
          practicalApplication: input.practicalApplication ?? explanation.practicalApplication,
          memoryTip: input.memoryTip ?? explanation.memoryTip,
          relatedConceptsJson: (input.relatedConcepts ??
            explanation.relatedConcepts) as unknown as Prisma.InputJsonValue,
          status: nextStatus,
          reviewReason:
            input.reviewReason !== undefined ? input.reviewReason : explanation.reviewReason ?? null,
          source: 'ADMIN_EDITED',
          version: nextVersion,
          updatedById: actorId,
          ...(nextStatus === 'VERIFIED' ? { verifiedById: actorId, verifiedAt: now } : {}),
        },
        create: {
          questionKey,
          officialNumber: rawQuestion.questionNumber,
          officialSection: rawQuestion.officialSection,
          conceptTag: input.conceptTag ?? explanation.conceptTag,
          examPoint: input.examPoint ?? explanation.examPoint,
          correctAnalysis: input.correctAnalysis ?? explanation.correctAnalysis,
          distractorAnalysisJson: (input.distractorAnalysis ??
            explanation.distractorAnalysis) as unknown as Prisma.InputJsonValue,
          practicalApplication: input.practicalApplication ?? explanation.practicalApplication,
          memoryTip: input.memoryTip ?? explanation.memoryTip,
          relatedConceptsJson: (input.relatedConcepts ??
            explanation.relatedConcepts) as unknown as Prisma.InputJsonValue,
          status: nextStatus,
          reviewReason:
            input.reviewReason !== undefined ? input.reviewReason : explanation.reviewReason ?? null,
          source: 'ADMIN_EDITED',
          version: nextVersion,
          updatedById: actorId,
          ...(nextStatus === 'VERIFIED' ? { verifiedById: actorId, verifiedAt: now } : {}),
        },
      });

      await logAuditEvent(
        {
          userId: actorId,
          action: nextStatus === 'VERIFIED' ? 'ADMIN_EXPLANATION_VERIFIED' : 'ADMIN_EXPLANATION_UPDATED',
          ipAddress: ipAddress || null,
          userAgent: userAgent ? userAgent.slice(0, 200) : null,
          details: {
            questionKey,
            status: row.status,
            version: row.version,
            source: row.source,
          },
        },
        tx
      );

      return row;
    });

    return mergeExplanationWithDbRecord(explanation, updated);
  }

  async regenerateAdminDraft(
    actorId: string,
    questionKey: string,
    ipAddress?: string,
    userAgent?: string
  ) {
    const { rawQuestion, explanation, kb } = await this.resolveExplanationPair(questionKey);
    const freshBase = kb.explanationsByKey.get(questionKey)!;

    // AI / auto-generated drafts must ALWAYS enter DRAFT / NEEDS_REVIEW state — never directly VERIFIED!
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.questionExplanationRecord.findUnique({
        where: { questionKey },
      });
      const nextVersion = existing ? existing.version + 1 : explanation.version + 1;

      const row = await tx.questionExplanationRecord.upsert({
        where: { questionKey },
        update: {
          conceptTag: freshBase.conceptTag,
          examPoint: freshBase.examPoint,
          correctAnalysis: freshBase.correctAnalysis,
          distractorAnalysisJson: freshBase.distractorAnalysis as unknown as Prisma.InputJsonValue,
          practicalApplication: freshBase.practicalApplication,
          memoryTip: freshBase.memoryTip,
          relatedConceptsJson: freshBase.relatedConcepts as unknown as Prisma.InputJsonValue,
          status: 'DRAFT',
          reviewReason: '系統重新產生之解析草稿，尚未經過管理員人工驗證，請審核後再標記為 VERIFIED。',
          source: 'AI_DRAFT',
          version: nextVersion,
          updatedById: actorId,
          verifiedById: null,
          verifiedAt: null,
        },
        create: {
          questionKey,
          officialNumber: rawQuestion.questionNumber,
          officialSection: rawQuestion.officialSection,
          conceptTag: freshBase.conceptTag,
          examPoint: freshBase.examPoint,
          correctAnalysis: freshBase.correctAnalysis,
          distractorAnalysisJson: freshBase.distractorAnalysis as unknown as Prisma.InputJsonValue,
          practicalApplication: freshBase.practicalApplication,
          memoryTip: freshBase.memoryTip,
          relatedConceptsJson: freshBase.relatedConcepts as unknown as Prisma.InputJsonValue,
          status: 'DRAFT',
          reviewReason: '系統重新產生之解析草稿，尚未經過管理員人工驗證，請審核後再標記為 VERIFIED。',
          source: 'AI_DRAFT',
          version: nextVersion,
          updatedById: actorId,
        },
      });

      await logAuditEvent(
        {
          userId: actorId,
          action: 'ADMIN_EXPLANATION_DRAFT_GENERATED',
          ipAddress: ipAddress || null,
          userAgent: userAgent ? userAgent.slice(0, 200) : null,
          details: {
            questionKey,
            version: row.version,
            status: 'DRAFT',
          },
        },
        tx
      );

      return row;
    });

    return mergeExplanationWithDbRecord(freshBase, updated);
  }
}

export const questionExplanationService = new QuestionExplanationService();
