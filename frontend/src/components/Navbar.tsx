import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowRight,
  UserCog,
  LogOut,
  School,
  ShieldAlert,
  Bell,
  Search,
  Bot,
  Home,
  BookOpen,
  Code2,
  FolderOpen,
} from 'lucide-react';
import { SpeedDialFab } from './motion/ExtendedMotionKit';
import { ScrollReadingProgressBar } from './motion/ScrollVisualUpgrades';
import { openCookieSettingsBanner } from './motion/EdTechMotionKit';
import { useAuth, AuthModalMode } from '../context/AuthContext';
import { useNavigation } from '../context/NavigationContext';
import { useSharedLayout } from '../context/SharedLayoutContext';
import { NotificationCenterModal } from './NotificationCenterModal';
import { UserAvatarBadge } from './UserAvatarBadge';
import { getPreferredDisplayName } from '../utils/userDisplay';
import { getUnreadCount } from '../utils/notificationStorage';
import { notificationsApi } from '../services/api';

const UNREAD_CACHE_TTL_MS = 30_000;
let unreadCache: { userId: string; count: number; fetchedAt: number } | null = null;
let unreadInflight: { userId: string; promise: Promise<number> } | null = null;

export interface NavbarProps {
  onOpenAuth?: (mode: AuthModalMode) => void;
  onOpenTeacherApply?: () => void;
  isShellHost?: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenTeacherApply, onOpenAuth, isShellHost = false }) => {
  const { hasShellNavbar } = useSharedLayout();
  if (hasShellNavbar && !isShellHost) {
    return null;
  }
  return <NavbarInner onOpenAuth={onOpenAuth} onOpenTeacherApply={onOpenTeacherApply} />;
};

const NavbarInner: React.FC<Omit<NavbarProps, 'isShellHost'>> = ({ onOpenTeacherApply, onOpenAuth }) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toolsDropdownOpen, setToolsDropdownOpen] = useState(false);
  const { user, openAuth: contextOpenAuth, openProfileSettings, logout, isDemoMode, loginAsDemo } = useAuth();
  const preferredUserLabel = getPreferredDisplayName(user, '學習者');
  const { route, navigate } = useNavigation();
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const desktopNavCapsuleRef = useRef<HTMLElement>(null);
  const hamburgerBtnRef = useRef<HTMLButtonElement>(null);
  const mobileDrawerRef = useRef<HTMLDivElement>(null);
  const prevMobileMenuOpenRef = useRef(false);
  const [navSliderStyle, setNavSliderStyle] = useState<{ left: number; width: number; opacity: number }>({
    left: 0,
    width: 0,
    opacity: 0,
  });
  const [hoveredNavHref, setHoveredNavHref] = useState<string | null>(null);

  useEffect(() => {
    const syncActiveNavPill = () => {
      const container = desktopNavCapsuleRef.current;
      if (!container) return;
      const activeEl = container.querySelector<HTMLElement>('[data-nav-active="true"]');
      if (!activeEl) {
        setNavSliderStyle((prev) => ({ ...prev, opacity: 0 }));
        return;
      }
      const left =
        activeEl.tagName === 'BUTTON' && activeEl.parentElement
          ? activeEl.parentElement.offsetLeft
          : activeEl.offsetLeft;
      setNavSliderStyle({
        left,
        width: activeEl.offsetWidth,
        opacity: 1,
      });
    };

    syncActiveNavPill();
    window.addEventListener('resize', syncActiveNavPill);
    return () => window.removeEventListener('resize', syncActiveNavPill);
  }, [route.page, hoveredNavHref]);

  useEffect(() => {
    const uid = user?.id;
    if (!uid || isDemoMode) {
      setUnreadCount(getUnreadCount(uid || 'guest'));
      return;
    }

    let cancelled = false;
    const syncUnread = (forceRefresh = false) => {
      const now = Date.now();
      if (!forceRefresh && unreadCache && unreadCache.userId === uid && now - unreadCache.fetchedAt < UNREAD_CACHE_TTL_MS) {
        setUnreadCount(unreadCache.count);
        return;
      }

      const promise =
        unreadInflight && unreadInflight.userId === uid
          ? unreadInflight.promise
          : (async () => {
              try {
                const res = await notificationsApi.list({ limit: 1 });
                if (res.success && res.data) {
                  unreadCache = { userId: uid, count: res.data.unreadCount, fetchedAt: Date.now() };
                  return res.data.unreadCount;
                }
              } catch {
                // fallback
              }
              return getUnreadCount(uid);
            })().finally(() => {
              if (unreadInflight?.userId === uid) unreadInflight = null;
            });

      unreadInflight = { userId: uid, promise };
      void promise.then((cnt) => {
        if (!cancelled) setUnreadCount(cnt);
      });
    };

    syncUnread(false);
    const onUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<{ unreadCount?: number }>).detail;
      if (typeof detail?.unreadCount === 'number') {
        unreadCache = { userId: uid, count: detail.unreadCount, fetchedAt: Date.now() };
        setUnreadCount(detail.unreadCount);
      } else {
        unreadCache = null;
        syncUnread(true);
      }
    };
    window.addEventListener('ctk:notifications-updated', onUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener('ctk:notifications-updated', onUpdated);
    };
  }, [user?.id, isDemoMode]);

  const handleOpenAuth = (mode: AuthModalMode) => {
    if (onOpenAuth) {
      onOpenAuth(mode);
    } else {
      contextOpenAuth(mode);
    }
  };

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 20) {
        setIsScrolled(true);
      } else {
        setIsScrolled(false);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Accessibility: Close mobile menu on Escape key, Focus Trap, Focus Return & Lock background scroll
  useEffect(() => {
    if (!mobileMenuOpen) {
      if (prevMobileMenuOpenRef.current) {
        hamburgerBtnRef.current?.focus();
      }
      prevMobileMenuOpenRef.current = false;
      return;
    }
    prevMobileMenuOpenRef.current = true;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      const firstLink = mobileDrawerRef.current?.querySelector<HTMLElement>('a, button');
      firstLink?.focus();
    }, 60);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMobileMenuOpen(false);
        return;
      }
      if (e.key === 'Tab' && mobileDrawerRef.current) {
        const focusables = mobileDrawerRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!toolsDropdownOpen) return;
    const handleOutside = () => setToolsDropdownOpen(false);
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setToolsDropdownOpen(false);
    };
    window.addEventListener('click', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('click', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [toolsDropdownOpen]);

  const primaryNavLinks = [
    { label: '首頁', href: '#hero' },
    { label: '使用指南', href: '#user-guide' },
    { label: '教材中心', href: '#resources' },
    { label: '證照中心', href: '#certifications' },
    { label: '學科題庫', href: '#theory' },
    { label: '術科實作', href: '#practical' },
    { label: '全真模考', href: '#mock-exam' },
  ];

  const toolsNavLinks = [
    { label: '程式沙盒', href: '#code-editor' },
    { label: 'AI 教練', href: '#ai-coach' },
    { label: '遊戲中心', href: '#games' },
    { label: '學習進度', href: '#progress' },
  ];

  const navLinks = [...primaryNavLinks, ...toolsNavLinks];

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    setToolsDropdownOpen(false);

    if (
      href.startsWith('#certifications') ||
      href.startsWith('#resources') ||
      href === '#user-guide' ||
      href === '#theory' ||
      href === '#practical' ||
      href === '#mock-exam' ||
      href.startsWith('#code-editor') ||
      href === '#ai-coach' ||
      href === '#progress' ||
      href === '#student' ||
      href === '#teacher' ||
      href === '#admin' ||
      href === '#sources' ||
      href.startsWith('#games')
    ) {
      navigate(href);
      return;
    }

    if (route.page !== 'home') {
      navigate(href);
      setTimeout(() => {
        const target = document.querySelector(href);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth' });
        }
      }, 120);
    } else {
      const target = document.querySelector(href);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const isLinkActive = (itemHref: string) => {
    if (itemHref === '#resources') {
      return (
        route.page === 'resource-hub' ||
        route.page === 'theory-resources' ||
        route.page === 'practical-resources' ||
        route.page === 'practical-checklist' ||
        route.page === 'pdf-reader'
      );
    }
    if (itemHref === '#certifications') {
      return route.page === 'certifications' || route.page === 'certification-detail' || route.page === 'web-design-demo';
    }
    if (itemHref === '#user-guide') return route.page === 'user-guide';
    if (itemHref === '#theory') return route.page === 'theory-practice';
    if (itemHref === '#practical') return route.page === 'practical-learning';
    if (itemHref === '#mock-exam') return route.page === 'mock-exam';
    if (itemHref === '#code-editor') return route.page === 'code-editor';
    if (itemHref === '#ai-coach') return route.page === 'ai-coach';
    if (itemHref === '#games') {
      return (
        route.page === 'game-center' ||
        route.page === 'code-puzzle' ||
        route.page === 'css-designer' ||
        route.page === 'bug-hunter' ||
        route.page === 'quiz-rush' ||
        route.page === 'web-builder'
      );
    }
    if (itemHref === '#progress') return route.page === 'learning-progress';
    if (itemHref === '#sources') return route.page === 'import-system';
    if (itemHref === '#hero' && route.page === 'home') return true;
    return false;
  };

  const getRoleBadge = (roles: string[] = []) => {
    const baseStyle: React.CSSProperties = {
      fontSize: '10.5px',
      padding: '2px 6px',
      whiteSpace: 'nowrap',
      flexShrink: 0,
      lineHeight: 1.2,
      display: 'inline-flex',
      alignItems: 'center',
    };
    if (roles.includes('PLATFORM_ADMIN')) {
      return <span className="badge badge-gold" data-testid="navbar-role-badge" style={baseStyle}>總管理員</span>;
    }
    if (roles.includes('ADMIN')) {
      return <span className="badge badge-gold" data-testid="navbar-role-badge" style={baseStyle}>管理員</span>;
    }
    if (roles.includes('SYSTEM_OPERATOR')) {
      return <span className="badge badge-gold" data-testid="navbar-role-badge" style={baseStyle}>系統維運</span>;
    }
    if (roles.includes('TEACHER')) {
      return <span className="badge badge-slate" data-testid="navbar-role-badge" style={baseStyle}>認證教師</span>;
    }
    return <span className="badge badge-subtle" data-testid="navbar-role-badge" style={baseStyle}>學員</span>;
  };

  return (
    <>
      <ScrollReadingProgressBar />
      <header className={`ctk-header glass-nav ${isScrolled ? 'scrolled ctk-header--shrunk' : ''}`} style={{ zIndex: 1030 }}>
        <div
          className="nav-inner-container"
          style={{
            width: '100%',
            maxWidth: '1440px',
            margin: '0 auto',
            padding: '0 clamp(12px, 1.4vw, 20px)',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
          }}
        >
          {/* Brand Logo Lockup */}
          <a
            href="#hero"
            onClick={(e) => handleNavClick(e, '#hero')}
            className="brand-logo-lockup brand-logo-interactive"
            aria-label="碼上學 CODE TO KNOW 首頁"
          >
            {/* The Folio Monogram SVG Symbol */}
            <div className="brand-logo-symbol">
              <svg viewBox="0 0 256 256" width="100%" height="100%" role="img" aria-label="碼上學 Logo">
                <path fill="#526B7B" d="M 140 48 C 84 48 40 84 40 128 C 40 172 84 208 140 208 C 149 208 156 201 156 192 C 156 183 149 176 140 176 C 102 176 70 154 70 128 C 70 102 102 80 140 80 C 149 80 156 73 156 64 C 156 55 149 48 140 48 Z"/>
                <path fill="#8FA9B8" d="M 130 126 C 135 121 143 121 148 126 L 194 172 C 200 178 200 186 194 192 C 188 198 180 198 174 192 L 130 148 C 124 142 124 132 130 126 Z"/>
                <path fill="#BDA77E" d="M 126 114 L 176 64 C 181 59 189 59 194 64 C 199 69 199 77 194 82 L 144 132 C 139 137 131 137 126 132 C 121 127 121 119 126 114 Z"/>
                <path className="svg-logo-spark" fill="#BDA77E" d="M 200 38 C 200 48 194 54 184 56 C 194 58 200 64 200 74 C 200 64 206 58 216 56 C 206 54 200 48 200 38 Z"/>
              </svg>
            </div>
            <div className="brand-logo-text">
              <span className="brand-name-zh">碼上學</span>
              <span className="brand-divider" aria-hidden="true" />
              <span className="brand-name-en">CODE TO KNOW</span>
              <span
                className="badge badge-gold"
                data-testid="navbar-v2-badge"
                style={{
                  marginLeft: '4px',
                  fontSize: '10px',
                  padding: '2px 6px',
                  fontWeight: 700,
                  letterSpacing: '0.04em',
                  lineHeight: 1,
                  minHeight: '18px',
                }}
                title="CODE TO KNOW 2.0 升級版"
              >
                2.0
              </span>
              {isDemoMode && (
                <span
                  className="badge badge-slate"
                  style={{
                    marginLeft: '4px',
                    fontSize: '10px',
                    padding: '2px 6px',
                    fontWeight: 700,
                    letterSpacing: '0.04em',
                    lineHeight: 1,
                    minHeight: '18px',
                  }}
                  title="GitHub Pages 公開展示模式"
                >
                  DEMO
                </span>
              )}
            </div>
          </a>

          {/* Desktop Navigation Links (12｜Sliding Nav Highlight Capsule) */}
          <nav
            ref={desktopNavCapsuleRef}
            style={{ display: 'flex', alignItems: 'center', gap: '4px' }}
            className="desktop-only-nav ctk-nav-capsule"
            onPointerLeave={() => setHoveredNavHref(null)}
          >
            <div
              className="ctk-nav-slider"
              aria-hidden="true"
              style={{
                transform: `translateX(${navSliderStyle.left}px)`,
                width: `${navSliderStyle.width}px`,
                opacity: navSliderStyle.opacity,
              }}
            />
            {primaryNavLinks.map((item) => {
              const active = isLinkActive(item.href);
              const isHighlighted = hoveredNavHref ? hoveredNavHref === item.href : active;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  data-nav-href={item.href}
                  data-nav-active={active ? 'true' : 'false'}
                  onPointerEnter={(e) => {
                    setHoveredNavHref(item.href);
                    setNavSliderStyle({
                      left: e.currentTarget.offsetLeft,
                      width: e.currentTarget.offsetWidth,
                      opacity: 1,
                    });
                  }}
                  onFocus={(e) => {
                    setHoveredNavHref(item.href);
                    setNavSliderStyle({
                      left: e.currentTarget.offsetLeft,
                      width: e.currentTarget.offsetWidth,
                      opacity: 1,
                    });
                  }}
                  onClick={(e) => handleNavClick(e, item.href)}
                  style={{
                    fontSize: '14px',
                    fontWeight: active ? 700 : 500,
                    color: isHighlighted ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                  className={`nav-link-item ctk-nav-capsule-item ${isHighlighted ? 'is-pill-highlighted' : ''}`}
                >
                  {item.label}
                </a>
              );
            })}

            <div style={{ position: 'relative' }} onClick={(e) => e.stopPropagation()}>
              {(() => {
                const toolsActive = toolsNavLinks.some((t) => isLinkActive(t.href));
                const toolsHighlighted = hoveredNavHref ? hoveredNavHref === '#tools-dropdown' : toolsActive;
                return (
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={toolsDropdownOpen}
                    data-testid="navbar-tools-dropdown-btn"
                    data-nav-active={toolsActive ? 'true' : 'false'}
                    onPointerEnter={(e) => {
                      setHoveredNavHref('#tools-dropdown');
                      setNavSliderStyle({
                        left: (e.currentTarget.parentElement as HTMLElement)?.offsetLeft || 0,
                        width: e.currentTarget.offsetWidth,
                        opacity: 1,
                      });
                    }}
                    onFocus={(e) => {
                      setHoveredNavHref('#tools-dropdown');
                      setNavSliderStyle({
                        left: (e.currentTarget.parentElement as HTMLElement)?.offsetLeft || 0,
                        width: e.currentTarget.offsetWidth,
                        opacity: 1,
                      });
                    }}
                    onClick={() => setToolsDropdownOpen((v) => !v)}
                    className={`nav-link-item ctk-nav-capsule-item ${toolsHighlighted ? 'is-pill-highlighted' : ''}`}
                    style={{
                      fontSize: '14px',
                      fontWeight: toolsActive ? 700 : 500,
                      color: toolsHighlighted ? '#FFFFFF' : 'var(--text-primary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      background: 'none',
                      border: 'none',
                    }}
                  >
                    <span>實戰與進度</span>
                    <span className={`ctk-dropdown-caret ${toolsDropdownOpen ? 'is-open' : ''}`} aria-hidden="true">▾</span>
                  </button>
                );
              })()}

              {toolsDropdownOpen && (
                <div
                  role="menu"
                  aria-label="實戰工具與學習進度選單"
                  className="ctk-dropdown-panel ctk-glass-panel"
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 10px)',
                    left: 0,
                    minWidth: '176px',
                    backgroundColor: 'rgba(255, 255, 255, 0.9)',
                    border: '1px solid var(--glass-border-highlight, rgba(255, 255, 255, 0.72))',
                    borderRadius: 'var(--radius-glass-md, 20px)',
                    boxShadow: 'var(--glass-inner-bevel), var(--glass-shadow-3d)',
                    padding: '6px',
                    zIndex: 1100,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '2px',
                  }}
                >
                  {toolsNavLinks.map((item, idx) => {
                    const active = isLinkActive(item.href);
                    return (
                      <a
                        key={item.href}
                        href={item.href}
                        role="menuitem"
                        className="ctk-dropdown-item"
                        onClick={(e) => handleNavClick(e, item.href)}
                        style={{
                          ['--i' as string]: String(idx),
                          padding: '9px 12px',
                          borderRadius: '8px',
                          fontSize: '14px',
                          fontWeight: active ? 700 : 500,
                          color: active ? 'var(--color-brand-deep-slate)' : 'var(--text-primary)',
                          backgroundColor: active ? '#F5F2EA' : 'transparent',
                          whiteSpace: 'nowrap',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <span>{item.label}</span>
                        {active && (
                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--color-brand-gold)' }} />
                        )}
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>

          {/* Action CTAs / User Auth Info */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, minWidth: 0 }} className="desktop-only-cta">
            {/* Sitewide AI Assistant Drawer Trigger (Ctrl/⌘ + J) */}
            <button
              type="button"
              data-testid="navbar-ai-assistant-trigger"
              className="ctk-tooltip-host ctk-glass-button is-gold"
              onClick={() => window.dispatchEvent(new CustomEvent('ctk:open-ai-assistant'))}
              style={{
                borderRadius: '999px',
                minHeight: '36px',
                height: '36px',
                padding: '0 12px',
                flexShrink: 0,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                cursor: 'pointer',
                color: 'var(--color-brand-gold-text, #7C663D)',
                fontSize: '12px',
                fontWeight: 700,
                whiteSpace: 'nowrap',
              }}
              aria-label="開啟全站 AI 學習助教抽屜 (Ctrl/⌘ + J)"
            >
              <Bot size={14} aria-hidden="true" />
              <span>AI 助教</span>
              <span
                className="ctk-tooltip-pop ctk-tooltip-pop--bottom"
                role="tooltip"
              >
                全站 AI 助教 (Ctrl/⌘+J)
              </span>
            </button>

            {/* Quick Jump Command Palette Trigger (Ctrl/⌘ + K) */}
            <button
              type="button"
              data-testid="navbar-command-trigger"
              className="ctk-tooltip-host ctk-glass-button is-ivory"
              onClick={() => window.dispatchEvent(new CustomEvent('ctk:open-command-palette'))}
              style={{
                borderRadius: '999px',
                minHeight: '36px',
                height: '36px',
                padding: '0 10px',
                flexShrink: 0,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                cursor: 'pointer',
                color: 'var(--color-brand-deep-slate)',
                fontSize: '12px',
                fontWeight: 600,
              }}
              aria-label="快速跳轉學習模組 (Ctrl/⌘ + K)"
            >
              <Search size={14} aria-hidden="true" />
              <span style={{ fontSize: '11px', opacity: 0.78 }}>⌘K</span>
              <span
                className="ctk-tooltip-pop ctk-tooltip-pop--bottom"
                data-testid="navbar-command-tooltip"
                role="tooltip"
              >
                快速跳轉模組 (Ctrl/⌘+K)
              </span>
            </button>

            {/* In-App Notification Center Bell */}
            <button
              type="button"
              data-testid="navbar-notification-bell"
              className="ctk-tooltip-host ctk-glass-surface"
              onClick={() => setIsNotificationOpen(true)}
              style={{
                position: 'relative',
                borderRadius: '50%',
                width: '38px',
                height: '38px',
                minWidth: '38px',
                minHeight: '38px',
                padding: 0,
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: 'var(--color-brand-deep-slate)',
              }}
              aria-label={`站內通知中心 (${unreadCount} 則未讀)`}
            >
              <Bell size={16} aria-hidden="true" />
              <span
                className="ctk-tooltip-pop ctk-tooltip-pop--bottom ctk-tooltip-pop--align-end"
                data-testid="navbar-notification-tooltip"
                role="tooltip"
              >
                通知中心 ({unreadCount})
              </span>
              {unreadCount > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-2px',
                    right: '-2px',
                    backgroundColor: '#BDA77E',
                    color: 'var(--color-brand-charcoal, #26343D)',
                    fontSize: '10px',
                    fontWeight: 700,
                    minWidth: '16px',
                    height: '16px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 2px',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                  }}
                >
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
            {user ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0, minWidth: 0 }}>
                <button
                  type="button"
                  data-testid="navbar-user-pill"
                  className="ctk-glass-button is-ivory"
                  onClick={() => navigate('#student')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '4px 8px',
                    height: '34px',
                    minHeight: '34px',
                    maxWidth: '170px',
                    minWidth: 0,
                    flexShrink: 0,
                    whiteSpace: 'nowrap',
                    backgroundColor: route.page === 'student-dashboard' ? 'rgba(239, 236, 227, 0.92)' : undefined,
                    borderRadius: 'var(--radius-glass-pill, 9999px)',
                    cursor: 'pointer',
                  }}
                  title={`${preferredUserLabel} · 進入個人中心`}
                >
                  <UserAvatarBadge
                    avatarUrl={user.avatarUrl}
                    avatarType={user.avatarType}
                    avatarPresetId={user.avatarPresetId}
                    displayName={preferredUserLabel}
                    size={22}
                  />
                  <span
                    data-testid="navbar-user-display-name"
                    style={{
                      fontSize: '12px',
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                      maxWidth: '72px',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {preferredUserLabel}
                  </span>
                  {getRoleBadge(user.roles)}
                </button>

                <button
                  type="button"
                  data-testid="navbar-profile-settings-btn"
                  className="ctk-tooltip-host ctk-glass-surface"
                  onClick={openProfileSettings}
                  style={{
                    position: 'relative',
                    borderRadius: '50%',
                    width: '34px',
                    height: '34px',
                    minWidth: '34px',
                    minHeight: '34px',
                    padding: 0,
                    flexShrink: 0,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    color: 'var(--color-brand-deep-slate)',
                  }}
                  aria-label="個人資料與帳號設定"
                >
                  <UserCog size={15} aria-hidden="true" />
                  <span className="ctk-tooltip-pop ctk-tooltip-pop--bottom ctk-tooltip-pop--align-end" role="tooltip">
                    個人資料與帳號安全
                  </span>
                </button>

                {(user.roles.includes('TEACHER') || user.roles.includes('ADMIN') || user.roles.includes('PLATFORM_ADMIN')) && (
                  <button
                    type="button"
                    data-testid="navbar-teacher-entry"
                    className="btn btn-outline btn-sm"
                    onClick={() => navigate('#teacher')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', padding: '0 8px', height: '32px', whiteSpace: 'nowrap', flexShrink: 0 }}
                  >
                    <School size={13} />
                    <span>教師中心</span>
                  </button>
                )}

                {(user.roles.includes('ADMIN') || user.roles.includes('PLATFORM_ADMIN') || user.roles.includes('SYSTEM_OPERATOR')) && (
                  <button
                    type="button"
                    data-testid="navbar-admin-entry"
                    className="btn btn-outline btn-sm"
                    onClick={() => navigate(user.roles.includes('SYSTEM_OPERATOR') && !user.roles.includes('ADMIN') && !user.roles.includes('PLATFORM_ADMIN') ? '#admin/system' : '#admin')}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', padding: '0 8px', height: '32px', borderColor: 'var(--color-brand-gold)', whiteSpace: 'nowrap', flexShrink: 0 }}
                  >
                    <ShieldAlert size={13} />
                    <span>{user.roles.includes('SYSTEM_OPERATOR') && !user.roles.includes('ADMIN') && !user.roles.includes('PLATFORM_ADMIN') ? '維運監控' : '管理後台'}</span>
                  </button>
                )}

                {!user.roles.includes('TEACHER') && !user.roles.includes('ADMIN') && !user.roles.includes('PLATFORM_ADMIN') && !user.roles.includes('SYSTEM_OPERATOR') && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={onOpenTeacherApply}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', padding: '0 10px', height: '34px', whiteSpace: 'nowrap', flexShrink: 0 }}
                  >
                    <School size={13} />
                    <span>申請教師資格</span>
                  </button>
                )}

                {isDemoMode && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      const nextRole = user.roles.includes('TEACHER') ? 'STUDENT' : 'TEACHER';
                      loginAsDemo(nextRole);
                    }}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', padding: '0 8px', height: '34px', color: 'var(--color-brand-deep-slate)', whiteSpace: 'nowrap', flexShrink: 0 }}
                    title="展示模式快速切換示範身分"
                  >
                    <span>⇄ 切換為{user.roles.includes('TEACHER') ? '示範學員' : '示範教師'}</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="navbar-logout-btn"
                  className="btn btn-ghost"
                  onClick={logout}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12.5px', padding: '0 8px', height: '34px', whiteSpace: 'nowrap', flexShrink: 0 }}
                >
                  <LogOut size={14} />
                  <span>登出</span>
                </button>
              </div>
            ) : (
              <>
                {isDemoMode && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => loginAsDemo('STUDENT')}
                    style={{ fontSize: '12px', padding: '0 10px', height: '32px' }}
                    title="一鍵以示範學員身分進入"
                  >
                    示範學員體驗
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => handleOpenAuth('login')}
                >
                  登入
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleOpenAuth('register')}
                >
                  <span>免費開始學習</span>
                  <ArrowRight size={14} />
                </button>
              </>
            )}
          </div>

          {/* Mobile/Tablet Morphing Pill Nav Toggle Button (3-line morph to X) */}
          <button
            ref={hamburgerBtnRef}
            type="button"
            data-testid="mobile-morph-pill-toggle"
            className={`mobile-only-toggle hamburger-toggle-btn ctk-hamburger-btn ctk-pill-morph-btn ${mobileMenuOpen ? 'open' : ''}`}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? '關閉選單' : '開啟導覽選單'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation-drawer"
          >
            <div
              className={`hamburger-lines-box ctk-hamburger-lines ${mobileMenuOpen ? 'is-open' : ''}`}
              aria-hidden="true"
            >
              <span className="hamburger-bar hamburger-bar-top ctk-hamburger-line" />
              <span className="hamburger-bar hamburger-bar-mid ctk-hamburger-line" />
              <span className="hamburger-bar hamburger-bar-bot ctk-hamburger-line" />
            </div>
          </button>
        </div>
      </header>

      {/* Mobile Menu Drawer (14｜Circular Clip-Path Reveal + 0.07s Stagger) */}
      <div
        id="mobile-navigation-drawer"
        role="dialog"
        aria-modal={mobileMenuOpen}
        aria-hidden={!mobileMenuOpen}
        aria-label="行動版導覽選單"
        className={`ctk-mobile-drawer-overlay ${mobileMenuOpen ? 'open' : ''}`}
        onClick={() => setMobileMenuOpen(false)}
      >
        <div
          ref={mobileDrawerRef}
          className="mobile-drawer-scrollable ctk-glass-panel"
          style={{
            backgroundColor: 'rgba(245, 242, 234, 0.92)',
            width: '100%',
            maxHeight: 'calc(100dvh - 104px)',
            overflowY: 'auto',
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain',
            padding: '18px 18px calc(40px + env(safe-area-inset-bottom, 20px)) 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            borderRadius: 'var(--radius-glass-lg, 26px)',
            border: '1px solid var(--glass-border-highlight, rgba(255, 255, 255, 0.72))',
            boxShadow: 'var(--glass-inner-bevel), var(--glass-shadow-3d)',
            boxSizing: 'border-box',
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{ display: 'flex', gap: '8px', marginBottom: '4px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setMobileMenuOpen(false);
                window.dispatchEvent(new CustomEvent('ctk:open-ai-assistant'));
              }}
              style={{
                flex: 1,
                minHeight: '44px',
                justifyContent: 'center',
                borderColor: 'rgba(189, 167, 126, 0.55)',
                backgroundColor: 'rgba(189, 167, 126, 0.12)',
                color: 'var(--color-brand-gold-text)',
              }}
            >
              <Bot size={15} aria-hidden="true" />
              <span>AI 助教 (⌘J)</span>
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setMobileMenuOpen(false);
                window.dispatchEvent(new CustomEvent('ctk:open-command-palette'));
              }}
              style={{ flex: 1, minHeight: '44px', justifyContent: 'center' }}
            >
              <Search size={15} aria-hidden="true" />
              <span>快速搜尋 (⌘K)</span>
            </button>
            <button
              type="button"
              data-testid="mobile-notification-trigger"
              className="btn btn-outline"
              onClick={() => {
                setMobileMenuOpen(false);
                setIsNotificationOpen(true);
              }}
              style={{ minHeight: '44px', padding: '0 14px', position: 'relative', flexShrink: 0 }}
              aria-label={`開啟站內通知中心 (${unreadCount} 則未讀)`}
            >
              <Bell size={15} aria-hidden="true" />
              <span>通知{unreadCount > 0 ? ` (${unreadCount > 9 ? '9+' : unreadCount})` : ''}</span>
            </button>
          </div>
          {navLinks.map((item, idx) => {
            const active = isLinkActive(item.href);
            return (
              <a
                key={item.href}
                href={item.href}
                tabIndex={mobileMenuOpen ? 0 : -1}
                onClick={(e) => handleNavClick(e, item.href)}
                style={{
                  fontSize: '15px',
                  fontWeight: active ? 700 : 500,
                  color: active ? 'var(--color-brand-deep-slate)' : 'var(--text-primary)',
                  padding: '12px 14px',
                  borderBottom: '1px solid var(--border-subtle)',
                  borderLeft: active ? '4px solid var(--color-brand-gold)' : '4px solid transparent',
                  backgroundColor: active ? 'var(--surface-sunken)' : 'transparent',
                  borderRadius: 'var(--radius-xs)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  minHeight: '44px',
                  boxSizing: 'border-box',
                  transitionDelay: mobileMenuOpen ? `${idx * 70}ms` : '0ms',
                }}
                className="ctk-drawer-stagger-item"
              >
                <span>{item.label}</span>
                {active && (
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: 'var(--color-brand-gold)' }} />
                )}
              </a>
            );
          })}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              marginTop: '12px',
              paddingTop: '12px',
              borderTop: '1px solid var(--border-subtle)',
              transitionDelay: mobileMenuOpen ? `${navLinks.length * 70}ms` : '0ms',
            }}
            className="ctk-drawer-stagger-item"
          >
              {user ? (
                <>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => { setMobileMenuOpen(false); navigate('#student'); }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setMobileMenuOpen(false);
                        navigate('#student');
                      }
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px 14px',
                      backgroundColor: 'var(--surface-sunken)',
                      borderRadius: 'var(--radius-sm)',
                      cursor: 'pointer',
                      minHeight: '44px',
                      border: '1px solid var(--border-subtle)',
                    }}
                    title="點擊進入個人中心"
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      <UserAvatarBadge
                        avatarUrl={user.avatarUrl}
                        avatarType={user.avatarType}
                        avatarPresetId={user.avatarPresetId}
                        displayName={preferredUserLabel}
                        size={28}
                      />
                      <span
                        data-testid="mobile-user-display-name"
                        style={{ fontSize: '14px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                      >
                        {preferredUserLabel}
                      </span>
                    </div>
                    {getRoleBadge(user.roles)}
                  </div>

                  <button
                    type="button"
                    data-testid="mobile-profile-settings-btn"
                    className="btn btn-outline"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      openProfileSettings();
                    }}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', width: '100%', height: '44px' }}
                  >
                    <UserCog size={15} />
                    <span>個人資料與帳號安全</span>
                  </button>

                  {(user.roles.includes('TEACHER') || user.roles.includes('ADMIN') || user.roles.includes('PLATFORM_ADMIN')) && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => { setMobileMenuOpen(false); navigate('#teacher'); }}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', width: '100%', height: '44px' }}
                    >
                      <School size={15} />
                      <span>進入教師管理中心</span>
                    </button>
                  )}

                  {(user.roles.includes('ADMIN') || user.roles.includes('PLATFORM_ADMIN') || user.roles.includes('SYSTEM_OPERATOR')) && (
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        navigate(user.roles.includes('SYSTEM_OPERATOR') && !user.roles.includes('ADMIN') && !user.roles.includes('PLATFORM_ADMIN') ? '#admin/system' : '#admin');
                      }}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', width: '100%', height: '44px', borderColor: 'var(--color-brand-gold)' }}
                    >
                      <ShieldAlert size={15} />
                      <span>進入獨立管理中心</span>
                    </button>
                  )}

                  {!user.roles.includes('TEACHER') && !user.roles.includes('ADMIN') && !user.roles.includes('PLATFORM_ADMIN') && !user.roles.includes('SYSTEM_OPERATOR') && (
                    <button
                      type="button"
                      className="btn btn-outline btn-mobile-full"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        if (onOpenTeacherApply) onOpenTeacherApply();
                      }}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', height: '44px' }}
                    >
                      <School size={16} />
                      <span>申請成為認證教師</span>
                    </button>
                  )}

                  {isDemoMode && (
                    <button
                      type="button"
                      className="btn btn-outline btn-mobile-full"
                      onClick={() => {
                        const nextRole = user.roles.includes('TEACHER') ? 'STUDENT' : 'TEACHER';
                        loginAsDemo(nextRole);
                      }}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', height: '44px' }}
                    >
                      <span>⇄ 切換為{user.roles.includes('TEACHER') ? '示範學員' : '示範教師'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn btn-secondary btn-mobile-full"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      logout();
                    }}
                    style={{ height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                  >
                    <LogOut size={16} />
                    <span>登出系統</span>
                  </button>
                </>
              ) : (
                <>
                  {isDemoMode && (
                    <button
                      type="button"
                      className="btn btn-outline btn-mobile-full"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        loginAsDemo('STUDENT');
                      }}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', height: '44px' }}
                    >
                      <span>以示範學員身分進入</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary btn-mobile-full"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleOpenAuth('login');
                    }}
                    style={{ height: '44px' }}
                  >
                    登入
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-mobile-full"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleOpenAuth('register');
                    }}
                    style={{ height: '44px' }}
                  >
                    <span>免費開始學習</span>
                    <ArrowRight size={16} />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

      <style>{`
        .brand-logo-lockup {
          display: flex;
          align-items: center;
          gap: 12px;
          flex-shrink: 0;
          text-decoration: none;
          white-space: nowrap;
        }
        .brand-logo-symbol {
          width: 36px;
          height: 36px;
          flex-shrink: 0;
        }
        .brand-logo-text {
          display: flex;
          align-items: center;
          gap: 8px;
          white-space: nowrap;
          flex-shrink: 0;
        }
        .brand-name-zh {
          font-size: 19px;
          font-weight: 700;
          letter-spacing: 0.05em;
          color: var(--color-brand-charcoal);
          line-height: 1;
        }
        .brand-divider {
          width: 1px;
          height: 14px;
          background-color: var(--color-brand-sand);
          display: inline-block;
          flex-shrink: 0;
        }
        .brand-name-en {
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.08em;
          color: var(--color-brand-deep-slate);
          text-transform: uppercase;
          line-height: 1;
        }
        @media (max-width: 480px) {
          .brand-logo-lockup {
            gap: 8px;
          }
          .brand-logo-symbol {
            width: 28px;
            height: 28px;
          }
          .brand-name-zh {
            font-size: 16px;
          }
          .brand-divider {
            height: 12px;
          }
          .brand-name-en {
            font-size: 9px;
            letter-spacing: 0.08em;
          }
        }
        @media (max-width: 1220px) {
          .desktop-only-nav, .desktop-only-cta {
            display: none !important;
          }
          .mobile-only-toggle {
            display: flex !important;
          }
        }
        @media (min-width: 1221px) and (max-width: 1460px) {
          .desktop-only-nav {
            gap: 0px !important;
          }
          .ctk-nav-capsule-item {
            font-size: 13px !important;
            padding: 5px 7px !important;
            white-space: nowrap !important;
          }
          .desktop-only-cta {
            gap: 6px !important;
          }
        }
        @media (min-width: 1461px) {
          .desktop-only-nav {
            gap: 4px !important;
          }
          .ctk-nav-capsule-item {
            font-size: 14px !important;
            padding: 6px 10px !important;
            white-space: nowrap !important;
          }
          .desktop-only-cta {
            gap: 8px !important;
          }
        }
        .nav-link-item:hover {
          color: var(--color-brand-deep-slate) !important;
        }
        .nav-link-item::after {
          content: '';
          position: absolute;
          bottom: 0;
          left: 50%;
          width: 0;
          height: 2px;
          background-color: var(--color-brand-gold);
          transition: width var(--dur-fast) var(--ease-enter);
          transform: translateX(-50%);
        }
        .nav-link-item:hover::after {
          width: 100%;
        }
      `}</style>
      <NotificationCenterModal
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
        userId={user?.id || 'guest'}
        userEmailVerifiedAt={user?.emailVerifiedAt}
        onNavigate={navigate}
        onNotificationsUpdated={(count) => {
          const resolved = typeof count === 'number' ? count : getUnreadCount(user?.id || 'guest');
          setUnreadCount(resolved);
          if (user?.id) {
            unreadCache = { userId: user.id, count: resolved, fetchedAt: Date.now() };
          }
        }}
      />
      <SpeedDialFab
        actions={[
          { label: '全站 AI 助教 (⌘J)', onClick: () => window.dispatchEvent(new CustomEvent('ctk:open-ai-assistant')) },
          { label: '快速跳轉 (⌘K)', onClick: () => window.dispatchEvent(new CustomEvent('ctk:open-command-palette')) },
          { label: '平台使用指南', onClick: () => navigate('#user-guide') },
          { label: 'Cookie 偏好設定', onClick: () => openCookieSettingsBanner() },
        ]}
      />

      {/* Mobile Bottom Quick-Nav Bar (<= 767px) */}
      <nav
        aria-label="行動版快速導覽列"
        data-testid="mobile-bottom-nav"
        className="ctk-mobile-bottom-nav"
      >
        <button
          type="button"
          className={`ctk-mobile-bottom-nav-btn ${route.page === 'home' ? 'is-active' : ''}`}
          onClick={() => navigate('#hero')}
          aria-label="首頁"
        >
          <Home size={18} aria-hidden="true" />
          <span>首頁</span>
        </button>
        <button
          type="button"
          className={`ctk-mobile-bottom-nav-btn ${route.page === 'theory-practice' ? 'is-active' : ''}`}
          onClick={() => navigate('#theory')}
          aria-label="題庫"
        >
          <BookOpen size={18} aria-hidden="true" />
          <span>題庫</span>
        </button>
        <button
          type="button"
          className={`ctk-mobile-bottom-nav-btn ${route.page === 'practical-learning' || route.page === 'student-practical' ? 'is-active' : ''}`}
          onClick={() => navigate('#practical')}
          aria-label="術科"
        >
          <Code2 size={18} aria-hidden="true" />
          <span>術科</span>
        </button>
        <button
          type="button"
          className={`ctk-mobile-bottom-nav-btn ${isLinkActive('#resources') ? 'is-active' : ''}`}
          onClick={() => navigate('#resources')}
          aria-label="教材"
        >
          <FolderOpen size={18} aria-hidden="true" />
          <span>教材</span>
        </button>
        <button
          type="button"
          className="ctk-mobile-bottom-nav-btn is-ai"
          data-testid="mobile-bottom-ai-btn"
          onClick={() => window.dispatchEvent(new CustomEvent('ctk:open-ai-assistant'))}
          aria-label="AI 助教"
        >
          <Bot size={18} aria-hidden="true" />
          <span>AI 助教</span>
        </button>
      </nav>
    </>
  );
};
