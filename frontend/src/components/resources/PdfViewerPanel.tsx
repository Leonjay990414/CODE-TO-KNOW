import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Search,
  Download,
  FileText,
  X,
  Lock,
  Loader2,
  ScanSearch,
} from 'lucide-react';
import { CuratedResourceAsset, resolveResourceUrl } from '../../services/api';
import { formatBytes } from '../../data/ctkResourceCatalog';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfViewerPanelProps {
  asset: CuratedResourceAsset;
  initialPage?: number;
  isAuthenticated: boolean;
  onClose?: () => void;
  onRequireLogin?: () => void;
}

export const PdfViewerPanel: React.FC<PdfViewerPanelProps> = ({
  asset,
  initialPage = 1,
  isAuthenticated,
  onClose,
  onRequireLogin,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState<boolean>(false);
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(Math.max(1, initialPage));
  const [jumpValue, setJumpValue] = useState<string>(String(Math.max(1, initialPage)));
  const [scale, setScale] = useState<number>(1.2);
  const [fitWidth, setFitWidth] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [searching, setSearching] = useState<boolean>(false);
  const [searchHits, setSearchHits] = useState<Array<{ page: number; excerpt: string }>>([]);
  const [currentHitIdx, setCurrentHitIdx] = useState<number>(0);
  const [pageTextHint, setPageTextHint] = useState<string>('');

  const streamUrl = resolveResourceUrl(asset.contentUrl);
  const downloadUrl = resolveResourceUrl(asset.downloadUrl);

  // Update page when caller requests a different initialPage for the same PDF
  useEffect(() => {
    const target = Math.max(1, initialPage);
    if (numPages > 0) {
      const clamped = Math.min(numPages, target);
      setPageNumber(clamped);
      setJumpValue(String(clamped));
    } else {
      setPageNumber(target);
      setJumpValue(String(target));
    }
  }, [initialPage, numPages]);

  // Load PDF bytes through authenticated cookie session
  useEffect(() => {
    let cancelled = false;
    let activeDoc: pdfjsLib.PDFDocumentProxy | null = null;

    async function loadPdf() {
      setLoading(true);
      setErrorMsg(null);
      setAuthRequired(false);
      setSearchHits([]);
      setPageTextHint('');

      try {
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
        if (!resp.ok) {
          throw new Error(`無法載入 PDF（HTTP ${resp.status}）`);
        }

        const buffer = await resp.arrayBuffer();
        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
        activeDoc = await loadingTask.promise;
        if (cancelled) {
          await (activeDoc as { destroy?: () => Promise<void> }).destroy?.();
          return;
        }
        pdfDocRef.current = activeDoc;
        setNumPages(activeDoc.numPages);
        const startPage = Math.min(activeDoc.numPages, Math.max(1, initialPage));
        setPageNumber(startPage);
        setJumpValue(String(startPage));
        setLoading(false);
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'PDF 載入失敗');
          setLoading(false);
        }
      }
    }

    if (!isAuthenticated) {
      setAuthRequired(true);
      setLoading(false);
      return;
    }

    void loadPdf();

    return () => {
      cancelled = true;
      if (activeDoc) {
        void (activeDoc as { destroy?: () => Promise<void> }).destroy?.();
      }
      pdfDocRef.current = null;
    };
  }, [streamUrl, isAuthenticated]);

  // Render active page to canvas
  useEffect(() => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    if (!doc || !canvas || loading || authRequired || errorMsg) return;

    let renderCancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    async function renderPage() {
      try {
        const page = await doc!.getPage(pageNumber);
        if (renderCancelled) return;

        let effectiveScale = scale;
        if (fitWidth && containerRef.current) {
          const baseVp = page.getViewport({ scale: 1 });
          const avail = Math.max(320, containerRef.current.clientWidth - 48);
          effectiveScale = Math.min(2.2, Math.max(0.6, avail / baseVp.width));
        }

        const viewport = page.getViewport({ scale: effectiveScale });
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas!.width = Math.floor(viewport.width * dpr);
        canvas!.height = Math.floor(viewport.height * dpr);
        canvas!.style.width = `${Math.floor(viewport.width)}px`;
        canvas!.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas!.getContext('2d');
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        renderTask = page.render({ canvasContext: ctx, viewport, canvas: canvas! });
        await renderTask.promise;

        // Extract plain text snippet for screen readers & quick search check
        const tc = await page.getTextContent();
        if (!renderCancelled) {
          const joined = tc.items
            .map((it) => ('str' in it ? it.str : ''))
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          setPageTextHint(joined ? joined.slice(0, 180) : '（此頁為影像掃描排版或純圖片頁，無內嵌文字層）');
        }
      } catch (err) {
        if (!renderCancelled && err instanceof Error && !err.message.includes('Rendering cancelled')) {
          setErrorMsg(err.message);
        }
      }
    }

    void renderPage();

    return () => {
      renderCancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [pageNumber, scale, fitWidth, loading, authRequired, errorMsg, numPages]);

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = parseInt(jumpValue, 10);
    if (!Number.isNaN(n) && numPages > 0) {
      const clamped = Math.min(numPages, Math.max(1, n));
      setPageNumber(clamped);
      setJumpValue(String(clamped));
    }
  };

  const handlePdfSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const doc = pdfDocRef.current;
    const q = searchTerm.trim().toLowerCase();
    if (!doc || !q) {
      setSearchHits([]);
      return;
    }

    setSearching(true);
    const hits: Array<{ page: number; excerpt: string }> = [];
    try {
      for (let p = 1; p <= doc.numPages; p++) {
        const page = await doc.getPage(p);
        const tc = await page.getTextContent();
        const text = tc.items
          .map((it) => ('str' in it ? it.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ');
        const idx = text.toLowerCase().indexOf(q);
        if (idx !== -1) {
          const start = Math.max(0, idx - 20);
          const end = Math.min(text.length, idx + q.length + 40);
          hits.push({ page: p, excerpt: text.slice(start, end) });
        }
      }
      setSearchHits(hits);
      setCurrentHitIdx(0);
      if (hits.length > 0) {
        setPageNumber(hits[0].page);
        setJumpValue(String(hits[0].page));
      }
    } finally {
      setSearching(false);
    }
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      try {
        await el.requestFullscreen();
        setIsFullscreen(true);
      } catch {
        setIsFullscreen(false);
      }
    } else {
      await document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  return (
    <div
      ref={containerRef}
      data-testid="pdf-viewer-panel"
      style={{
        border: '1px solid var(--border-default)',
        borderRadius: '12px',
        backgroundColor: '#FFFFFF',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <FileText size={18} color="#BDA77E" style={{ flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '14px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {asset.title}
            </div>
            <div style={{ fontSize: '11px', color: '#D9E2EA' }}>
              檔名：{asset.fileName} · 大小：{formatBytes(asset.fileSizeBytes)} ·{' '}
              {asset.category === 'HANDOUT_PDF' ? '教師講義' : asset.category === 'OTHER_CERT' ? '跨職類待複核參考檔' : '官方公告檔案'}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {isAuthenticated && (
            <a
              href={downloadUrl}
              download={asset.fileName}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '6px 10px',
                borderRadius: '6px',
                backgroundColor: '#BDA77E',
                color: '#1E293B',
                fontSize: '12px',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              <Download size={14} />
              <span>下載 PDF</span>
            </a>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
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

      {/* Controls Toolbar */}
      <div
        style={{
          padding: '10px 14px',
          backgroundColor: '#F8FAFC',
          borderBottom: '1px solid #E2E8F0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        {/* Page Navigation */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={pageNumber <= 1 || loading || authRequired}
            onClick={() => {
              const next = Math.max(1, pageNumber - 1);
              setPageNumber(next);
              setJumpValue(String(next));
            }}
            aria-label="上一頁"
          >
            <ChevronLeft size={15} />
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
                padding: '4px 6px',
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
            onClick={() => {
              const next = Math.min(numPages, pageNumber + 1);
              setPageNumber(next);
              setJumpValue(String(next));
            }}
            aria-label="下一頁"
          >
            <ChevronRight size={15} />
          </button>
        </div>

        {/* Zoom + Fit Width */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setFitWidth(false);
              setScale((s) => Math.max(0.6, Number((s - 0.2).toFixed(2))));
            }}
            aria-label="縮小"
          >
            <ZoomOut size={14} />
          </button>
          <span style={{ fontSize: '12px', fontWeight: 600, minWidth: '58px', textAlign: 'center' }}>
            {fitWidth ? '符合寬度' : `${Math.round(scale * 100)}%`}
          </span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              setFitWidth(false);
              setScale((s) => Math.min(2.4, Number((s + 0.2).toFixed(2))));
            }}
            aria-label="放大"
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className={`btn btn-sm ${fitWidth ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setFitWidth((prev) => !prev)}
          >
            適應寬度
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? '離開全螢幕' : '全螢幕檢視'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>

        {/* In-PDF Text Search */}
        <form onSubmit={handlePdfSearch} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <input
            type="text"
            placeholder="搜尋 PDF 文字內容..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              padding: '5px 8px',
              fontSize: '12px',
              borderRadius: '4px',
              border: '1px solid #CBD5E1',
              width: '170px',
            }}
          />
          <button type="submit" className="btn btn-outline btn-sm" disabled={searching || authRequired}>
            {searching ? <Loader2 size={13} /> : <Search size={13} />}
            <span style={{ marginLeft: '4px' }}>搜尋</span>
          </button>
          {searchHits.length > 0 && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                const nextIdx = (currentHitIdx + 1) % searchHits.length;
                setCurrentHitIdx(nextIdx);
                const p = searchHits[nextIdx].page;
                setPageNumber(p);
                setJumpValue(String(p));
              }}
            >
              下一筆 ({currentHitIdx + 1}/{searchHits.length})
            </button>
          )}
        </form>
      </div>

      {/* Canvas Viewport */}
      <div
        style={{
          padding: '20px',
          backgroundColor: '#E2E8F0',
          minHeight: '420px',
          maxHeight: isFullscreen ? 'calc(100vh - 135px)' : '680px',
          overflow: 'auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: loading || authRequired || errorMsg ? 'center' : 'flex-start',
        }}
      >
        {authRequired ? (
          <div
            style={{
              backgroundColor: '#FFFFFF',
              padding: '28px',
              borderRadius: '10px',
              textAlign: 'center',
              maxWidth: '420px',
              border: '1px solid #CBD5E1',
            }}
          >
            <Lock size={32} color="#5A7D6C" style={{ margin: '0 auto 10px' }} />
            <h4 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '6px' }}>
              講義與題庫 PDF 需登入檢視
            </h4>
            <p style={{ fontSize: '13px', color: '#475569', marginBottom: '14px' }}>
              為保障官方試題與老師教學講義授權安全，PDF 串流僅開放已登入學員／教師存取。
            </p>
            {onRequireLogin && (
              <button type="button" className="btn btn-primary btn-sm" onClick={onRequireLogin}>
                立即登入帳號
              </button>
            )}
          </div>
        ) : errorMsg ? (
          <div style={{ backgroundColor: '#FEF2F2', color: '#991B1B', padding: '16px 20px', borderRadius: '8px', border: '1px solid #FECACA', fontSize: '13px' }}>
            {errorMsg}
          </div>
        ) : (
          <>
            {loading && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#334155', fontSize: '14px', padding: '24px' }}>
                <Loader2 size={18} />
                <span>載入 PDF 文件中...</span>
              </div>
            )}
            <canvas
              ref={canvasRef}
              style={{
                display: loading ? 'none' : 'block',
                backgroundColor: '#FFFFFF',
                boxShadow: '0 4px 16px rgba(15, 23, 42, 0.16)',
              }}
            />
          </>
        )}
      </div>

      {/* Footer Page Text Hint (helpful for scanned PDFs transparency) */}
      {!authRequired && !errorMsg && pageTextHint && (
        <div
          style={{
            padding: '8px 14px',
            backgroundColor: '#F8FAFC',
            borderTop: '1px solid #E2E8F0',
            fontSize: '11px',
            color: '#64748B',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <ScanSearch size={13} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            第 {pageNumber} 頁文字預覽：{pageTextHint}
          </span>
        </div>
      )}
    </div>
  );
};
