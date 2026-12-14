import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ExternalLink,
  Laptop,
  Maximize2,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';
import { HTML_PREVIEW_SANDBOX_ATTR } from '../../utils/htmlPreviewUtils';

export type PreviewViewportMode = 'desktop' | 'tablet' | 'mobile' | 'full';

interface IsolatedHtmlPreviewPaneProps {
  title: string;
  src?: string;
  srcDoc?: string;
  frameKey?: string | number;
  viewportMode: PreviewViewportMode;
  onViewportChange: (mode: PreviewViewportMode) => void;
  allowFullMode?: boolean;
  onReload: () => void;
  fullPageUrl?: string;
  onOpenFullPage?: () => void | Promise<void>;
  openingFullPage?: boolean;
  onBackToMaterials?: () => void;
  backLabel?: string;
  loadStatus?: 'loading' | 'ready' | 'error';
  errorMessage?: string | null;
  onLoadSuccess?: () => void;
  onLoadError?: () => void;
  iframeTestId?: string;
  iframeRef?: React.RefObject<HTMLIFrameElement>;
  zoomIframeRef?: React.RefObject<HTMLIFrameElement>;
  openFullPageTestId?: string;
  minHeight?: string;
  toolbarExtra?: React.ReactNode;
  securityNote?: string;
  modalTitle?: string;
  modalSubtitle?: string;
  emptyPlaceholder?: string;
}

export const IsolatedHtmlPreviewPane: React.FC<IsolatedHtmlPreviewPaneProps> = ({
  title,
  src,
  srcDoc,
  frameKey,
  viewportMode,
  onViewportChange,
  allowFullMode = true,
  onReload,
  fullPageUrl,
  onOpenFullPage,
  openingFullPage = false,
  onBackToMaterials,
  backLabel = '返回教材',
  loadStatus = 'ready',
  errorMessage,
  onLoadSuccess,
  onLoadError,
  iframeTestId,
  iframeRef,
  zoomIframeRef,
  openFullPageTestId,
  minHeight = 'clamp(620px, 74vh, 900px)',
  toolbarExtra,
  securityNote,
  modalTitle,
  modalSubtitle,
  emptyPlaceholder,
}) => {
  const [zoomOpen, setZoomOpen] = useState(false);

  const getFrameBoxStyle = (): React.CSSProperties => {
    switch (viewportMode) {
      case 'mobile':
        return {
          width: '375px',
          maxWidth: '100%',
          margin: '0 auto',
          borderRadius: '18px',
          border: '6px solid #1E293B',
        };
      case 'tablet':
        return {
          width: '768px',
          maxWidth: '100%',
          margin: '0 auto',
          borderRadius: '10px',
          border: '2px solid #64748B',
        };
      case 'desktop':
        return {
          width: '1024px',
          minWidth: 'min(100%, 960px)',
          maxWidth: '100%',
          margin: '0 auto',
          borderRadius: '8px',
          border: '1px solid #94A3B8',
        };
      case 'full':
      default:
        return {
          width: '100%',
          maxWidth: '100%',
          margin: '0 auto',
          borderRadius: '8px',
          border: '1px solid #94A3B8',
        };
    }
  };

  const renderOpenFullPageControl = (compactBtn = false) => {
    if (onOpenFullPage) {
      return (
        <button
          type="button"
          className={`btn btn-sm ${compactBtn ? 'btn-outline' : 'btn-primary'}`}
          onClick={() => void onOpenFullPage()}
          disabled={openingFullPage}
          data-testid={openFullPageTestId}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
        >
          <ExternalLink size={14} />
          <span>{openingFullPage ? '準備完整頁面...' : '開啟完整頁面'}</span>
        </button>
      );
    }

    if (fullPageUrl) {
      return (
        <a
          href={fullPageUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid={openFullPageTestId}
          className={`btn btn-sm ${compactBtn ? 'btn-outline' : 'btn-primary'}`}
          style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
        >
          <ExternalLink size={14} />
          <span>開啟完整頁面</span>
        </a>
      );
    }

    return null;
  };

  const renderFrameCanvas = (isModal: boolean) => {
    if (errorMessage || loadStatus === 'error') {
      return (
        <div
          role="alert"
          style={{
            padding: '28px',
            borderRadius: '12px',
            backgroundColor: '#FEF2F2',
            border: '1px solid #FECACA',
            color: '#991B1B',
            textAlign: 'center',
          }}
        >
          <AlertTriangle size={28} style={{ margin: '0 auto 10px' }} />
          <div style={{ fontSize: '15px', fontWeight: 700, marginBottom: '6px' }}>
            HTML 網頁預覽載入失敗
          </div>
          <div style={{ fontSize: '13px', marginBottom: '14px' }}>
            {errorMessage || '找不到可顯示的 HTML 內容或相對路徑資源載入異常。'}
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={onReload}>
            <RefreshCw size={14} />
            <span style={{ marginLeft: '5px' }}>重新載入</span>
          </button>
        </div>
      );
    }

    if (loadStatus === 'loading') {
      return (
        <div
          data-testid={iframeTestId ? `${iframeTestId}-loading` : undefined}
          style={{
            padding: '44px 24px',
            borderRadius: '12px',
            backgroundColor: '#F8FAFC',
            border: '1px dashed #CBD5E1',
            color: '#475569',
            textAlign: 'center',
            fontSize: '13px',
          }}
        >
          正在驗證安全隔離預覽來源並準備內容，請稍候...
        </div>
      );
    }

    if (!src && !srcDoc) {
      return (
        <div
          style={{
            padding: '36px',
            borderRadius: '12px',
            backgroundColor: '#F8FAFC',
            border: '1px dashed #CBD5E1',
            color: '#475569',
            textAlign: 'center',
            fontSize: '13px',
          }}
        >
          {emptyPlaceholder || '目前尚未選取可預覽的 HTML 文件。'}
        </div>
      );
    }

    const frameHeight = isModal ? 'calc(92vh - 150px)' : minHeight;

    return (
      <div
        style={{
          backgroundColor: '#E2E8F0',
          borderRadius: '10px',
          padding: viewportMode === 'mobile' ? '14px 8px' : '10px',
          overflowX: 'auto',
          display: 'flex',
          justifyContent: viewportMode === 'mobile' || viewportMode === 'tablet' ? 'center' : 'flex-start',
        }}
      >
        <div
          style={{
            ...getFrameBoxStyle(),
            backgroundColor: '#FFFFFF',
            overflow: 'hidden',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
            transition: 'width 0.2s ease',
          }}
        >
          <iframe
            ref={isModal ? zoomIframeRef : iframeRef}
            key={frameKey}
            data-testid={iframeTestId}
            title={title}
            src={src}
            srcDoc={src ? undefined : srcDoc}
            sandbox={HTML_PREVIEW_SANDBOX_ATTR}
            onLoad={onLoadSuccess}
            onError={onLoadError}
            style={{
              width: '100%',
              height: frameHeight,
              minHeight: isModal ? '600px' : '540px',
              border: 'none',
              display: 'block',
              backgroundColor: '#FFFFFF',
            }}
          />
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {/* Shared Controls Toolbar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
          padding: '10px 14px',
          borderRadius: '12px',
          backgroundColor: '#F8FAFC',
          border: '1px solid #E2E8F0',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
          {onBackToMaterials && (
            <button type="button" className="btn btn-outline btn-sm" onClick={onBackToMaterials}>
              <ArrowLeft size={14} />
              <span style={{ marginLeft: '4px' }}>{backLabel}</span>
            </button>
          )}

          {toolbarExtra}

          <button
            type="button"
            className={`btn btn-sm ${viewportMode === 'desktop' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => onViewportChange('desktop')}
          >
            <Monitor size={14} />
            <span style={{ marginLeft: '4px' }}>桌機 1024px</span>
          </button>

          <button
            type="button"
            className={`btn btn-sm ${viewportMode === 'tablet' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => onViewportChange('tablet')}
          >
            <Tablet size={14} />
            <span style={{ marginLeft: '4px' }}>平板 768px</span>
          </button>

          <button
            type="button"
            className={`btn btn-sm ${viewportMode === 'mobile' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => onViewportChange('mobile')}
          >
            <Smartphone size={14} />
            <span style={{ marginLeft: '4px' }}>手機 375px</span>
          </button>

          {allowFullMode && (
            <button
              type="button"
              className={`btn btn-sm ${viewportMode === 'full' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => onViewportChange('full')}
            >
              <Laptop size={14} />
              <span style={{ marginLeft: '4px' }}>自適應滿寬</span>
            </button>
          )}

          <button type="button" className="btn btn-outline btn-sm" onClick={onReload}>
            <RefreshCw size={14} />
            <span style={{ marginLeft: '4px' }}>重新載入</span>
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setZoomOpen(true)}
            data-testid={iframeTestId ? `${iframeTestId}-zoom` : undefined}
          >
            <Maximize2 size={14} />
            <span style={{ marginLeft: '4px' }}>放大全覽</span>
          </button>

          {renderOpenFullPageControl(false)}
        </div>
      </div>

      {securityNote && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '12px',
            color: '#1F3D2E',
            backgroundColor: '#EEF5F0',
            border: '1px solid #B7D4C3',
            borderRadius: '8px',
            padding: '7px 12px',
          }}
        >
          <ShieldCheck size={15} color="#2E5B45" style={{ flexShrink: 0 }} />
          <span>{securityNote}</span>
        </div>
      )}

      {renderFrameCanvas(false)}

      {/* Fullscreen Zoom Modal */}
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={modalTitle || `${title} 放大全覽`}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.78)',
            zIndex: 1250,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '14px',
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              width: 'min(1260px, 100%)',
              maxHeight: '95vh',
              overflowY: 'auto',
              padding: '18px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#26343D', margin: 0 }}>
                  {modalTitle || `${title}（放大全覽）`}
                </h3>
                <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                  {modalSubtitle || '已啟用 null-origin CSP 隔離（禁止讀取主站 Cookie、Token 或後台）'}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={onReload}>
                  <RefreshCw size={14} /> 重新載入
                </button>
                {renderOpenFullPageControl(true)}
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setZoomOpen(false)}>
                  <X size={15} /> 關閉
                </button>
              </div>
            </div>
            {renderFrameCanvas(true)}
          </div>
        </div>
      )}
    </div>
  );
};
