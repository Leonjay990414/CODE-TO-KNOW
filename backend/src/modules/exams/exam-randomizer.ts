import crypto from 'node:crypto';

export const DISPLAY_OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

export interface RawOptionLike {
  id?: string | null;
  key: string;
  text: string;
  displayOrder?: number;
}

export interface PersistedOptionOrderEntry {
  optionId: string;
  originalKey: string;
  displayLabel: string;
}

export interface RandomizedClientOption {
  optionId: string;
  displayLabel: string;
  /** Visual slot label aligned to displayLabel during active exam (canonical original key is NEVER sent to client while IN_PROGRESS). */
  key: string;
  text: string;
}

/**
 * Generates a cryptographically random 128-bit hex seed for each new exam attempt or version.
 */
export function generateExamRandomSeed(): string {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Deterministic cryptographic Fisher-Yates shuffle keyed by (seed + salt).
 * Never mutates input arrays and guarantees exact replayability on refresh.
 */
export function seededShuffle<T>(items: readonly T[], seed: string, salt = 'root'): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const digest = crypto
      .createHash('sha256')
      .update(`${seed}:${salt}:${i}`)
      .digest();
    const randUInt = digest.readUInt32BE(0);
    const j = randUInt % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function resolveOptionId(questionId: string, opt: RawOptionLike): string {
  return opt.id && opt.id.trim() !== '' ? opt.id : `${questionId}::opt::${opt.key}`;
}

/**
 * Produces both the server-side canonical option order map (retaining originalKey + optionId)
 * and the sanitized client option array (retaining optionId + visual displayLabel ONLY).
 */
export function buildRandomizedQuestionOptions(
  questionId: string,
  rawOptions: readonly RawOptionLike[],
  seed: string,
  mode: 'ORIGINAL_ORDER' | 'RANDOM' = 'RANDOM',
  presetOrderIds?: readonly string[],
): {
  serverEntries: PersistedOptionOrderEntry[];
  clientOptions: RandomizedClientOption[];
  snapshotOptions: Array<{
    optionId: string;
    key: string;
    originalKey: string;
    displayLabel: string;
    text: string;
  }>;
} {
  const orderedByDb = [...rawOptions].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));

  let arranged: RawOptionLike[];
  if (presetOrderIds && presetOrderIds.length > 0) {
    const byId = new Map(orderedByDb.map((o) => [resolveOptionId(questionId, o), o]));
    const picked = presetOrderIds.map((oid) => byId.get(oid)).filter((x): x is RawOptionLike => Boolean(x));
    const missing = orderedByDb.filter((o) => !presetOrderIds.includes(resolveOptionId(questionId, o)));
    arranged = [...picked, ...missing];
  } else if (mode === 'ORIGINAL_ORDER') {
    arranged = orderedByDb;
  } else {
    arranged = seededShuffle(orderedByDb, seed, `opt:${questionId}`);
  }

  const serverEntries: PersistedOptionOrderEntry[] = [];
  const clientOptions: RandomizedClientOption[] = [];
  const snapshotOptions: Array<{
    optionId: string;
    key: string;
    originalKey: string;
    displayLabel: string;
    text: string;
  }> = [];

  arranged.forEach((opt, idx) => {
    const optionId = resolveOptionId(questionId, opt);
    const displayLabel = DISPLAY_OPTION_LABELS[idx] || String(idx + 1);
    const originalKey = String(opt.key).trim().toUpperCase();

    serverEntries.push({
      optionId,
      originalKey,
      displayLabel,
    });

    clientOptions.push({
      optionId,
      displayLabel,
      key: displayLabel,
      text: opt.text,
    });

    snapshotOptions.push({
      optionId,
      key: originalKey,
      originalKey,
      displayLabel,
      text: opt.text,
    });
  });

  return { serverEntries, clientOptions, snapshotOptions };
}

/**
 * Evaluates a student's submitted answer for SINGLE_CHOICE, MULTIPLE_CHOICE, or TRUE_FALSE
 * strictly by mapping submitted original optionIds back to canonical DB option keys/IDs.
 * Supports backward-compatible canonical key tokens when no optionIds match (e.g. legacy tests).
 */
export function evaluateAnswerByOriginalOptionIds(
  questionId: string,
  rawOptions: readonly RawOptionLike[],
  canonicalCorrectAnswer: string,
  rawSubmittedValue?: string | null,
): {
  isAnswered: boolean;
  isCorrect: boolean;
  selectedOptionIds: string[];
  correctOptionIds: string[];
  resolvedUserCanonicalKeys: string[];
  resolvedCorrectKeys: string[];
} {
  const canonicalKeys = String(canonicalCorrectAnswer || '')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean)
    .sort();

  const optionById = new Map<string, { optionId: string; key: string }>();
  const optionByKey = new Map<string, { optionId: string; key: string }>();

  for (const opt of rawOptions) {
    const optionId = resolveOptionId(questionId, opt);
    const key = String(opt.key).trim().toUpperCase();
    optionById.set(optionId, { optionId, key });
    optionByKey.set(key, { optionId, key });
  }

  const correctOptionIds = canonicalKeys
    .map((k) => optionByKey.get(k)?.optionId)
    .filter((id): id is string => Boolean(id))
    .sort();

  const rawTokens = String(rawSubmittedValue || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  if (rawTokens.length === 0) {
    return {
      isAnswered: false,
      isCorrect: false,
      selectedOptionIds: [],
      correctOptionIds,
      resolvedUserCanonicalKeys: [],
      resolvedCorrectKeys: canonicalKeys,
    };
  }

  const selectedIdSet = new Set<string>();
  const selectedKeySet = new Set<string>();

  for (const token of rawTokens) {
    const matchedById = optionById.get(token);
    if (matchedById) {
      selectedIdSet.add(matchedById.optionId);
      selectedKeySet.add(matchedById.key);
      continue;
    }
    const upperToken = token.toUpperCase();
    const matchedByKey = optionByKey.get(upperToken);
    if (matchedByKey) {
      selectedIdSet.add(matchedByKey.optionId);
      selectedKeySet.add(matchedByKey.key);
    } else {
      selectedKeySet.add(upperToken);
    }
  }

  const selectedOptionIds = Array.from(selectedIdSet).sort();
  const resolvedUserCanonicalKeys = Array.from(selectedKeySet).sort();

  const isCorrect =
    correctOptionIds.length > 0 && selectedOptionIds.length > 0
      ? selectedOptionIds.length === correctOptionIds.length &&
        selectedOptionIds.every((id, i) => id === correctOptionIds[i])
      : resolvedUserCanonicalKeys.length === canonicalKeys.length &&
        resolvedUserCanonicalKeys.length > 0 &&
        resolvedUserCanonicalKeys.every((k, i) => k === canonicalKeys[i]);

  return {
    isAnswered: true,
    isCorrect,
    selectedOptionIds,
    correctOptionIds,
    resolvedUserCanonicalKeys,
    resolvedCorrectKeys: canonicalKeys,
  };
}
