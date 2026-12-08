/**
 * Pure-TypeScript Multi-Page Annotated PDF Exporter & JSON Record Exporter
 * Zero external PDF assembly dependencies required.
 * Composites original PDF pages + Pen / Highlighter / Arrow / Text annotations into valid %PDF-1.4.
 */
import * as pdfjsLib from 'pdfjs-dist';
import type { ResourceAnnotationStroke } from '../services/api';

export interface AnnotatedPageRenderData {
  strokes: ResourceAnnotationStroke[];
  personalNote?: string;
  bookmarked?: boolean;
}

export function drawStrokesOnCanvasContext(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  strokes: ResourceAnnotationStroke[]
) {
  for (const s of strokes) {
    ctx.save();
    if (s.tool === 'highlighter') {
      ctx.globalAlpha = 0.34;
      ctx.lineWidth = Math.max(10, (s.size || 4) * 3.8);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = s.color || '#F59E0B';
    } else if (s.tool === 'arrow') {
      ctx.globalAlpha = 0.96;
      ctx.lineWidth = Math.max(2, s.size || 2.5);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = s.color || '#B91C1C';
      ctx.fillStyle = s.color || '#B91C1C';
    } else if (s.tool === 'pen') {
      ctx.globalAlpha = 0.96;
      ctx.lineWidth = Math.max(1.5, s.size || 2.5);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = s.color || '#26343D';
    } else if (s.tool === 'text' && s.text && s.x !== undefined && s.y !== undefined) {
      const px = s.x * width;
      const py = s.y * height;
      const fontSize = Math.max(12, Math.min(24, (s.size || 13) * (width / 700)));
      ctx.font = `700 ${fontSize}px "Noto Sans TC", "Inter", sans-serif`;
      const metrics = ctx.measureText(s.text);
      const padX = 7;
      const boxH = fontSize + 10;
      const boxW = Math.min(width - px - 8, metrics.width + padX * 2);
      ctx.fillStyle = 'rgba(255, 250, 226, 0.95)';
      ctx.fillRect(px, py - boxH + 4, boxW, boxH);
      ctx.strokeStyle = s.color || '#B91C1C';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px, py - boxH + 4, boxW, boxH);
      ctx.fillStyle = s.color || '#1E293B';
      ctx.fillText(s.text, px + padX, py - 2, Math.max(40, boxW - padX * 2));
      ctx.restore();
      continue;
    }

    if (s.tool === 'arrow' && s.points && s.points.length >= 2) {
      const start = s.points[0];
      const end = s.points[s.points.length - 1];
      const x1 = start.x * width;
      const y1 = start.y * height;
      const x2 = end.x * width;
      const y2 = end.y * height;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const headLen = Math.max(10, (s.size || 2.5) * 4.5);
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      continue;
    }

    if (s.points && s.points.length > 0) {
      ctx.beginPath();
      ctx.moveTo(s.points[0].x * width, s.points[0].y * height);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x * width, s.points[i].y * height);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const b64 = dataUrl.split(',')[1] || '';
  const raw = atob(b64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return arr;
}

/**
 * Generates an openable binary %PDF-1.4 document preserving every original page order
 * with high-DPI composited original page + user annotations embedded.
 */
export async function buildAnnotatedPdfBlob(
  doc: pdfjsLib.PDFDocumentProxy,
  pageStates: Record<number, AnnotatedPageRenderData>,
  onProgress?: (currentPage: number, totalPages: number) => void
): Promise<{ blob: Blob; previewDataUrls: string[] }> {
  const numPages = doc.numPages;
  const pageImages: Array<{
    jpegBytes: Uint8Array;
    pixelW: number;
    pixelH: number;
    pdfW: number;
    pdfH: number;
  }> = [];
  const previewDataUrls: string[] = [];

  for (let p = 1; p <= numPages; p++) {
    onProgress?.(p, numPages);
    const page = await doc.getPage(p);
    const baseVp = page.getViewport({ scale: 1 });
    const renderScale = 1.6;
    const renderVp = page.getViewport({ scale: renderScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(renderVp.width));
    canvas.height = Math.max(1, Math.floor(renderVp.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable for PDF export');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport: renderVp, canvas }).promise;

    const st = pageStates[p];
    if (st?.strokes?.length) {
      drawStrokesOnCanvasContext(ctx, canvas.width, canvas.height, st.strokes);
    }

    const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.9);
    if (previewDataUrls.length < 3 || st?.strokes?.length) {
      if (previewDataUrls.length < 6) previewDataUrls.push(jpegDataUrl);
    }

    pageImages.push({
      jpegBytes: dataUrlToUint8Array(jpegDataUrl),
      pixelW: canvas.width,
      pixelH: canvas.height,
      pdfW: Number(baseVp.width.toFixed(2)),
      pdfH: Number(baseVp.height.toFixed(2)),
    });
  }

  // Build valid binary PDF 1.4 object stream
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let byteOffset = 0;
  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    byteOffset += bytes.byteLength;
  };
  const pushText = (str: string) => {
    pushBytes(encoder.encode(str));
  };

  pushText('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  const offsets: number[] = [0]; // 1-indexed object byte offsets
  const catalogObjId = 1;
  const pagesObjId = 2;
  const pageObjIds: number[] = [];
  let nextObjId = 3;

  // Assign IDs upfront: for each page -> imageXObjId, contentObjId, pageObjId
  const pageRecords = pageImages.map((img) => {
    const imageObjId = nextObjId++;
    const contentObjId = nextObjId++;
    const pageObjId = nextObjId++;
    pageObjIds.push(pageObjId);
    return { ...img, imageObjId, contentObjId, pageObjId };
  });

  // Obj 1: Catalog
  offsets[catalogObjId] = byteOffset;
  pushText(`${catalogObjId} 0 obj\n<< /Type /Catalog /Pages ${pagesObjId} 0 R >>\nendobj\n`);

  // Obj 2: Pages
  offsets[pagesObjId] = byteOffset;
  pushText(
    `${pagesObjId} 0 obj\n<< /Type /Pages /Count ${pageObjIds.length} /Kids [ ${pageObjIds
      .map((id) => `${id} 0 R`)
      .join(' ')} ] >>\nendobj\n`
  );

  // Page objects + Image XObjects + Content streams
  for (const rec of pageRecords) {
    offsets[rec.imageObjId] = byteOffset;
    pushText(
      `${rec.imageObjId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${rec.pixelW} /Height ${rec.pixelH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${rec.jpegBytes.byteLength} >>\nstream\n`
    );
    pushBytes(rec.jpegBytes);
    pushText(`\nendstream\nendobj\n`);

    const contentStr = `q\n${rec.pdfW} 0 0 ${rec.pdfH} 0 0 cm\n/Im1 Do\nQ\n`;
    const contentBytes = encoder.encode(contentStr);
    offsets[rec.contentObjId] = byteOffset;
    pushText(`${rec.contentObjId} 0 obj\n<< /Length ${contentBytes.byteLength} >>\nstream\n`);
    pushBytes(contentBytes);
    pushText(`endstream\nendobj\n`);

    offsets[rec.pageObjId] = byteOffset;
    pushText(
      `${rec.pageObjId} 0 obj\n<< /Type /Page /Parent ${pagesObjId} 0 R /MediaBox [0 0 ${rec.pdfW} ${rec.pdfH}] /Resources << /XObject << /Im1 ${rec.imageObjId} 0 R >> >> /Contents ${rec.contentObjId} 0 R >>\nendobj\n`
    );
  }

  const xrefOffset = byteOffset;
  pushText(`xref\n0 ${nextObjId}\n`);
  pushText(`0000000000 65535 f \n`);
  for (let id = 1; id < nextObjId; id++) {
    const offStr = String(offsets[id] || 0).padStart(10, '0');
    pushText(`${offStr} 00000 n \n`);
  }
  pushText(`trailer\n<< /Size ${nextObjId} /Root ${catalogObjId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  const blobParts: BlobPart[] = chunks.map((u8) => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer);
  return {
    blob: new Blob(blobParts, { type: 'application/pdf' }),
    previewDataUrls,
  };
}

export function buildAnnotationJsonExport(payload: {
  assetKey: string;
  fileName: string;
  versionNumber?: number;
  pageStates: Record<number, AnnotatedPageRenderData>;
}): Blob {
  const exportPayload = {
    schema: 'ctk-pdf-annotations-v1',
    exportedAt: new Date().toISOString(),
    assetKey: payload.assetKey,
    fileName: payload.fileName,
    versionNumber: payload.versionNumber ?? 1,
    pages: Object.entries(payload.pageStates)
      .map(([p, st]) => ({
        pageNumber: Number(p),
        bookmarked: Boolean(st.bookmarked),
        personalNote: st.personalNote || '',
        strokes: st.strokes || [],
      }))
      .sort((a, b) => a.pageNumber - b.pageNumber),
  };
  return new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json;charset=utf-8' });
}
