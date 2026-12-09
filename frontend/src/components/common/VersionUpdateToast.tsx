import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { checkLatestBuildVersion } from '../../utils/buildVersion';

const CHECK_THROTTLE_MS = 5 * 60 * 1000;

export const VersionUpdateToast: React.FC = () => {
  const [updateSha, setUpdateSha] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const lastCheckedRef = useRef<number>(0);

  useEffect(() => {
    let active = true;

    const runCheck = async () => {
      const now = Date.now();
      if (now - lastCheckedRef.current < CHECK_THROTTLE_MS) return;
      lastCheckedRef.current = now;

      const res = await checkLatestBuildVersion();
      if (active && res.hasUpdate && res.remoteSha) {
        setUpdateSha(res.remoteSha);
      }
    };

    const initialTimer = window.setTimeout(() => {
      void runCheck();
    }, 3000);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runCheck();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      active = false;
      window.clearTimeout(initialTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  if (!updateSha || dismissed) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="ctk-version-update-banner"
      style={{
        position: 'fixed',
        bottom: 'max(16px, env(safe-area-inset-bottom))',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 1180,
        width: 'min(480px, calc(100vw - 24px))',
        backgroundColor: '#26343D',
        color: '#F5F2EA',
        border: '1px solid rgba(189, 167, 126, 0.65)',
        borderRadius: '14px',
        padding: '12px 14px',
        boxShadow: '0 14px 32px rgba(15, 23, 42, 0.28)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px',
        flexWrap: 'wrap',
      }}
    >
      <div style={{ fontSize: '12px', lineHeight: 1.5, flex: '1 1 220px' }}>
        <strong style={{ color: '#E8C98E' }}>偵測到網站新版本（v.{updateSha}）</strong>
        <div style={{ color: '#D9E2EA' }}>
          重新整理即可載入最新介面，您的本機暫存與學習紀錄不會清除。
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
        <button
          type="button"
          className="btn btn-gold btn-sm"
          onClick={() => window.location.reload()}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
        >
          <RefreshCw size={13} />
          <span>立即更新</span>
        </button>
        <button
          type="button"
          aria-label="關閉版本更新提醒"
          onClick={() => setDismissed(true)}
          style={{
            color: '#CBD5E1',
            padding: '6px',
            borderRadius: '6px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
};
