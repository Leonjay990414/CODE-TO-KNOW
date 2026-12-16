import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  UserCheck,
  GraduationCap,
  School,
  BookOpen,
  BarChart3,
  Bot,
  Mail,
  Activity,
  Database,
  ShieldAlert,
  FileSearch,
  Settings,
  KeyRound,
  Bell,
  Gamepad2,
  Award,
  Menu,
  X,
  ArrowLeft,
  LogOut,
  FileCode2,
  PanelLeftClose,
  PanelLeftOpen,
  Layers,
  UserCog,
} from 'lucide-react';
import { AdminSectionKey } from '../../context/NavigationContext';
import { BottomSheet } from '../motion';
import { GlassButton } from '../common';
import { UserAvatarBadge } from '../UserAvatarBadge';

export interface AdminNavItem {
  key: AdminSectionKey;
  label: string;
  group: string;
  icon: React.ComponentType<{ size?: number | string }>;
  allowedRoles: Array<'ADMIN' | 'PLATFORM_ADMIN' | 'SYSTEM_OPERATOR'>;
  hash: string;
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  // 1. 總覽與治理
  { key: 'overview', label: '01. 管理總覽', group: '總覽與治理', icon: LayoutDashboard, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN'], hash: '#admin' },
  { key: 'analytics', label: '第一方網站分析', group: '總覽與治理', icon: BarChart3, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN'], hash: '#admin/analytics' },
  { key: 'announcements', label: '公告管理', group: '總覽與治理', icon: Bell, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN'], hash: '#admin/announcements' },
  { key: 'audit-logs', label: '13. 操作稽核紀錄', group: '總覽與治理', icon: FileSearch, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN'], hash: '#admin/audit-logs' },

  // 2. 會員與權限
  { key: 'users', label: '02. 使用者管理', group: '會員與權限', icon: Users, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN'], hash: '#admin/users' },
  { key: 'teachers', label: '03. 教師資格審核', group: '會員與權限', icon: UserCheck, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN'], hash: '#admin/teachers' },
  { key: 'students', label: '04. 學生管理', group: '會員與權限', icon: GraduationCap, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN'], hash: '#admin/students' },
  { key: 'roles', label: '15. 角色與權限', group: '會員與權限', icon: KeyRound, allowedRoles: ['PLATFORM_ADMIN'], hash: '#admin/roles' },

  // 3. 教學與題庫
  { key: 'classes', label: '05. 班級與模擬考管理', group: '教學與題庫', icon: School, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN'], hash: '#admin/classes' },
  { key: 'questions', label: '06. 題庫與教材', group: '教學與題庫', icon: BookOpen, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN'], hash: '#admin/questions' },
  { key: 'standards', label: '術科實作與課綱管控', group: '教學與題庫', icon: Award, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN'], hash: '#admin/standards' },
  { key: 'learning', label: '07. 學習歷程監控', group: '教學與題庫', icon: BarChart3, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN'], hash: '#admin/learning' },
  { key: 'game-configs', label: '遊戲學習參數', group: '教學與題庫', icon: Gamepad2, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN'], hash: '#admin/game-configs' },

  // 4. 資源與音訊PDF
  { key: 'pdf-links', label: 'PDF 題目定位與音訊資源', group: '資源與音訊PDF', icon: Layers, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN'], hash: '#admin/pdf-links' },
  { key: 'html-materials', label: 'HTML 教材與獨立連結', group: '資源與音訊PDF', icon: FileCode2, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN'], hash: '#admin/html-materials' },

  // 5. AI 與系統維運
  { key: 'ai', label: '08. AI 服務管理', group: 'AI 與系統維運', icon: Bot, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN', 'SYSTEM_OPERATOR'], hash: '#admin/ai' },
  { key: 'email', label: '09. 郵件與通知', group: 'AI 與系統維運', icon: Mail, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN'], hash: '#admin/email' },
  { key: 'system', label: '10. 系統健康監控', group: 'AI 與系統維運', icon: Activity, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN', 'SYSTEM_OPERATOR'], hash: '#admin/system' },
  { key: 'database', label: '11. 資料庫監控', group: 'AI 與系統維運', icon: Database, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN', 'SYSTEM_OPERATOR'], hash: '#admin/database' },
  { key: 'security', label: '12. 資安監控中心', group: 'AI 與系統維運', icon: ShieldAlert, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN', 'SYSTEM_OPERATOR'], hash: '#admin/security' },
  { key: 'settings', label: '14. 系統設定', group: 'AI 與系統維運', icon: Settings, allowedRoles: ['ADMIN', 'PLATFORM_ADMIN'], hash: '#admin/settings' },
];

interface AdminLayoutProps {
  activeSection: AdminSectionKey;
  userRoles: string[];
  userDisplayName: string;
  userAvatarUrl?: string | null;
  userAvatarType?: string;
  userAvatarPresetId?: string | null;
  lastUpdatedAt?: string | null;
  onSelectSection: (section: AdminSectionKey) => void;
  onOpenProfileSettings?: () => void;
  onExitToFront: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  activeSection,
  userRoles,
  userDisplayName,
  userAvatarUrl,
  userAvatarType,
  userAvatarPresetId,
  lastUpdatedAt,
  onSelectSection,
  onOpenProfileSettings,
  onExitToFront,
  onLogout,
  children,
}) => {
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const visibleItems = ADMIN_NAV_ITEMS.filter((item) =>
    item.allowedRoles.some((r) => userRoles.includes(r))
  );

  const activeItem =
    ADMIN_NAV_ITEMS.find((it) => it.key === activeSection) || visibleItems[0] || ADMIN_NAV_ITEMS[0];
  const groups = Array.from(new Set(visibleItems.map((i) => i.group)));

  const roleBadge = userRoles.includes('PLATFORM_ADMIN')
    ? 'PLATFORM_ADMIN'
    : userRoles.includes('ADMIN')
    ? 'ADMIN'
    : userRoles.includes('SYSTEM_OPERATOR')
    ? 'SYSTEM_OPERATOR'
    : 'UNAUTHORIZED';

  const renderSidebarContent = (isCollapsedDesktop = false) => (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Isolated Admin Brand Lockup */}
      <div
        style={{
          padding: isCollapsedDesktop ? '14px 10px' : '18px 16px',
          borderBottom: '1px solid rgba(229, 223, 210, 0.85)',
          backgroundColor: 'rgba(250, 248, 242, 0.72)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: isCollapsedDesktop ? 'center' : 'space-between',
          gap: '8px',
        }}
      >
        {!isCollapsedDesktop && (
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '1.4px', color: '#7C663D' }}>
              ISOLATED ADMIN CONSOLE
            </div>
            <div style={{ fontSize: '16px', fontWeight: 800, color: '#26343D', marginTop: '2px' }}>
              碼上學 中央管理後台
            </div>
            <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
              CODE TO KNOW · 與前台 Index 隔離
            </div>
          </div>
        )}
        <GlassButton
          tone="ivory"
          className="btn btn-outline btn-xs"
          data-testid="admin-sidebar-collapse-toggle"
          aria-label={isCollapsedDesktop ? '展開管理後台側邊欄' : '收合管理後台側邊欄'}
          title={isCollapsedDesktop ? '展開側邊欄' : '收合為純圖示側邊欄'}
          onClick={() => setSidebarCollapsed((c) => !c)}
          style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '6px' }}
        >
          {isCollapsedDesktop ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </GlassButton>
      </div>

      {/* Grouped Menu Items */}
      <nav aria-label="管理後台側邊導覽" style={{ flex: 1, overflowY: 'auto', padding: isCollapsedDesktop ? '12px 8px' : '12px 10px' }}>
        {groups.map((grp) => (
          <div key={grp} style={{ marginBottom: '14px' }}>
            {!isCollapsedDesktop && (
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  color: '#64748B',
                  padding: '4px 10px',
                  textTransform: 'uppercase',
                }}
              >
                {grp}
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              {visibleItems
                .filter((it) => it.group === grp)
                .map((item) => {
                  const Icon = item.icon;
                  const active = item.key === activeSection;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      className="ctk-admin-nav-btn"
                      data-testid={`admin-nav-${item.key}`}
                      title={item.label}
                      aria-label={item.label}
                      onClick={() => {
                        setMobileDrawerOpen(false);
                        onSelectSection(item.key);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: isCollapsedDesktop ? 'center' : 'flex-start',
                        gap: '9px',
                        width: '100%',
                        padding: isCollapsedDesktop ? '10px 8px' : '8px 10px',
                        borderRadius: '8px',
                        border: active ? '1px solid #BDA77E' : '1px solid transparent',
                        backgroundColor: active ? '#F3EFE4' : 'transparent',
                        color: active ? '#26343D' : '#475569',
                        fontWeight: active ? 700 : 500,
                        fontSize: '13px',
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                    >
                      <Icon size={16} />
                      {!isCollapsedDesktop && (
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.label}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom Return / Logout */}
      <div style={{ padding: isCollapsedDesktop ? '10px 8px' : '12px', borderTop: '1px solid #E5DFD2', display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          title="返回一般前台 Index"
          aria-label="返回一般前台 Index"
          onClick={onExitToFront}
          style={{ width: '100%', justifyContent: 'center', padding: isCollapsedDesktop ? '8px' : undefined }}
        >
          <ArrowLeft size={14} />
          {!isCollapsedDesktop && <span style={{ marginLeft: '5px' }}>返回一般前台 Index</span>}
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          title="登出管理工作階段"
          aria-label="登出管理工作階段"
          onClick={onLogout}
          style={{ width: '100%', justifyContent: 'center', color: '#991B1B', padding: isCollapsedDesktop ? '8px' : undefined }}
        >
          <LogOut size={14} />
          {!isCollapsedDesktop && <span style={{ marginLeft: '5px' }}>登出管理工作階段</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div
      data-testid="isolated-admin-shell"
      style={{
        minHeight: '100vh',
        display: 'flex',
        backgroundColor: '#F5F2EA',
        color: '#26343D',
      }}
    >
      {/* Desktop Fixed & Collapsible Sidebar */}
      <aside
        className={`admin-desktop-sidebar ctk-admin-sidebar ctk-glass-panel ${sidebarCollapsed ? 'is-collapsed' : ''}`}
        data-collapsed={sidebarCollapsed ? 'true' : 'false'}
        style={{
          flexShrink: 0,
          borderRadius: 0,
          borderRight: '1px solid #E2DDD0',
          position: 'sticky',
          top: 0,
          height: '100vh',
        }}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileDrawerOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            display: 'flex',
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
          }}
        >
          <aside className="ctk-glass-panel" style={{ width: 'min(270px, 85vw)', borderRadius: 0, height: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '8px 10px 0' }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                aria-label="關閉管理後台選單"
                onClick={() => setMobileDrawerOpen(false)}
                style={{ minWidth: '44px', minHeight: '44px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            {renderSidebarContent()}
          </aside>
          <div style={{ flex: 1 }} onClick={() => setMobileDrawerOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        {/* Dedicated Admin Header */}
        <header
          className="ctk-glass-panel"
          style={{
            borderRadius: 0,
            borderBottom: '1px solid #E2DDD0',
            padding: '14px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              type="button"
              className="admin-mobile-menu-btn btn btn-outline btn-sm"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="開啟管理後台選單"
            >
              <Menu size={16} />
            </button>
            <div>
              <div style={{ fontSize: '11px', color: '#64748B' }}>
                管理後台 / {activeItem.group} / <strong>{activeItem.label}</strong>
              </div>
              <h1 style={{ fontSize: '20px', fontWeight: 800, margin: '2px 0 0', color: '#26343D' }}>
                {activeItem.label}
              </h1>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="admin-mobile-menu-btn btn btn-outline btn-sm"
              data-testid="admin-mobile-quick-sheet-btn"
              onClick={() => setQuickSheetOpen(true)}
              aria-label="開啟快速模組切換面板"
            >
              <Layers size={15} />
              <span style={{ marginLeft: '4px' }}>快速切換</span>
            </button>
            {lastUpdatedAt && (
              <span style={{ fontSize: '11px', color: '#64748B' }}>
                最後更新：{new Date(lastUpdatedAt).toLocaleString('zh-TW')}
              </span>
            )}
            <span
              data-testid="admin-header-user-pill"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '11px',
                fontWeight: 700,
                padding: '3px 10px 3px 6px',
                borderRadius: '999px',
                backgroundColor: '#F3EFE4',
                color: '#7C663D',
                border: '1px solid #BDA77E',
              }}
            >
              <UserAvatarBadge
                avatarUrl={userAvatarUrl}
                avatarType={userAvatarType}
                avatarPresetId={userAvatarPresetId}
                displayName={userDisplayName}
                size={22}
              />
              <span>{roleBadge} · {userDisplayName}</span>
            </span>
            {onOpenProfileSettings && (
              <button
                type="button"
                data-testid="admin-profile-settings-btn"
                className="btn btn-outline btn-sm"
                onClick={onOpenProfileSettings}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                title="編輯個人資料、暱稱、頭像與帳號安全"
              >
                <UserCog size={14} />
                <span>個人資料設定</span>
              </button>
            )}
          </div>
        </header>

        {/* Active Module Content */}
        <main
          className="admin-main-content"
          style={{ flex: 1, minWidth: 0, width: '100%', boxSizing: 'border-box', overflowX: 'hidden', padding: '22px 24px', maxWidth: '1520px', margin: '0 auto' }}
        >
          {children}
        </main>
      </div>

      {/* Mobile Quick Section Jump & Actions BottomSheet */}
      <BottomSheet
        isOpen={quickSheetOpen}
        onClose={() => setQuickSheetOpen(false)}
        title="管理後台快速切換與操作"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {groups.map((grp) => (
            <div key={grp}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', marginBottom: '6px' }}>
                {grp}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {visibleItems
                  .filter((it) => it.group === grp)
                  .map((item) => {
                    const active = item.key === activeSection;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline'}`}
                        onClick={() => {
                          setQuickSheetOpen(false);
                          onSelectSection(item.key);
                        }}
                      >
                        {item.label}
                      </button>
                    );
                  })}
              </div>
            </div>
          ))}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', paddingTop: '10px', borderTop: '1px solid #E5DFD2' }}>
            {onOpenProfileSettings && (
              <button
                type="button"
                data-testid="admin-mobile-profile-btn"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setQuickSheetOpen(false);
                  onOpenProfileSettings();
                }}
              >
                <UserCog size={14} style={{ marginRight: '4px' }} />
                個人資料與密碼
              </button>
            )}
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setQuickSheetOpen(false);
                onExitToFront();
              }}
            >
              返回一般前台 Index
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ color: '#991B1B' }}
              onClick={() => {
                setQuickSheetOpen(false);
                onLogout();
              }}
            >
              登出管理工作階段
            </button>
          </div>
        </div>
      </BottomSheet>

      <style>{`
        .admin-mobile-menu-btn { display: none; }
        @media (max-width: 960px) {
          .admin-desktop-sidebar { display: none !important; }
          .admin-mobile-menu-btn { display: inline-flex !important; }
          .admin-main-content { padding: 14px 12px !important; }
        }
      `}</style>
    </div>
  );
};
