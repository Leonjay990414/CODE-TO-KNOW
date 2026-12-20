import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FileJson,
  FileText,
  Highlighter,
  Layers,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  MousePointer2,
  PenTool,
  Plus,
  Printer,
  Redo2,
  Save,
  ScanSearch,
  Search,
  Sparkles,
  SquareDashedMousePointer,
  StickyNote,
  Trash2,
  Type,
  Undo2,
  Volume2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CuratedResourceAsset,
  pdfIntelligenceApi,
  PdfLinkedQuestionDetail,
  PdfQuestionLinkItem,
  PdfResourceRecord,
  resolveResourceUrl,
  resourceApi,
  ResourceAnnotationStroke,
} from '../../services/api';
import { formatBytes } from '../../data/ctkResourceCatalog';
import {
  deleteGuestAnnotationPage,
  listGuestAnnotations,
  LocalResourceAnnotation,
  saveGuestAnnotation,
  saveRecentPdfProgress,
} from '../../utils/resourceLearningIdb';
import {
  AnnotatedPageRenderData,
  buildAnnotatedPdfBlob,
  buildAnnotationJsonExport,
  drawStrokesOnCanvasContext,
} from '../../utils/pdfExportEngine';
import { AudioWaveformPlayer } from '../motion/AudioWaveformPlayer';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type AnnotationTool =
  | 'view'
  | 'pen'
  | 'highlighter'
  | 'arrow'
  | 'text'
  | 'eraser'
  | 'box-draw';

export type PdfViewMode = 'continuous' | 'single';

export interface PdfSearchHit {
  page: number;
  matchIndexOnPage: number;
  charIndex: number;
  excerpt: string;
}

/**
 * Find ALL occurrences of `query` across all extracted PDF pages (not just first hit per page).
 */
export function findAllPdfTextHits(
  pages: Array<{ page: number; text: string }>,
  query: string
): PdfSearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits: PdfSearchHit[] = [];

  for (const entry of pages) {
    const normalized = entry.text.replace(/\s+/g, ' ');
    const lower = normalized.toLowerCase();
    let searchFrom = 0;
    let matchIdxOnPage = 0;

    while (searchFrom <= lower.length - q.length) {
      const idx = lower.indexOf(q, searchFrom);
      if (idx === -1) break;
      const start = Math.max(0, idx - 22);
      const end = Math.min(normalized.length, idx + q.length + 38);
      hits.push({
        page: entry.page,
        matchIndexOnPage: matchIdxOnPage,
        charIndex: idx,
        excerpt: normalized.slice(start, end),
      });
      matchIdxOnPage += 1;
      searchFrom = idx + Math.max(1, q.length);
    }
  }

  return hits;
}

/**
 * Determine which page numbers should be listed in the viewport based on view mode.
 */
export function getPagesToRender(
  viewMode: PdfViewMode,
  pageNumber: number,
  numPages: number
): number[] {
  if (numPages <= 0) return [];
  if (viewMode === 'single') {
    const clamped = Math.min(numPages, Math.max(1, pageNumber));
    return [clamped];
  }
  return Array.from({ length: numPages }, (_, i) => i + 1);
}

export interface PageStudyState {
  strokes: ResourceAnnotationStroke[];
  personalNote: string;
  bookmarked: boolean;
}

export interface PdfViewerPanelProps {
  asset: CuratedResourceAsset;
  initialPage?: number;
  initialQuestionId?: string;
  returnHref?: string;
  returnLabel?: string;
  onNavigateBack?: () => void;
  isAuthenticated: boolean;
  userRole?: string;
  localBlob?: Blob | null;
  pairedAudio?: {
    src: string;
    title: string;
    fileName: string;
    downloadUrl?: string;
  } | null;
  onJumpToQuestion?: (questionId: string, pageNumber: number) => void;
  onClose?: () => void;
  onRequireLogin?: () => void;
  onStateUpdated?: () => void;
}

const TOOL_COLORS = [
  { label: '重點紅標', value: '#B91C1C' },
  { label: '沉穩石板', value: '#26343D' },
  { label: '金黃螢光', value: '#F59E0B' },
  { label: '學科松綠', value: '#2F6F4E' },
  { label: '海藍註記', value: '#1D4ED8' },
];

const STROKE_SIZES = [
  { label: '細', value: 2 },
  { label: '中', value: 4 },
  { label: '粗', value: 7 },
];

const EMPTY_PAGE_STATE: PageStudyState = {
  strokes: [],
  personalNote: '',
  bookmarked: false,
};

const TEXT_LAYER_CSS = `
.ctk-pdf-text-layer {
  position: absolute;
  inset: 0;
  overflow: hidden;
  line-height: 1;
  text-size-adjust: none;
  forced-color-adjust: none;
  transform-origin: 0 0;
  z-index: 2;
}
.ctk-pdf-text-layer span,
.ctk-pdf-text-layer br {
  color: transparent;
  position: absolute;
  white-space: pre;
  cursor: text;
  transform-origin: 0% 0%;
}
.ctk-pdf-text-layer ::selection {
  background: rgba(189, 167, 126, 0.35);
  color: transparent;
}
`;

interface PdfPageCanvasProps {
  doc: pdfjsLib.PDFDocumentProxy;
  pageNum: number;
  effectiveScale: number;
  activeTool: AnnotationTool;
  activeColor: string;
  activeStrokeWidth: number;
  showAnnotations: boolean;
  pageState: PageStudyState;
  pageLinks: PdfQuestionLinkItem[];
  activeLinkId: string | null;
  hoveredLinkId: string | null;
  onHoverLink: (id: string | null) => void;
  onSelectLink: (link: PdfQuestionLinkItem) => void;
  onCreateBoxDraft?: (pageNum: number, box: { x: number; y: number; w: number; h: number }) => void;
  onActivatePage: (p: number) => void;
  onUpdatePageState: (p: number, updater: (prev: PageStudyState) => PageStudyState, recordUndo?: boolean) => void;
  onDimensionsMeasured: (p: number, cssW: number, cssH: number) => void;
  onPageTextExtracted: (p: number, excerpt: string, hasTextLayer: boolean) => void;
  searchQuery?: string;
  pageSearchHitCount?: number;
  isActiveSearchHitPage?: boolean;
}

const PdfPageCanvas: React.FC<PdfPageCanvasProps> = ({
  doc,
  pageNum,
  effectiveScale,
  activeTool,
  activeColor,
  activeStrokeWidth,
  showAnnotations,
  pageState,
  pageLinks,
  activeLinkId,
  hoveredLinkId,
  onHoverLink,
  onSelectLink,
  onCreateBoxDraft,
  onActivatePage,
  onUpdatePageState,
  onDimensionsMeasured,
  onPageTextExtracted,
  searchQuery,
  pageSearchHitCount = 0,
  isActiveSearchHitPage = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const activeStrokeRef = useRef<ResourceAnnotationStroke | null>(null);
  const boxStartRef = useRef<{ x: number; y: number } | null>(null);
  const [boxDraft, setBoxDraft] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [pendingTextCoord, setPendingTextCoord] = useState<{ x: number; y: number } | null>(null);
  const [pendingTextValue, setPendingTextValue] = useState('');
  const [draftTick, setDraftTick] = useState(0);
  const [cssSize, setCssSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [rendering, setRendering] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;
    let textLayerInstance: pdfjsLib.TextLayer | null = null;
    setRendering(true);

    async function draw() {
      try {
        const page = await doc.getPage(pageNum);
        if (cancelled) return;

        const viewport = page.getViewport({ scale: effectiveScale });
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const cssW = Math.floor(viewport.width);
        const cssH = Math.floor(viewport.height);

        canvas!.width = Math.floor(viewport.width * dpr);
        canvas!.height = Math.floor(viewport.height * dpr);
        canvas!.style.width = `${cssW}px`;
        canvas!.style.height = `${cssH}px`;

        const ctx = canvas!.getContext('2d');
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        renderTask = page.render({ canvasContext: ctx, viewport, canvas: canvas! });
        await renderTask.promise;
        if (cancelled) return;

        setCssSize({ width: cssW, height: cssH });
        setRendering(false);
        onDimensionsMeasured(pageNum, cssW, cssH);

        const tc = await page.getTextContent();
        if (cancelled) return;

        const textContainer = textLayerRef.current;
        if (textContainer) {
          textContainer.innerHTML = '';
          textContainer.style.setProperty('--scale-factor', String(viewport.scale));
          textContainer.style.width = `${cssW}px`;
          textContainer.style.height = `${cssH}px`;
          try {
            textLayerInstance = new pdfjsLib.TextLayer({
              textContentSource: tc,
              container: textContainer,
              viewport,
            });
            await textLayerInstance.render();
          } catch {
            // TextLayer optional enhancement fallback
          }
        }

        const joined = tc.items
          .map((it) => ('str' in it ? it.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();

        onPageTextExtracted(
          pageNum,
          joined ? joined.slice(0, 180) : '（此頁為影像掃描排版或純圖片頁，無內嵌文字層）',
          joined.length > 0
        );
      } catch (err) {
        if (!cancelled && err instanceof Error && !err.message.includes('Rendering cancelled')) {
          setRendering(false);
        }
      }
    }

    void draw();

    return () => {
      cancelled = true;
      if (textLayerInstance) {
        try {
          textLayerInstance.cancel();
        } catch {
          // ignore
        }
      }
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore cancellation
        }
      }
    };
  }, [doc, pageNum, effectiveScale, onDimensionsMeasured, onPageTextExtracted]);

  // Draw annotation strokes on overlay canvas
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay || cssSize.width === 0 || cssSize.height === 0) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    overlay.width = Math.floor(cssSize.width * dpr);
    overlay.height = Math.floor(cssSize.height * dpr);
    overlay.style.width = `${cssSize.width}px`;
    overlay.style.height = `${cssSize.height}px`;

    const ctx = overlay.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssSize.width, cssSize.height);

    if (!showAnnotations) return;

    const strokesToRender = [...pageState.strokes];
    if (activeStrokeRef.current) {
      strokesToRender.push(activeStrokeRef.current);
    }
    drawStrokesOnCanvasContext(ctx, cssSize.width, cssSize.height, strokesToRender);
  }, [cssSize, pageState.strokes, showAnnotations, draftTick]);

  // Highlight matching text spans in the rendered text layer when searchQuery is active
  useEffect(() => {
    const container = textLayerRef.current;
    if (!container) return;
    const q = (searchQuery || '').trim().toLowerCase();
    const spans = container.querySelectorAll('span');
    spans.forEach((sp) => {
      const text = (sp.textContent || '').toLowerCase();
      if (q && text.includes(q)) {
        sp.style.backgroundColor = isActiveSearchHitPage
          ? 'rgba(245, 158, 11, 0.42)'
          : 'rgba(189, 167, 126, 0.30)';
        sp.style.borderRadius = '2px';
      } else {
        sp.style.backgroundColor = '';
        sp.style.borderRadius = '';
      }
    });
  }, [searchQuery, isActiveSearchHitPage, cssSize]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    onActivatePage(pageNum);
    if (activeTool === 'view') return;
    const pt = getNormalizedPoint(e);

    if (activeTool === 'box-draw') {
      isDrawingRef.current = true;
      boxStartRef.current = pt;
      setBoxDraft({ x: pt.x, y: pt.y, w: 0, h: 0 });
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (activeTool === 'eraser') {
      const threshold = 0.045;
      onUpdatePageState(
        pageNum,
        (prev) => ({
          ...prev,
          strokes: prev.strokes.filter((s) => {
            if (s.tool === 'text' && s.x !== undefined && s.y !== undefined) {
              return Math.hypot(s.x - pt.x, s.y - pt.y) > threshold;
            }
            if (!s.points) return true;
            return !s.points.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) <= threshold);
          }),
        }),
        true
      );
      return;
    }

    if (activeTool === 'text') {
      setPendingTextCoord(pt);
      setPendingTextValue('');
      return;
    }

    isDrawingRef.current = true;
    activeStrokeRef.current = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tool: activeTool,
      color: activeColor,
      size: activeTool === 'highlighter' ? Math.max(4, activeStrokeWidth + 2) : activeStrokeWidth,
      points: [pt],
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraftTick((t) => t + 1);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const pt = getNormalizedPoint(e);

    if (activeTool === 'box-draw' && boxStartRef.current) {
      const start = boxStartRef.current;
      const x = Math.min(start.x, pt.x);
      const y = Math.min(start.y, pt.y);
      const w = Math.abs(pt.x - start.x);
      const h = Math.abs(pt.y - start.y);
      setBoxDraft({ x, y, w, h });
      return;
    }

    const active = activeStrokeRef.current;
    if (!active) return;

    if (active.tool === 'arrow') {
      activeStrokeRef.current = {
        ...active,
        points: [active.points?.[0] || pt, pt],
      };
    } else {
      const pts = active.points || [];
      const last = pts[pts.length - 1];
      if (last && Math.hypot(last.x - pt.x, last.y - pt.y) < 0.002) return;
      activeStrokeRef.current = {
        ...active,
        points: [...pts, pt],
      };
    }
    setDraftTick((t) => t + 1);
  };

  const finalizePointer = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;

    if (activeTool === 'box-draw') {
      boxStartRef.current = null;
      if (boxDraft && boxDraft.w > 0.02 && boxDraft.h > 0.015) {
        onCreateBoxDraft?.(pageNum, boxDraft);
      }
      setBoxDraft(null);
      return;
    }

    const completed = activeStrokeRef.current;
    activeStrokeRef.current = null;
    if (completed && (completed.points?.length || 0) >= 1) {
      onUpdatePageState(
        pageNum,
        (prev) => ({
          ...prev,
          strokes: [...prev.strokes, completed],
        }),
        true
      );
    }
    setDraftTick((t) => t + 1);
  };

  const commitInlineText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingTextCoord) return;
    const clean = pendingTextValue.trim();
    if (clean) {
      const stroke: ResourceAnnotationStroke = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tool: 'text',
        color: activeColor,
        size: 13,
        x: pendingTextCoord.x,
        y: pendingTextCoord.y,
        text: clean,
      };
      onUpdatePageState(
        pageNum,
        (prev) => ({
          ...prev,
          strokes: [...prev.strokes, stroke],
        }),
        true
      );
    }
    setPendingTextCoord(null);
    setPendingTextValue('');
  };

  const isDrawingMode = activeTool !== 'view';

  return (
    <div
      style={{
        position: 'relative',
        display: 'inline-block',
        boxShadow: '0 4px 16px rgba(15, 23, 42, 0.14)',
        borderRadius: '4px',
        backgroundColor: '#FFFFFF',
      }}
    >
      <canvas ref={canvasRef} style={{ display: 'block', borderRadius: '4px' }} />

      {/* Selectable PDF.js TextLayer (active during browse mode) */}
      <div
        ref={textLayerRef}
        className="ctk-pdf-text-layer"
        style={{ pointerEvents: isDrawingMode ? 'none' : 'auto' }}
      />

      {/* Drawing & Annotation Canvas Layer */}
      <canvas
        ref={overlayRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finalizePointer}
        onPointerCancel={finalizePointer}
        style={{
          position: 'absolute',
          inset: 0,
          touchAction: isDrawingMode ? 'none' : 'auto',
          pointerEvents: isDrawingMode ? 'auto' : 'none',
          cursor:
            activeTool === 'box-draw'
              ? 'crosshair'
              : isDrawingMode
                ? 'crosshair'
                : 'default',
          zIndex: 3,
        }}
      />

      {/* Interactive Question Link Bounding Boxes (Click & Hover Detection) */}
      {cssSize.width > 0 && cssSize.height > 0 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 4,
          }}
        >
          {pageSearchHitCount > 0 && (
            <div
              data-testid={`pdf-search-overlay-page-${pageNum}`}
              style={{
                position: 'absolute',
                inset: 0,
                border: isActiveSearchHitPage ? '2px solid #D97706' : '1px dashed rgba(217, 119, 6, 0.55)',
                backgroundColor: isActiveSearchHitPage ? 'rgba(245, 158, 11, 0.06)' : 'rgba(245, 158, 11, 0.03)',
                pointerEvents: 'none',
              }}
            >
              <span
                style={{
                  position: 'absolute',
                  top: '8px',
                  right: '8px',
                  padding: '2px 8px',
                  borderRadius: '999px',
                  fontSize: '11px',
                  fontWeight: 700,
                  backgroundColor: isActiveSearchHitPage ? '#B45309' : '#FEF3C7',
                  color: isActiveSearchHitPage ? '#FFFFFF' : '#92400E',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
                }}
              >
                符合搜尋 {pageSearchHitCount} 處
              </span>
            </div>
          )}
          {pageLinks
            .filter((lnk) => lnk.verificationStatus !== 'REJECTED')
            .map((lnk) => {
              const isSelected = activeLinkId === lnk.id;
              const isHovered = hoveredLinkId === lnk.id;
              const isConfirmed = lnk.verificationStatus === 'VERIFIED';
              return (
                <button
                  key={lnk.id}
                  type="button"
                  data-testid={`pdf-question-box-${lnk.id}`}
                  aria-label={`第 ${lnk.officialNumber || ''} 題｜點擊查看題目解析`}
                  onMouseEnter={() => onHoverLink(lnk.id)}
                  onMouseLeave={() => onHoverLink(null)}
                  onFocus={() => onHoverLink(lnk.id)}
                  onBlur={() => onHoverLink(null)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onActivatePage(pageNum);
                    onSelectLink(lnk);
                  }}
                  style={{
                    position: 'absolute',
                    left: `${lnk.x * 100}%`,
                    top: `${lnk.y * 100}%`,
                    width: `${Math.max(4, lnk.width * 100)}%`,
                    height: `${Math.max(2.5, lnk.height * 100)}%`,
                    pointerEvents: isDrawingMode ? 'none' : 'auto',
                    backgroundColor: isSelected
                      ? 'rgba(189, 167, 126, 0.28)'
                      : isHovered
                        ? 'rgba(59, 130, 246, 0.16)'
                        : 'rgba(189, 167, 126, 0.08)',
                    border: isSelected
                      ? '2px solid #B45309'
                      : isHovered
                        ? '2px solid #2563EB'
                        : isConfirmed
                          ? '1px dashed rgba(47, 111, 78, 0.5)'
                          : '1px dashed rgba(217, 119, 6, 0.7)',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    padding: 0,
                    transition: 'background-color 0.15s ease, border-color 0.15s ease',
                  }}
                >
                  {(isHovered || isSelected) && (
                    <span
                      style={{
                        position: 'absolute',
                        top: '-22px',
                        left: 0,
                        whiteSpace: 'nowrap',
                        padding: '2px 7px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontWeight: 700,
                        backgroundColor: isSelected ? '#B45309' : '#1E293B',
                        color: '#FFFFFF',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                        pointerEvents: 'none',
                      }}
                    >
                      第 {lnk.officialNumber || lnk.question?.officialNumber || '?'} 題｜
                      {isConfirmed ? '相關題目已找到' : '待教師複核對照'}
                    </span>
                  )}
                </button>
              );
            })}

          {/* Live Teacher Box Draw Preview */}
          {boxDraft && (
            <div
              style={{
                position: 'absolute',
                left: `${boxDraft.x * 100}%`,
                top: `${boxDraft.y * 100}%`,
                width: `${boxDraft.w * 100}%`,
                height: `${boxDraft.h * 100}%`,
                border: '2px solid #2563EB',
                backgroundColor: 'rgba(37, 99, 235, 0.15)',
                borderRadius: '4px',
              }}
            />
          )}
        </div>
      )}

      {/* Inline Text Note Input Overlay */}
      {pendingTextCoord && (
        <form
          onSubmit={commitInlineText}
          style={{
            position: 'absolute',
            left: `${Math.min(72, Math.max(4, pendingTextCoord.x * 100))}%`,
            top: `${Math.min(82, Math.max(4, pendingTextCoord.y * 100))}%`,
            zIndex: 8,
            backgroundColor: '#FFFFFF',
            border: '2px solid #26343D',
            borderRadius: '8px',
            padding: '8px',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.24)',
            display: 'flex',
            gap: '6px',
            alignItems: 'center',
          }}
        >
          <input
            type="text"
            autoFocus
            value={pendingTextValue}
            onChange={(e) => setPendingTextValue(e.target.value)}
            placeholder="輸入文字註記..."
            style={{
              fontSize: '12px',
              padding: '4px 8px',
              borderRadius: '4px',
              border: '1px solid #CBD5E1',
              width: '150px',
            }}
          />
          <button type="submit" className="btn btn-primary btn-sm">
            確定
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setPendingTextCoord(null);
              setPendingTextValue('');
            }}
          >
            取消
          </button>
        </form>
      )}

      {rendering && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(255,255,255,0.68)',
            fontSize: '12px',
            color: '#475569',
            zIndex: 10,
          }}
        >
          <Loader2 size={16} className="animate-spin" style={{ marginRight: '6px' }} />
          渲染第 {pageNum} 頁...
        </div>
      )}
    </div>
  );
};

export const PdfViewerPanel: React.FC<PdfViewerPanelProps> = ({
  asset,
  initialPage = 1,
  initialQuestionId,
  returnHref,
  returnLabel,
  onNavigateBack,
  isAuthenticated,
  userRole,
  localBlob,
  pairedAudio,
  onJumpToQuestion,
  onClose,
  onRequireLogin,
  onStateUpdated,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const pageSlotRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const suppressScrollObserverRef = useRef<number>(0);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef<number>(1.15);

  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState<boolean>(false);
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(Math.max(1, initialPage));
  const [jumpValue, setJumpValue] = useState<string>(String(Math.max(1, initialPage)));
  const [viewMode, setViewMode] = useState<PdfViewMode>('continuous');
  const [scale, setScale] = useState<number>(1.15);
  const [fitMode, setFitMode] = useState<'width' | 'page' | 'manual'>('width');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [containerWidth, setContainerWidth] = useState<number>(1024);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 760,
    height: 640,
  });
  const [basePageSize, setBasePageSize] = useState<{ width: number; height: number }>({
    width: 595,
    height: 842,
  });
  const [measuredPageSizes, setMeasuredPageSizes] = useState<Record<number, { width: number; height: number }>>({});

  // Search & Text Extraction State
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [searching, setSearching] = useState<boolean>(false);
  const [searchHits, setSearchHits] = useState<PdfSearchHit[]>([]);
  const [currentHitIdx, setCurrentHitIdx] = useState<number>(0);
  const [pageTextHints, setPageTextHints] = useState<Record<number, string>>({});
  const [pageHasTextMap, setPageHasTextMap] = useState<Record<number, boolean>>({});

  // Annotation & History State
  const [activeTool, setActiveTool] = useState<AnnotationTool>('view');
  const [activeColor, setActiveColor] = useState<string>('#B91C1C');
  const [activeStrokeWidth, setActiveStrokeWidth] = useState<number>(3);
  const [showAnnotations, setShowAnnotations] = useState<boolean>(true);
  const [toolbarCollapsed, setToolbarCollapsed] = useState<boolean>(false);
  const [showNoteDrawer, setShowNoteDrawer] = useState<boolean>(false);
  const [pageStates, setPageStates] = useState<Record<number, PageStudyState>>({});
  const [undoStacks, setUndoStacks] = useState<Record<number, PageStudyState[]>>({});
  const [redoStacks, setRedoStacks] = useState<Record<number, PageStudyState[]>>({});
  const [hasUnsavedEdits, setHasUnsavedEdits] = useState<boolean>(false);
  const [savingToAccount, setSavingToAccount] = useState<boolean>(false);
  const [syncBadge, setSyncBadge] = useState<string>('準備就緒');
  const [restoredReadingPage, setRestoredReadingPage] = useState<number | null>(null);
  const [reloadTick, setReloadTick] = useState<number>(0);

  // Guest -> Authenticated merge prompt
  const prevAuthRef = useRef<boolean>(isAuthenticated);
  const [pendingGuestMergeRows, setPendingGuestMergeRows] = useState<LocalResourceAnnotation[] | null>(null);

  // Unsaved-edits guard dialog (internal close / back)
  const [unsavedPromptAction, setUnsavedPromptAction] = useState<'close' | 'back' | null>(null);

  // Clear-all confirm dialog
  const [confirmClearAllOpen, setConfirmClearAllOpen] = useState<boolean>(false);

  // Export & Download Preview Modal
  const [downloadMenuOpen, setDownloadMenuOpen] = useState<boolean>(false);
  const [exportPreviewState, setExportPreviewState] = useState<{
    loading: boolean;
    progressText: string;
    blob: Blob | null;
    previewUrls: string[];
    error: string | null;
  } | null>(null);

  // Paired Audio (explicit prop or auto-discovered from curated catalog)
  const [autoPairedAudio, setAutoPairedAudio] = useState<PdfViewerPanelProps['pairedAudio']>(null);
  const [showAudioBar, setShowAudioBar] = useState<boolean>(false);

  // Bidirectional Question Links & Sidebar
  const [pdfResourceInfo, setPdfResourceInfo] = useState<PdfResourceRecord | null>(null);
  const [questionLinks, setQuestionLinks] = useState<PdfQuestionLinkItem[]>([]);
  const [linksLoading, setLinksLoading] = useState<boolean>(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [showAnswerAndAnalysis, setShowAnswerAndAnalysis] = useState<boolean>(false);
  const [activeLinkId, setActiveLinkId] = useState<string | null>(null);
  const [hoveredLinkId, setHoveredLinkId] = useState<string | null>(null);

  // Teacher / Admin inline Box-Draw creation state
  const canEditLinks = userRole === 'ADMIN' || userRole === 'TEACHER';
  const [draftBoxPending, setDraftBoxPending] = useState<{
    pageNumber: number;
    x: number;
    y: number;
    w: number;
    h: number;
  } | null>(null);
  const [qSearchInput, setQSearchInput] = useState('');
  const [qSearchResults, setQSearchResults] = useState<PdfLinkedQuestionDetail[]>([]);
  const [savingLink, setSavingLink] = useState(false);

  const streamUrl = resolveResourceUrl(asset.contentUrl);
  const downloadUrl = resolveResourceUrl(asset.downloadUrl);
  const effectiveAudio = pairedAudio || autoPairedAudio;

  const currentPageState: PageStudyState = useMemo(
    () => pageStates[pageNumber] || EMPTY_PAGE_STATE,
    [pageStates, pageNumber]
  );

  const bookmarkedPages = useMemo(
    () =>
      Object.entries(pageStates)
        .filter(([, st]) => st.bookmarked)
        .map(([p]) => Number(p))
        .sort((a, b) => a - b),
    [pageStates]
  );

  const annotatedPagesCount = useMemo(
    () =>
      Object.values(pageStates).filter(
        (st) => st.strokes.length > 0 || st.personalNote.trim().length > 0 || st.bookmarked
      ).length,
    [pageStates]
  );

  // Responsive check based on outer panel container width so sidebar open/close never oscillates layout
  const isMobileLayout = containerWidth < 760;

  // Track outer container width + scroll viewport size for Fit Width / Fit Page
  useEffect(() => {
    const outer = containerRef.current;
    const el = scrollViewportRef.current;
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === outer && entry.contentRect.width > 0) {
          setContainerWidth(Math.floor(entry.contentRect.width));
        }
        if (entry.target === el && entry.contentRect.width > 0) {
          setViewportSize({
            width: Math.max(280, Math.floor(entry.contentRect.width - 36)),
            height: Math.max(360, Math.floor(entry.contentRect.height - 36)),
          });
        }
      }
    });
    if (outer) ro.observe(outer);
    if (el) ro.observe(el);
    return () => ro.disconnect();
  }, [sidebarOpen]);

  // Listen to browser fullscreen changes
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Warn browser tab close if unsaved edits exist
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!hasUnsavedEdits) return;
      e.preventDefault();
      e.returnValue = 'PDF 尚有未儲存的編輯，確定要離開嗎？';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasUnsavedEdits]);

  const effectiveScale = useMemo(() => {
    if (fitMode === 'width') {
      const target = viewportSize.width / Math.max(1, basePageSize.width);
      return Number(Math.max(0.5, Math.min(2.2, target)).toFixed(2));
    }
    if (fitMode === 'page') {
      const byW = viewportSize.width / Math.max(1, basePageSize.width);
      const byH = viewportSize.height / Math.max(1, basePageSize.height);
      return Number(Math.max(0.45, Math.min(2.0, Math.min(byW, byH))).toFixed(2));
    }
    return scale;
  }, [fitMode, viewportSize, basePageSize, scale]);

  // Escape key closes open modals, menus, and drawers cleanly
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (unsavedPromptAction) {
        e.preventDefault();
        setUnsavedPromptAction(null);
        return;
      }
      if (confirmClearAllOpen) {
        e.preventDefault();
        setConfirmClearAllOpen(false);
        return;
      }
      if (exportPreviewState) {
        e.preventDefault();
        setExportPreviewState(null);
        return;
      }
      if (draftBoxPending) {
        e.preventDefault();
        setDraftBoxPending(null);
        return;
      }
      if (downloadMenuOpen) {
        e.preventDefault();
        setDownloadMenuOpen(false);
        return;
      }
      if (showNoteDrawer) {
        e.preventDefault();
        setShowNoteDrawer(false);
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [unsavedPromptAction, confirmClearAllOpen, exportPreviewState, draftBoxPending, downloadMenuOpen, showNoteDrawer]);

  // Ctrl/Cmd + Wheel zoom inside PDF viewport
  useEffect(() => {
    const vp = scrollViewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      setFitMode('manual');
      setScale((prev) => {
        const base = fitMode === 'manual' ? prev : effectiveScale;
        return Math.min(2.2, Math.max(0.5, Number((base + delta).toFixed(2))));
      });
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [fitMode, effectiveScale]);

  // Auto-discover paired audio from catalog if not explicitly provided
  useEffect(() => {
    if (pairedAudio || !asset.subjectCode) {
      setAutoPairedAudio(null);
      return;
    }
    let active = true;
    void (async () => {
      try {
        const catRes = await resourceApi.getCatalog();
        if (!active || !catRes.success || !catRes.data) return;
        const pairing = catRes.data.audioPairings.find(
          (p) =>
            p.pdfFile === asset.fileName ||
            p.subjectCode === asset.subjectCode
        );
        if (!pairing?.publishedAudioRel) return;
        const aud = catRes.data.audioTracks.find(
          (t) =>
            (pairing.publishedAudioRel && pairing.publishedAudioRel.includes(t.fileName)) ||
            t.subjectCode === asset.subjectCode
        );
        if (aud) {
          setAutoPairedAudio({
            src: resolveResourceUrl(aud.contentUrl),
            title: aud.title,
            fileName: aud.fileName,
            downloadUrl: resolveResourceUrl(aud.downloadUrl),
          });
        }
      } catch {
        // Optional audio pairing lookup
      }
    })();
    return () => {
      active = false;
    };
  }, [asset.subjectCode, asset.fileName, pairedAudio]);

  // Load PDF Question Links from /api/pdf-resources/:id/questions
  const loadQuestionLinks = useCallback(async () => {
    if (localBlob) {
      setPdfResourceInfo(null);
      setQuestionLinks([]);
      return;
    }
    setLinksLoading(true);
    try {
      const res = await pdfIntelligenceApi.getPdfQuestions(asset.assetKey);
      if (res.success && res.data) {
        setPdfResourceInfo(res.data.resource);
        setQuestionLinks(res.data.links);
        if (initialQuestionId) {
          const target = res.data.links.find(
            (l) => l.questionId === initialQuestionId || l.questionKey === initialQuestionId
          );
          if (target) {
            setActiveLinkId(target.id);
            setShowAnswerAndAnalysis(true);
            setSidebarOpen(true);
          }
        }
      }
    } catch {
      setPdfResourceInfo(null);
      setQuestionLinks([]);
    } finally {
      setLinksLoading(false);
    }
  }, [asset.assetKey, initialQuestionId, localBlob]);

  useEffect(() => {
    void loadQuestionLinks();
  }, [loadQuestionLinks]);

  // Hydrate annotations from cloud + IndexedDB, detect Guest -> Authenticated transition
  useEffect(() => {
    let active = true;
    const justLoggedIn = !prevAuthRef.current && isAuthenticated;
    prevAuthRef.current = isAuthenticated;

    async function hydrateStudyState() {
      try {
        const nextMap: Record<number, PageStudyState> = {};
        let maxReadingPage = 1;
        const localRows: LocalResourceAnnotation[] = (await listGuestAnnotations()).filter(
          (r) => r.assetKey === asset.assetKey
        );

        if (isAuthenticated) {
          const res = await resourceApi.getState();
          if (!active) return;
          const items = (res.success && res.data ? res.data.annotations : []).filter(
            (rec) => rec.assetKey === asset.assetKey
          );
          for (const rec of items) {
            nextMap[rec.pageNumber] = {
              strokes: Array.isArray(rec.annotationsJson) ? rec.annotationsJson : [],
              personalNote: rec.personalNote || '',
              bookmarked: Boolean(rec.bookmarked),
            };
            if (rec.readingPage > maxReadingPage) maxReadingPage = rec.readingPage;
          }

          if (justLoggedIn && localRows.length > 0) {
            setPendingGuestMergeRows(localRows);
          }
          setSyncBadge('已同步雲端帳號紀錄');
        } else {
          for (const rec of localRows) {
            nextMap[rec.pageNumber] = {
              strokes: Array.isArray(rec.annotationsJson) ? rec.annotationsJson : [],
              personalNote: rec.personalNote || '',
              bookmarked: Boolean(rec.bookmarked),
            };
            if (rec.readingPage > maxReadingPage) maxReadingPage = rec.readingPage;
          }
          setSyncBadge('訪客本機 IndexedDB 暫存模式');
        }

        setPageStates(nextMap);
        setUndoStacks({});
        setRedoStacks({});
        setHasUnsavedEdits(false);
        if (initialPage <= 1 && maxReadingPage > 1) {
          setRestoredReadingPage(maxReadingPage);
        }
      } catch {
        if (active) {
          setSyncBadge(isAuthenticated ? '雲端紀錄暫時無法取得' : '本機暫存已啟用');
        }
      }
    }

    void hydrateStudyState();
    return () => {
      active = false;
    };
  }, [asset.assetKey, isAuthenticated, initialPage]);

  // Immediate IndexedDB draft cache on every state mutation + explicit cloud save flag
  const persistLocalDraft = useCallback(
    async (targetPage: number, nextState: PageStudyState) => {
      const empty =
        nextState.strokes.length === 0 &&
        nextState.personalNote.trim() === '' &&
        !nextState.bookmarked;
      try {
        if (empty) {
          await deleteGuestAnnotationPage(asset.assetKey, targetPage);
        } else {
          await saveGuestAnnotation({
            assetKey: asset.assetKey,
            pageNumber: targetPage,
            annotationsJson: nextState.strokes,
            personalNote: nextState.personalNote || null,
            readingPage: targetPage,
            bookmarked: nextState.bookmarked,
          });
        }
      } catch {
        // Non-fatal local draft failure
      }
    },
    [asset.assetKey]
  );

  // Explicit Save to Account (and/or IndexedDB)
  const handleSaveAllEdits = useCallback(async (): Promise<boolean> => {
    setSavingToAccount(true);
    setSyncBadge(isAuthenticated ? '正在儲存至您的雲端帳號...' : '正在寫入本機 IndexedDB...');
    try {
      const entries = Object.entries(pageStates);
      for (const [pStr, st] of entries) {
        const p = Number(pStr);
        const isEmpty =
          st.strokes.length === 0 && st.personalNote.trim() === '' && !st.bookmarked;

        await persistLocalDraft(p, st);

        if (isAuthenticated) {
          if (isEmpty) {
            await resourceApi.clearAnnotation(asset.assetKey, p);
          } else {
            await resourceApi.saveAnnotation({
              assetKey: asset.assetKey,
              pageNumber: p,
              annotationsJson: st.strokes,
              personalNote: st.personalNote || null,
              readingPage: p,
              bookmarked: st.bookmarked,
            });
          }
        }
      }

      const normalizedFitMode: 'FIT_WIDTH' | 'FIT_PAGE' | 'CUSTOM' =
        fitMode === 'page' ? 'FIT_PAGE' : fitMode === 'width' ? 'FIT_WIDTH' : 'CUSTOM';

      if (isAuthenticated && numPages > 0) {
        await pdfIntelligenceApi.upsertProgress({
          assetKey: asset.assetKey,
          lastPage: pageNumber,
          totalPages: numPages,
          zoomScale: effectiveScale,
          fitMode: normalizedFitMode,
        });
      }

      await saveRecentPdfProgress({
        assetKey: asset.assetKey,
        title: asset.title,
        fileName: asset.fileName,
        lastPage: pageNumber,
        totalPages: numPages,
        zoomScale: effectiveScale,
        fitMode: normalizedFitMode,
      });

      setHasUnsavedEdits(false);
      setSyncBadge(isAuthenticated ? '已儲存至雲端帳號 ✓' : '已安全暫存於本機 IndexedDB ✓');
      onStateUpdated?.();
      return true;
    } catch {
      setSyncBadge(isAuthenticated ? '雲端儲存失敗，草稿仍保留於本機' : '本機儲存失敗');
      return false;
    } finally {
      setSavingToAccount(false);
    }
  }, [asset.assetKey, asset.title, isAuthenticated, numPages, onStateUpdated, pageNumber, pageStates, persistLocalDraft]);

  // Handle Guest -> Login merge confirmation
  const handleConfirmGuestMerge = async (merge: boolean) => {
    const rows = pendingGuestMergeRows;
    setPendingGuestMergeRows(null);
    if (!merge || !rows || rows.length === 0) return;

    setSavingToAccount(true);
    try {
      const mergedMap: Record<number, PageStudyState> = { ...pageStates };
      for (const rec of rows) {
        const existing = mergedMap[rec.pageNumber] || EMPTY_PAGE_STATE;
        const incomingStrokes = Array.isArray(rec.annotationsJson) ? rec.annotationsJson : [];
        const existingIds = new Set(existing.strokes.map((s) => s.id));
        const combinedStrokes = [
          ...existing.strokes,
          ...incomingStrokes.filter((s) => !existingIds.has(s.id)),
        ];
        const combinedNote = [existing.personalNote, rec.personalNote]
          .filter((v): v is string => Boolean(v && v.trim()))
          .join('\n');
        const nextSt: PageStudyState = {
          strokes: combinedStrokes,
          personalNote: combinedNote,
          bookmarked: existing.bookmarked || Boolean(rec.bookmarked),
        };
        mergedMap[rec.pageNumber] = nextSt;

        await resourceApi.saveAnnotation({
          assetKey: asset.assetKey,
          pageNumber: rec.pageNumber,
          annotationsJson: nextSt.strokes,
          personalNote: nextSt.personalNote || null,
          readingPage: rec.readingPage || rec.pageNumber,
          bookmarked: nextSt.bookmarked,
        });
        await deleteGuestAnnotationPage(asset.assetKey, rec.pageNumber);
      }
      setPageStates(mergedMap);
      setHasUnsavedEdits(false);
      setSyncBadge('已將訪客本機批註合併至您的帳號 ✓');
      onStateUpdated?.();
    } catch {
      setSyncBadge('合併訪客批註時發生異常，請重試');
    } finally {
      setSavingToAccount(false);
    }
  };

  // Update Page State helper with Undo/Redo support
  const updatePageState = useCallback(
    (targetPage: number, updater: (prev: PageStudyState) => PageStudyState, recordUndo = true) => {
      setPageStates((prevAll) => {
        const current = prevAll[targetPage] || EMPTY_PAGE_STATE;
        const updated = updater(current);
        if (recordUndo) {
          setUndoStacks((u) => ({
            ...u,
            [targetPage]: [...(u[targetPage] || []).slice(-29), current],
          }));
          setRedoStacks((r) => ({
            ...r,
            [targetPage]: [],
          }));
        }
        void persistLocalDraft(targetPage, updated);
        setHasUnsavedEdits(true);
        setSyncBadge(isAuthenticated ? '有未同步變更（草稿已暫存本機）' : '已暫存本機 IndexedDB（尚未點擊完成儲存）');
        return {
          ...prevAll,
          [targetPage]: updated,
        };
      });
    },
    [isAuthenticated, persistLocalDraft]
  );

  const handleUndo = useCallback(() => {
    const stack = undoStacks[pageNumber] || [];
    if (stack.length === 0) return;
    const prevSnapshot = stack[stack.length - 1];
    const current = pageStates[pageNumber] || EMPTY_PAGE_STATE;

    setUndoStacks((u) => ({ ...u, [pageNumber]: stack.slice(0, -1) }));
    setRedoStacks((r) => ({ ...r, [pageNumber]: [...(r[pageNumber] || []), current] }));
    setPageStates((all) => ({ ...all, [pageNumber]: prevSnapshot }));
    void persistLocalDraft(pageNumber, prevSnapshot);
    setHasUnsavedEdits(true);
  }, [pageNumber, pageStates, persistLocalDraft, undoStacks]);

  const handleRedo = useCallback(() => {
    const stack = redoStacks[pageNumber] || [];
    if (stack.length === 0) return;
    const nextSnapshot = stack[stack.length - 1];
    const current = pageStates[pageNumber] || EMPTY_PAGE_STATE;

    setRedoStacks((r) => ({ ...r, [pageNumber]: stack.slice(0, -1) }));
    setUndoStacks((u) => ({ ...u, [pageNumber]: [...(u[pageNumber] || []), current] }));
    setPageStates((all) => ({ ...all, [pageNumber]: nextSnapshot }));
    void persistLocalDraft(pageNumber, nextSnapshot);
    setHasUnsavedEdits(true);
  }, [pageNumber, pageStates, persistLocalDraft, redoStacks]);

  const handleClearCurrentPage = () => {
    updatePageState(pageNumber, () => ({ ...EMPTY_PAGE_STATE }), true);
  };

  const handleClearAllPages = () => {
    setConfirmClearAllOpen(false);
    setPageStates({});
    setUndoStacks({});
    setRedoStacks({});
    setHasUnsavedEdits(true);
    setSyncBadge('已清除全部批註（尚未儲存同步）');
  };

  // Load PDF binary stream (Public or Authenticated; 401/403 triggers Login prompt ONLY when private)
  useEffect(() => {
    let cancelled = false;
    let activeDoc: pdfjsLib.PDFDocumentProxy | null = null;

    async function loadPdf() {
      setLoading(true);
      setErrorMsg(null);
      setAuthRequired(false);
      setSearchHits([]);
      setPageTextHints({});
      setPageHasTextMap({});
      setMeasuredPageSizes({});

      try {
        let buffer: ArrayBuffer;
        if (localBlob) {
          buffer = await localBlob.arrayBuffer();
        } else {
          const resp = await fetch(streamUrl, {
            method: 'GET',
            credentials: 'include',
          });

          if (resp.status === 401) {
            if (!cancelled) {
              setAuthRequired(true);
              setLoading(false);
            }
            return;
          }
          if (resp.status === 403) {
            let errCode = '';
            let errMessage = '';
            try {
              const payload = (await resp.json()) as {
                error?: { code?: string; message?: string };
              };
              errCode = payload?.error?.code || '';
              errMessage = payload?.error?.message || '';
            } catch {
              // Ignore non-JSON body
            }
            if (errCode === 'RESOURCE_STORAGE_AUTH_ERROR') {
              throw new Error(
                errMessage ||
                  '雲端儲存桶授權設定異常（RESOURCE_STORAGE_AUTH_ERROR），此問題並非您的登入狀態失效，請聯繫管理員檢查 Staging Storage 金鑰設定。'
              );
            }
            if (errCode === 'FORBIDDEN' || errCode === 'ACCESS_DENIED') {
              throw new Error(errMessage || '您目前的帳號沒有權限檢視這份私人或專屬教材。');
            }
            if (!cancelled) {
              setAuthRequired(true);
              setLoading(false);
            }
            return;
          }
          if (!resp.ok) {
            let serverMsg = '';
            try {
              const payload = (await resp.json()) as {
                error?: { code?: string; message?: string };
              };
              serverMsg = payload?.error?.message || '';
            } catch {
              // Ignore non-JSON body
            }
            throw new Error(serverMsg || `無法載入 PDF（HTTP ${resp.status}）`);
          }
          buffer = await resp.arrayBuffer();
        }

        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
        activeDoc = await loadingTask.promise;
        if (cancelled) {
          await (activeDoc as { destroy?: () => Promise<void> }).destroy?.();
          return;
        }
        const firstPage = await activeDoc.getPage(1);
        const vp1 = firstPage.getViewport({ scale: 1 });
        if (cancelled) {
          await (activeDoc as { destroy?: () => Promise<void> }).destroy?.();
          return;
        }
        pdfDocRef.current = activeDoc;
        setBasePageSize({ width: vp1.width, height: vp1.height });
        setNumPages(activeDoc.numPages);
        setLoading(false);

        void saveRecentPdfProgress({
          assetKey: asset.assetKey,
          title: asset.title,
          fileName: asset.fileName,
          lastPage: initialPage,
          totalPages: activeDoc.numPages,
          zoomScale: effectiveScale,
          fitMode: fitMode === 'page' ? 'FIT_PAGE' : fitMode === 'width' ? 'FIT_WIDTH' : 'CUSTOM',
        });
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'PDF 載入失敗');
          setLoading(false);
        }
      }
    }

    void loadPdf();

    return () => {
      cancelled = true;
      if (activeDoc) {
        void (activeDoc as { destroy?: () => Promise<void> }).destroy?.();
      }
      pdfDocRef.current = null;
    };
  }, [streamUrl, localBlob, reloadTick, asset.assetKey, asset.title, initialPage]);

  const scrollToPage = useCallback(
    (targetPage: number, smooth = true) => {
      if (numPages <= 0) return;
      const clamped = Math.min(numPages, Math.max(1, targetPage));
      setPageNumber(clamped);
      setJumpValue(String(clamped));
      suppressScrollObserverRef.current = Date.now() + 450;

      const vp = scrollViewportRef.current;
      if (viewMode === 'single') {
        if (vp) vp.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' });
        return;
      }
      const slot = pageSlotRefs.current[clamped];
      if (vp && slot) {
        vp.scrollTo({
          top: Math.max(0, slot.offsetTop - 12),
          behavior: smooth ? 'smooth' : 'auto',
        });
      }
    },
    [numPages, viewMode]
  );

  // Sync page when initialPage / restoredReadingPage / linked question page arrives
  useEffect(() => {
    if (loading || numPages <= 0) return;
    const preferred = initialPage > 1 ? initialPage : restoredReadingPage || 1;
    const clamped = Math.min(numPages, Math.max(1, preferred));
    if (clamped > 1) {
      const id = window.setTimeout(() => scrollToPage(clamped, false), 80);
      return () => window.clearTimeout(id);
    }
    setPageNumber(1);
    setJumpValue('1');
  }, [initialPage, restoredReadingPage, numPages, loading, scrollToPage]);

  // Track visible page accurately during continuous vertical scrolling
  useEffect(() => {
    const vp = scrollViewportRef.current;
    if (!vp || loading || authRequired || numPages <= 0 || viewMode === 'single') return;

    const handleScroll = () => {
      if (Date.now() < suppressScrollObserverRef.current) return;
      if (vp.scrollTop + vp.clientHeight >= vp.scrollHeight - 24) {
        if (pageNumber !== numPages) {
          setPageNumber(numPages);
          setJumpValue(String(numPages));
        }
        return;
      }
      const vpMid = vp.scrollTop + vp.clientHeight * 0.35;
      let bestPage = pageNumber;
      let bestDist = Infinity;

      for (let p = 1; p <= numPages; p++) {
        const el = pageSlotRefs.current[p];
        if (!el) continue;
        const top = el.offsetTop;
        const bottom = top + el.offsetHeight;
        if (vpMid >= top && vpMid <= bottom) {
          bestPage = p;
          bestDist = 0;
          break;
        }
        const dist = Math.min(Math.abs(vpMid - top), Math.abs(vpMid - bottom));
        if (dist < bestDist) {
          bestDist = dist;
          bestPage = p;
        }
      }

      if (bestPage !== pageNumber) {
        setPageNumber(bestPage);
        setJumpValue(String(bestPage));
      }
    };

    vp.addEventListener('scroll', handleScroll, { passive: true });
    return () => vp.removeEventListener('scroll', handleScroll);
  }, [loading, authRequired, numPages, pageNumber]);

  const handleDimensionsMeasured = useCallback((p: number, width: number, height: number) => {
    setMeasuredPageSizes((prev) => {
      const existing = prev[p];
      if (existing && existing.width === width && existing.height === height) return prev;
      return { ...prev, [p]: { width, height } };
    });
  }, []);

  const handlePageTextExtracted = useCallback((p: number, excerpt: string, hasText: boolean) => {
    setPageTextHints((prev) => (prev[p] === excerpt ? prev : { ...prev, [p]: excerpt }));
    setPageHasTextMap((prev) => (prev[p] === hasText ? prev : { ...prev, [p]: hasText }));
  }, []);

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(jumpValue);
    if (!Number.isNaN(target) && target >= 1) {
      scrollToPage(target, true);
    }
  };

  const handlePdfSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim().toLowerCase();
    const doc = pdfDocRef.current;
    if (!q || !doc) return;
    setSearching(true);
    try {
      const pageTexts: Array<{ page: number; text: string }> = [];
      for (let p = 1; p <= doc.numPages; p++) {
        const page = await doc.getPage(p);
        const tc = await page.getTextContent();
        const text = tc.items
          .map((it) => ('str' in it ? it.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ');
        pageTexts.push({ page: p, text });
      }
      const hits = findAllPdfTextHits(pageTexts, q);
      setSearchHits(hits);
      setCurrentHitIdx(0);
      if (hits.length > 0) {
        scrollToPage(hits[0].page, true);
      }
    } finally {
      setSearching(false);
    }
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (el.requestFullscreen) {
      await el.requestFullscreen();
    }
  };

  // Safe Close / Return guard if unsaved annotations exist
  const requestCloseWithGuard = (kind: 'close' | 'back') => {
    if (hasUnsavedEdits) {
      setUnsavedPromptAction(kind);
      return;
    }
    if (kind === 'close') onClose?.();
    else onNavigateBack?.();
  };

  const handleUnsavedDecision = async (decision: 'save' | 'discard' | 'cancel') => {
    const action = unsavedPromptAction;
    if (decision === 'cancel' || !action) {
      setUnsavedPromptAction(null);
      return;
    }
    if (decision === 'save') {
      const ok = await handleSaveAllEdits();
      if (!ok) return;
    } else {
      setHasUnsavedEdits(false);
    }
    setUnsavedPromptAction(null);
    if (action === 'close') onClose?.();
    else onNavigateBack?.();
  };

  // Export Actions (Original PDF, Composited Annotated PDF Preview, JSON)
  const triggerBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleOpenAnnotatedExportPreview = async () => {
    setDownloadMenuOpen(false);
    const doc = pdfDocRef.current;
    if (!doc) return;
    setExportPreviewState({
      loading: true,
      progressText: '準備合成各頁 PDF 畫面與手寫批註...',
      blob: null,
      previewUrls: [],
      error: null,
    });
    try {
      const renderMap: Record<number, AnnotatedPageRenderData> = {};
      for (const [k, v] of Object.entries(pageStates)) {
        renderMap[Number(k)] = {
          strokes: v.strokes,
          personalNote: v.personalNote,
          bookmarked: v.bookmarked,
        };
      }
      const { blob, previewDataUrls } = await buildAnnotatedPdfBlob(
        doc,
        renderMap,
        (curr, total) => {
          setExportPreviewState((prev) =>
            prev
              ? { ...prev, progressText: `正在合成第 ${curr} / ${total} 頁...` }
              : prev
          );
        }
      );
      setExportPreviewState({
        loading: false,
        progressText: `已完成 ${doc.numPages} 頁批註合成（${formatBytes(blob.size)}）`,
        blob,
        previewUrls: previewDataUrls,
        error: null,
      });
    } catch (err) {
      setExportPreviewState({
        loading: false,
        progressText: '',
        blob: null,
        previewUrls: [],
        error: err instanceof Error ? err.message : 'PDF 批註匯出失敗',
      });
    }
  };

  const handleExportJson = () => {
    setDownloadMenuOpen(false);
    const renderMap: Record<number, AnnotatedPageRenderData> = {};
    for (const [k, v] of Object.entries(pageStates)) {
      renderMap[Number(k)] = {
        strokes: v.strokes,
        personalNote: v.personalNote,
        bookmarked: v.bookmarked,
      };
    }
    const jsonBlob = buildAnnotationJsonExport({
      assetKey: asset.assetKey,
      fileName: asset.fileName,
      versionNumber: pdfResourceInfo?.versionNumber,
      pageStates: renderMap,
    });
    const baseName = asset.fileName.replace(/\.pdf$/i, '');
    triggerBlobDownload(jsonBlob, `${baseName}_annotations.json`);
  };

  // Search official questions when Teacher/Admin draws a bounding box
  useEffect(() => {
    if (!draftBoxPending) return;
    let active = true;
    void (async () => {
      try {
        const res = await pdfIntelligenceApi.searchQuestions(
          qSearchInput,
          asset.subjectCode || undefined,
          20
        );
        if (active && res.success && res.data) {
          setQSearchResults(res.data);
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, [draftBoxPending, qSearchInput, asset.subjectCode]);

  const handleBindDraftBoxToQuestion = async (q: PdfLinkedQuestionDetail) => {
    if (!draftBoxPending) return;
    setSavingLink(true);
    try {
      const res = await pdfIntelligenceApi.createLink({
        pdfResourceId: pdfResourceInfo?.id || asset.assetKey,
        questionKey: q.questionKey,
        questionId: q.questionId,
        officialNumber: q.officialNumber,
        pageNumber: draftBoxPending.pageNumber,
        x: draftBoxPending.x,
        y: draftBoxPending.y,
        width: draftBoxPending.w,
        height: draftBoxPending.h,
        verificationStatus: 'VERIFIED',
      });
      if (res.success) {
        setDraftBoxPending(null);
        await loadQuestionLinks();
        if (res.data) {
          setActiveLinkId(res.data.id);
          setSidebarOpen(true);
        }
      }
    } finally {
      setSavingLink(false);
    }
  };

  // Keyboard shortcuts
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) handleRedo();
      else handleUndo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      void handleSaveAllEdits();
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      scrollToPage(pageNumber - 1, true);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      scrollToPage(pageNumber + 1, true);
    }
  };

  // Virtual render window: active page +/- 2 pages
  const renderedPageSet = useMemo(() => {
    const set = new Set<number>();
    const start = Math.max(1, pageNumber - 2);
    const end = Math.min(numPages, pageNumber + 2);
    for (let p = start; p <= end; p++) set.add(p);
    return set;
  }, [pageNumber, numPages]);

  const activeDoc = pdfDocRef.current;

  // Derived Question Links per page & ordered list
  const activeLinksSorted = useMemo(
    () =>
      [...questionLinks]
        .filter((l) => l.verificationStatus !== 'REJECTED')
        .sort((a, b) =>
          a.pageNumber !== b.pageNumber
            ? a.pageNumber - b.pageNumber
            : a.y - b.y
        ),
    [questionLinks]
  );

  const currentPageLinks = useMemo(
    () => activeLinksSorted.filter((l) => l.pageNumber === pageNumber),
    [activeLinksSorted, pageNumber]
  );

  const selectedLink = useMemo(() => {
    if (activeLinkId) {
      const found = activeLinksSorted.find((l) => l.id === activeLinkId);
      if (found) return found;
    }
    return currentPageLinks[0] || null;
  }, [activeLinkId, activeLinksSorted, currentPageLinks]);

  const selectedLinkIndex = selectedLink
    ? activeLinksSorted.findIndex((l) => l.id === selectedLink.id)
    : -1;

  const selectLinkAndScroll = (lnk: PdfQuestionLinkItem) => {
    setActiveLinkId(lnk.id);
    setSidebarOpen(true);
    setShowAnswerAndAnalysis(false);
    if (lnk.pageNumber !== pageNumber) {
      scrollToPage(lnk.pageNumber, true);
    }
  };

  const isCurrentPageScannedOrUnlinked =
    (pdfResourceInfo?.isScanned || pageHasTextMap[pageNumber] === false) &&
    currentPageLinks.length === 0;

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      data-testid="pdf-viewer-panel"
      style={{
        width: '100%',
        maxWidth: '100%',
        minWidth: 0,
        border: '1px solid var(--border-default, #D9D2C4)',
        borderRadius: '12px',
        backgroundColor: '#FFFFFF',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        outline: 'none',
      }}
    >
      <style>{TEXT_LAYER_CSS}</style>

      {/* Metadata Header */}
      <div
        style={{
          padding: '12px 16px',
          backgroundColor: '#26343D',
          color: '#FFFFFF',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0, flex: '1 1 260px' }}>
          {(onNavigateBack || returnHref) && (
            <button
              type="button"
              onClick={() => {
                if (onNavigateBack) requestCloseWithGuard('back');
                else if (returnHref) window.location.hash = returnHref;
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '5px 10px',
                borderRadius: '6px',
                backgroundColor: 'rgba(255,255,255,0.14)',
                border: '1px solid rgba(255,255,255,0.22)',
                color: '#F5F2EA',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <ArrowLeft size={13} />
              <span>{returnLabel || '返回上一頁'}</span>
            </button>
          )}
          <FileText size={18} color="#BDA77E" style={{ flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '14px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {asset.title}
            </div>
            <div style={{ fontSize: '11px', color: '#D9E2EA', overflowWrap: 'anywhere' }}>
              檔名：{asset.fileName} · 大小：{formatBytes(asset.fileSizeBytes)}
              {pdfResourceInfo?.versionNumber ? ` · v${pdfResourceInfo.versionNumber}` : ''}
              {' · '}
              <span style={{ color: hasUnsavedEdits ? '#FCD34D' : '#A7F3D0', fontWeight: 600 }}>
                {syncBadge}
              </span>
              {annotatedPagesCount > 0 ? ` · 已標註 ${annotatedPagesCount} 頁` : ''}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0, flexWrap: 'wrap' }}>
          {effectiveAudio && (
            <button
              type="button"
              onClick={() => setShowAudioBar((v) => !v)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '6px 10px',
                borderRadius: '6px',
                backgroundColor: showAudioBar ? '#BDA77E' : 'rgba(255,255,255,0.14)',
                border: 'none',
                color: showAudioBar ? '#1E293B' : '#FFFFFF',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Volume2 size={14} />
              <span>{showAudioBar ? '隱藏語音' : '同步聽音檔'}</span>
            </button>
          )}

          <button
            type="button"
            data-testid="pdf-save-edits-btn"
            disabled={savingToAccount || authRequired}
            onClick={() => void handleSaveAllEdits()}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '6px 10px',
              borderRadius: '6px',
              backgroundColor: hasUnsavedEdits ? '#F59E0B' : 'rgba(16, 185, 129, 0.24)',
              border: '1px solid rgba(255,255,255,0.2)',
              color: hasUnsavedEdits ? '#111827' : '#ECFDF5',
              fontSize: '12px',
              fontWeight: 700,
              cursor: savingToAccount ? 'wait' : 'pointer',
            }}
          >
            {savingToAccount ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            <span>{isAuthenticated ? '儲存到我的帳號' : '暫存至本機'}</span>
          </button>

          {/* Download Dropdown Menu (Original / Annotated PDF / JSON) */}
          <div style={{ position: 'relative' }}>
            <button
              type="button"
              data-testid="pdf-download-menu-btn"
              onClick={() => setDownloadMenuOpen((o) => !o)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '6px 10px',
                borderRadius: '6px',
                backgroundColor: '#BDA77E',
                border: 'none',
                color: '#1E293B',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Download size={14} />
              <span>匯出／下載</span>
            </button>
            {downloadMenuOpen && (
              <div
                style={{
                  position: 'absolute',
                  right: 0,
                  top: 'calc(100% + 6px)',
                  width: '230px',
                  backgroundColor: '#FFFFFF',
                  color: '#1E293B',
                  borderRadius: '10px',
                  border: '1px solid #CBD5E1',
                  boxShadow: '0 12px 30px rgba(15, 23, 42, 0.24)',
                  padding: '6px',
                  zIndex: 40,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                }}
              >
                {localBlob ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDownloadMenuOpen(false);
                      triggerBlobDownload(localBlob, asset.fileName);
                    }}
                    className="btn btn-outline btn-sm"
                    style={{ justifyContent: 'flex-start', width: '100%' }}
                  >
                    <Download size={13} />
                    <span style={{ marginLeft: '6px' }}>A. 下載原始 PDF</span>
                  </button>
                ) : (
                  <a
                    href={downloadUrl}
                    download={asset.fileName}
                    onClick={() => setDownloadMenuOpen(false)}
                    className="btn btn-outline btn-sm"
                    style={{ justifyContent: 'flex-start', width: '100%', textDecoration: 'none' }}
                  >
                    <Download size={13} />
                    <span style={{ marginLeft: '6px' }}>A. 下載原始 PDF</span>
                  </a>
                )}

                <button
                  type="button"
                  data-testid="pdf-export-annotated-btn"
                  onClick={() => void handleOpenAnnotatedExportPreview()}
                  className="btn btn-outline btn-sm"
                  style={{ justifyContent: 'flex-start', width: '100%' }}
                >
                  <Sparkles size={13} color="#B45309" />
                  <span style={{ marginLeft: '6px' }}>B. 下載批註版 PDF（含預覽）</span>
                </button>

                <button
                  type="button"
                  data-testid="pdf-export-json-btn"
                  onClick={handleExportJson}
                  className="btn btn-outline btn-sm"
                  style={{ justifyContent: 'flex-start', width: '100%' }}
                >
                  <FileJson size={13} color="#2F6F4E" />
                  <span style={{ marginLeft: '6px' }}>C. 匯出批註 JSON</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSidebarOpen((s) => !s)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '6px 10px',
              borderRadius: '6px',
              backgroundColor: sidebarOpen ? '#3D6B58' : 'rgba(255,255,255,0.12)',
              border: 'none',
              color: '#FFFFFF',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Layers size={14} />
            <span>題目解析 ({activeLinksSorted.length})</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={() => requestCloseWithGuard('close')}
              aria-label="關閉 PDF 檢視器"
              style={{
                padding: '6px',
                borderRadius: '6px',
                backgroundColor: 'rgba(255,255,255,0.12)',
                border: 'none',
                color: '#FFFFFF',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Inline Collapsible Audio Player Bar */}
      {showAudioBar && effectiveAudio && (
        <div style={{ padding: '10px 14px', backgroundColor: '#F5F2EA', borderBottom: '1px solid #D9D2C4' }}>
          <AudioWaveformPlayer
            src={effectiveAudio.src}
            downloadUrl={effectiveAudio.downloadUrl}
            downloadFileName={effectiveAudio.fileName}
            title={`搭配語音朗讀：${effectiveAudio.title}`}
          />
        </div>
      )}

      {/* Guest -> Authenticated Merge Banner */}
      {pendingGuestMergeRows && pendingGuestMergeRows.length > 0 && (
        <div
          role="region"
          aria-label="本機編輯合併確認"
          style={{
            padding: '10px 16px',
            backgroundColor: '#FFFBEB',
            borderBottom: '1px solid #FDE68A',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
            fontSize: '13px',
          }}
        >
          <span style={{ color: '#92400E', fontWeight: 600 }}>
            偵測到您登入前在本機保留了 {pendingGuestMergeRows.length} 頁批註紀錄，是否將本機編輯內容儲存至帳號？
          </span>
          <div style={{ display: 'flex', gap: '6px' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleConfirmGuestMerge(true)}>
              儲存至帳號
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => void handleConfirmGuestMerge(false)}>
              略過
            </button>
          </div>
        </div>
      )}

      {/* Toolbar Visibility Toggle */}
      <div
        style={{
          padding: '6px 14px',
          backgroundColor: '#F1F5F9',
          borderBottom: '1px solid #E2E8F0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          fontSize: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={pageNumber <= 1 || loading || authRequired}
            onClick={() => scrollToPage(pageNumber - 1, true)}
            aria-label="上一頁"
          >
            <ChevronLeft size={14} />
          </button>

          <form onSubmit={handleJumpSubmit} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <input
              type="number"
              min={1}
              max={Math.max(1, numPages)}
              value={jumpValue}
              onChange={(e) => setJumpValue(e.target.value)}
              aria-label="頁碼跳轉"
              style={{
                width: '54px',
                padding: '3px 6px',
                fontSize: '12px',
                borderRadius: '4px',
                border: '1px solid #CBD5E1',
                textAlign: 'center',
              }}
            />
            <span style={{ fontSize: '12px', color: '#475569' }}>/ {numPages || '--'} 頁</span>
          </form>

          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={numPages === 0 || pageNumber >= numPages || loading || authRequired}
            onClick={() => scrollToPage(pageNumber + 1, true)}
            aria-label="下一頁"
          >
            <ChevronRight size={14} />
          </button>

          {/* View Mode Toggle: Continuous Scroll vs Single Page */}
          <div
            role="group"
            aria-label="閱讀排版模式"
            style={{
              display: 'inline-flex',
              borderRadius: '6px',
              border: '1px solid #CBD5E1',
              overflow: 'hidden',
              marginLeft: '4px',
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode('continuous')}
              aria-pressed={viewMode === 'continuous'}
              style={{
                padding: '4px 9px',
                fontSize: '12px',
                fontWeight: viewMode === 'continuous' ? 700 : 500,
                backgroundColor: viewMode === 'continuous' ? '#26343D' : '#FFFFFF',
                color: viewMode === 'continuous' ? '#FFFFFF' : '#475569',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              連續捲動
            </button>
            <button
              type="button"
              onClick={() => setViewMode('single')}
              aria-pressed={viewMode === 'single'}
              style={{
                padding: '4px 9px',
                fontSize: '12px',
                fontWeight: viewMode === 'single' ? 700 : 500,
                backgroundColor: viewMode === 'single' ? '#26343D' : '#FFFFFF',
                color: viewMode === 'single' ? '#FFFFFF' : '#475569',
                border: 'none',
                borderLeft: '1px solid #CBD5E1',
                cursor: 'pointer',
              }}
            >
              單頁檢視
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setFitMode('manual');
              setScale(Math.max(0.5, Number((effectiveScale - 0.18).toFixed(2))));
            }}
            aria-label="縮小"
          >
            <ZoomOut size={13} />
          </button>
          <select
            aria-label="縮放比例預設"
            value={
              fitMode === 'width'
                ? 'fit-width'
                : fitMode === 'page'
                  ? 'fit-page'
                  : [0.75, 1, 1.25, 1.5].includes(Number(scale.toFixed(2)))
                    ? String(Number(scale.toFixed(2)))
                    : 'custom'
            }
            onChange={(e) => {
              const v = e.target.value;
              if (v === 'fit-width') {
                setFitMode('width');
              } else if (v === 'fit-page') {
                setFitMode('page');
              } else if (v !== 'custom') {
                const parsed = Number(v);
                if (!Number.isNaN(parsed)) {
                  setFitMode('manual');
                  setScale(parsed);
                }
              }
            }}
            style={{
              padding: '4px 8px',
              fontSize: '12px',
              fontWeight: 600,
              borderRadius: '6px',
              border: '1px solid #CBD5E1',
              backgroundColor: '#FFFFFF',
              color: '#1E293B',
            }}
          >
            <option value="fit-width">適合寬度</option>
            <option value="fit-page">適合整頁</option>
            <option value="0.75">75%</option>
            <option value="1">100%</option>
            <option value="1.25">125%</option>
            <option value="1.5">150%</option>
            {fitMode === 'manual' && ![0.75, 1, 1.25, 1.5].includes(Number(scale.toFixed(2))) && (
              <option value="custom">{Math.round(effectiveScale * 100)}%</option>
            )}
          </select>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setFitMode('manual');
              setScale(Math.min(2.2, Number((effectiveScale + 0.18).toFixed(2))));
            }}
            aria-label="放大"
          >
            <ZoomIn size={13} />
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => window.print()}
            aria-label="列印"
            title="列印目前文件"
          >
            <Printer size={13} />
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? '離開全螢幕' : '全螢幕檢視'}
          >
            {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setToolbarCollapsed((c) => !c)}
          >
            {toolbarCollapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
            <span style={{ marginLeft: '4px' }}>{toolbarCollapsed ? '展開工具' : '隱藏工具'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Search + Annotation Tools Toolbar */}
      {!toolbarCollapsed && (
        <div
          style={{
            padding: '8px 14px',
            backgroundColor: '#FFFFFF',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '8px',
          }}
        >
          {/* Left: Tools, Colors, Stroke Width */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
            {[
              { id: 'view', label: '瀏覽/選字', icon: <MousePointer2 size={13} /> },
              { id: 'pen', label: '畫筆', icon: <PenTool size={13} /> },
              { id: 'highlighter', label: '螢光筆', icon: <Highlighter size={13} /> },
              { id: 'arrow', label: '箭頭', icon: <ArrowUpRight size={13} /> },
              { id: 'text', label: '文字註記', icon: <Type size={13} /> },
              { id: 'eraser', label: '橡皮擦', icon: <Eraser size={13} /> },
            ].map((tool) => (
              <button
                key={tool.id}
                type="button"
                disabled={authRequired}
                className={`btn btn-sm ${activeTool === tool.id ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setActiveTool(tool.id as AnnotationTool)}
              >
                {tool.icon}
                <span style={{ marginLeft: '4px' }}>{tool.label}</span>
              </button>
            ))}

            {canEditLinks && !localBlob && (
              <button
                type="button"
                data-testid="pdf-teacher-box-draw-btn"
                disabled={authRequired}
                className={`btn btn-sm ${activeTool === 'box-draw' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setActiveTool(activeTool === 'box-draw' ? 'view' : 'box-draw')}
                title="教師／管理員專用：在 PDF 畫面上拖曳框選題目區域"
              >
                <SquareDashedMousePointer size={13} />
                <span style={{ marginLeft: '4px' }}>框選定位題目</span>
              </button>
            )}

            <span style={{ width: '1px', height: '18px', backgroundColor: '#CBD5E1', margin: '0 2px' }} />

            {TOOL_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-label={`標註顏色：${c.label}`}
                title={c.label}
                onClick={() => setActiveColor(c.value)}
                style={{
                  width: '18px',
                  height: '18px',
                  borderRadius: '999px',
                  backgroundColor: c.value,
                  border: activeColor === c.value ? '2px solid #0F172A' : '1px solid #CBD5E1',
                  cursor: 'pointer',
                }}
              />
            ))}

            <span style={{ width: '1px', height: '18px', backgroundColor: '#CBD5E1', margin: '0 2px' }} />

            {STROKE_SIZES.map((sz) => (
              <button
                key={sz.value}
                type="button"
                className={`btn btn-sm ${activeStrokeWidth === sz.value ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setActiveStrokeWidth(sz.value)}
                style={{ padding: '2px 7px', fontSize: '11px' }}
              >
                {sz.label}
              </button>
            ))}
          </div>

          {/* Right: Undo/Redo, Bookmarks, Notes, Visibility, Search */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={(undoStacks[pageNumber] || []).length === 0 || authRequired}
              onClick={handleUndo}
              title="復原 (Ctrl+Z)"
            >
              <Undo2 size={13} />
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={(redoStacks[pageNumber] || []).length === 0 || authRequired}
              onClick={handleRedo}
              title="重做 (Ctrl+Shift+Z)"
            >
              <Redo2 size={13} />
            </button>
            <button
              type="button"
              className={`btn btn-sm ${showAnnotations ? 'btn-outline' : 'btn-primary'}`}
              onClick={() => setShowAnnotations((v) => !v)}
              title={showAnnotations ? '暫時隱藏畫面批註' : '顯示畫面批註'}
            >
              {showAnnotations ? <Eye size={13} /> : <EyeOff size={13} />}
            </button>

            <button
              type="button"
              className={`btn btn-sm ${currentPageState.bookmarked ? 'btn-primary' : 'btn-outline'}`}
              onClick={() =>
                updatePageState(pageNumber, (prev) => ({ ...prev, bookmarked: !prev.bookmarked }), true)
              }
            >
              <Bookmark size={13} />
              <span style={{ marginLeft: '3px' }}>書籤</span>
            </button>

            <button
              type="button"
              className={`btn btn-sm ${showNoteDrawer ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setShowNoteDrawer((v) => !v)}
            >
              <StickyNote size={13} />
              <span style={{ marginLeft: '3px' }}>
                筆記{currentPageState.personalNote ? '•' : ''}
              </span>
            </button>

            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={
                (currentPageState.strokes.length === 0 &&
                  !currentPageState.personalNote &&
                  !currentPageState.bookmarked) ||
                authRequired
              }
              onClick={handleClearCurrentPage}
              title="清除目前頁面批註"
            >
              <Trash2 size={13} />
              <span style={{ marginLeft: '3px' }}>清除本頁</span>
            </button>

            {annotatedPagesCount > 0 && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setConfirmClearAllOpen(true)}
                title="清除本份 PDF 全部頁面批註"
              >
                清除全部
              </button>
            )}

            <form onSubmit={handlePdfSearch} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <input
                type="text"
                placeholder="搜尋全文..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  padding: '4px 8px',
                  fontSize: '12px',
                  borderRadius: '4px',
                  border: '1px solid #CBD5E1',
                  width: '120px',
                }}
              />
              <button type="submit" className="btn btn-outline btn-sm" disabled={searching || authRequired}>
                {searching ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />}
              </button>
              {searchHits.length > 0 && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    aria-label="上一個搜尋結果"
                    onClick={() => {
                      const prevIdx = (currentHitIdx - 1 + searchHits.length) % searchHits.length;
                      setCurrentHitIdx(prevIdx);
                      scrollToPage(searchHits[prevIdx].page, true);
                    }}
                  >
                    <ChevronLeft size={12} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    data-testid="pdf-search-hit-indicator"
                    onClick={() => {
                      const nextIdx = (currentHitIdx + 1) % searchHits.length;
                      setCurrentHitIdx(nextIdx);
                      scrollToPage(searchHits[nextIdx].page, true);
                    }}
                    title={searchHits[currentHitIdx]?.excerpt || ''}
                  >
                    {currentHitIdx + 1} / {searchHits.length}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    aria-label="下一個搜尋結果"
                    onClick={() => {
                      const nextIdx = (currentHitIdx + 1) % searchHits.length;
                      setCurrentHitIdx(nextIdx);
                      scrollToPage(searchHits[nextIdx].page, true);
                    }}
                  >
                    <ChevronRight size={12} />
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Bookmarks Bar + Personal Note Drawer */}
      {(bookmarkedPages.length > 0 || showNoteDrawer) && (
        <div
          style={{
            padding: '10px 14px',
            backgroundColor: '#FBF7EE',
            borderBottom: '1px solid #E2E8F0',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          {bookmarkedPages.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px', fontSize: '12px' }}>
              <strong style={{ color: '#26343D' }}>書籤頁碼：</strong>
              {bookmarkedPages.map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`btn btn-sm ${p === pageNumber ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => scrollToPage(p, true)}
                >
                  第 {p} 頁
                </button>
              ))}
            </div>
          )}

          {showNoteDrawer && (
            <div>
              <label
                htmlFor={`pdf-note-${asset.assetKey}-${pageNumber}`}
                style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px', color: '#26343D' }}
              >
                第 {pageNumber} 頁個人學習筆記
              </label>
              <textarea
                id={`pdf-note-${asset.assetKey}-${pageNumber}`}
                rows={2}
                value={currentPageState.personalNote}
                onChange={(e) => {
                  const val = e.target.value;
                  updatePageState(
                    pageNumber,
                    (prev) => ({
                      ...prev,
                      personalNote: val,
                    }),
                    false
                  );
                }}
                placeholder="記錄本頁重點觀念、常錯題陷阱或實作提醒..."
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  fontSize: '13px',
                  lineHeight: 1.5,
                  resize: 'vertical',
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Main Split Body: PDF Viewport + Question Detection / Resolution Sidebar or Drawer */}
      <div
        style={{
          display: 'flex',
          flexDirection: isMobileLayout ? 'column' : 'row',
          minHeight: '460px',
          maxHeight: isFullscreen ? 'calc(100vh - 180px)' : '720px',
          position: 'relative',
          minWidth: 0,
        }}
      >
        {/* Continuous Scrollable / Single-Page PDF Viewport */}
        <div
          ref={scrollViewportRef}
          data-testid="pdf-continuous-scroll-viewport"
          onTouchStart={(e) => {
            if (activeTool !== 'view' || e.touches.length !== 2) return;
            const [t1, t2] = [e.touches[0], e.touches[1]];
            pinchStartDistRef.current = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
            pinchStartScaleRef.current = effectiveScale;
          }}
          onTouchMove={(e) => {
            if (activeTool !== 'view' || e.touches.length !== 2 || !pinchStartDistRef.current) return;
            const [t1, t2] = [e.touches[0], e.touches[1]];
            const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
            const ratio = dist / Math.max(1, pinchStartDistRef.current);
            const nextScale = Math.min(2.2, Math.max(0.5, Number((pinchStartScaleRef.current * ratio).toFixed(2))));
            setFitMode('manual');
            setScale(nextScale);
          }}
          onTouchEnd={() => {
            pinchStartDistRef.current = null;
          }}
          style={{
            flex: '1 1 auto',
            minWidth: 0,
            padding: '16px',
            backgroundColor: '#E2E8F0',
            overflow: 'auto',
            boxSizing: 'border-box',
          }}
        >
          {authRequired ? (
            <div
              style={{
                backgroundColor: '#FFFFFF',
                padding: '28px',
                borderRadius: '10px',
                textAlign: 'center',
                maxWidth: '440px',
                margin: '40px auto',
                border: '1px solid #CBD5E1',
              }}
            >
              <Lock size={32} color="#5A7D6C" style={{ margin: '0 auto 10px' }} />
              <h4 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '6px' }}>
                此私人或專屬檔案需登入檢視
              </h4>
              <p style={{ fontSize: '13px', color: '#475569', marginBottom: '14px' }}>
                請登入帳號後再存取此私人 PDF 或教師上傳教材。公開官方教材皆可免登入直接閱讀與本機暫存批註。
              </p>
              {onRequireLogin && (
                <button type="button" className="btn btn-primary btn-sm" onClick={onRequireLogin}>
                  立即登入帳號
                </button>
              )}
            </div>
          ) : errorMsg ? (
            <div
              style={{
                backgroundColor: '#FEF2F2',
                color: '#991B1B',
                padding: '16px 20px',
                borderRadius: '8px',
                border: '1px solid #FECACA',
                fontSize: '13px',
                maxWidth: '480px',
                margin: '40px auto',
                textAlign: 'center',
              }}
            >
              <div style={{ marginBottom: '10px' }}>{errorMsg}</div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setReloadTick((t) => t + 1)}
              >
                重新載入 PDF
              </button>
            </div>
          ) : loading ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                color: '#334155',
                fontSize: '14px',
                padding: '48px 16px',
              }}
            >
              <Loader2 size={18} className="animate-spin" />
              <span>載入 PDF 文件中...</span>
            </div>
          ) : (
            <div
              style={{
                width: 'max-content',
                minWidth: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '16px',
              }}
            >
              {getPagesToRender(viewMode, pageNumber, numPages).map((p) => {
                const shouldRender = Boolean(activeDoc && (viewMode === 'single' || renderedPageSet.has(p)));
                const measured = measuredPageSizes[p];
                const estW = measured?.width || Math.floor(basePageSize.width * effectiveScale);
                const estH = measured?.height || Math.floor(basePageSize.height * effectiveScale);
                const pState = pageStates[p] || EMPTY_PAGE_STATE;
                const isCurrent = p === pageNumber;
                const pLinks = activeLinksSorted.filter((l) => l.pageNumber === p);
                const pHits = searchHits.filter((h) => h.page === p);
                const activeHit = searchHits[currentHitIdx];
                const isActiveSearchPage = Boolean(activeHit && activeHit.page === p);

                return (
                  <div
                    key={p}
                    data-pdf-page={p}
                    ref={(el) => {
                      pageSlotRefs.current[p] = el;
                    }}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '11px',
                        fontWeight: isCurrent ? 700 : 500,
                        color: isCurrent ? '#1E293B' : '#64748B',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <span>第 {p} / {numPages} 頁</span>
                      {pLinks.length > 0 && (
                        <span style={{ color: '#2F6F4E', fontWeight: 700 }}>
                          • 已辨識 {pLinks.length} 題
                        </span>
                      )}
                      {pState.bookmarked && <span style={{ color: '#B45309' }}>★ 已書籤</span>}
                      {pState.personalNote.trim() && <span style={{ color: '#2F6F4E' }}>• 含筆記</span>}
                      {pState.strokes.length > 0 && <span style={{ color: '#26343D' }}>• {pState.strokes.length} 筆批註</span>}
                    </div>

                    {shouldRender && activeDoc ? (
                      <PdfPageCanvas
                        doc={activeDoc}
                        pageNum={p}
                        effectiveScale={effectiveScale}
                        activeTool={activeTool}
                        activeColor={activeColor}
                        activeStrokeWidth={activeStrokeWidth}
                        showAnnotations={showAnnotations}
                        pageState={pState}
                        pageLinks={pLinks}
                        activeLinkId={activeLinkId}
                        hoveredLinkId={hoveredLinkId}
                        onHoverLink={setHoveredLinkId}
                        onSelectLink={selectLinkAndScroll}
                        onCreateBoxDraft={(targetP, box) => {
                          setDraftBoxPending({ pageNumber: targetP, ...box });
                          setActiveTool('view');
                        }}
                        onActivatePage={(targetP) => {
                          if (targetP !== pageNumber) {
                            setPageNumber(targetP);
                            setJumpValue(String(targetP));
                          }
                        }}
                        onUpdatePageState={updatePageState}
                        onDimensionsMeasured={handleDimensionsMeasured}
                        onPageTextExtracted={handlePageTextExtracted}
                        searchQuery={searchTerm}
                        pageSearchHitCount={pHits.length}
                        isActiveSearchHitPage={isActiveSearchPage}
                      />
                    ) : (
                      <div
                        role="button"
                        tabIndex={0}
                        aria-label={`跳至第 ${p} 頁`}
                        onClick={() => scrollToPage(p, true)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            scrollToPage(p, true);
                          }
                        }}
                        style={{
                          width: `${estW}px`,
                          height: `${estH}px`,
                          backgroundColor: '#FFFFFF',
                          border: '1px dashed #CBD5E1',
                          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.08)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#526B7B',
                          fontSize: '12px',
                          cursor: 'pointer',
                        }}
                      >
                        第 {p} 頁（點擊或捲動至此處自動渲染）
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Resolution Sidebar (Desktop) / Bottom Drawer (Mobile) */}
        {sidebarOpen && !authRequired && (
          <aside
            data-testid="pdf-question-sidebar"
            style={{
              width: isMobileLayout ? '100%' : '320px',
              maxWidth: '100%',
              flexShrink: 0,
              borderLeft: isMobileLayout ? 'none' : '1px solid #CBD5E1',
              borderTop: isMobileLayout ? '1px solid #CBD5E1' : 'none',
              backgroundColor: '#FAF8F2',
              display: 'flex',
              flexDirection: 'column',
              overflowY: 'auto',
              maxHeight: isMobileLayout ? '340px' : '100%',
              padding: '14px',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
              <div style={{ fontSize: '13px', fontWeight: 800, color: '#26343D', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ScanSearch size={15} color="#3D6B58" />
                <span>題目偵測與解析（第 {pageNumber} 頁）</span>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setSidebarOpen(false)}
                aria-label="收合題目解析側欄"
                style={{ padding: '2px 6px' }}
              >
                <X size={13} />
              </button>
            </div>

            {linksLoading ? (
              <div style={{ fontSize: '12px', color: '#64748B', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Loader2 size={14} className="animate-spin" />
                <span>讀取本份 PDF 題目定位索引...</span>
              </div>
            ) : currentPageLinks.length > 0 ? (
              <>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                  {currentPageLinks.map((lnk) => (
                    <button
                      key={lnk.id}
                      type="button"
                      className={`btn btn-sm ${selectedLink?.id === lnk.id ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => selectLinkAndScroll(lnk)}
                      style={{ fontSize: '11px', padding: '3px 8px' }}
                    >
                      第 {lnk.officialNumber || lnk.question?.officialNumber || '?'} 題
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div
                data-testid="pdf-no-question-links-notice"
                style={{
                  padding: '12px',
                  borderRadius: '8px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #D9D2C4',
                  fontSize: '12px',
                  color: '#475569',
                  lineHeight: 1.6,
                }}
              >
                <div style={{ fontWeight: 700, color: '#9A783F', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                  <AlertCircle size={14} />
                  <span>尚未建立題目對照</span>
                </div>
                {isCurrentPageScannedOrUnlinked ? (
                  <span>
                    此頁為掃描版影像、實作範例排版或無嵌入題庫題號，系統嚴格遵守誠實原則不自動猜測對照題目。
                  </span>
                ) : (
                  <span>
                    本頁目前尚未標記對應題庫題號（全文件共有 {activeLinksSorted.length} 筆已對應題目）。
                  </span>
                )}
                {canEditLinks && !localBlob && (
                  <div style={{ marginTop: '8px' }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setActiveTool('box-draw')}
                    >
                      <Plus size={12} />
                      <span style={{ marginLeft: '4px' }}>手動框選建立題目對照</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Selected Question Detail Card */}
            {selectedLink?.question && (
              <div
                data-testid="pdf-selected-question-detail"
                style={{
                  padding: '12px',
                  borderRadius: '10px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid #D9D2C4',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: '999px',
                      backgroundColor: '#E8F5E9',
                      color: '#2F6F4E',
                    }}
                  >
                    {selectedLink.question.subjectCode} · 第 {selectedLink.question.officialNumber} 題
                  </span>
                  <span style={{ fontSize: '11px', color: '#64748B' }}>
                    第 {selectedLink.pageNumber} 頁 · {selectedLink.verificationStatus === 'VERIFIED' ? '已驗證' : '待複核'}
                  </span>
                </div>

                <div style={{ fontSize: '13px', fontWeight: 700, color: '#1E293B', lineHeight: 1.55 }}>
                  {selectedLink.question.questionText}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  {(['A', 'B', 'C', 'D'] as const).map((optKey) => {
                    const isAnswer = optKey === selectedLink.question!.correctAnswer;
                    const optText = selectedLink.question!.options[optKey];
                    return (
                      <div
                        key={optKey}
                        style={{
                          fontSize: '12px',
                          padding: '6px 8px',
                          borderRadius: '6px',
                          border:
                            showAnswerAndAnalysis && isAnswer
                              ? '1px solid #2F6F4E'
                              : '1px solid #E2E8F0',
                          backgroundColor:
                            showAnswerAndAnalysis && isAnswer ? '#ECFDF5' : '#F8FAFC',
                          color: '#1E293B',
                        }}
                      >
                        <strong>({optKey})</strong> {optText}
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  data-testid="pdf-toggle-answer-btn"
                  className="btn btn-primary btn-sm"
                  onClick={() => setShowAnswerAndAnalysis((v) => !v)}
                >
                  {showAnswerAndAnalysis ? '隱藏正解與詳解' : '查看標準答案與重點解析'}
                </button>

                {showAnswerAndAnalysis && (
                  <div
                    data-testid="pdf-question-explanation-box"
                    style={{
                      padding: '10px',
                      borderRadius: '8px',
                      backgroundColor: '#F5F2EA',
                      fontSize: '12px',
                      color: '#26343D',
                      lineHeight: 1.6,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div style={{ fontWeight: 700, color: '#2F6F4E', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <CheckCircle2 size={14} />
                      <span>正確答案：({selectedLink.question.correctAnswer})</span>
                    </div>
                    {selectedLink.question.explanation ? (
                      <>
                        {selectedLink.question.explanation.conceptTag && (
                          <div>
                            <strong>核心考點：</strong>
                            {selectedLink.question.explanation.conceptTag}
                          </div>
                        )}
                        {selectedLink.question.explanation.correctAnalysis && (
                          <div>
                            <strong>重點解析：</strong>
                            {selectedLink.question.explanation.correctAnalysis}
                          </div>
                        )}
                        {selectedLink.question.explanation.memoryTip && (
                          <div>
                            <strong>考前記憶點：</strong>
                            {selectedLink.question.explanation.memoryTip}
                          </div>
                        )}
                      </>
                    ) : (
                      <div>本題重點請參閱上方標準選項與教材原文（{selectedLink.question.sourceDoc}）。</div>
                    )}
                  </div>
                )}

                {/* Prev / Next Linked Question + Jump to Theory Bank */}
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', paddingTop: '6px', borderTop: '1px solid #E2E8F0' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={selectedLinkIndex <= 0}
                    onClick={() => {
                      if (selectedLinkIndex > 0) {
                        selectLinkAndScroll(activeLinksSorted[selectedLinkIndex - 1]);
                      }
                    }}
                  >
                    上一題
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={selectedLinkIndex < 0 || selectedLinkIndex >= activeLinksSorted.length - 1}
                    onClick={() => {
                      if (selectedLinkIndex >= 0 && selectedLinkIndex < activeLinksSorted.length - 1) {
                        selectLinkAndScroll(activeLinksSorted[selectedLinkIndex + 1]);
                      }
                    }}
                  >
                    下一題
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      const targetQId = selectedLink.question!.questionKey;
                      if (onJumpToQuestion) {
                        onJumpToQuestion(targetQId, selectedLink.pageNumber);
                      } else {
                        const subj = selectedLink.question!.subjectCode;
                        const track = subj === '173003' ? '173003' : subj === '90011' ? '90011' : '90006-90009';
                        window.location.hash = `#resources/theory?track=${track}&questionId=${encodeURIComponent(
                          targetQId
                        )}&fromPdf=${encodeURIComponent(asset.assetKey)}&fromPage=${selectedLink.pageNumber}`;
                      }
                    }}
                  >
                    前往完整題庫
                  </button>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Footer Page Text Hint */}
      {!authRequired && !errorMsg && pageTextHints[pageNumber] && (
        <div
          style={{
            padding: '7px 14px',
            backgroundColor: '#F8FAFC',
            borderTop: '1px solid #E2E8F0',
            fontSize: '11px',
            color: '#64748B',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            minWidth: 0,
          }}
        >
          <ScanSearch size={13} style={{ flexShrink: 0 }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
            第 {pageNumber} 頁文字預覽：{pageTextHints[pageNumber]}
          </span>
        </div>
      )}

      {/* Teacher / Admin Inline Box Draw Question Selector Modal */}
      {draftBoxPending && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="綁定框選區域至題庫題目"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 80,
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '520px',
              backgroundColor: '#FFFFFF',
              borderRadius: '14px',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              maxHeight: '85vh',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 style={{ fontSize: '16px', fontWeight: 800, margin: 0 }}>
                將第 {draftBoxPending.pageNumber} 頁框選區域綁定至題庫題目
              </h4>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setDraftBoxPending(null)}>
                <X size={14} />
              </button>
            </div>
            <input
              type="text"
              value={qSearchInput}
              onChange={(e) => setQSearchInput(e.target.value)}
              placeholder="輸入題號或題幹關鍵字搜尋題目..."
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                fontSize: '13px',
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '300px', overflowY: 'auto' }}>
              {qSearchResults.map((q) => (
                <button
                  key={q.questionKey}
                  type="button"
                  disabled={savingLink}
                  onClick={() => void handleBindDraftBoxToQuestion(q)}
                  style={{
                    textAlign: 'left',
                    padding: '10px',
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    backgroundColor: '#F8FAFC',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: '11px', fontWeight: 700, color: '#2F6F4E' }}>
                    {q.subjectCode} · 第 {q.officialNumber} 題 · 正解 ({q.correctAnswer})
                  </div>
                  <div style={{ fontSize: '13px', color: '#1E293B', marginTop: '2px' }}>
                    {q.questionText.slice(0, 120)}
                  </div>
                </button>
              ))}
              {qSearchResults.length === 0 && (
                <div style={{ fontSize: '12px', color: '#64748B', textAlign: 'center', padding: '16px' }}>
                  查無符合題目，請調整搜尋關鍵字。
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Annotated PDF Export Preview Modal */}
      {exportPreviewState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="批註版 PDF 匯出預覽"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 90,
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '720px',
              maxHeight: '88vh',
              backgroundColor: '#FFFFFF',
              borderRadius: '14px',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 style={{ fontSize: '16px', fontWeight: 800, margin: 0 }}>
                下載批註版 PDF 預覽確認
              </h4>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setExportPreviewState(null)}>
                <X size={14} />
              </button>
            </div>
            {exportPreviewState.loading ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '24px', color: '#334155' }}>
                <Loader2 size={18} className="animate-spin" />
                <span>{exportPreviewState.progressText}</span>
              </div>
            ) : exportPreviewState.error ? (
              <div style={{ color: '#991B1B', fontSize: '13px', padding: '12px' }}>
                {exportPreviewState.error}
              </div>
            ) : (
              <>
                <div style={{ fontSize: '13px', color: '#2F6F4E', fontWeight: 600 }}>
                  {exportPreviewState.progressText}（含前 {exportPreviewState.previewUrls.length} 頁即時預覽）
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                  {exportPreviewState.previewUrls.map((url, idx) => (
                    <div key={idx} style={{ border: '1px solid #CBD5E1', borderRadius: '8px', overflow: 'hidden' }}>
                      <img src={url} alt={`批註版 PDF 第 ${idx + 1} 頁預覽`} style={{ width: '100%', display: 'block' }} />
                    </div>
                  ))}
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setExportPreviewState(null)}>
                    關閉預覽
                  </button>
                  <button
                    type="button"
                    data-testid="pdf-confirm-annotated-download-btn"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      if (!exportPreviewState.blob) return;
                      const base = asset.fileName.replace(/\.pdf$/i, '');
                      triggerBlobDownload(exportPreviewState.blob, `${base}_annotated.pdf`);
                    }}
                  >
                    <Download size={14} />
                    <span style={{ marginLeft: '5px' }}>確認下載批註版 PDF</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Clear All Annotations Confirmation Modal */}
      {confirmClearAllOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="確認清除全部批註"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 90,
          }}
        >
          <div style={{ width: '100%', maxWidth: '400px', backgroundColor: '#FFFFFF', borderRadius: '14px', padding: '20px' }}>
            <h4 style={{ fontSize: '16px', fontWeight: 800, marginBottom: '8px' }}>確認清除全部批註？</h4>
            <p style={{ fontSize: '13px', color: '#475569', marginBottom: '16px' }}>
              將清空本份 PDF 所有頁面的畫筆、螢光筆、箭頭、文字註記與書籤。
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmClearAllOpen(false)}>
                取消
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={handleClearAllPages}>
                確認清除全部
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unsaved Edits Prompt Modal ("PDF 尚有未儲存的編輯") */}
      {unsavedPromptAction && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="pdf-unsaved-edits-modal"
          aria-label="PDF 尚有未儲存的編輯"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 95,
          }}
        >
          <div style={{ width: '100%', maxWidth: '420px', backgroundColor: '#FFFFFF', borderRadius: '14px', padding: '22px' }}>
            <h4 style={{ fontSize: '16px', fontWeight: 800, color: '#26343D', marginBottom: '8px' }}>
              PDF 尚有未儲存的編輯
            </h4>
            <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.6, marginBottom: '18px' }}>
              您目前在本份 PDF 上的手寫批註、筆記或書籤尚未執行雲端／確定存檔，離開前是否需要先儲存？
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => void handleUnsavedDecision('cancel')}
              >
                取消
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => void handleUnsavedDecision('discard')}
              >
                不儲存
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => void handleUnsavedDecision('save')}
              >
                儲存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
