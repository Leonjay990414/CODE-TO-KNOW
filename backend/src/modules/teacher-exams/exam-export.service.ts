import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ============================================================================
// Pure-Node OpenXML ZIP Writer + PDFKit TTF CJK/Latin Export Engine
// ============================================================================

export interface ExportExamOption {
  key: string;
  text: string;
  isCorrect?: boolean;
}

export interface ExportExamItem {
  displayOrder: number;
  officialNumber?: number | null;
  points: number;
  questionType: string;
  questionText: string;
  options: ExportExamOption[];
  correctAnswer?: string;
  explanation?: string | null;
}

export interface ExportExamPayload {
  title: string;
  subjectLabel?: string;
  description?: string | null;
  timeLimitMinutes?: number;
  maxTotalScore?: number;
  passingScore?: number;
  teacherName?: string;
  createdDateText?: string;
  edition: 'student' | 'teacher';
  includeOfficialNumber?: boolean; // Default: false
  hideMetadataHeader?: boolean; // Default: true
  includeStudentInfoFields?: boolean; // Default: true
  items: ExportExamItem[];
}

export interface ExportTablePayload {
  title: string;
  subtitle?: string;
  sheetName?: string;
  headers: string[];
  rows: Array<Array<string | number | boolean | null | undefined>>;
}

export type FontScript = 'cjk' | 'latin';

export interface ScriptRun {
  text: string;
  script: FontScript;
}

export const DOCX_FONT_CJK = '標楷體';
export const DOCX_FONT_LATIN = 'Times New Roman';

// ============================================================================
// 1. Minimal Standard PKZIP Archive Builder (Deflate via node:zlib)
// ============================================================================
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export interface ZipEntryInput {
  name: string;
  content: Buffer | string;
}

export function buildZipBuffer(entries: ZipEntryInput[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
    const rawBuf = Buffer.isBuffer(entry.content)
      ? entry.content
      : Buffer.from(entry.content, 'utf8');
    const compressed = zlib.deflateRawSync(rawBuf);
    const crc = crc32(rawBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0x5421, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(rawBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0x5421, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(rawBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);

    centralParts.push(central, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// ============================================================================
// 2. Unified Layout, Typography & Punctuation Rules (Word & PDF Shared)
// ============================================================================

/**
 * Normalizes punctuation/brackets on system-generated strings (does NOT alter teacher's raw title or question stem):
 * - Removes decorative stars/symbols (★, ◎)
 * - Uses full-width circular parentheses（）for Chinese wrappers & options
 */
export function normalizeSystemPunctuation(text: string): string {
  return text
    .replace(/[★☆◎◆◇●○■□▶►]/g, '')
    .replace(/【([^】]*)】/g, '（$1）')
    .replace(/〔([^〕]*)〕/g, '（$1）')
    .trim();
}

/**
 * Strips legacy auto-prefixed metadata tags like `[CTK-17300-261209 · MOCK] ` from description.
 */
export function cleanLegacyDescriptionTag(description: string | null | undefined): string {
  const raw = (description || '').trim();
  if (!raw) return '';
  return raw.replace(/^\[CTK-[^\]]+\]\s*/i, '').trim();
}

/**
 * Splits any text into contiguous runs:
 * - ASCII printable characters (English letters, digits, ASCII punctuation, regular space) -> 'latin' (Times New Roman)
 * - Chinese / CJK / full-width punctuation (e.g. （）　：，。) -> 'cjk' (DFKai-SB / 標楷體)
 */
export function splitScriptRuns(text: string): ScriptRun[] {
  if (!text) return [];
  const runs: ScriptRun[] = [];
  let currentText = '';
  let currentScript: FontScript | null = null;

  for (const ch of text) {
    const code = ch.charCodeAt(0);
    const script: FontScript = code >= 0x20 && code <= 0x7e ? 'latin' : 'cjk';
    if (currentScript === null || currentScript === script) {
      currentScript = script;
      currentText += ch;
    } else {
      runs.push({ text: currentText, script: currentScript });
      currentText = ch;
      currentScript = script;
    }
  }
  if (currentText && currentScript) {
    runs.push({ text: currentText, script: currentScript });
  }
  return runs;
}

export type OptionLayoutMode = 'SINGLE_ROW' | 'TWO_BY_TWO' | 'STACKED';

export interface UnifiedExamQuestionSpec {
  questionLine: string;
  formattedOptions: Array<{ key: string; labelText: string }>;
  optionLayout: OptionLayoutMode;
  answerLine?: string;
  explanationLine?: string;
}

export interface UnifiedExamDocumentSpec {
  rawTitle: string;
  studentFillLine: string | null;
  instructionsLine: string | null;
  items: UnifiedExamQuestionSpec[];
}

export function estimateTextWidthPt(text: string, fontSize: number): number {
  let width = 0;
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code >= 0x20 && code <= 0x7e) {
      width += ch === ' ' ? fontSize * 0.28 : fontSize * 0.52;
    } else {
      width += fontSize * 1.02;
    }
  }
  return width;
}

export function decideOptionLayoutMode(
  formattedOptions: string[],
  maxRowWidthPt: number,
  fontSize: number,
  measureFn: (s: string) => number = (s) => estimateTextWidthPt(s, fontSize),
): OptionLayoutMode {
  if (formattedOptions.length === 0) return 'STACKED';
  const widths = formattedOptions.map((o) => measureFn(o));
  const gapSingle = 16;
  const totalSingleWidth =
    widths.reduce((acc, w) => acc + w, 0) + Math.max(0, widths.length - 1) * gapSingle;
  if (formattedOptions.length <= 4 && totalSingleWidth <= maxRowWidthPt) {
    return 'SINGLE_ROW';
  }
  const colHalfMax = (maxRowWidthPt - 18) / 2;
  if (formattedOptions.length <= 4 && widths.every((w) => w <= colHalfMax)) {
    return 'TWO_BY_TWO';
  }
  return 'STACKED';
}

export function buildUnifiedExamDocumentSpec(
  payload: ExportExamPayload,
  measureOptionFn?: (text: string) => number,
): UnifiedExamDocumentSpec {
  // Preserve teacher's raw title verbatim (do not prepend platform name or brackets)
  const rawTitle = (payload.title || '').trim() || '測驗試卷';

  const includeStudentInfoFields = payload.includeStudentInfoFields !== false;
  const studentFillLine = includeStudentInfoFields
    ? '班級：__________________    座號：________    姓名：__________________    得分：________'
    : null;

  const cleanedDesc = cleanLegacyDescriptionTag(payload.description);
  const instructionsLine =
    payload.hideMetadataHeader === false && cleanedDesc ? cleanedDesc : cleanedDesc && payload.description === cleanedDesc ? cleanedDesc : null;

  const includeOfficialNumber = payload.includeOfficialNumber === true;

  const items: UnifiedExamQuestionSpec[] = payload.items.map((item) => {
    const officialTag =
      includeOfficialNumber && item.officialNumber ? `（官方第${item.officialNumber}題）` : '';
    const answerBlank = payload.edition === 'student' ? '（　）' : '';
    // Keep teacher's questionText untouched; wrap points & official number cleanly in （）
    const questionLine = `${answerBlank}${item.displayOrder}. ${item.questionText}（${item.points}分）${officialTag}`;

    const formattedOptions = item.options.map((opt) => ({
      key: opt.key,
      labelText: `（${opt.key}）${opt.text}`,
    }));

    const optionLayout = decideOptionLayoutMode(
      formattedOptions.map((o) => o.labelText),
      485,
      10.5,
      measureOptionFn,
    );

    const spec: UnifiedExamQuestionSpec = {
      questionLine,
      formattedOptions,
      optionLayout,
    };

    if (payload.edition === 'teacher') {
      spec.answerLine = `標準答案：${item.correctAnswer || '-'}`;
      if (item.explanation && item.explanation.trim()) {
        spec.explanationLine = `解析說明：${normalizeSystemPunctuation(item.explanation)}`;
      }
    }

    return spec;
  });

  return {
    rawTitle,
    studentFillLine,
    instructionsLine,
    items,
  };
}

// ============================================================================
// 3. Microsoft Word (.docx) OpenXML Generator (DFKai-SB + Times New Roman)
// ============================================================================
function buildDocxRunsXml(
  text: string,
  opts?: { bold?: boolean; sizePt?: number; colorHex?: string },
): string {
  const sizeHalfPt = Math.round((opts?.sizePt ?? 11) * 2);
  const runs = splitScriptRuns(text);
  if (runs.length === 0) {
    return `<w:r><w:rPr><w:rFonts w:ascii="${DOCX_FONT_LATIN}" w:eastAsia="${DOCX_FONT_CJK}" w:hAnsi="${DOCX_FONT_LATIN}"/><w:sz w:val="${sizeHalfPt}"/><w:szCs w:val="${sizeHalfPt}"/></w:rPr><w:t xml:space="preserve"> </w:t></w:r>`;
  }

  return runs
    .map((run) => {
      const fontXml =
        run.script === 'latin'
          ? `<w:rFonts w:ascii="${DOCX_FONT_LATIN}" w:eastAsia="${DOCX_FONT_CJK}" w:hAnsi="${DOCX_FONT_LATIN}" w:cs="${DOCX_FONT_LATIN}"/>`
          : `<w:rFonts w:ascii="${DOCX_FONT_CJK}" w:eastAsia="${DOCX_FONT_CJK}" w:hAnsi="${DOCX_FONT_CJK}" w:cs="${DOCX_FONT_CJK}"/>`;
      const parts = [fontXml, `<w:sz w:val="${sizeHalfPt}"/><w:szCs w:val="${sizeHalfPt}"/>`];
      if (opts?.bold) parts.push('<w:b/><w:bCs/>');
      if (opts?.colorHex) parts.push(`<w:color w:val="${opts.colorHex}"/>`);
      return `<w:r><w:rPr>${parts.join('')}</w:rPr><w:t xml:space="preserve">${escapeXml(run.text)}</w:t></w:r>`;
    })
    .join('');
}

function docxPara(
  text: string,
  opts?: {
    bold?: boolean;
    sizePt?: number;
    colorHex?: string;
    spacingAfter?: number;
    align?: 'left' | 'center' | 'right';
    indentLeftTwips?: number;
  },
): string {
  const pPrParts: string[] = [];
  if (opts?.spacingAfter !== undefined) {
    pPrParts.push(`<w:spacing w:after="${opts.spacingAfter}" w:line="280" w:lineRule="auto"/>`);
  }
  if (opts?.indentLeftTwips) {
    pPrParts.push(`<w:ind w:left="${opts.indentLeftTwips}"/>`);
  }
  if (opts?.align) {
    pPrParts.push(`<w:jc w:val="${opts.align}"/>`);
  }
  const pPr = pPrParts.length ? `<w:pPr>${pPrParts.join('')}</w:pPr>` : '';
  return `<w:p>${pPr}${buildDocxRunsXml(text, opts)}</w:p>`;
}

function docxBorderlessTable(
  rows: Array<string[]>,
  colWidthsTwips: number[],
  opts?: { sizePt?: number; colorHex?: string; indentTwips?: number },
): string {
  const totalWidth = colWidthsTwips.reduce((a, b) => a + b, 0);
  const gridCols = colWidthsTwips.map((w) => `<w:gridCol w:w="${w}"/>`).join('');
  const borders =
    '<w:tblBorders><w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/></w:tblBorders>';
  const indentXml = opts?.indentTwips ? `<w:tblInd w:w="${opts.indentTwips}" w:type="dxa"/>` : '';
  const trs = rows
    .map((cells) => {
      const tcs = colWidthsTwips
        .map((w, idx) => {
          const cellText = cells[idx] ?? '';
          return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/><w:tcMar><w:top w:w="20" w:type="dxa"/><w:bottom w:w="30" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tcMar></w:tcPr>${docxPara(cellText, { sizePt: opts?.sizePt ?? 10.5, colorHex: opts?.colorHex ?? '1E293B', spacingAfter: 20 })}</w:tc>`;
        })
        .join('');
      return `<w:tr>${tcs}</w:tr>`;
    })
    .join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="${totalWidth}" w:type="dxa"/>${indentXml}${borders}</w:tblPr><w:tblGrid>${gridCols}</w:tblGrid>${trs}</w:tbl>`;
}

export function buildExamDocxBuffer(payload: ExportExamPayload): Buffer {
  const spec = buildUnifiedExamDocumentSpec(payload);
  const bodyElements: string[] = [
    docxPara(spec.rawTitle, {
      bold: true,
      sizePt: 16,
      colorHex: '0F172A',
      spacingAfter: 120,
      align: 'center',
    }),
  ];

  if (spec.studentFillLine) {
    bodyElements.push(
      docxPara(spec.studentFillLine, {
        bold: true,
        sizePt: 11,
        colorHex: '1E293B',
        spacingAfter: 140,
        align: 'center',
      }),
    );
  }

  if (spec.instructionsLine) {
    bodyElements.push(
      docxPara(`測驗說明：${spec.instructionsLine}`, {
        sizePt: 10,
        colorHex: '334155',
        spacingAfter: 120,
      }),
    );
  }

  for (const item of spec.items) {
    bodyElements.push(
      docxPara(item.questionLine, {
        bold: true,
        sizePt: 11,
        colorHex: '0F172A',
        spacingAfter: 40,
      }),
    );

    const optLabels = item.formattedOptions.map((o) => o.labelText);
    if (item.optionLayout === 'SINGLE_ROW') {
      // Single horizontal row separated cleanly by full-width CJK spaces
      bodyElements.push(
        docxPara(optLabels.join('　'), {
          sizePt: 10.5,
          colorHex: '1E293B',
          spacingAfter: 50,
          indentLeftTwips: 360,
        }),
      );
    } else if (item.optionLayout === 'TWO_BY_TWO') {
      const rows: string[][] = [];
      for (let i = 0; i < optLabels.length; i += 2) {
        rows.push([optLabels[i] || '', optLabels[i + 1] || '']);
      }
      bodyElements.push(
        docxBorderlessTable(rows, [4620, 4620], {
          sizePt: 10.5,
          colorHex: '1E293B',
          indentTwips: 360,
        }),
      );
    } else {
      for (const lbl of optLabels) {
        bodyElements.push(
          docxPara(lbl, {
            sizePt: 10.5,
            colorHex: '1E293B',
            spacingAfter: 30,
            indentLeftTwips: 360,
          }),
        );
      }
    }

    if (item.answerLine) {
      bodyElements.push(
        docxPara(item.answerLine, {
          bold: true,
          sizePt: 10,
          colorHex: '166534',
          spacingAfter: 30,
          indentLeftTwips: 360,
        }),
      );
    }
    if (item.explanationLine) {
      bodyElements.push(
        docxPara(item.explanationLine, {
          sizePt: 9.5,
          colorHex: '475569',
          spacingAfter: 90,
          indentLeftTwips: 360,
        }),
      );
    } else {
      bodyElements.push(docxPara('', { spacingAfter: 60 }));
    }
  }

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>
</Relationships>`;

  const footerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:p><w:pPr><w:jc w:val="center"/></w:pPr>
    <w:r><w:rPr><w:rFonts w:ascii="${DOCX_FONT_CJK}" w:eastAsia="${DOCX_FONT_CJK}" w:hAnsi="${DOCX_FONT_CJK}"/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">第 </w:t></w:r>
    <w:r><w:fldChar w:fldCharType="begin"/></w:r>
    <w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>
    <w:r><w:fldChar w:fldCharType="separate"/></w:r>
    <w:r><w:rPr><w:rFonts w:ascii="${DOCX_FONT_LATIN}" w:hAnsi="${DOCX_FONT_LATIN}"/><w:sz w:val="18"/></w:rPr><w:t>1</w:t></w:r>
    <w:r><w:fldChar w:fldCharType="end"/></w:r>
    <w:r><w:rPr><w:rFonts w:ascii="${DOCX_FONT_CJK}" w:eastAsia="${DOCX_FONT_CJK}" w:hAnsi="${DOCX_FONT_CJK}"/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve"> 頁 ／ 共 </w:t></w:r>
    <w:r><w:fldChar w:fldCharType="begin"/></w:r>
    <w:r><w:instrText xml:space="preserve"> NUMPAGES </w:instrText></w:r>
    <w:r><w:fldChar w:fldCharType="separate"/></w:r>
    <w:r><w:rPr><w:rFonts w:ascii="${DOCX_FONT_LATIN}" w:hAnsi="${DOCX_FONT_LATIN}"/><w:sz w:val="18"/></w:rPr><w:t>1</w:t></w:r>
    <w:r><w:fldChar w:fldCharType="end"/></w:r>
    <w:r><w:rPr><w:rFonts w:ascii="${DOCX_FONT_CJK}" w:eastAsia="${DOCX_FONT_CJK}" w:hAnsi="${DOCX_FONT_CJK}"/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve"> 頁</w:t></w:r>
  </w:p>
</w:ftr>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:rPr><w:rFonts w:ascii="${DOCX_FONT_LATIN}" w:eastAsia="${DOCX_FONT_CJK}" w:hAnsi="${DOCX_FONT_LATIN}" w:cs="${DOCX_FONT_LATIN}"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr>
  </w:style>
</w:styles>`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${bodyElements.join('\n    ')}
    <w:sectPr>
      <w:footerReference w:type="default" r:id="rId2"/>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  return buildZipBuffer([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: relsXml },
    { name: 'word/_rels/document.xml.rels', content: docRelsXml },
    { name: 'word/styles.xml', content: stylesXml },
    { name: 'word/footer1.xml', content: footerXml },
    { name: 'word/document.xml', content: documentXml },
  ]);
}

// ============================================================================
// 4. Microsoft Excel (.xlsx) OpenXML Generator
// ============================================================================
function colLetter(colIdx: number): string {
  let s = '';
  let n = colIdx + 1;
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export function buildTableXlsxBuffer(payload: ExportTablePayload): Buffer {
  const sharedStrings: string[] = [];
  const stringMap = new Map<string, number>();

  const internString = (str: string): number => {
    const existing = stringMap.get(str);
    if (existing !== undefined) return existing;
    const idx = sharedStrings.length;
    sharedStrings.push(str);
    stringMap.set(str, idx);
    return idx;
  };

  const rowsXml: string[] = [];
  let rowNum = 1;

  const titleIdx = internString(`${payload.title}${payload.subtitle ? ` (${payload.subtitle})` : ''}`);
  rowsXml.push(`<row r="${rowNum}"><c r="A${rowNum}" t="s" s="1"><v>${titleIdx}</v></c></row>`);
  rowNum++;

  const headerCells = payload.headers
    .map((h, cIdx) => `<c r="${colLetter(cIdx)}${rowNum}" t="s" s="1"><v>${internString(String(h))}</v></c>`)
    .join('');
  rowsXml.push(`<row r="${rowNum}">${headerCells}</row>`);
  rowNum++;

  for (const row of payload.rows) {
    const cells = row
      .map((cell, cIdx) => {
        const ref = `${colLetter(cIdx)}${rowNum}`;
        if (typeof cell === 'number' && Number.isFinite(cell)) {
          return `<c r="${ref}"><v>${cell}</v></c>`;
        }
        const text = cell === null || cell === undefined ? '' : String(cell);
        return `<c r="${ref}" t="s"><v>${internString(text)}</v></c>`;
      })
      .join('');
    rowsXml.push(`<row r="${rowNum}">${cells}</row>`);
    rowNum++;
  }

  const sheetTitle = (payload.sheetName || '報表資料').replace(/[\\/*?:\[\]]/g, '').slice(0, 28) || 'Sheet1';

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const wbRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="${escapeXml(sheetTitle)}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Microsoft JhengHei"/></font>
    <font><b/><sz val="11"/><name val="Microsoft JhengHei"/></font>
  </fonts>
  <fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
  <borders count="1"><border/></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
  </cellXfs>
</styleSheet>`;

  const sharedStringsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${sharedStrings.length}" uniqueCount="${sharedStrings.length}">
  ${sharedStrings.map((s) => `<si><t xml:space="preserve">${escapeXml(s)}</t></si>`).join('\n  ')}
</sst>`;

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    ${rowsXml.join('\n    ')}
  </sheetData>
</worksheet>`;

  return buildZipBuffer([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: relsXml },
    { name: 'xl/_rels/workbook.xml.rels', content: wbRelsXml },
    { name: 'xl/workbook.xml', content: workbookXml },
    { name: 'xl/styles.xml', content: stylesXml },
    { name: 'xl/sharedStrings.xml', content: sharedStringsXml },
    { name: 'xl/worksheets/sheet1.xml', content: sheetXml },
  ]);
}

// ============================================================================
// 5. UTF-8 BOM CSV Generator (Formula-Injection Safe)
// ============================================================================
function sanitizeCsvCell(raw: string | number | boolean | null | undefined): string {
  if (raw === null || raw === undefined) return '""';
  let s = String(raw);
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
}

export function buildTableCsvBuffer(payload: ExportTablePayload): Buffer {
  const lines: string[] = [];
  lines.push(payload.headers.map(sanitizeCsvCell).join(','));
  for (const row of payload.rows) {
    lines.push(row.map(sanitizeCsvCell).join(','));
  }
  return Buffer.from('\uFEFF' + lines.join('\r\n'), 'utf8');
}

// ============================================================================
// 6. Embedded TrueType CJK (DFKai-SB / LXGW Kai) + Times New Roman PDF Generator
// ============================================================================
export interface ResolvedPdfFontPaths {
  cjkFontPath: string;
  cjkFontLabel: string;
  latinFontPath: string | null;
  latinBoldFontPath: string | null;
  latinFontLabel: string;
}

export function resolvePdfFontPaths(): ResolvedPdfFontPaths {
  const windir = process.env.WINDIR || 'C:\\Windows';
  const fontsDir = path.join(windir, 'Fonts');

  const bundledKaiCandidates = [
    path.resolve(__dirname, '../../../assets/fonts/LXGWWenKaiTC-Regular.ttf'),
    path.resolve(__dirname, '../../assets/fonts/LXGWWenKaiTC-Regular.ttf'),
    path.resolve(process.cwd(), 'assets/fonts/LXGWWenKaiTC-Regular.ttf'),
    path.resolve(process.cwd(), 'backend/assets/fonts/LXGWWenKaiTC-Regular.ttf'),
  ];

  const cjkCandidates = [
    process.env.CTK_PDF_CJK_FONT_PATH,
    path.join(fontsDir, 'kaiu.ttf'), // Windows 標楷體 (DFKai-SB)
    '/usr/share/fonts/truetype/arphic/ukai.ttc',
    ...bundledKaiCandidates,
  ].filter((p): p is string => Boolean(p && fs.existsSync(p)));

  if (cjkCandidates.length === 0) {
    throw new Error(
      '[PDF FONT ERROR] No CJK TrueType font found. Checked CTK_PDF_CJK_FONT_PATH, Windows kaiu.ttf, and bundled backend/assets/fonts/LXGWWenKaiTC-Regular.ttf.',
    );
  }
  const cjkFontPath = cjkCandidates[0];
  const cjkFontLabel = path.basename(cjkFontPath).toLowerCase().includes('kaiu')
    ? 'DFKai-SB (標楷體)'
    : path.basename(cjkFontPath);

  const latinCandidates = [
    process.env.CTK_PDF_LATIN_FONT_PATH,
    path.join(fontsDir, 'times.ttf'), // Windows Times New Roman Regular
    '/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf',
  ].filter((p): p is string => Boolean(p && fs.existsSync(p)));

  const latinBoldCandidates = [
    process.env.CTK_PDF_LATIN_BOLD_FONT_PATH,
    path.join(fontsDir, 'timesbd.ttf'), // Windows Times New Roman Bold
    '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf',
  ].filter((p): p is string => Boolean(p && fs.existsSync(p)));

  return {
    cjkFontPath,
    cjkFontLabel,
    latinFontPath: latinCandidates[0] || null,
    latinBoldFontPath: latinBoldCandidates[0] || null,
    latinFontLabel: latinCandidates[0] ? 'Times New Roman' : 'Times-Roman (Standard)',
  };
}

function initPdfDocumentWithFonts(): {
  doc: PDFKit.PDFDocument;
  fontIds: { cjk: string; latin: string; latinBold: string };
  resolved: ResolvedPdfFontPaths;
} {
  const resolved = resolvePdfFontPaths();
  const doc = new PDFDocument({
    size: 'A4',
    margin: 46,
    bufferPages: true,
    info: {
      Creator: 'CODE TO KNOW Teacher Exam Center',
    },
  });

  doc.registerFont('CTK_CJK', resolved.cjkFontPath);

  let latinId = 'Times-Roman';
  let latinBoldId = 'Times-Bold';
  if (resolved.latinFontPath) {
    doc.registerFont('CTK_LATIN', resolved.latinFontPath);
    latinId = 'CTK_LATIN';
  }
  if (resolved.latinBoldFontPath) {
    doc.registerFont('CTK_LATIN_BOLD', resolved.latinBoldFontPath);
    latinBoldId = 'CTK_LATIN_BOLD';
  } else if (resolved.latinFontPath) {
    latinBoldId = 'CTK_LATIN';
  }

  return {
    doc,
    fontIds: { cjk: 'CTK_CJK', latin: latinId, latinBold: latinBoldId },
    resolved,
  };
}

function measureScriptRun(
  doc: PDFKit.PDFDocument,
  fontIds: { cjk: string; latin: string; latinBold: string },
  text: string,
  script: FontScript,
  fontSize: number,
  bold: boolean,
): number {
  const fontName = script === 'cjk' ? fontIds.cjk : bold ? fontIds.latinBold : fontIds.latin;
  doc.font(fontName).fontSize(fontSize);
  return doc.widthOfString(text);
}

function measureMixedTextWidth(
  doc: PDFKit.PDFDocument,
  fontIds: { cjk: string; latin: string; latinBold: string },
  text: string,
  fontSize: number,
  bold = false,
): number {
  let total = 0;
  for (const run of splitScriptRuns(text)) {
    total += measureScriptRun(doc, fontIds, run.text, run.script, fontSize, bold);
  }
  return total;
}

/**
 * Splits mixed CJK + Latin text accurately into wrapped lines fitting `maxWidthPt`
 * without breaking Latin words prematurely or overflowing the printable right margin.
 */
function layoutMixedTextLines(
  doc: PDFKit.PDFDocument,
  fontIds: { cjk: string; latin: string; latinBold: string },
  rawText: string,
  maxWidthPt: number,
  fontSize: number,
  bold = false,
): ScriptRun[][] {
  const lines: ScriptRun[][] = [];
  const paragraphs = rawText.replace(/\r\n/g, '\n').split('\n');

  for (const para of paragraphs) {
    if (!para) {
      lines.push([]);
      continue;
    }

    // Break into atomic tokens: CJK chars individually, ASCII words + trailing spaces intact
    const tokens: Array<{ text: string; script: FontScript }> = [];
    for (const run of splitScriptRuns(para)) {
      if (run.script === 'cjk') {
        for (const ch of run.text) {
          tokens.push({ text: ch, script: 'cjk' });
        }
      } else {
        const parts = run.text.match(/(\S+\s*|\s+)/g) || [run.text];
        for (const part of parts) {
          tokens.push({ text: part, script: 'latin' });
        }
      }
    }

    let currentLine: ScriptRun[] = [];
    let currentWidth = 0;

    const pushCurrent = () => {
      lines.push(currentLine);
      currentLine = [];
      currentWidth = 0;
    };

    const appendTokenToLine = (text: string, script: FontScript, width: number) => {
      const last = currentLine[currentLine.length - 1];
      if (last && last.script === script) {
        last.text += text;
      } else {
        currentLine.push({ text, script });
      }
      currentWidth += width;
    };

    for (const tok of tokens) {
      const tokW = measureScriptRun(doc, fontIds, tok.text, tok.script, fontSize, bold);
      if (currentWidth + tokW <= maxWidthPt + 0.5) {
        appendTokenToLine(tok.text, tok.script, tokW);
      } else if (tokW > maxWidthPt) {
        // Long unspaced token (e.g. URL): break char by char
        for (const ch of tok.text) {
          const chW = measureScriptRun(doc, fontIds, ch, tok.script, fontSize, bold);
          if (currentWidth + chW > maxWidthPt && currentLine.length > 0) {
            pushCurrent();
          }
          appendTokenToLine(ch, tok.script, chW);
        }
      } else {
        if (currentLine.length > 0) {
          pushCurrent();
        }
        const trimmedStart = tok.script === 'latin' ? tok.text.replace(/^\s+/, '') : tok.text;
        const tW = trimmedStart
          ? measureScriptRun(doc, fontIds, trimmedStart, tok.script, fontSize, bold)
          : 0;
        if (trimmedStart) {
          appendTokenToLine(trimmedStart, tok.script, tW);
        }
      }
    }

    if (currentLine.length > 0) {
      pushCurrent();
    }
  }

  return lines.length > 0 ? lines : [[]];
}

function drawMixedRunsLine(
  doc: PDFKit.PDFDocument,
  fontIds: { cjk: string; latin: string; latinBold: string },
  runs: ScriptRun[],
  x: number,
  y: number,
  fontSize: number,
  colorHex: string,
  bold = false,
): void {
  let cursorX = x;
  doc.fillColor(colorHex);
  for (const run of runs) {
    const fontName = run.script === 'cjk' ? fontIds.cjk : bold ? fontIds.latinBold : fontIds.latin;
    doc.font(fontName).fontSize(fontSize);
    doc.text(run.text, cursorX, y, { lineBreak: false });
    cursorX += doc.widthOfString(run.text);
  }
}

export async function buildExamPdfBuffer(payload: ExportExamPayload): Promise<Buffer> {
  const { doc, fontIds } = initPdfDocumentWithFonts();

  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const donePromise = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const MARGIN_X = 46;
  const CONTENT_W = PAGE_W - MARGIN_X * 2; // 503.28 pt
  const INDENT_X = MARGIN_X + 18;
  const INDENT_W = CONTENT_W - 18; // 485.28 pt
  const TOP_Y = 48;
  const BOTTOM_Y = PAGE_H - 54;

  const spec = buildUnifiedExamDocumentSpec(payload, (txt) =>
    measureMixedTextWidth(doc, fontIds, txt, 10.5, false),
  );

  let y = TOP_Y;
  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > BOTTOM_Y && y > TOP_Y + 10) {
      doc.addPage();
      y = TOP_Y;
    }
  };

  // 1. Raw Teacher Title (centered)
  const titleLines = layoutMixedTextLines(doc, fontIds, spec.rawTitle, CONTENT_W, 15.5, true);
  for (const tLine of titleLines) {
    const lineWidth = tLine.reduce(
      (acc, r) => acc + measureScriptRun(doc, fontIds, r.text, r.script, 15.5, true),
      0,
    );
    const startX = Math.max(MARGIN_X, MARGIN_X + (CONTENT_W - lineWidth) / 2);
    drawMixedRunsLine(doc, fontIds, tLine, startX, y, 15.5, '#0F172A', true);
    y += 24;
  }

  // 2. Preserved Front-Page Fill Fields (Class, Seat, Name, Score)
  if (spec.studentFillLine) {
    y += 2;
    const fillLines = layoutMixedTextLines(doc, fontIds, spec.studentFillLine, CONTENT_W, 11, true);
    for (const fLine of fillLines) {
      const lineWidth = fLine.reduce(
        (acc, r) => acc + measureScriptRun(doc, fontIds, r.text, r.script, 11, true),
        0,
      );
      const startX = Math.max(MARGIN_X, MARGIN_X + (CONTENT_W - lineWidth) / 2);
      drawMixedRunsLine(doc, fontIds, fLine, startX, y, 11, '#1E293B', true);
      y += 20;
    }
  }

  // 3. Optional Teacher Exam Instructions
  if (spec.instructionsLine) {
    const instLines = layoutMixedTextLines(
      doc,
      fontIds,
      `測驗說明：${spec.instructionsLine}`,
      CONTENT_W,
      10,
      false,
    );
    for (const iLine of instLines) {
      ensureSpace(16);
      drawMixedRunsLine(doc, fontIds, iLine, MARGIN_X, y, 10, '#334155', false);
      y += 15;
    }
  }

  // Clean horizontal divider
  y += 2;
  doc.moveTo(MARGIN_X, y).lineTo(PAGE_W - MARGIN_X, y).strokeColor('#94A3B8').lineWidth(0.75).stroke();
  y += 12;

  // 4. Question Items with Unified Option Packing & Typography
  for (const item of spec.items) {
    const qLines = layoutMixedTextLines(doc, fontIds, item.questionLine, CONTENT_W, 11, true);

    const optLabels = item.formattedOptions.map((o) => o.labelText);
    const optWrappedBlocks: Array<{ x: number; lines: ScriptRun[][]; sameRowGroup?: number }> = [];

    if (item.optionLayout === 'SINGLE_ROW') {
      const joined = optLabels.join('　');
      const w = measureMixedTextWidth(doc, fontIds, joined, 10.5, false);
      if (w <= INDENT_W) {
        optWrappedBlocks.push({
          x: INDENT_X,
          lines: [splitScriptRuns(joined)],
        });
      } else {
        // Fallback clean wrapping
        for (const lbl of optLabels) {
          optWrappedBlocks.push({
            x: INDENT_X,
            lines: layoutMixedTextLines(doc, fontIds, lbl, INDENT_W, 10.5, false),
          });
        }
      }
    } else if (item.optionLayout === 'TWO_BY_TWO') {
      const colW = (INDENT_W - 18) / 2;
      for (let i = 0; i < optLabels.length; i += 2) {
        const leftLines = layoutMixedTextLines(doc, fontIds, optLabels[i], colW, 10.5, false);
        const rightLines =
          optLabels[i + 1]
            ? layoutMixedTextLines(doc, fontIds, optLabels[i + 1], colW, 10.5, false)
            : [];
        const rowId = Math.floor(i / 2);
        optWrappedBlocks.push({ x: INDENT_X, lines: leftLines, sameRowGroup: rowId });
        if (rightLines.length > 0) {
          optWrappedBlocks.push({ x: INDENT_X + colW + 18, lines: rightLines, sameRowGroup: rowId });
        }
      }
    } else {
      for (const lbl of optLabels) {
        optWrappedBlocks.push({
          x: INDENT_X,
          lines: layoutMixedTextLines(doc, fontIds, lbl, INDENT_W, 10.5, false),
        });
      }
    }

    const ansLines = item.answerLine
      ? layoutMixedTextLines(doc, fontIds, item.answerLine, INDENT_W, 10, true)
      : [];
    const expLines = item.explanationLine
      ? layoutMixedTextLines(doc, fontIds, item.explanationLine, INDENT_W, 9.5, false)
      : [];

    const qBlockH = qLines.length * 17;
    let optBlockH = 0;
    if (item.optionLayout === 'TWO_BY_TWO') {
      for (let r = 0; r < 2; r++) {
        const pair = optWrappedBlocks.filter((b) => b.sameRowGroup === r);
        const maxRows = pair.reduce((m, b) => Math.max(m, b.lines.length), 0);
        if (maxRows > 0) optBlockH += maxRows * 16;
      }
    } else {
      for (const b of optWrappedBlocks) optBlockH += b.lines.length * 16;
    }

    // Keep question stem + options together when compact
    const keepTogetherH = qBlockH + Math.min(optBlockH, 110);
    if (keepTogetherH <= BOTTOM_Y - TOP_Y - 20) {
      ensureSpace(keepTogetherH);
    }

    for (const qLine of qLines) {
      ensureSpace(17);
      drawMixedRunsLine(doc, fontIds, qLine, MARGIN_X, y, 11, '#0F172A', true);
      y += 17;
    }

    if (item.optionLayout === 'TWO_BY_TWO') {
      for (let r = 0; r < 2; r++) {
        const pair = optWrappedBlocks.filter((b) => b.sameRowGroup === r);
        if (pair.length === 0) continue;
        const maxRows = pair.reduce((m, b) => Math.max(m, b.lines.length), 0);
        ensureSpace(maxRows * 16);
        const rowTopY = y;
        for (const cell of pair) {
          let cy = rowTopY;
          for (const line of cell.lines) {
            drawMixedRunsLine(doc, fontIds, line, cell.x, cy, 10.5, '#1E293B', false);
            cy += 16;
          }
        }
        y += maxRows * 16;
      }
    } else {
      for (const b of optWrappedBlocks) {
        for (const line of b.lines) {
          ensureSpace(16);
          drawMixedRunsLine(doc, fontIds, line, b.x, y, 10.5, '#1E293B', false);
          y += 16;
        }
      }
    }

    for (const aLine of ansLines) {
      ensureSpace(15);
      drawMixedRunsLine(doc, fontIds, aLine, INDENT_X, y, 10, '#166534', true);
      y += 15;
    }
    for (const eLine of expLines) {
      ensureSpace(14);
      drawMixedRunsLine(doc, fontIds, eLine, INDENT_X, y, 9.5, '#475569', false);
      y += 14;
    }

    y += 7;
  }

  // 5. Render Clean Page Footers across all buffered pages
  const range = doc.bufferedPageRange();
  for (let p = 0; p < range.count; p++) {
    doc.switchToPage(range.start + p);
    const footerText = `第 ${p + 1} 頁 ／ 共 ${range.count} 頁`;
    const footerW = measureMixedTextWidth(doc, fontIds, footerText, 9, false);
    const footerX = (PAGE_W - footerW) / 2;
    drawMixedRunsLine(doc, fontIds, splitScriptRuns(footerText), footerX, PAGE_H - 34, 9, '#475569', false);
  }

  doc.end();
  return donePromise;
}

export async function buildTablePdfBuffer(payload: ExportTablePayload): Promise<Buffer> {
  const { doc, fontIds } = initPdfDocumentWithFonts();

  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const donePromise = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const MARGIN_X = 46;
  const CONTENT_W = PAGE_W - MARGIN_X * 2;
  const TOP_Y = 48;
  const BOTTOM_Y = PAGE_H - 54;

  let y = TOP_Y;
  const ensureSpace = (needed: number) => {
    if (y + needed > BOTTOM_Y && y > TOP_Y + 10) {
      doc.addPage();
      y = TOP_Y;
    }
  };

  for (const line of layoutMixedTextLines(doc, fontIds, payload.title, CONTENT_W, 14, true)) {
    drawMixedRunsLine(doc, fontIds, line, MARGIN_X, y, 14, '#0F172A', true);
    y += 22;
  }
  if (payload.subtitle) {
    for (const line of layoutMixedTextLines(doc, fontIds, payload.subtitle, CONTENT_W, 10, false)) {
      ensureSpace(16);
      drawMixedRunsLine(doc, fontIds, line, MARGIN_X, y, 10, '#475569', false);
      y += 16;
    }
  }
  for (const line of layoutMixedTextLines(doc, fontIds, payload.headers.join(' ｜ '), CONTENT_W, 10, true)) {
    ensureSpace(16);
    drawMixedRunsLine(doc, fontIds, line, MARGIN_X, y, 10, '#1E293B', true);
    y += 16;
  }

  doc.moveTo(MARGIN_X, y).lineTo(PAGE_W - MARGIN_X, y).strokeColor('#94A3B8').lineWidth(0.75).stroke();
  y += 10;

  for (const row of payload.rows) {
    const txt = row.map((v) => (v === null || v === undefined ? '-' : String(v))).join(' ｜ ');
    for (const line of layoutMixedTextLines(doc, fontIds, txt, CONTENT_W, 9.5, false)) {
      ensureSpace(15);
      drawMixedRunsLine(doc, fontIds, line, MARGIN_X, y, 9.5, '#1E293B', false);
      y += 15;
    }
  }

  const range = doc.bufferedPageRange();
  for (let p = 0; p < range.count; p++) {
    doc.switchToPage(range.start + p);
    const footerText = `第 ${p + 1} 頁 ／ 共 ${range.count} 頁`;
    const footerW = measureMixedTextWidth(doc, fontIds, footerText, 9, false);
    drawMixedRunsLine(doc, fontIds, splitScriptRuns(footerText), (PAGE_W - footerW) / 2, PAGE_H - 34, 9, '#475569', false);
  }

  doc.end();
  return donePromise;
}
