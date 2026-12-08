/**
 * CODE TO KNOW — Question Explanation Quality Auditor
 * Validates 8-part pedagogical explanation completeness, uniqueness,
 * zero template boilerplate, and consistency with official answer keys.
 */

export interface QualityAuditItemInput {
  questionId: string;
  officialNumber?: number;
  officialSection?: string;
  conceptTag?: string;
  examPoint?: string;
  correctAnalysis?: string;
  correctAnswer?: string;
  correctAnswerText?: string;
  distractorAnalysis?: Array<{
    key: string;
    text: string;
    concept?: string;
    reason?: string;
    confusionNote?: string;
    whenApplicable?: string;
  }>;
  practicalApplication?: string;
  memoryTip?: string;
  relatedConcepts?: string[];
  officialSource?: string;
  status?: string;
  reviewReason?: string | null;
}

export interface QualityAuditQuestionInput {
  id: string;
  question: string;
  options: Record<string, string>;
  correctAnswer: string;
}

export interface ExplanationQualityIssue {
  questionId: string;
  issueType: 'MISSING' | 'SHORT' | 'TEMPLATE_BOILERPLATE' | 'DUPLICATE' | 'ANSWER_INCONSISTENT' | 'MISSING_DISTRACTOR' | 'MISSING_SOURCE';
  detail: string;
}

export interface ExplanationQualitySummary {
  totalQuestions: number;
  completeVerifiedCount: number;
  improvedCount: number;
  needsReviewCount: number;
  missingCount: number;
  duplicateOrTemplateCount: number;
  inconsistentAnswerCount: number;
  issues: ExplanationQualityIssue[];
}

export const BANNED_TEMPLATE_PATTERNS: ReadonlyArray<{ label: string; regex: RegExp }> = [
  { label: '官方標準解答佔位', regex: /依據勞動部技能檢定\s*17300.*官方標準解答/ },
  { label: '官方規範套版開頭', regex: /依據勞動部技能檢定\s*173003A17\s*官方規範，本題正確解答為/ },
  { label: '空泛此選項錯誤', regex: /此選項錯誤/ },
  { label: '套版干擾項說明', regex: /在「.*」中屬於不同子項目或無關干擾條件/ },
  { label: '套版定位不同', regex: /此定位與本題核心所問（對應正解/ },
  { label: '套版考點定義句', regex: /的核心定義、專屬用途或系統標準參數配對（對應勞動部工作項目/ },
  { label: '套版否定考點句', regex: /屬於「否定／反例辨別題」，考查學生是否能精準區分「.*」中正確技術規範/ },
  { label: '套版焦點結尾', regex: /（本題聚焦：[^）]+，透過實作辨別/ },
  { label: '直接換句話說佔位', regex: /^(本題正確答案為|官方答案為|只有這個對)/ },
];

export function auditExplanationSet(
  questions: readonly QualityAuditQuestionInput[],
  explanations: readonly QualityAuditItemInput[],
): ExplanationQualitySummary {
  const expById = new Map<string, QualityAuditItemInput>();
  for (const exp of explanations) {
    expById.set(exp.questionId, exp);
  }

  const issues: ExplanationQualityIssue[] = [];
  const seenExamPoint = new Map<string, string>();
  const seenCorrect = new Map<string, string>();
  const seenPractical = new Map<string, string>();

  let completeVerifiedCount = 0;
  let improvedCount = 0;
  let needsReviewCount = 0;
  let missingCount = 0;
  let inconsistentAnswerCount = 0;
  const templateOrDupIds = new Set<string>();

  for (const q of questions) {
    const exp = expById.get(q.id);
    if (!exp) {
      missingCount++;
      issues.push({
        questionId: q.id,
        issueType: 'MISSING',
        detail: '缺少對應的題目解析資料',
      });
      continue;
    }

    if (exp.status === 'NEEDS_REVIEW') {
      needsReviewCount++;
    }

    const examPoint = (exp.examPoint || '').trim();
    const correctAnalysis = (exp.correctAnalysis || '').trim();
    const practical = (exp.practicalApplication || '').trim();
    const memoryTip = (exp.memoryTip || '').trim();
    const source = (exp.officialSource || '').trim();

    if (!examPoint || examPoint.length < 15) {
      issues.push({ questionId: q.id, issueType: 'SHORT', detail: '考點說明空白或過短' });
    }
    if (!correctAnalysis || correctAnalysis.length < 25) {
      issues.push({ questionId: q.id, issueType: 'SHORT', detail: '正解說明空白或過短' });
    }
    if (!practical || practical.length < 20) {
      issues.push({ questionId: q.id, issueType: 'SHORT', detail: '實務應用空白或過短' });
    }
    if (!memoryTip || memoryTip.length < 12) {
      issues.push({ questionId: q.id, issueType: 'SHORT', detail: '考試重點/記憶點空白或過短' });
    }
    if (!source) {
      issues.push({ questionId: q.id, issueType: 'MISSING_SOURCE', detail: '缺少官方資料來源/教材依據欄位' });
    }

    // Check answer consistency if explicit metadata present
    if (exp.correctAnswer && exp.correctAnswer.trim().toUpperCase() !== q.correctAnswer.trim().toUpperCase()) {
      inconsistentAnswerCount++;
      issues.push({
        questionId: q.id,
        issueType: 'ANSWER_INCONSISTENT',
        detail: `解析答案 (${exp.correctAnswer}) 與官方標準答案 (${q.correctAnswer}) 不一致`,
      });
    }

    // Check distractors
    const wrongKeys = Object.keys(q.options).filter((k) => !q.correctAnswer.split(',').includes(k));
    const distractors = Array.isArray(exp.distractorAnalysis) ? exp.distractorAnalysis : [];
    const distKeys = new Set(distractors.map((d) => d.key));
    for (const wk of wrongKeys) {
      if (!distKeys.has(wk)) {
        issues.push({
          questionId: q.id,
          issueType: 'MISSING_DISTRACTOR',
          detail: `缺少干擾選項 (${wk}) 的分析說明`,
        });
      }
    }
    for (const d of distractors) {
      if (q.correctAnswer.split(',').includes(d.key)) {
        inconsistentAnswerCount++;
        issues.push({
          questionId: q.id,
          issueType: 'ANSWER_INCONSISTENT',
          detail: `干擾項清單誤包含正確答案 (${d.key})`,
        });
      }
    }

    // Check banned boilerplate patterns
    const joined = [
      examPoint,
      correctAnalysis,
      practical,
      memoryTip,
      ...distractors.map((d) => `${d.reason || ''} ${d.confusionNote || ''} ${d.whenApplicable || ''}`),
    ].join('\n');

    let hasTemplateOrDup = false;
    for (const pat of BANNED_TEMPLATE_PATTERNS) {
      if (pat.regex.test(joined)) {
        hasTemplateOrDup = true;
        issues.push({
          questionId: q.id,
          issueType: 'TEMPLATE_BOILERPLATE',
          detail: `命中疑似套版/佔位句型：${pat.label}`,
        });
      }
    }

    if (seenExamPoint.has(examPoint)) {
      hasTemplateOrDup = true;
      issues.push({
        questionId: q.id,
        issueType: 'DUPLICATE',
        detail: `examPoint 與 ${seenExamPoint.get(examPoint)} 完全重複`,
      });
    } else if (examPoint) {
      seenExamPoint.set(examPoint, q.id);
    }

    if (seenCorrect.has(correctAnalysis)) {
      hasTemplateOrDup = true;
      issues.push({
        questionId: q.id,
        issueType: 'DUPLICATE',
        detail: `correctAnalysis 與 ${seenCorrect.get(correctAnalysis)} 完全重複`,
      });
    } else if (correctAnalysis) {
      seenCorrect.set(correctAnalysis, q.id);
    }

    if (seenPractical.has(practical)) {
      hasTemplateOrDup = true;
      issues.push({
        questionId: q.id,
        issueType: 'DUPLICATE',
        detail: `practicalApplication 與 ${seenPractical.get(practical)} 完全重複`,
      });
    } else if (practical) {
      seenPractical.set(practical, q.id);
    }

    if (hasTemplateOrDup) {
      templateOrDupIds.add(q.id);
    } else {
      improvedCount++;
      if (exp.status === 'VERIFIED') {
        completeVerifiedCount++;
      }
    }
  }

  return {
    totalQuestions: questions.length,
    completeVerifiedCount,
    improvedCount,
    needsReviewCount,
    missingCount,
    duplicateOrTemplateCount: templateOrDupIds.size,
    inconsistentAnswerCount,
    issues,
  };
}
