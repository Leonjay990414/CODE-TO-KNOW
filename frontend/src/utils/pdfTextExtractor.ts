import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfExtractionResult {
  pageCount: number;
  hasTextLayer: boolean;
  textContent: string;
}

/**
 * 使用既有 pdfjs-dist 擷取瀏覽器端 PDF 文字層並保留頁碼標記；
 * 若為純掃描圖片 PDF（無文字層），誠實回報 hasTextLayer = false，交由後端標記 REQUIRES_PARSER_OR_OCR。
 */
export async function extractPdfTextLayer(file: File, maxPages = 30): Promise<PdfExtractionResult> {
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjsLib.getDocument({ data }).promise;
  const totalPages = doc.numPages;
  const pagesToRead = Math.min(totalPages, maxPages);
  const chunks: string[] = [];

  for (let p = 1; p <= pagesToRead; p += 1) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const pageText = (tc.items as Array<{ str?: string }>)
      .map((it) => it.str || '')
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (pageText) {
      chunks.push(`[第 ${p} 頁] ${pageText}`);
    }
  }

  const textContent = chunks.join('\n');
  return {
    pageCount: totalPages,
    hasTextLayer: textContent.length > 0,
    textContent,
  };
}
