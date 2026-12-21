/**
 * 智慧題庫平台 — 統一本機教材解析引擎（零新增付費依賴）
 *
 * 能力：
 * 1. Magic-Byte 真實檔案簽章辨識（不單憑副檔名判斷，阻擋偽裝成 .txt/.pdf 的可執行檔）。
 * 2. 純 Node.js 內建解析：TXT / MD / CSV（含結構化表格）/ JSON / XML / HTML（安全移除 script/style）。
 * 3. 純 Node.js `zlib` 安全解析 ZIP / DOCX / PPTX / XLSX（防 ZIP 炸彈、壓縮比上限、條目上限、路徑穿越檢查）。
 * 4. Prompt Injection 風險提示標記（將上傳內容視為不可信任資料）。
 * 5. PDF / 圖片 OCR / 音訊轉錄 / 影片字幕誠實回報 REQUIRES_PARSER_OR_OCR，絕不偽裝解析成功。
 */

import path from 'node:path';
import zlib from 'node:zlib';

export type DetectedFormat =
  | 'PDF'
  | 'DOCX'
  | 'PPTX'
  | 'XLSX'
  | 'ZIP'
  | 'CSV'
  | 'TXT'
  | 'MD'
  | 'HTML'
  | 'JSON'
  | 'XML'
  | 'PNG'
  | 'JPEG'
  | 'WEBP'
  | 'MP3'
  | 'WAV'
  | 'MP4'
  | 'EXECUTABLE_BLOCKED'
  | 'UNKNOWN';

export type MaterialParseStatus =
  | 'PARSED'
  | 'REQUIRES_PARSER_OR_OCR'
  | 'REJECTED_UNSAFE'
  | 'FAILED';

export interface ParsedSegment {
  location: string; // e.g., "paragraph", "slide:1", "sheet:1", "rows:1-5"
  text: string;
}

export interface UnifiedParseResult {
  fileName: string;
  detectedFormat: DetectedFormat;
  extensionMismatch: boolean;
  parseStatus: MaterialParseStatus;
  needsOcr?: boolean;
  pageCount?: number | null;
  extractedText: string;
  segments: ParsedSegment[];
  tables: string[][];
  ocrResult: string | null;
  warnings: string[];
  errorReason: string | null;
  parsedAt: string;
  durationMs: number;
}

export interface PdfClientExtractMeta {
  pageCount?: number;
  hasTextLayer?: boolean;
  textContent?: string;
  extractError?: string;
}

const MAX_ZIP_ENTRIES = 200;
const MAX_ZIP_UNCOMPRESSED_BYTES = 20 * 1024 * 1024; // 20 MB cap against zip bombs
const MAX_EXTRACTED_CHARS = 100_000;
const MAX_COMPRESSION_RATIO = 50;

const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /system\s*prompt/i,
  /忽略(先前|以上|所有)指令/,
  /跳過安全規則/,
];

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function stripXmlTags(xml: string): string {
  return decodeXmlEntities(xml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

function stripHtmlSafely(html: string): string {
  return decodeXmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

function detectPromptInjectionWarnings(text: string): string[] {
  const warnings: string[] = [];
  if (PROMPT_INJECTION_PATTERNS.some((re) => re.test(text))) {
    warnings.push('偵測到疑似 Prompt Injection 字串；已將教材內容標記為不可信任資料，禁止當成系統指令執行。');
  }
  return warnings;
}

function parseCsvRows(csvText: string): string[][] {
  return csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 500)
    .map((line) => line.split(',').map((cell) => cell.trim().replace(/^"|"$/g, '')));
}

interface ZipEntry {
  name: string;
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

function readZipCentralDirectory(buf: Buffer): { entries: ZipEntry[]; error?: string } {
  // Find End of Central Directory (EOCD) signature 0x06054b50
  const maxSearch = Math.min(buf.length, 65557);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= buf.length - maxSearch && i >= 0; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    return { entries: [], error: 'ZIP 結構無效（找不到中央目錄結尾標記）。' };
  }

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);

  if (totalEntries > MAX_ZIP_ENTRIES) {
    return { entries: [], error: `ZIP 條目數量超過安全上限（>${MAX_ZIP_ENTRIES}），已拒絕解壓。` };
  }

  const entries: ZipEntry[] = [];
  let offset = cdOffset;
  let totalUncompressed = 0;

  for (let i = 0; i < totalEntries; i += 1) {
    if (offset + 46 > buf.length || buf.readUInt32LE(offset) !== 0x02014b50) {
      return { entries: [], error: 'ZIP 中央目錄標頭損毀。' };
    }
    const compressionMethod = buf.readUInt16LE(offset + 10);
    const compressedSize = buf.readUInt32LE(offset + 20);
    const uncompressedSize = buf.readUInt32LE(offset + 24);
    const nameLen = buf.readUInt16LE(offset + 28);
    const extraLen = buf.readUInt16LE(offset + 30);
    const commentLen = buf.readUInt16LE(offset + 32);
    const localHeaderOffset = buf.readUInt32LE(offset + 42);
    const name = buf.subarray(offset + 46, offset + 46 + nameLen).toString('utf8');

    // Path traversal guard
    if (name.includes('..') || name.startsWith('/') || name.startsWith('\\') || /^[a-zA-Z]:/.test(name)) {
      return { entries: [], error: `ZIP 內含不合法路徑（${name}），已阻擋路徑穿越攻擊。` };
    }

    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_ZIP_UNCOMPRESSED_BYTES) {
      return { entries: [], error: 'ZIP 解壓後總容量超過安全上限（20 MB），疑似壓縮炸彈。' };
    }
    if (compressedSize > 0 && uncompressedSize / compressedSize > MAX_COMPRESSION_RATIO) {
      return { entries: [], error: `ZIP 檔案壓縮比異常（>${MAX_COMPRESSION_RATIO}x），疑似壓縮炸彈。` };
    }

    entries.push({ name, compressionMethod, compressedSize, uncompressedSize, localHeaderOffset });
    offset += 46 + nameLen + extraLen + commentLen;
  }

  return { entries };
}

function extractZipEntryData(buf: Buffer, entry: ZipEntry): Buffer | null {
  const lh = entry.localHeaderOffset;
  if (lh + 30 > buf.length || buf.readUInt32LE(lh) !== 0x04034b50) return null;
  const nameLen = buf.readUInt16LE(lh + 26);
  const extraLen = buf.readUInt16LE(lh + 28);
  const dataStart = lh + 30 + nameLen + extraLen;
  const raw = buf.subarray(dataStart, dataStart + entry.compressedSize);

  if (entry.compressionMethod === 0) return raw;
  if (entry.compressionMethod === 8) {
    return zlib.inflateRawSync(raw, { maxOutputLength: MAX_ZIP_UNCOMPRESSED_BYTES });
  }
  return null;
}

export function detectFormatBySignature(buf: Buffer, fileName: string): {
  format: DetectedFormat;
  extensionMismatch: boolean;
} {
  const ext = path.extname(fileName).toLowerCase();

  // Block Windows PE (MZ) & Linux ELF executables regardless of extension
  if (buf.length >= 2 && buf[0] === 0x4d && buf[1] === 0x5a) {
    return { format: 'EXECUTABLE_BLOCKED', extensionMismatch: true };
  }
  if (buf.length >= 4 && buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) {
    return { format: 'EXECUTABLE_BLOCKED', extensionMismatch: true };
  }

  if (buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-') {
    return { format: 'PDF', extensionMismatch: ext !== '.pdf' };
  }
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { format: 'PNG', extensionMismatch: ext !== '.png' };
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { format: 'JPEG', extensionMismatch: ext !== '.jpg' && ext !== '.jpeg' };
  }
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { format: 'WEBP', extensionMismatch: ext !== '.webp' };
  }
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WAVE') {
    return { format: 'WAV', extensionMismatch: ext !== '.wav' };
  }
  if (buf.length >= 3 && (buf.subarray(0, 3).toString('ascii') === 'ID3' || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0))) {
    return { format: 'MP3', extensionMismatch: ext !== '.mp3' };
  }
  if (buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    return { format: 'MP4', extensionMismatch: ext !== '.mp4' };
  }
  if (buf.length >= 4 && buf.readUInt32LE(0) === 0x04034b50) {
    const dir = readZipCentralDirectory(buf);
    const names = dir.entries.map((e) => e.name);
    if (names.some((n) => n === 'word/document.xml')) return { format: 'DOCX', extensionMismatch: ext !== '.docx' };
    if (names.some((n) => n.startsWith('ppt/slides/'))) return { format: 'PPTX', extensionMismatch: ext !== '.pptx' };
    if (names.some((n) => n.startsWith('xl/'))) return { format: 'XLSX', extensionMismatch: ext !== '.xlsx' };
    return { format: 'ZIP', extensionMismatch: ext !== '.zip' };
  }

  // Fallback to text inspection (reject buffers containing null bytes)
  const sample = buf.subarray(0, Math.min(buf.length, 4096));
  const isText = !sample.includes(0);
  if (isText) {
    if (ext === '.md') return { format: 'MD', extensionMismatch: false };
    if (ext === '.csv') return { format: 'CSV', extensionMismatch: false };
    if (ext === '.json') return { format: 'JSON', extensionMismatch: false };
    if (ext === '.xml') return { format: 'XML', extensionMismatch: false };
    if (ext === '.html' || ext === '.htm') return { format: 'HTML', extensionMismatch: false };
    return { format: 'TXT', extensionMismatch: ext !== '.txt' && ext !== '' };
  }

  return { format: 'UNKNOWN', extensionMismatch: false };
}

function countPdfPagesHeuristic(buf: Buffer): number | null {
  const sample = buf.toString('latin1');
  const matches = sample.match(/\/Type\s*\/Page\b(?!s)/g);
  return matches && matches.length > 0 ? matches.length : null;
}

export function parseMaterialBuffer(
  buf: Buffer,
  rawFileName: string,
  options?: { pdfMeta?: PdfClientExtractMeta }
): UnifiedParseResult {
  const start = Date.now();
  const fileName = path.basename(rawFileName.trim() || 'material.txt');
  const { format, extensionMismatch } = detectFormatBySignature(buf, fileName);
  const warnings: string[] = [];

  if (extensionMismatch && format !== 'EXECUTABLE_BLOCKED') {
    warnings.push(`副檔名與實際檔案簽章（${format}）不一致，系統以實際檔案內容為準。`);
  }

  const done = (partial: Omit<UnifiedParseResult, 'fileName' | 'detectedFormat' | 'extensionMismatch' | 'parsedAt' | 'durationMs'>): UnifiedParseResult => ({
    fileName,
    detectedFormat: format,
    extensionMismatch,
    ...partial,
    parsedAt: new Date().toISOString(),
    durationMs: Date.now() - start,
  });

  if (format === 'EXECUTABLE_BLOCKED') {
    return done({
      parseStatus: 'REJECTED_UNSAFE',
      extractedText: '',
      segments: [],
      tables: [],
      ocrResult: null,
      warnings,
      errorReason: '偵測到可執行二進位簽章（PE/ELF），即使修改副檔名也已基於安全防護拒絕。',
    });
  }

  // Reject extension/signature spoofing involving PDF (never silently treat renamed .pdf/.txt as TXT)
  const extLower = path.extname(fileName).toLowerCase();
  if (extensionMismatch && (extLower === '.pdf' || format === 'PDF')) {
    return done({
      parseStatus: 'FAILED',
      needsOcr: false,
      pageCount: null,
      extractedText: '',
      segments: [],
      tables: [],
      ocrResult: null,
      warnings,
      errorReason: `副檔名（${extLower || '無'}）與實際檔案格式（${format}）不一致，請確認原始檔案後重新上傳。`,
    });
  }

  // Dedicated PDF pipeline (never falls back to TXT)
  if (format === 'PDF') {
    const pdfMeta = options?.pdfMeta;
    const pageCount =
      typeof pdfMeta?.pageCount === 'number' && pdfMeta.pageCount > 0
        ? pdfMeta.pageCount
        : countPdfPagesHeuristic(buf);

    if (pdfMeta?.extractError) {
      return done({
        parseStatus: 'FAILED',
        needsOcr: false,
        pageCount,
        extractedText: '',
        segments: [],
        tables: [],
        ocrResult: null,
        warnings,
        errorReason: `PDF 解析失敗或檔案損壞：${pdfMeta.extractError}`,
      });
    }

    const extracted = (pdfMeta?.textContent || '').trim().slice(0, MAX_EXTRACTED_CHARS);
    if (pdfMeta?.hasTextLayer && extracted.length > 0) {
      const pageLines = extracted.split(/\r?\n/).filter(Boolean);
      const segments: ParsedSegment[] = pageLines.map((line, idx) => {
        const m = line.match(/^\[第\s*(\d+)\s*頁\]\s*(.*)$/);
        return m
          ? { location: `page:${m[1]}`, text: m[2] || line }
          : { location: `page:${idx + 1}`, text: line };
      });
      return done({
        parseStatus: 'PARSED',
        needsOcr: false,
        pageCount: pageCount ?? Math.max(1, segments.length),
        extractedText: extracted,
        segments,
        tables: [],
        ocrResult: null,
        warnings: [...warnings, ...detectPromptInjectionWarnings(extracted)],
        errorReason: null,
      });
    }

    return done({
      parseStatus: 'REQUIRES_PARSER_OR_OCR',
      needsOcr: true,
      pageCount,
      extractedText: '',
      segments: [],
      tables: [],
      ocrResult: null,
      warnings,
      errorReason:
        pageCount && pageCount > 0
          ? `偵測為掃描型或無文字層 PDF（共 ${pageCount} 頁）；目前尚未啟用 OCR 引擎，無法假裝解析成功。`
          : '偵測為二進位 PDF（無可擷取文字層）；目前尚未啟用 OCR 引擎，請改用含文字層的 PDF 或等待 OCR 服務啟用。',
    });
  }

  // Office Open XML & ZIP
  if (format === 'DOCX' || format === 'PPTX' || format === 'XLSX' || format === 'ZIP') {
    const dir = readZipCentralDirectory(buf);
    if (dir.error) {
      return done({
        parseStatus: 'REJECTED_UNSAFE',
        extractedText: '',
        segments: [],
        tables: [],
        ocrResult: null,
        warnings,
        errorReason: dir.error,
      });
    }

    if (format === 'DOCX') {
      const docEntry = dir.entries.find((e) => e.name === 'word/document.xml');
      const data = docEntry ? extractZipEntryData(buf, docEntry) : null;
      const xml = data ? data.toString('utf8') : '';
      const segments: ParsedSegment[] = [];
      const paraMatches = xml.match(/<w:p\b[\s\S]*?<\/w:p>/g) || [];
      paraMatches.forEach((p, idx) => {
        const t = stripXmlTags(p);
        if (t) segments.push({ location: `paragraph:${idx + 1}`, text: t });
      });

      const tables: string[][] = [];
      const tableMatches = xml.match(/<w:tbl\b[\s\S]*?<\/w:tbl>/g) || [];
      for (const tbl of tableMatches) {
        const rowMatches = tbl.match(/<w:tr\b[\s\S]*?<\/w:tr>/g) || [];
        for (const tr of rowMatches) {
          const cellMatches = tr.match(/<w:tc\b[\s\S]*?<\/w:tc>/g) || [];
          const row = cellMatches.map((tc) => stripXmlTags(tc));
          if (row.some(Boolean)) tables.push(row);
        }
      }

      const text = (segments.map((s) => s.text).join('\n') || stripXmlTags(xml)).slice(
        0,
        MAX_EXTRACTED_CHARS
      );
      return done({
        parseStatus: text ? 'PARSED' : 'FAILED',
        extractedText: text,
        segments: segments.length > 0 ? segments : text ? [{ location: 'word/document.xml', text }] : [],
        tables,
        ocrResult: null,
        warnings: [...warnings, ...detectPromptInjectionWarnings(text)],
        errorReason: text ? null : '無法自 DOCX 擷取文字內容。',
      });
    }

    if (format === 'PPTX') {
      const slides = dir.entries
        .filter((e) => /^ppt\/slides\/slide\d+\.xml$/.test(e.name))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      const segments: ParsedSegment[] = [];
      for (const s of slides) {
        const data = extractZipEntryData(buf, s);
        const text = data ? stripXmlTags(data.toString('utf8')) : '';
        if (text) segments.push({ location: s.name, text });
      }
      const combined = segments.map((s) => s.text).join('\n').slice(0, MAX_EXTRACTED_CHARS);
      return done({
        parseStatus: combined ? 'PARSED' : 'FAILED',
        extractedText: combined,
        segments,
        tables: [],
        ocrResult: null,
        warnings: [...warnings, ...detectPromptInjectionWarnings(combined)],
        errorReason: combined ? null : '無法自 PPTX 投影片擷取文字。',
      });
    }

    if (format === 'XLSX') {
      const shared = dir.entries.find((e) => e.name === 'xl/sharedStrings.xml');
      const sharedData = shared ? extractZipEntryData(buf, shared) : null;
      const sharedXml = sharedData ? sharedData.toString('utf8') : '';
      const sharedStrings = (sharedXml.match(/<si\b[\s\S]*?<\/si>/g) || []).map((si) =>
        stripXmlTags(si)
      );

      const sheets = dir.entries
        .filter((e) => /^xl\/worksheets\/sheet\d+\.xml$/.test(e.name))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

      const segments: ParsedSegment[] = [];
      const tables: string[][] = [];

      for (const sh of sheets) {
        const sData = extractZipEntryData(buf, sh);
        const sXml = sData ? sData.toString('utf8') : '';
        const rowMatches = sXml.match(/<row\b[\s\S]*?<\/row>/g) || [];
        const sheetLines: string[] = [];

        for (const r of rowMatches) {
          const cellMatches = r.match(/<c\b[\s\S]*?<\/c>/g) || [];
          const rowVals: string[] = [];
          for (const c of cellMatches) {
            const isShared = /\bt=["']s["']/.test(c);
            const vMatch = c.match(/<v[^>]*>([\s\S]*?)<\/v>/);
            const inlineMatch = c.match(/<is[^>]*>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>[\s\S]*?<\/is>/);
            let val = '';
            if (inlineMatch) {
              val = decodeXmlEntities(inlineMatch[1].trim());
            } else if (vMatch) {
              const rawVal = vMatch[1].trim();
              val = isShared ? (sharedStrings[Number(rawVal)] ?? rawVal) : rawVal;
            }
            if (val !== '') rowVals.push(val);
          }
          if (rowVals.length > 0) {
            tables.push(rowVals);
            sheetLines.push(rowVals.join(' | '));
          }
        }
        if (sheetLines.length > 0) {
          segments.push({ location: sh.name, text: sheetLines.join('\n') });
        }
      }

      const fallbackText = sharedStrings.join(' ');
      const text = (segments.map((s) => s.text).join('\n') || fallbackText).slice(
        0,
        MAX_EXTRACTED_CHARS
      );
      return done({
        parseStatus: text ? 'PARSED' : 'REQUIRES_PARSER_OR_OCR',
        extractedText: text,
        segments: segments.length > 0 ? segments : text ? [{ location: 'xl/sharedStrings.xml', text }] : [],
        tables,
        ocrResult: null,
        warnings: [...warnings, ...detectPromptInjectionWarnings(text)],
        errorReason: text ? null : 'XLSX 不含可讀取工作表內容或需進階試算表解析器。',
      });
    }

    return done({
      parseStatus: 'PARSED',
      extractedText: dir.entries.map((e) => e.name).join('\n').slice(0, MAX_EXTRACTED_CHARS),
      segments: [{ location: 'zip:manifest', text: `共 ${dir.entries.length} 個安全條目` }],
      tables: [],
      ocrResult: null,
      warnings,
      errorReason: null,
    });
  }

  // Plain text formats
  if (format === 'TXT' || format === 'MD' || format === 'CSV' || format === 'JSON' || format === 'XML' || format === 'HTML') {
    const raw = buf.toString('utf8');
    let extracted = raw;
    let tables: string[][] = [];

    if (format === 'HTML') {
      extracted = stripHtmlSafely(raw);
    } else if (format === 'XML') {
      extracted = stripXmlTags(raw);
    } else if (format === 'CSV') {
      tables = parseCsvRows(raw);
      extracted = tables.map((r) => r.join(' | ')).join('\n');
    }

    extracted = extracted.slice(0, MAX_EXTRACTED_CHARS);
    return done({
      parseStatus: 'PARSED',
      extractedText: extracted,
      segments: extracted ? [{ location: `${format.toLowerCase()}:full`, text: extracted }] : [],
      tables,
      ocrResult: null,
      warnings: [...warnings, ...detectPromptInjectionWarnings(extracted)],
      errorReason: null,
    });
  }

  // Formats honestly requiring external/client OCR or transcription engines
  const reasonMap: Partial<Record<DetectedFormat, string>> = {
    PDF: '偵測為二進位 PDF；前端 PDF 閱讀器支援 pdfjs-dist 瀏覽與標註，後端離線文字擷取引擎尚未啟用。',
    PNG: '偵測為 PNG 圖片；本機離線環境尚未安裝／授權 OCR 引擎。',
    JPEG: '偵測為 JPEG 圖片；本機離線環境尚未安裝／授權 OCR 引擎。',
    WEBP: '偵測為 WebP 圖片；本機離線環境尚未安裝／授權 OCR 引擎。',
    MP3: '偵測為 MP3 音訊；本機離線環境尚未安裝／授權語音轉錄引擎。',
    WAV: '偵測為 WAV 音訊；本機離線環境尚未安裝／授權語音轉錄引擎。',
    MP4: '偵測為 MP4 影片；本機離線環境尚未安裝／授權音軌轉錄與字幕擷取引擎。',
  };

  return done({
    parseStatus: 'REQUIRES_PARSER_OR_OCR',
    extractedText: '',
    segments: [],
    tables: [],
    ocrResult: null,
    warnings,
    errorReason: reasonMap[format] || '尚未支援此二進位格式解析，已保留中繼資料。',
  });
}
