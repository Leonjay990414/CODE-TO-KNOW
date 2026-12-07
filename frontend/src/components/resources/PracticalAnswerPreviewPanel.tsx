import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Maximize2,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { getPracticalAnswerSpec } from '../../data/practicalAnswerCatalog';
import { resolveResourceUrl } from '../../services/api';

interface PracticalAnswerPreviewPanelProps {
  taskNumber: number;
  initialEdition?: 'answer' | 'teaching';
  compact?: boolean;
}

export const PracticalAnswerPreviewPanel: React.FC<PracticalAnswerPreviewPanelProps> = ({
  taskNumber,
  initialEdition = 'answer',
  compact = false,
}) => {
  const spec = getPracticalAnswerSpec(taskNumber);
  const [edition, setEdition] = useState<'answer' | 'teaching'>(initialEdition);
  const [viewportMode, setViewportMode] = useState<'desktop' | 'mobile'>('desktop');
  const [reloadTick, setReloadTick] = useState<number>(0);
  const [zoomOpen, setZoomOpen] = useState<boolean>(false);
  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadErrorMsg, setLoadErrorMsg] = useState<string>('');

  const previewUrl = resolveResourceUrl(
    `/api/resources/preview/${edition}/${taskNumber}/${spec.entryFile}`
  );
  const iframeSrc = `${previewUrl}${reloadTick > 0 ? `?v=${reloadTick}` : ''}`;

  const verifyEntryEndpoint = useCallback(async () => {
    setLoadStatus('loading');
    setLoadErrorMsg('');
    try {
      const resp = await fetch(previewUrl, { method: 'GET', cache: 'no-store' });
      if (!resp.ok) {
        setLoadStatus('error');
        setLoadErrorMsg(`預覽端點回應異常（HTTP ${resp.status}），請確認後端靜態資源服務是否啟動。`);
        return;
      }
      setLoadStatus('ready');
    } catch (err) {
      setLoadStatus('error');
      setLoadErrorMsg(
        err instanceof Error ? `無法連線預覽服務：${err.message}` : '無法載入預覽頁面，請稍後重試。'
      );
    }
  }, [previewUrl]);

  useEffect(() => {
    void verifyEntryEndpoint();
  }, [verifyEntryEndpoint, reloadTick]);

  const handleReload = () => {
    setReloadTick((t) => t + 1);
  };

  const renderFrameArea = (isModal: boolean) => {
    const targetWidth = viewportMode === 'mobile' ? '375px' : '1024px';
    const targetHeight = isModal ? '680px' : compact ? '520px' : '640px';

    if (loadStatus === 'error') {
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
            答案靜態網站預覽載入失敗
          </div>
          <div style={{ fontSize: '13px', marginBottom: '14px' }}>{loadErrorMsg}</div>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleReload}>
            <RefreshCw size={14} />
            <span style={{ marginLeft: '5px' }}>重新嘗試載入</span>
          </button>
        </div>
      );
    }

    return (
      <div
        style={{
          backgroundColor: '#E2E8F0',
          borderRadius: '10px',
          padding: viewportMode === 'mobile' ? '14px 8px' : '10px',
          overflowX: 'auto',
          display: 'flex',
          justifyContent: viewportMode === 'mobile' ? 'center' : 'flex-start',
        }}
      >
        <div
          style={{
            width: targetWidth,
            maxWidth: viewportMode === 'mobile' ? '375px' : '1024px',
            minWidth: viewportMode === 'mobile' ? '320px' : 'min(100%, 980px)',
            margin: '0 auto',
            borderRadius: viewportMode === 'mobile' ? '18px' : '6px',
            border: viewportMode === 'mobile' ? '6px solid #1E293B' : '1px solid #94A3B8',
            backgroundColor: '#FFFFFF',
            overflow: 'hidden',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.12)',
          }}
        >
          <iframe
            key={`${edition}-${taskNumber}-${reloadTick}`}
            data-testid={`practical-answer-iframe-${taskNumber}`}
            title={`${spec.groupLabel}（${spec.taskCode}）標準答案預覽`}
            src={iframeSrc}
            sandbox="allow-scripts allow-forms allow-modals allow-popups"
            onLoad={() => setLoadStatus('ready')}
            onError={() => {
              setLoadStatus('error');
              setLoadErrorMsg('預覽框架觸發載入錯誤，請點擊「重新載入」。');
            }}
            style={{
              width: '100%',
              height: targetHeight,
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Security & Origin Isolation Notice */}
      <div
        style={{
          padding: '12px 16px',
          borderRadius: '12px',
          backgroundColor: '#EEF5F0',
          border: '1px solid #B7D4C3',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: '1 1 340px' }}>
          <ShieldCheck size={18} color="#2E5B45" style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ fontSize: '12px', color: '#1F3D2E', lineHeight: 1.6 }}>
            <strong>唯讀參考答案安全隔離預覽：</strong>
            來源為 <code>{spec.sourceAnswerFolder}</code>（首頁實測為 <code>{spec.entryFile}</code>，共{' '}
            {spec.fileSummary.htmlCount} 頁 HTML / {spec.fileSummary.imageCount} 張圖）。
            內嵌預覽與新分頁皆套用 <code>CSP sandbox</code>（不含 <code>allow-same-origin</code>），完全無法讀取平台 Cookie、登入身分、後台 API 或覆寫您的實作沙盒。
          </div>
        </div>

        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn btn-sm ${edition === 'answer' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setEdition('answer')}
            data-testid="preview-edition-answer"
          >
            官方原版答案 (唯讀)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${edition === 'teaching' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setEdition('teaching')}
            data-testid="preview-edition-teaching"
          >
            教學勘誤對照版
          </button>
        </div>
      </div>

      {/* Controls Toolbar */}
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
          <button
            type="button"
            className={`btn btn-sm ${viewportMode === 'desktop' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setViewportMode('desktop')}
          >
            <Monitor size={14} />
            <span style={{ marginLeft: '4px' }}>桌機 1024px</span>
          </button>
          <button
            type="button"
            className={`btn btn-sm ${viewportMode === 'mobile' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setViewportMode('mobile')}
          >
            <Smartphone size={14} />
            <span style={{ marginLeft: '4px' }}>手機 375px 檢視</span>
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleReload}>
            <RefreshCw size={14} />
            <span style={{ marginLeft: '4px' }}>重新載入</span>
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setZoomOpen(true)}>
            <Maximize2 size={14} />
            <span style={{ marginLeft: '4px' }}>放大全覽</span>
          </button>
          <a
            href={previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid={`open-answer-new-tab-${taskNumber}`}
            className="btn btn-primary btn-sm"
            style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
          >
            <ExternalLink size={14} />
            <span>在新分頁中開啟</span>
          </a>
        </div>
      </div>

      {/* Live Preview Iframe Container */}
      {renderFrameArea(false)}

      {/* Interactive Sub-Pages Quick Reference Strip */}
      <div
        style={{
          padding: '12px 14px',
          borderRadius: '12px',
          backgroundColor: '#FFFFFF',
          border: '1px solid #E2E8F0',
        }}
      >
        <div style={{ fontSize: '12px', fontWeight: 800, color: '#26343D', marginBottom: '8px' }}>
          可直接於上方預覽畫面互動切換的子頁面清單（共 {spec.subPages.length} 個 HTML 檔）：
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {spec.subPages.map((p) => (
            <div
              key={p.relPath}
              style={{
                padding: '6px 10px',
                borderRadius: '8px',
                backgroundColor: '#F5F2EA',
                border: '1px solid #D9D2C4',
                fontSize: '12px',
              }}
            >
              <code style={{ fontWeight: 700, color: '#26343D' }}>{p.relPath}</code>
              <span style={{ color: '#475569', marginLeft: '6px' }}>— {p.role}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Fullscreen Zoom Modal */}
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${spec.groupLabel} 標準答案放大預覽`}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.78)',
            zIndex: 1250,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              width: 'min(1140px, 100%)',
              maxHeight: '94vh',
              overflowY: 'auto',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div>
                <h3 style={{ fontSize: '18px', fontWeight: 800, color: '#26343D', margin: 0 }}>
                  {spec.groupLabel}（{spec.taskCode}）— {spec.homepageTitle}（放大檢視）
                </h3>
                <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                  目前顯示：{edition === 'answer' ? '官方原版答案 (唯讀)' : '教學勘誤對照版'} · 已啟用 null-origin CSP 隔離
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline btn-sm"
                  style={{ textDecoration: 'none' }}
                >
                  <ExternalLink size={14} /> 新分頁開啟
                </a>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setZoomOpen(false)}>
                  <X size={15} /> 關閉
                </button>
              </div>
            </div>
            {renderFrameArea(true)}
          </div>
        </div>
      )}
    </div>
  );
};
