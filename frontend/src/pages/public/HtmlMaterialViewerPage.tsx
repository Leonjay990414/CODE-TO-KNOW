import React, { useEffect, useState } from 'react';
import { ArrowLeft, ShieldCheck, FileCode2, Lock } from 'lucide-react';
import { Navbar } from '../../components/Navbar';
import { Footer } from '../../components/Footer';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import { adminApi, AdminHtmlMaterialItem } from '../../services/api';
import { HTML_PREVIEW_SANDBOX_ATTR } from '../../utils/htmlPreviewUtils';

interface HtmlMaterialViewerPageProps {
  slug: string;
  onOpenTeacherApply?: () => void;
}

export const HtmlMaterialViewerPage: React.FC<HtmlMaterialViewerPageProps> = ({
  slug,
  onOpenTeacherApply,
}) => {
  const { openAuth, user } = useAuth();
  const { goToHome, navigate } = useNavigation();
  const isAuthenticated = Boolean(user);
  const [meta, setMeta] = useState<AdminHtmlMaterialItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [requiresAuth, setRequiresAuth] = useState(false);

  const previewFlag = window.location.hash.includes('preview=1');

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setErrorMsg(null);
    setRequiresAuth(false);

    adminApi
      .getPublicHtmlMaterialMeta(slug, previewFlag)
      .then((res) => {
        if (!mounted) return;
        if (res.success && res.data) {
          setMeta(res.data);
        } else {
          if (res.error?.code === 'AUTHENTICATION_REQUIRED') {
            setRequiresAuth(true);
          }
          setErrorMsg(res.error?.message || '無法開啟指定的 HTML 數位教材');
        }
      })
      .catch(() => {
        if (mounted) setErrorMsg('連線至教材服務失敗');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [slug, isAuthenticated, previewFlag]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--surface-base)' }}>
      <Navbar onOpenAuth={openAuth} onOpenTeacherApply={onOpenTeacherApply} />

      <main style={{ flex: 1, width: '100%', maxWidth: '1440px', margin: '0 auto', padding: '16px 20px 32px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div className="card" style={{ padding: '14px 18px', backgroundColor: '#FFFFFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('#resources')}>
              <ArrowLeft size={14} /> 返回教材中心
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileCode2 size={18} color="#526B7B" />
              <div>
                <h1 style={{ fontWeight: 700, fontSize: '16px', margin: 0 }}>{meta ? meta.title : `HTML 教材 (${slug})`}</h1>
                {meta?.description && <div style={{ fontSize: '12px', color: '#64748B' }}>{meta.description}</div>}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
            {meta && <span className="badge badge-slate">v{meta.version} · {meta.category}</span>}
            <span className="badge badge-gold" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <ShieldCheck size={12} /> 獨立沙盒執行環境 (null-origin)
            </span>
          </div>
        </div>

        {loading ? (
          <div className="card" style={{ padding: '48px', textAlign: 'center', backgroundColor: '#FFFFFF' }}>
            載入 HTML 互動教材中...
          </div>
        ) : requiresAuth ? (
          <div className="card" style={{ padding: '42px', textAlign: 'center', backgroundColor: '#FFFFFF' }}>
            <Lock size={34} color="#7C663D" style={{ margin: '0 auto 10px' }} />
            <h2 style={{ fontSize: '18px', fontWeight: 700, margin: '0 0 8px' }}>此 HTML 教材需登入帳號後方可閱覽</h2>
            <p style={{ fontSize: '13px', color: '#64748B', marginBottom: '16px' }}>{errorMsg}</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => openAuth('login')}>
              立即登入閱覽
            </button>
          </div>
        ) : errorMsg || !meta ? (
          <div className="card" style={{ padding: '42px', textAlign: 'center', backgroundColor: '#FEF2F2', color: '#991B1B' }}>
            <p style={{ marginBottom: '12px', fontWeight: 600 }}>{errorMsg || '找不到指定的教材頁面'}</p>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => goToHome()}>回到首頁</button>
          </div>
        ) : (
          <div
            className="ctk-html-preview-stage"
            style={{
              width: '100%',
              maxWidth: '100%',
              maxHeight: '78vh',
              overflow: 'auto',
              WebkitOverflowScrolling: 'touch',
              touchAction: 'pan-x pan-y',
              minHeight: 0,
              border: '1px solid var(--border-default)',
              borderRadius: '14px',
              backgroundColor: '#FFFFFF',
            }}
          >
            <iframe
              title={meta.title}
              src={meta.isolatedRenderUrl}
              sandbox={HTML_PREVIEW_SANDBOX_ATTR}
              scrolling="yes"
              style={{
                width: '100%',
                minWidth: '100%',
                height: '76vh',
                minHeight: '620px',
                border: 'none',
                display: 'block',
                backgroundColor: '#FFFFFF',
              }}
            />
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};
