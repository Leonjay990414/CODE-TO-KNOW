import zlib from 'node:zlib';

// ============================================================================
// Pure-Node OpenXML ZIP Writer + Valid DOCX / XLSX / PDF / CSV Export Engine
// Zero external dependencies. Full UTF-8 Traditional Chinese & CJK support.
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
  subjectLabel: string;
  description?: string | null;
  timeLimitMinutes: number;
  maxTotalScore: number;
  passingScore: number;
  teacherName: string;
  createdDateText: string;
  edition: 'student' | 'teacher';
  items: ExportExamItem[];
}

export interface ExportTablePayload {
  title: string;
  subtitle?: string;
  sheetName?: string;
  headers: string[];
  rows: Array<Array<string | number | boolean | null | undefined>>;
}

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

    // Local File Header (30 bytes + name)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed 2.0
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // compression method: deflate
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0x5421, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(rawBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    // Central Directory Header (46 bytes + name)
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
// 2. Microsoft Word (.docx) OpenXML Generator
// ============================================================================
function docxPara(text: string, opts?: { bold?: boolean; sizePt?: number; colorHex?: string; spacingAfter?: number; align?: 'left' | 'center' | 'right' }): string {
  const sizeHalfPt = Math.round((opts?.sizePt ?? 11) * 2);
  const rPrParts = [
    `<w:rFonts w:ascii="Calibri" w:eastAsia="Microsoft JhengHei" w:hAnsi="Calibri"/>`,
    `<w:sz w:val="${sizeHalfPt}"/><w:szCs w:val="${sizeHalfPt}"/>`,
  ];
  if (opts?.bold) rPrParts.push('<w:b/>');
  if (opts?.colorHex) rPrParts.push(`<w:color w:val="${opts.colorHex}"/>`);
  const pPrParts: string[] = [];
  if (opts?.spacingAfter !== undefined) {
    pPrParts.push(`<w:spacing w:after="${opts.spacingAfter}"/>`);
  }
  if (opts?.align) {
    pPrParts.push(`<w:jc w:val="${opts.align}"/>`);
  }
  const pPr = pPrParts.length ? `<w:pPr>${pPrParts.join('')}</w:pPr>` : '';
  return `<w:p>${pPr}<w:r><w:rPr>${rPrParts.join('')}</w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

export function buildExamDocxBuffer(payload: ExportExamPayload): Buffer {
  const editionLabel = payload.edition === 'teacher' ? '【教師解答解析版 — 僅限教學閱卷使用】' : '【學生測驗作答卷】';
  const paragraphs: string[] = [
    docxPara(`碼上學 CODE TO KNOW · ${payload.title}`, { bold: true, sizePt: 16, colorHex: '26343D', spacingAfter: 80, align: 'center' }),
    docxPara(editionLabel, { bold: true, sizePt: 11, colorHex: payload.edition === 'teacher' ? '92400E' : '526B7B', spacingAfter: 120, align: 'center' }),
    docxPara(
      `科目題組：${payload.subjectLabel}   ｜   測驗時間：${payload.timeLimitMinutes} 分鐘   ｜   滿分：${payload.maxTotalScore} 分   ｜   及格：${payload.passingScore} 分`,
      { sizePt: 10, colorHex: '475569', spacingAfter: 80 }
    ),
    docxPara(
      `命題教師：${payload.teacherName}   ｜   日期：${payload.createdDateText}`,
      { sizePt: 10, colorHex: '475569', spacingAfter: 100 }
    ),
    docxPara(
      '班級：__________________      座號：________      姓名：__________________      得分：________',
      { bold: true, sizePt: 11, colorHex: '1E293B', spacingAfter: 180 }
    ),
  ];

  if (payload.description) {
    paragraphs.push(docxPara(`測驗說明：${payload.description}`, { sizePt: 10, colorHex: '475569', spacingAfter: 140 }));
  }

  for (const item of payload.items) {
    const answerBox = payload.edition === 'student' ? '[      ] ' : '';
    const refLabel = item.officialNumber ? `（官方 #${item.officialNumber}）` : '';
    paragraphs.push(
      docxPara(`${answerBox}${item.displayOrder}. ${item.questionText}  (${item.points}分)${refLabel}`, {
        bold: true,
        sizePt: 11,
        colorHex: '0F172A',
        spacingAfter: 60,
      })
    );
    for (const opt of item.options) {
      paragraphs.push(
        docxPara(`    (${opt.key}) ${opt.text}`, {
          sizePt: 10.5,
          colorHex: '334155',
          spacingAfter: 40,
        })
      );
    }
    if (payload.edition === 'teacher') {
      paragraphs.push(
        docxPara(`    ★ 標準答案：${item.correctAnswer || '-'}`, {
          bold: true,
          sizePt: 10,
          colorHex: '166534',
          spacingAfter: 40,
        })
      );
      if (item.explanation) {
        paragraphs.push(
          docxPara(`    ◎ 解析說明：${item.explanation}`, {
            sizePt: 9.5,
            colorHex: '526B7B',
            spacingAfter: 110,
          })
        );
      } else {
        paragraphs.push(docxPara('', { spacingAfter: 80 }));
      }
    } else {
      paragraphs.push(docxPara('', { spacingAfter: 80 }));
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
    <w:r><w:t xml:space="preserve">碼上學 CODE TO KNOW  ·  第 </w:t></w:r>
    <w:r><w:fldChar w:fldCharType="begin"/></w:r>
    <w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>
    <w:r><w:fldChar w:fldCharType="separate"/></w:r>
    <w:r><w:t>1</w:t></w:r>
    <w:r><w:fldChar w:fldCharType="end"/></w:r>
    <w:r><w:t xml:space="preserve"> 頁 / 共 </w:t></w:r>
    <w:r><w:fldChar w:fldCharType="begin"/></w:r>
    <w:r><w:instrText xml:space="preserve"> NUMPAGES </w:instrText></w:r>
    <w:r><w:fldChar w:fldCharType="separate"/></w:r>
    <w:r><w:t>1</w:t></w:r>
    <w:r><w:fldChar w:fldCharType="end"/></w:r>
    <w:r><w:t xml:space="preserve"> 頁</w:t></w:r>
  </w:p>
</w:ftr>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:rPr><w:rFonts w:ascii="Calibri" w:eastAsia="Microsoft JhengHei" w:hAnsi="Calibri"/><w:sz w:val="22"/></w:rPr>
  </w:style>
</w:styles>`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${paragraphs.join('\n    ')}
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
// 3. Microsoft Excel (.xlsx) OpenXML Generator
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

  // Title Row
  const titleIdx = internString(`${payload.title}${payload.subtitle ? ` (${payload.subtitle})` : ''}`);
  rowsXml.push(`<row r="${rowNum}"><c r="A${rowNum}" t="s" s="1"><v>${titleIdx}</v></c></row>`);
  rowNum++;

  // Header Row
  const headerCells = payload.headers
    .map((h, cIdx) => `<c r="${colLetter(cIdx)}${rowNum}" t="s" s="1"><v>${internString(String(h))}</v></c>`)
    .join('');
  rowsXml.push(`<row r="${rowNum}">${headerCells}</row>`);
  rowNum++;

  // Data Rows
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
// 4. UTF-8 BOM CSV Generator (Formula-Injection Safe)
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
// 5. Binary Multi-Page CJK PDF 1.4 Generator (Adobe-CNS1 UniCNS-UTF16-H)
// ============================================================================
function toUtf16BeHex(str: string): string {
  const clean = str.replace(/\r?\n/g, ' ');
  let out = '<';
  for (let i = 0; i < clean.length; i++) {
    out += clean.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
  }
  return out + '>';
}

function wrapTextUnits(text: string, maxUnits = 74): string[] {
  const lines: string[] = [];
  let current = '';
  let units = 0;
  for (const ch of text) {
    if (ch === '\n') {
      lines.push(current);
      current = '';
      units = 0;
      continue;
    }
    const u = ch.charCodeAt(0) > 0xff ? 2 : 1;
    if (units + u > maxUnits && current.length > 0) {
      lines.push(current);
      current = ch;
      units = u;
    } else {
      current += ch;
      units += u;
    }
  }
  if (current.length > 0 || lines.length === 0) lines.push(current);
  return lines;
}

interface PdfLine {
  text: string;
  fontSize: number;
  lineHeight: number;
}

function renderLinesToPdfBuffer(allLines: PdfLine[], footerPrefix: string): Buffer {
  const PAGE_W = 595;
  const PAGE_H = 842;
  const MARGIN_X = 46;
  const TOP_Y = 790;
  const BOTTOM_Y = 58;

  const pages: Array<Array<{ line: PdfLine; y: number }>> = [];
  let currentPage: Array<{ line: PdfLine; y: number }> = [];
  let y = TOP_Y;

  for (const line of allLines) {
    if (y - line.lineHeight < BOTTOM_Y && currentPage.length > 0) {
      pages.push(currentPage);
      currentPage = [];
      y = TOP_Y;
    }
    currentPage.push({ line, y });
    y -= line.lineHeight;
  }
  if (currentPage.length > 0 || pages.length === 0) {
    pages.push(currentPage);
  }

  // Build PDF Objects: 1=Catalog, 2=Pages, 3=Type0 Font, 4=CIDFont, then per-page [Page, ContentStream]
  const objects: string[] = [];
  const totalPages = pages.length;
  const pageObjNums: number[] = [];

  for (let p = 0; p < totalPages; p++) {
    pageObjNums.push(5 + p * 2);
  }

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${totalPages} >>\nendobj\n`);
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type0 /BaseFont /MSung-Light-UniCNS-UTF16-H /Encoding /UniCNS-UTF16-H /DescendantFonts [4 0 R] >>\nendobj\n');
  objects.push('4 0 obj\n<< /Type /Font /Subtype /CIDFontType0 /BaseFont /MSung-Light /CIDSystemInfo << /Registry (Adobe) /Ordering (CNS1) /Supplement 4 >> /DW 1000 >>\nendobj\n');

  for (let p = 0; p < totalPages; p++) {
    const pageObjNum = 5 + p * 2;
    const contentObjNum = pageObjNum + 1;
    objects.push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj\n`
    );
    const cmds: string[] = [];
    for (const item of pages[p]) {
      cmds.push(`BT /F1 ${item.line.fontSize} Tf 1 0 0 1 ${MARGIN_X} ${item.y} Tm ${toUtf16BeHex(item.line.text)} Tj ET`);
    }
    const footerText = `${footerPrefix}  ·  第 ${p + 1} 頁 / 共 ${totalPages} 頁`;
    cmds.push(`BT /F1 9 Tf 1 0 0 1 215 28 Tm ${toUtf16BeHex(footerText)} Tj ET`);

    const streamStr = cmds.join('\n') + '\n';
    objects.push(
      `${contentObjNum} 0 obj\n<< /Length ${Buffer.byteLength(streamStr, 'latin1')} >>\nstream\n${streamStr}endstream\nendobj\n`
    );
  }

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += obj;
  }
  const xrefPos = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

export function buildExamPdfBuffer(payload: ExportExamPayload): Buffer {
  const lines: PdfLine[] = [];
  const pushWrapped = (text: string, fontSize = 11, lineHeight = 16, maxUnits = 74) => {
    for (const l of wrapTextUnits(text, maxUnits)) {
      lines.push({ text: l, fontSize, lineHeight });
    }
  };

  pushWrapped(`碼上學 CODE TO KNOW · ${payload.title}`, 14, 22, 60);
  pushWrapped(
    payload.edition === 'teacher' ? '【教師解答解析版 — 僅限教學閱卷使用】' : '【學生正式作答卷】',
    11,
    18,
    72
  );
  pushWrapped(
    `科目：${payload.subjectLabel} | 時間：${payload.timeLimitMinutes} 分 | 滿分：${payload.maxTotalScore} | 及格：${payload.passingScore}`,
    10,
    15,
    80
  );
  pushWrapped(`命題教師：${payload.teacherName} | 匯出日期：${payload.createdDateText}`, 10, 15, 80);
  pushWrapped('班級：_______________  座號：______  姓名：_______________  得分：______', 11, 22, 72);
  if (payload.description) {
    pushWrapped(`說明：${payload.description}`, 10, 15, 80);
  }
  lines.push({ text: '--------------------------------------------------------------------------', fontSize: 10, lineHeight: 14 });

  for (const item of payload.items) {
    const box = payload.edition === 'student' ? '[    ] ' : '';
    const refTag = item.officialNumber ? `（官方 #${item.officialNumber}）` : '';
    pushWrapped(`${box}${item.displayOrder}. ${item.questionText} (${item.points}分)${refTag}`, 11, 16, 74);
    for (const opt of item.options) {
      pushWrapped(`   (${opt.key}) ${opt.text}`, 10, 15, 76);
    }
    if (payload.edition === 'teacher') {
      pushWrapped(`   ★ 標準答案：${item.correctAnswer || '-'}`, 10, 15, 76);
      if (item.explanation) {
        pushWrapped(`   ◎ 解析：${item.explanation}`, 9.5, 14, 78);
      }
    }
    lines.push({ text: ' ', fontSize: 8, lineHeight: 10 });
  }

  return renderLinesToPdfBuffer(lines, `碼上學 ${payload.title}`);
}

export function buildTablePdfBuffer(payload: ExportTablePayload): Buffer {
  const lines: PdfLine[] = [];
  lines.push({ text: `碼上學 CODE TO KNOW · ${payload.title}`, fontSize: 14, lineHeight: 22 });
  if (payload.subtitle) {
    lines.push({ text: payload.subtitle, fontSize: 10, lineHeight: 16 });
  }
  lines.push({ text: payload.headers.join('  |  '), fontSize: 10, lineHeight: 16 });
  lines.push({ text: '--------------------------------------------------------------------------', fontSize: 10, lineHeight: 14 });
  for (const row of payload.rows) {
    const txt = row.map((v) => (v === null || v === undefined ? '-' : String(v))).join('  |  ');
    for (const l of wrapTextUnits(txt, 78)) {
      lines.push({ text: l, fontSize: 9.5, lineHeight: 14 });
    }
  }
  return renderLinesToPdfBuffer(lines, payload.title);
}
