import React, { useEffect, useState } from 'react';
import { Menu, X, LogOut, User as UserIcon, Search } from 'lucide-react';
import { useAuth, useRouter } from '../../app/providers';
import { ZhiqLogo } from '../ui/ZhiqLogo';
import { Badge, Button, GlassCard } from '../ui/Primitives';
import { CommandPaletteModal } from '../ui/MotionPrimitives';
import { apiRequest } from '../../lib/api';

const NAV_ITEMS = [
  { label: '首頁', path: '/' },
  { label: '功能介紹', path: '/features' },
  { label: '題庫中心', path: '/question-banks' },
  { label: '教材中心', path: '/materials' },
  { label: '練習與模擬考', path: '/practice' },
  { label: 'AI 工作室', path: '/ai-assistant' },
  { label: '知識地圖', path: '/knowledge-map' },
  { label: '學習中心', path: '/learning' },
];

export const Shell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { path, navigate } = useRouter();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [showCookieBanner, setShowCookieBanner] = useState(false);
  const [cookieAnalytics, setCookieAnalytics] = useState(false);
  const [cookieCustomOpen, setCookieCustomOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.localStorage.getItem('zhiq_cookie_consent')) {
      setShowCookieBanner(true);
    }
  }, []);

  const saveCookieConsent = async (functional: boolean, analytics: boolean) => {
    window.localStorage.setItem(
      'zhiq_cookie_consent',
      JSON.stringify({ necessary: true, functional, analytics, updatedAt: new Date().toISOString() })
    );
    setShowCookieBanner(false);
    setCookieCustomOpen(false);
    if (user) {
      try {
        await apiRequest('/api/v1/auth/me', {
          method: 'PATCH',
          body: JSON.stringify({ cookieFunctional: functional, cookieAnalytics: analytics }),
        });
      } catch {
        // non-blocking
      }
    }
  };

  const handleLink = (to: string) => {
    setMobileOpen(false);
    navigate(to);
  };

  return (
    <div className="zhiq-shell-bg" style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <header className={`zhiq-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div
          className="page-container"
          style={{
            height: scrolled ? 60 : 72,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            transition: 'height 180ms ease',
          }}
        >
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleLink('/');
            }}
          >
            <ZhiqLogo size={scrolled ? 'sm' : 'md'} />
          </a>

          <nav className="zhiq-desktop-nav" aria-label="主導覽列">
            {NAV_ITEMS.map((item) => {
              const active = path === item.path;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    handleLink(item.path);
                  }}
                  style={{
                    padding: '7px 12px',
                    borderRadius: 12,
                    fontSize: 14,
                    fontWeight: active ? 700 : 500,
                    backgroundColor: active ? '#DCEAF3' : 'transparent',
                    color: active ? '#344653' : '#5A6D7A',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {item.label}
                </a>
              );
            })}
            {(user?.role === 'EDUCATOR' || user?.role === 'ADMIN') && (
              <a
                href="/teacher"
                onClick={(e) => {
                  e.preventDefault();
                  handleLink('/teacher');
                }}
                style={{
                  padding: '7px 12px',
                  borderRadius: 12,
                  fontSize: 14,
                  fontWeight: path.startsWith('/teacher') ? 700 : 500,
                  backgroundColor: path.startsWith('/teacher') ? '#DCEAF3' : 'transparent',
                  whiteSpace: 'nowrap',
                }}
              >
                教師中心
              </a>
            )}
            {user?.role === 'ADMIN' && (
              <a
                href="/admin"
                onClick={(e) => {
                  e.preventDefault();
                  handleLink('/admin');
                }}
                style={{
                  padding: '7px 12px',
                  borderRadius: 12,
                  fontSize: 14,
                  fontWeight: path.startsWith('/admin') ? 700 : 500,
                  backgroundColor: path.startsWith('/admin') ? '#EAE6F7' : 'transparent',
                  whiteSpace: 'nowrap',
                }}
              >
                管理後台
              </a>
            )}
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Button
              size="sm"
              variant="ghost"
              aria-label="全站快速搜尋"
              onClick={() => setCmdOpen(true)}
            >
              <Search size={14} />
              <span className="zhiq-desktop-only">搜尋 (Ctrl+K)</span>
            </Button>

            {user ? (
              <>
                <span className="zhiq-desktop-only">
                  <Badge tone="mint">
                    <UserIcon size={13} style={{ marginRight: 5 }} />
                    {user.nickname}
                  </Badge>
                </span>
                <Button size="sm" variant="ghost" onClick={logout}>
                  <LogOut size={14} /> 登出
                </Button>
              </>
            ) : (
              <>
                <Button size="sm" variant="ghost" onClick={() => handleLink('/login')}>
                  登入
                </Button>
                <Button size="sm" variant="primary" onClick={() => handleLink('/register')}>
                  免費註冊
                </Button>
              </>
            )}

            <button
              type="button"
              aria-label="開啟選單"
              className="zhiq-mobile-toggle"
              onClick={() => setMobileOpen((v) => !v)}
              style={{
                padding: 8,
                borderRadius: 10,
                border: '1px solid #DCEAF3',
                background: '#FFFFFF',
                color: '#344653',
                cursor: 'pointer',
              }}
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div
            style={{
              padding: '12px 20px 18px',
              background: 'rgba(255,255,255,0.97)',
              borderTop: '1px solid #DCEAF3',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            {NAV_ITEMS.map((item) => (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleLink(item.path);
                }}
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  backgroundColor: path === item.path ? '#DCEAF3' : 'transparent',
                  fontWeight: 600,
                }}
              >
                {item.label}
              </a>
            ))}
            <a href="/about" onClick={(e) => { e.preventDefault(); handleLink('/about'); }} style={{ padding: '10px 12px', fontWeight: 600 }}>
              關於知趣
            </a>
            <a href="/teacher" onClick={(e) => { e.preventDefault(); handleLink('/teacher'); }} style={{ padding: '10px 12px', fontWeight: 600 }}>
              教師中心
            </a>
            <a href="/admin" onClick={(e) => { e.preventDefault(); handleLink('/admin'); }} style={{ padding: '10px 12px', fontWeight: 600 }}>
              管理後台
            </a>
          </div>
        )}
      </header>

      <main className="page-container" style={{ flex: 1, paddingTop: 28, paddingBottom: 64 }}>
        {children}
      </main>

      <footer
        style={{
          borderTop: '1px solid #DCEAF3',
          backgroundColor: 'rgba(239, 245, 248, 0.82)',
          padding: '44px 0',
        }}
      >
        <div
          className="page-container"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 28,
          }}
        >
          <div>
            <ZhiqLogo size="md" />
            <p className="zhiq-muted" style={{ fontSize: 13.5, marginTop: 12 }}>
              問題有去處，學習更知趣。
              <br />
              AI-Powered Personal Learning Platform
            </p>
          </div>
          <div>
            <h4 style={{ margin: '0 0 10px', fontSize: 14 }}>核心功能</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13.5 }}>
              <a href="/question-banks" onClick={(e) => { e.preventDefault(); handleLink('/question-banks'); }}>題庫中心</a>
              <a href="/materials" onClick={(e) => { e.preventDefault(); handleLink('/materials'); }}>教材中心</a>
              <a href="/practice" onClick={(e) => { e.preventDefault(); handleLink('/practice'); }}>練習與模擬考</a>
              <a href="/ai-assistant" onClick={(e) => { e.preventDefault(); handleLink('/ai-assistant'); }}>AI 學習工作室</a>
              <a href="/knowledge-map" onClick={(e) => { e.preventDefault(); handleLink('/knowledge-map'); }}>知識地圖</a>
              <a href="/teacher" onClick={(e) => { e.preventDefault(); handleLink('/teacher'); }}>教師中心</a>
            </div>
          </div>
          <div>
            <h4 style={{ margin: '0 0 10px', fontSize: 14 }}>關於與政策</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13.5 }}>
              <a href="/about" onClick={(e) => { e.preventDefault(); handleLink('/about'); }}>關於知趣</a>
              <a href="/privacy" onClick={(e) => { e.preventDefault(); handleLink('/privacy'); }}>隱私權政策</a>
              <a href="/security" onClick={(e) => { e.preventDefault(); handleLink('/security'); }}>資訊安全與資料保護</a>
              <a href="/cookies" onClick={(e) => { e.preventDefault(); handleLink('/cookies'); }}>Cookie 政策</a>
              <a href="/terms" onClick={(e) => { e.preventDefault(); handleLink('/terms'); }}>使用條款</a>
              <button
                type="button"
                onClick={() => setShowCookieBanner(true)}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  textAlign: 'left',
                  color: '#344653',
                  fontSize: 13.5,
                  cursor: 'pointer',
                  textDecoration: 'underline',
                }}
              >
                管理 Cookie 偏好
              </button>
            </div>
          </div>
        </div>
      </footer>

      <CommandPaletteModal open={cmdOpen} onClose={() => setCmdOpen(false)} />

      {showCookieBanner && (
        <div
          style={{
            position: 'fixed',
            bottom: 16,
            right: 16,
            left: 16,
            zIndex: 60,
            maxWidth: 440,
            marginLeft: 'auto',
          }}
        >
          <GlassCard style={{ background: 'rgba(255,255,255,0.96)' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <strong style={{ fontSize: 15 }}>Cookie 與隱私偏好設定</strong>
              <p className="zhiq-muted" style={{ margin: 0, fontSize: 13 }}>
                知趣 ZHIQ 使用必要 Cookie 維持登入 Session 與 CSRF 安全防護；分析型 Cookie 僅於您明確同意後啟用。
              </p>
              {cookieCustomOpen && (
                <label style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={cookieAnalytics}
                    onChange={(e) => setCookieAnalytics(e.target.checked)}
                  />
                  允許學習體驗分析 Cookie（可隨時撤回）
                </label>
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <Button size="sm" onClick={() => saveCookieConsent(true, true)}>
                  同意全部
                </Button>
                <Button size="sm" variant="secondary" onClick={() => saveCookieConsent(true, false)}>
                  拒絕非必要 Cookie
                </Button>
                {cookieCustomOpen ? (
                  <Button size="sm" variant="ghost" onClick={() => saveCookieConsent(true, cookieAnalytics)}>
                    儲存自訂設定
                  </Button>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setCookieCustomOpen(true)}>
                    自訂偏好
                  </Button>
                )}
              </div>
            </div>
          </GlassCard>
        </div>
      )}

      <style>{`
        .zhiq-desktop-nav {
          display: flex;
          align-items: center;
          gap: 4px;
        }
        .zhiq-mobile-toggle {
          display: none;
        }
        @media (max-width: 1080px) {
          .zhiq-desktop-nav, .zhiq-desktop-only {
            display: none !important;
          }
          .zhiq-mobile-toggle {
            display: inline-flex;
          }
        }
      `}</style>
    </div>
  );
};
