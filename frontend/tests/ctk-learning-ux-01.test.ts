import { describe, it, expect, beforeEach } from 'vitest';
import {
  drawMockExamQuestions,
  createMockExamSession,
  getLastFirstQuestionId,
} from '../src/utils/mockExamStorage';
import { buildNinePartExplanation } from '../src/utils/structuredExplanation';

function ensureTestLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
  if (typeof (globalThis as any).window === 'undefined') {
    (globalThis as any).window = { localStorage: mockStorage };
  } else if (!(globalThis as any).window.localStorage) {
    (globalThis as any).window.localStorage = mockStorage;
  }
}

describe('CTK-LEARNING-UX-01 Unit Verification', () => {
  beforeEach(() => {
    ensureTestLocalStorage();
    window.localStorage.clear();
  });

  it('draws 80 unique questions without duplicates and rotates first question across consecutive draws', () => {
    const firstQIds: string[] = [];
    let prevFirstId: string | undefined;

    for (let i = 0; i < 6; i++) {
      const drawn = drawMockExamQuestions('stratified', prevFirstId);
      expect(drawn).toHaveLength(80);

      const uniqueIds = new Set(drawn.map((q) => q.id));
      expect(uniqueIds.size).toBe(80);

      if (prevFirstId) {
        expect(drawn[0].id).not.toBe(prevFirstId);
      }
      prevFirstId = drawn[0].id;
      firstQIds.push(drawn[0].id);
    }

    // Across 6 consecutive stratified draws, adjacent first questions never repeat and overall set varies
    for (let i = 1; i < firstQIds.length; i++) {
      expect(firstQIds[i]).not.toBe(firstQIds[i - 1]);
    }
    expect(new Set(firstQIds).size).toBeGreaterThanOrEqual(4);
  });

  it('createMockExamSession persists lastFirstQuestionId and excludes it cleanly on next session', () => {
    const s1 = createMockExamSession('unit-user', 'official_100', 'stratified');
    expect(s1.questions).toHaveLength(80);
    const first1 = s1.questions[0].id;
    expect(getLastFirstQuestionId('unit-user')).toBe(first1);

    const s2 = createMockExamSession('unit-user', 'official_100', 'stratified', first1);
    expect(s2.questions).toHaveLength(80);
    expect(s2.questions[0].id).not.toBe(first1);
  });

  it('builds structured 9-part explanation for DNS Server (q17300-01-058) without boilerplate and marks missing DB fields honestly', () => {
    const res = buildNinePartExplanation({
      questionId: 'q17300-01-058',
      officialNumber: 58,
      officialSection: '01',
      sectionName: '作業準備',
      subjectCode: '17300-01',
      subjectTitle: '作業準備',
      chapter: null,
      categoryTag: null,
      questionText: '在網際網路上，將網路主機名稱（如： www.mol.gov.tw ）翻譯成 IP 位址 的電腦設備為何？',
      correctAnswer: 'D',
      presentedOptions: [
        { optionId: 'q17300-01-058::opt::D', displayLabel: 'A', key: 'D', originalKey: 'D', text: 'DNS Server' },
        { optionId: 'q17300-01-058::opt::A', displayLabel: 'B', key: 'A', originalKey: 'A', text: 'Proxy Server' },
        { optionId: 'q17300-01-058::opt::B', displayLabel: 'C', key: 'B', originalKey: 'B', text: 'File Server' },
        { optionId: 'q17300-01-058::opt::C', displayLabel: 'D', key: 'C', originalKey: 'C', text: 'Mail Server' },
      ],
      officialPage: 5,
    });

    expect(res.correctAnswerText).toBe('DNS Server');
    expect(res.correctAnswerLabel).toContain('A');
    expect(res.correctAnswerLabel).toContain('D');
    expect(res.classification.workItem).toContain('作業準備');
    expect(res.classification.knowledgeCategory).toBe('尚未建立');
    expect(res.distractors).toHaveLength(3);

    // Ensure non-boilerplate, distinct functional explanations for File Server & Mail Server
    const fileDist = res.distractors.find((d) => d.text === 'File Server');
    const mailDist = res.distractors.find((d) => d.text === 'Mail Server');
    expect(fileDist?.reason).toContain('檔案');
    expect(fileDist?.reason).not.toContain('偏向同領域相鄰之概念或工具');
    expect(mailDist?.reason).toContain('郵件');
    expect(mailDist?.reason).not.toContain('偏向同領域相鄰之概念或工具');

    // Source verification
    expect(res.officialSource.pdfFileName).toBe('173003A17.pdf');
    expect(res.officialSource.questionNumberLabel).toBe('官方題號 #58');
    expect(res.officialSource.pageLabel).toBe('第 5 頁');
  });
});
