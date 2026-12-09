import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  buildExamDocxBuffer,
  buildExamPdfBuffer,
  buildUnifiedExamDocumentSpec,
  decideOptionLayoutMode,
  resolvePdfFontPaths,
  splitScriptRuns,
} from '../src/modules/teacher-exams/exam-export.service.js';
import {
  loadAndValidateCommonQuestionBank,
  runCommonSeedPipeline,
} from '../prisma/seed-common-questions.js';

function readZipEntryUtf8(zipBuf: Buffer, entryName: string): string {
  // Locate Local File Headers in minimal PKZIP buffer
  let offset = 0;
  while (offset + 30 <= zipBuf.length) {
    const sig = zipBuf.readUInt32LE(offset);
    if (sig !== 0x04034b50) break;
    const compSize = zipBuf.readUInt32LE(offset + 18);
    const nameLen = zipBuf.readUInt16LE(offset + 26);
    const extraLen = zipBuf.readUInt16LE(offset + 28);
    const name = zipBuf.subarray(offset + 30, offset + 30 + nameLen).toString('utf8');
    const dataStart = offset + 30 + nameLen + extraLen;
    const dataEnd = dataStart + compSize;
    if (name === entryName) {
      return zlib.inflateRawSync(zipBuf.subarray(dataStart, dataEnd)).toString('utf8');
    }
    offset = dataEnd;
  }
  throw new Error(`ZIP entry not found: ${entryName}`);
}

describe('CTK-EXAM-PRINT-01: Common Subjects Bank, Typography & PDF/Word Export Engine', () => {
  it('validates all 519 official common subject questions (90006–90011) and 519 explanations in dry-run', async () => {
    const summary = await runCommonSeedPipeline({ dryRun: true });
    expect(summary.isDryRun).toBe(true);
    expect(summary.databaseWritesExecuted).toBe(0);
    expect(summary.certificationsCount).toBe(5);
    expect(summary.subjectsCount).toBe(10);
    expect(summary.totalQuestions).toBe(519);
    expect(summary.optionsCount).toBe(2076);
    expect(summary.explanationsCount).toBe(519);
    expect(summary.subjectCounts).toEqual({
      '90006': 99,
      '90007': 100,
      '90008': 100,
      '90009': 100,
      '90011': 120,
    });
  });

  it('splits mixed Traditional Chinese and English/number runs cleanly for DFKai-SB + Times New Roman', () => {
    const runs = splitScriptRuns('（A）HTML5 的 margin 屬性 12px 設定');
    expect(runs).toEqual([
      { text: '（', script: 'cjk' },
      { text: 'A', script: 'latin' },
      { text: '）', script: 'cjk' },
      { text: 'HTML5 ', script: 'latin' },
      { text: '的', script: 'cjk' },
      { text: ' margin ', script: 'latin' },
      { text: '屬性', script: 'cjk' },
      { text: ' 12px ', script: 'latin' },
      { text: '設定', script: 'cjk' },
    ]);
  });

  it('packs short options horizontally onto 1 line and gracefully wraps long options', () => {
    expect(decideOptionLayoutMode(['（A）甲', '（B）乙', '（C）丙', '（D）丁'], 485, 10.5)).toBe('SINGLE_ROW');
    expect(
      decideOptionLayoutMode(
        ['（A）這是第一組中等長度選項內容說明', '（B）這是第二組中等長度選項', '（C）第三組選項', '（D）第四組選項'],
        485,
        10.5,
      ),
    ).toBe('TWO_BY_TWO');
    expect(
      decideOptionLayoutMode(
        [
          '（A）這是一段非常詳細而且超出單欄二分之一版面寬度限制的長篇專業實務敘述選項文字範例',
          '（B）選項二',
          '（C）選項三',
          '（D）選項四',
        ],
        485,
        10.5,
      ),
    ).toBe('STACKED');
  });

  it('enforces unified Word (.docx) fonts, horizontal options, raw title, hidden metadata, preserved fill fields & official number toggle', () => {
    const basePayload = {
      title: '職業安全衛生 2026 隨堂測驗',
      subjectLabel: '90006 職業安全衛生共同科目',
      description: '[CTK-17300-261209 · QUIZ] ',
      timeLimitMinutes: 50,
      maxTotalScore: 100,
      passingScore: 60,
      teacherName: '王大明',
      createdDateText: '2026-12-09',
      edition: 'student' as const,
      items: [
        {
          displayOrder: 1,
          officialNumber: 12,
          points: 5,
          questionType: 'SINGLE_CHOICE',
          questionText: 'HTML5 文件宣告方式與 CSS3 設定何者正確？',
          options: [
            { key: 'A', text: '<!DOCTYPE html>', isCorrect: true },
            { key: 'B', text: '<html>' },
            { key: 'C', text: '<meta>' },
            { key: 'D', text: '<title>' },
          ],
          correctAnswer: 'A',
          explanation: '應宣告 DOCTYPE。',
        },
      ],
    };

    const docxDefault = buildExamDocxBuffer({ ...basePayload, edition: 'student' });
    const xmlDefault = readZipEntryUtf8(docxDefault, 'word/document.xml');

    // 1. Raw title without platform prefix or edition banner
    expect(xmlDefault).toContain('職業安全衛生');
    expect(xmlDefault).not.toContain('碼上學 CODE TO KNOW');
    expect(xmlDefault).not.toContain('學生測驗作答卷');

    // 2. Hidden metadata is NOT printed
    expect(xmlDefault).not.toContain('命題教師');
    expect(xmlDefault).not.toContain('及格：');
    expect(xmlDefault).not.toContain('測驗時間：');
    expect(xmlDefault).not.toContain('CTK-17300');

    // 3. Student fill fields ARE preserved
    expect(xmlDefault).toContain('班級：');
    expect(xmlDefault).toContain('座號：');
    expect(xmlDefault).toContain('姓名：');
    expect(xmlDefault).toContain('得分：');

    // 4. Full-width circular brackets & horizontal option layout
    expect(xmlDefault).toContain('（');
    expect(xmlDefault).toContain('）');
    expect(xmlDefault).not.toContain('官方第12題');
    expect(xmlDefault).not.toContain('★');
    expect(xmlDefault).not.toContain('◎');

    // 5. Explicit DFKai-SB (標楷體) + Times New Roman font tags
    expect(xmlDefault).toContain('w:eastAsia="標楷體"');
    expect(xmlDefault).toContain('w:ascii="Times New Roman"');

    // 6. Toggle official number ON -> both DOCX and Unified spec include 官方第12題
    const docxWithOfficial = buildExamDocxBuffer({
      ...basePayload,
      edition: 'teacher',
      includeOfficialNumber: true,
    });
    const xmlWithOfficial = readZipEntryUtf8(docxWithOfficial, 'word/document.xml');
    expect(xmlWithOfficial).toContain('官方第');
    expect(xmlWithOfficial).toContain('12');
    expect(xmlWithOfficial).toContain('標準答案：');
    expect(xmlWithOfficial).toContain('解析說明：');
  });

  it('embeds real CJK Kai & Latin TrueType fonts into multi-page PDF without tofu or legacy MSung-Light', async () => {
    const fonts = resolvePdfFontPaths();
    expect(fonts.cjkFontPath).toBeTruthy();

    const { mappedPayloads } = loadAndValidateCommonQuestionBank();
    const sampleItems = mappedPayloads.slice(0, 18).map((p, idx) => ({
      displayOrder: idx + 1,
      officialNumber: p.question.officialNumber,
      points: 5,
      questionType: 'SINGLE_CHOICE',
      questionText: p.question.questionText,
      options: p.options.map((o) => ({ key: o.key, text: o.text, isCorrect: o.key === p.question.correctAnswer })),
      correctAnswer: p.question.correctAnswer,
      explanation: p.question.explanation,
    }));

    const pdfBuf = await buildExamPdfBuffer({
      title: '90006 職業安全衛生共同科目 綜合測驗 ABC123',
      edition: 'teacher',
      includeOfficialNumber: false,
      items: sampleItems,
    });

    const latinView = pdfBuf.toString('latin1');
    expect(pdfBuf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(latinView).toContain('%%EOF');
    expect(latinView).toContain('/FontFile2');
    expect(latinView).toContain('/ToUnicode');
    expect(latinView).not.toContain('/MSung-Light');

    const specHidden = buildUnifiedExamDocumentSpec({
      title: '測試標題',
      edition: 'student',
      includeOfficialNumber: false,
      items: sampleItems.slice(0, 2),
    });
    expect(specHidden.items[0].questionLine).not.toContain('官方第');

    // Verify bundled OFL fallback path resolves when WINDIR points nowhere
    const prevWindir = process.env.WINDIR;
    process.env.WINDIR = path.join(process.cwd(), '__nonexistent_win_dir__');
    try {
      const linuxFallbackFonts = resolvePdfFontPaths();
      expect(linuxFallbackFonts.cjkFontPath.toLowerCase()).toContain('lxgwwenkaitc-regular.ttf');
    } finally {
      process.env.WINDIR = prevWindir;
    }
  });
});
