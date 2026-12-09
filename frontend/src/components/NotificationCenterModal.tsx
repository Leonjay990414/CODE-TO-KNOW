import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  Bell,
  CheckCircle2,
  Clock,
  BookOpen,
  ShieldCheck,
  ShieldAlert,
  Mail,
  Sliders,
  Megaphone,
  GraduationCap,
  RefreshCw,
  AlertCircle,
  Lock,
  Loader2,
} from 'lucide-react';
import {
  authApi,
  notificationsApi,
  isDemoMode,
  ServerNotificationCategory,
  ServerNotificationItem,
  NotificationPreferenceSettings,
} from '../services/api';
import {
  InAppNotification,
  getNotifications,
  markAsRead,
  markAllAsRead,
} from '../utils/notificationStorage';

interface NotificationCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  userEmailVerifiedAt?: string | null;
  onNavigate?: (route: string) => void;
  onNotificationsUpdated?: (unreadCount?: number) => void;
}

type ModalTab = 'inbox' | 'preferences';
type CategoryFilter = 'all' | 'security' | 'teacher' | 'announcement' | 'learning';

const CATEGORY_FILTER_LABELS: { key: CategoryFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'security', label: '帳號安全' },
  { key: 'teacher', label: '教師通知' },
  { key: 'announcement', label: '系統公告' },
  { key: 'learning', label: '測驗與學習' },
];

function mapServerCategoryToGroup(category: ServerNotificationCategory): Exclude<CategoryFilter, 'all'> {
  switch (category) {
    case 'EMAIL_VERIFICATION':
    case 'PASSWORD_RESET':
    case 'SECURITY_ALERT':
      return 'security';
    case 'TEACHER_REVIEW':
      return 'teacher';
    case 'SYSTEM_ANNOUNCEMENT':
      return 'announcement';
    default:
      return 'learning';
  }
}

function getDeliveryStatusBadge(status: ServerNotificationItem['status']): {
  label: string;
  bg: string;
  color: string;
} {
  switch (status) {
    case 'SENT_TO_GAS':
      return {
        label: '已送交郵件閘道',
        bg: 'var(--color-brand-sage-light, #EBF2EE)',
        color: 'var(--color-brand-sage, #5A7D6C)',
      };
    case 'SUPPRESSED':
      return {
        label: '依偏好靜音',
        bg: 'var(--color-brand-oat, #EBE5D8)',
        color: 'var(--color-brand-deep-slate, #526B7B)',
      };
    case 'FAILED':
    case 'DEAD_LETTER':
      return {
        label: '派送未完成',
        bg: 'var(--status-error-bg, #F8EFEF)',
        color: 'var(--status-error, #A24B46)',
      };
    default:
      return {
        label: '佇列處理中',
        bg: 'var(--status-warning-bg, #FAF5EB)',
        color: 'var(--color-brand-gold-text, #7C663D)',
      };
  }
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('zh-TW', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const NotificationCenterModal: React.FC<NotificationCenterModalProps> = ({
  isOpen,
  onClose,
  userId,
  userEmailVerifiedAt,
  onNavigate,
  onNotificationsUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('inbox');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');

  // Server-backed notification state
  const [serverNotifications, setServerNotifications] = useState<ServerNotificationItem[]>([]);
  const [localFallbackList, setLocalFallbackList] = useState<InAppNotification[]>([]);
  const [usingFallback, setUsingFallback] = useState<boolean>(isDemoMode || userId === 'guest');
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loadingInbox, setLoadingInbox] = useState<boolean>(false);
  const [inboxError, setInboxError] = useState<string | null>(null);

  // Email verification banner state
  const [isEmailVerified, setIsEmailVerified] = useState<boolean>(Boolean(userEmailVerifiedAt));
  const [emailMasked, setEmailMasked] = useState<string>('');
  const [resendLoading, setResendLoading] = useState<boolean>(false);
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [resendFeedback, setResendFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Preferences state
  const [preferences, setPreferences] = useState<NotificationPreferenceSettings | null>(null);
  const [loadingPrefs, setLoadingPrefs] = useState<boolean>(false);
  const [savingPrefs, setSavingPrefs] = useState<boolean>(false);
  const [prefsFeedback, setPrefsFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const modalRef = useRef<HTMLDivElement>(null);
  const isAuthenticatedUser = Boolean(userId && userId !== 'guest');

  // Cooldown countdown timer for resend verification button
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const loadInbox = useCallback(async () => {
    setInboxError(null);

    if (!isAuthenticatedUser || isDemoMode) {
      const localList = getNotifications(userId || 'guest');
      const localUnread = localList.filter((n) => !n.isRead).length;
      setUsingFallback(true);
      setLocalFallbackList(localList);
      setUnreadCount(localUnread);
      setIsEmailVerified(Boolean(userEmailVerifiedAt));
      onNotificationsUpdated?.(localUnread);
      return;
    }

    setLoadingInbox(true);
    try {
      const res = await notificationsApi.list({ limit: 30 });
      if (res.success && res.data) {
        setUsingFallback(false);
        setServerNotifications(res.data.notifications);
        setUnreadCount(res.data.unreadCount);
        setIsEmailVerified(res.data.emailVerification.isVerified);
        setEmailMasked(res.data.emailVerification.emailMasked);
        onNotificationsUpdated?.(res.data.unreadCount);
      } else {
        setInboxError(res.error?.message || '暫時無法載入雲端通知紀錄');
      }
    } catch {
      setInboxError('網路連線異常，請稍後重試');
    } finally {
      setLoadingInbox(false);
    }
  }, [isAuthenticatedUser, userId, userEmailVerifiedAt, onNotificationsUpdated]);

  const loadPreferences = useCallback(async () => {
    if (!isAuthenticatedUser && !isDemoMode) return;
    setLoadingPrefs(true);
    setPrefsFeedback(null);
    try {
      const res = await notificationsApi.getPreferences();
      if (res.success && res.data?.preferences) {
        setPreferences(res.data.preferences);
      } else {
        setPrefsFeedback({
          type: 'error',
          text: res.error?.message || '無法載入通知偏好設定',
        });
      }
    } catch {
      setPrefsFeedback({ type: 'error', text: '載入偏好設定時發生錯誤' });
    } finally {
      setLoadingPrefs(false);
    }
  }, [isAuthenticatedUser]);

  useEffect(() => {
    if (!isOpen) return;
    setIsEmailVerified(Boolean(userEmailVerifiedAt));
    loadInbox();
    if (isAuthenticatedUser || isDemoMode) {
      loadPreferences();
    }
  }, [isOpen, userEmailVerifiedAt, isAuthenticatedUser, loadInbox, loadPreferences]);

  // Accessibility: Escape key closes modal
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleMarkSingleRead = async (id: string) => {
    if (usingFallback) {
      const updated = markAsRead(userId || 'guest', id);
      setLocalFallbackList(updated);
      const count = updated.filter((n) => !n.isRead).length;
      setUnreadCount(count);
      onNotificationsUpdated?.(count);
      return;
    }

    const res = await notificationsApi.markRead(id);
    if (res.success && res.data) {
      setServerNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true, readAt: res.data!.readAt } : n))
      );
      setUnreadCount(res.data.unreadCount);
      onNotificationsUpdated?.(res.data.unreadCount);
    }
  };

  const handleMarkAllRead = async () => {
    if (usingFallback) {
      const updated = markAllAsRead(userId || 'guest');
      setLocalFallbackList(updated);
      setUnreadCount(0);
      onNotificationsUpdated?.(0);
      return;
    }

    const res = await notificationsApi.markAllRead();
    if (res.success) {
      const nowIso = new Date().toISOString();
      setServerNotifications((prev) => prev.map((n) => ({ ...n, isRead: true, readAt: n.readAt || nowIso })));
      setUnreadCount(0);
      onNotificationsUpdated?.(0);
    }
  };

  const handleResendVerification = async () => {
    if (resendLoading || resendCooldown > 0) return;
    setResendLoading(true);
    setResendFeedback(null);
    try {
      const res = await authApi.resendVerification();
      if (res.success && res.data) {
        setResendCooldown(res.data.cooldownSeconds || 60);
        setResendFeedback({
          type: 'success',
          text: res.data.message || '系統已處理驗證信重新寄送請求，請檢查您的信箱。',
        });
        loadInbox();
      } else {
        setResendFeedback({
          type: 'error',
          text: res.error?.message || '重新寄送驗證信失敗，請稍後再試',
        });
      }
    } catch {
      setResendFeedback({ type: 'error', text: '網路連線異常，請稍後再試' });
    } finally {
      setResendLoading(false);
    }
  };

  const handleTogglePref = (
    key:
      | 'emailAnnouncement'
      | 'emailExamReminder'
      | 'emailPracticalReminder'
      | 'emailLearningTask'
      | 'emailTeacherNotice'
      | 'isGloballyMuted'
  ) => {
    if (!preferences) return;
    setPreferences({ ...preferences, [key]: !preferences[key] });
    setPrefsFeedback(null);
  };

  const handleSavePreferences = async () => {
    if (!preferences || savingPrefs) return;
    setSavingPrefs(true);
    setPrefsFeedback(null);
    try {
      const res = await notificationsApi.updatePreferences({
        emailAnnouncement: preferences.emailAnnouncement,
        emailExamReminder: preferences.emailExamReminder,
        emailPracticalReminder: preferences.emailPracticalReminder,
        emailLearningTask: preferences.emailLearningTask,
        emailTeacherNotice: preferences.emailTeacherNotice,
        isGloballyMuted: preferences.isGloballyMuted,
      });
      if (res.success && res.data?.preferences) {
        setPreferences(res.data.preferences);
        setPrefsFeedback({
          type: 'success',
          text: res.data.message || '通知偏好設定已儲存',
        });
      } else {
        setPrefsFeedback({
          type: 'error',
          text: res.error?.message || '儲存偏好設定失敗',
        });
      }
    } catch {
      setPrefsFeedback({ type: 'error', text: '儲存偏好設定時發生網路錯誤' });
    } finally {
      setSavingPrefs(false);
    }
  };

  const filteredServerItems =
    categoryFilter === 'all'
      ? serverNotifications
      : serverNotifications.filter((n) => mapServerCategoryToGroup(n.category) === categoryFilter);

  const renderCategoryIcon = (category: ServerNotificationCategory) => {
    switch (category) {
      case 'EMAIL_VERIFICATION':
      case 'PASSWORD_RESET':
      case 'SECURITY_ALERT':
        return <ShieldCheck size={16} color="#526B7B" />;
      case 'TEACHER_REVIEW':
        return <GraduationCap size={16} color="var(--color-brand-gold-text, #7C663D)" />;
      case 'SYSTEM_ANNOUNCEMENT':
        return <Megaphone size={16} color="#526B7B" />;
      default:
        return <BookOpen size={16} color="#526B7B" />;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ctk-notification-modal-title"
      onMouseDown={(e) => {
        (e.currentTarget as any).__downInside = e.target !== e.currentTarget;
      }}
      onClick={(e) => {
        const downInside = Boolean((e.currentTarget as any).__downInside);
        (e.currentTarget as any).__downInside = false;
        if (e.target === e.currentTarget && !downInside) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        backgroundColor: 'rgba(38, 52, 61, 0.48)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '12px',
        boxSizing: 'border-box',
      }}
    >
      <div
        ref={modalRef}
        style={{
          width: '100%',
          maxWidth: '640px',
          maxHeight: '88vh',
          backgroundColor: 'var(--color-brand-cream, #FAF8F2)',
          borderRadius: '16px',
          border: '1px solid var(--color-brand-sand, #D9D2C4)',
          boxShadow: 'var(--shadow-xl)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxSizing: 'border-box',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '18px 20px',
            backgroundColor: '#F5F2EA',
            borderBottom: '1px solid #D9D2C4',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                backgroundColor: '#526B7B',
                color: '#F5F2EA',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Bell size={18} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h2
                id="ctk-notification-modal-title"
                style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: 'var(--color-brand-charcoal, #26343D)' }}
              >
                通知中心與郵件偏好
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'var(--text-muted, #6C7F8C)' }}>
                {unreadCount > 0 ? `您有 ${unreadCount} 則未讀通知` : '目前沒有未讀通知'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="關閉通知中心"
            style={{
              width: '44px',
              height: '44px',
              minWidth: '44px',
              minHeight: '44px',
              borderRadius: '8px',
              border: '1px solid #D9D2C4',
              backgroundColor: '#FFFFFF',
              color: '#475569',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Email Verification Status Strip (authenticated users) */}
        {isAuthenticatedUser && (
          <div
            style={{
              padding: '12px 20px',
              backgroundColor: isEmailVerified
                ? 'var(--color-brand-sage-light, #EBF2EE)'
                : 'var(--status-warning-bg, #FAF5EB)',
              borderBottom: '1px solid var(--color-brand-ice-slate, #D9E2EA)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: '1 1 220px' }}>
              {isEmailVerified ? (
                <ShieldCheck size={16} color="var(--color-brand-sage, #5A7D6C)" style={{ flexShrink: 0 }} />
              ) : (
                <ShieldAlert size={16} color="var(--color-brand-gold-text, #7C663D)" style={{ flexShrink: 0 }} />
              )}
              <span
                style={{
                  fontSize: '13px',
                  color: isEmailVerified
                    ? 'var(--color-brand-sage, #5A7D6C)'
                    : 'var(--color-brand-gold-text, #7C663D)',
                  fontWeight: 600,
                }}
              >
                {isEmailVerified
                  ? `電子郵件已完成驗證${emailMasked ? `（${emailMasked}）` : ''}`
                  : `電子郵件尚未驗證${emailMasked ? `（${emailMasked}）` : ''}，驗證後可完整接收安全與學習通知`}
              </span>
            </div>

            {!isEmailVerified && (
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={resendLoading || resendCooldown > 0}
                style={{
                  padding: '6px 12px',
                  borderRadius: '8px',
                  border: '1px solid #BDA77E',
                  backgroundColor: resendLoading || resendCooldown > 0 ? '#F1F5F9' : '#FFFFFF',
                  color: resendLoading || resendCooldown > 0 ? '#64748B' : '#1E293B',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: resendLoading || resendCooldown > 0 ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  flexShrink: 0,
                }}
              >
                {resendLoading ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
                {resendCooldown > 0 ? `${resendCooldown} 秒後可重送` : '重新寄送驗證信'}
              </button>
            )}

            {resendFeedback && (
              <div
                role="status"
                style={{
                  width: '100%',
                  fontSize: '12px',
                  color: resendFeedback.type === 'success' ? '#166534' : '#B91C1C',
                  marginTop: '2px',
                }}
              >
                {resendFeedback.text}
              </div>
            )}
          </div>
        )}

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="通知中心分頁"
          style={{
            display: 'flex',
            borderBottom: '1px solid #E2E8F0',
            padding: '0 20px',
            gap: '8px',
            backgroundColor: '#FFFFFF',
          }}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'inbox'}
            onClick={() => setActiveTab('inbox')}
            style={{
              padding: '12px 10px',
              border: 'none',
              borderBottom: activeTab === 'inbox' ? '2px solid #526B7B' : '2px solid transparent',
              backgroundColor: 'transparent',
              color: activeTab === 'inbox' ? '#1E293B' : '#64748B',
              fontWeight: activeTab === 'inbox' ? 700 : 500,
              fontSize: '14px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Bell size={15} />
            通知清單
            {unreadCount > 0 && (
              <span
                style={{
                  backgroundColor: '#BDA77E',
                  color: '#FFFFFF',
                  borderRadius: '999px',
                  padding: '1px 7px',
                  fontSize: '11px',
                  fontWeight: 700,
                }}
              >
                {unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'preferences'}
            onClick={() => setActiveTab('preferences')}
            style={{
              padding: '12px 10px',
              border: 'none',
              borderBottom: activeTab === 'preferences' ? '2px solid #526B7B' : '2px solid transparent',
              backgroundColor: 'transparent',
              color: activeTab === 'preferences' ? '#1E293B' : '#64748B',
              fontWeight: activeTab === 'preferences' ? 700 : 500,
              fontSize: '14px',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <Sliders size={15} />
            郵件偏好設定
          </button>
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px' }}>
          {activeTab === 'inbox' ? (
            <div>
              {/* Filter + Actions Toolbar */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  marginBottom: '14px',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {CATEGORY_FILTER_LABELS.map((cat) => {
                    const active = categoryFilter === cat.key;
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => setCategoryFilter(cat.key)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '999px',
                          border: active ? '1px solid #526B7B' : '1px solid #D9E2EA',
                          backgroundColor: active ? '#526B7B' : '#F8FAFC',
                          color: active ? '#FFFFFF' : '#475569',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={loadInbox}
                    aria-label="重新整理通知"
                    style={{
                      padding: '5px 8px',
                      borderRadius: '8px',
                      border: '1px solid #D9E2EA',
                      backgroundColor: '#FFFFFF',
                      color: '#475569',
                      fontSize: '12px',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <RefreshCw size={13} />
                    重新整理
                  </button>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      style={{
                        padding: '5px 10px',
                        borderRadius: '8px',
                        border: 'none',
                        backgroundColor: '#D9E2EA',
                        color: '#1E293B',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      <CheckCircle2 size={13} />
                      全部已讀
                    </button>
                  )}
                </div>
              </div>

              {/* Loading State */}
              {loadingInbox && (
                <div style={{ textAlign: 'center', padding: '36px 16px', color: '#64748B', fontSize: '14px' }}>
                  <Loader2 size={22} className="animate-spin" style={{ margin: '0 auto 8px', display: 'block' }} />
                  正在載入通知紀錄...
                </div>
              )}

              {/* Error State */}
              {!loadingInbox && inboxError && (
                <div
                  role="alert"
                  style={{
                    padding: '16px',
                    borderRadius: '10px',
                    backgroundColor: '#FEF2F2',
                    border: '1px solid #FECACA',
                    color: '#991B1B',
                    fontSize: '13px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <AlertCircle size={16} />
                    {inboxError}
                  </span>
                  <button
                    type="button"
                    onClick={loadInbox}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '6px',
                      border: '1px solid #FCA5A5',
                      backgroundColor: '#FFFFFF',
                      color: '#991B1B',
                      fontSize: '12px',
                      cursor: 'pointer',
                    }}
                  >
                    重試
                  </button>
                </div>
              )}

              {/* Server Notifications List */}
              {!loadingInbox && !inboxError && !usingFallback && (
                filteredServerItems.length === 0 ? (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: '40px 16px',
                      color: '#64748B',
                      backgroundColor: '#F8FAFC',
                      borderRadius: '12px',
                      border: '1px dashed #CBD5E1',
                    }}
                  >
                    <Bell size={28} color="#8FA9B8" style={{ margin: '0 auto 10px', display: 'block' }} />
                    <div style={{ fontSize: '14px', fontWeight: 600, color: '#334155' }}>目前尚無相關通知</div>
                    <div style={{ fontSize: '12px', marginTop: '4px' }}>
                      帳號安全提醒、教師審核結果與系統公告將會自動記錄於此。
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {filteredServerItems.map((item) => {
                      const badge = getDeliveryStatusBadge(item.status);
                      const summaryText =
                        typeof item.payloadJson?.summary === 'string'
                          ? item.payloadJson.summary
                          : typeof item.payloadJson?.reviewNote === 'string'
                            ? item.payloadJson.reviewNote
                            : typeof item.payloadJson?.eventType === 'string'
                              ? `事件：${item.payloadJson.eventType}`
                              : '';

                      return (
                        <div
                          key={item.id}
                          style={{
                            padding: '14px',
                            borderRadius: '12px',
                            border: item.isRead ? '1px solid #E2E8F0' : '1px solid #8FA9B8',
                            backgroundColor: item.isRead ? '#FFFFFF' : '#F8FAFC',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '6px',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '8px',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                              {renderCategoryIcon(item.category)}
                              <span
                                style={{
                                  fontSize: '14px',
                                  fontWeight: item.isRead ? 500 : 700,
                                  color: '#1E293B',
                                  wordBreak: 'break-word',
                                }}
                              >
                                {item.subject}
                              </span>
                            </div>

                            <span
                              style={{
                                fontSize: '11px',
                                fontWeight: 600,
                                padding: '2px 8px',
                                borderRadius: '999px',
                                backgroundColor: badge.bg,
                                color: badge.color,
                                flexShrink: 0,
                              }}
                            >
                              {badge.label}
                            </span>
                          </div>

                          {summaryText && (
                            <p style={{ margin: 0, fontSize: '13px', color: '#475569', lineHeight: 1.5 }}>
                              {summaryText}
                            </p>
                          )}

                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '8px',
                              marginTop: '4px',
                              fontSize: '12px',
                              color: '#64748B',
                            }}
                          >
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <Clock size={12} />
                              {formatDateTime(item.createdAt)} · {item.recipientMasked}
                            </span>

                            {!item.isRead && (
                              <button
                                type="button"
                                onClick={() => handleMarkSingleRead(item.id)}
                                style={{
                                  padding: '3px 8px',
                                  borderRadius: '6px',
                                  border: '1px solid #D9E2EA',
                                  backgroundColor: '#FFFFFF',
                                  color: '#334155',
                                  fontSize: '12px',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                }}
                              >
                                標示已讀
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              )}

              {/* Demo / Guest Local Fallback List */}
              {!loadingInbox && !inboxError && usingFallback && (
                localFallbackList.length === 0 ? (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: '40px 16px',
                      color: '#64748B',
                      backgroundColor: '#F8FAFC',
                      borderRadius: '12px',
                      border: '1px dashed #CBD5E1',
                    }}
                  >
                    <Bell size={28} color="#8FA9B8" style={{ margin: '0 auto 10px', display: 'block' }} />
                    <div style={{ fontSize: '14px', fontWeight: 600, color: '#334155' }}>
                      {isAuthenticatedUser ? '目前尚無本機示範通知' : '請先登入以檢視個人通知與郵件設定'}
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {localFallbackList.map((n) => (
                      <div
                        key={n.id}
                        style={{
                          padding: '14px',
                          borderRadius: '12px',
                          border: n.isRead ? '1px solid #E2E8F0' : '1px solid #8FA9B8',
                          backgroundColor: n.isRead ? '#FFFFFF' : '#F8FAFC',
                        }}
                      >
                        <div style={{ fontSize: '14px', fontWeight: n.isRead ? 500 : 700, color: '#1E293B' }}>
                          {n.title}
                        </div>
                        <p style={{ margin: '4px 0 8px', fontSize: '13px', color: '#475569' }}>{n.content}</p>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '12px', color: '#64748B' }}>
                            {formatDateTime(new Date(n.timestamp).toISOString())}
                          </span>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            {n.actionRoute && onNavigate && (
                              <button
                                type="button"
                                onClick={() => {
                                  onNavigate(n.actionRoute!);
                                  onClose();
                                }}
                                style={{
                                  padding: '3px 8px',
                                  borderRadius: '6px',
                                  border: '1px solid #526B7B',
                                  backgroundColor: '#526B7B',
                                  color: '#FFFFFF',
                                  fontSize: '12px',
                                  cursor: 'pointer',
                                }}
                              >
                                {n.actionLabel || '前往查看'}
                              </button>
                            )}
                            {!n.isRead && (
                              <button
                                type="button"
                                onClick={() => handleMarkSingleRead(n.id)}
                                style={{
                                  padding: '3px 8px',
                                  borderRadius: '6px',
                                  border: '1px solid #D9E2EA',
                                  backgroundColor: '#FFFFFF',
                                  color: '#334155',
                                  fontSize: '12px',
                                  cursor: 'pointer',
                                }}
                              >
                                標示已讀
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}
            </div>
          ) : (
            /* Preferences Tab */
            <div>
              {!isAuthenticatedUser && !isDemoMode ? (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '36px 16px',
                    color: '#64748B',
                    backgroundColor: '#F8FAFC',
                    borderRadius: '12px',
                  }}
                >
                  請先登入帳號後管理個人郵件通知偏好。
                </div>
              ) : loadingPrefs ? (
                <div style={{ textAlign: 'center', padding: '36px 16px', color: '#64748B', fontSize: '14px' }}>
                  <Loader2 size={22} className="animate-spin" style={{ margin: '0 auto 8px', display: 'block' }} />
                  正在載入偏好設定...
                </div>
              ) : preferences ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {/* Mandatory Notice Card */}
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: '10px',
                      backgroundColor: '#F5F2EA',
                      border: '1px solid #D9D2C4',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '10px',
                    }}
                  >
                    <Lock size={16} color="#526B7B" style={{ marginTop: '2px', flexShrink: 0 }} />
                    <div style={{ fontSize: '12.5px', color: '#334155', lineHeight: 1.55 }}>
                      <strong>必寄安全與交易郵件（不可關閉）：</strong>
                      帳號驗證信、忘記密碼重設、密碼變更安全警示與教師資格審核通知為必要安全郵件，無論下方偏好如何設定皆會寄送。
                    </div>
                  </div>

                  {/* Global Mute Switch */}
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      padding: '12px 14px',
                      borderRadius: '10px',
                      border: '1px solid #D9E2EA',
                      backgroundColor: preferences.isGloballyMuted ? '#FFF7ED' : '#FFFFFF',
                      cursor: 'pointer',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: '#1E293B' }}>
                        暫停全部選配郵件通知（全域靜音）
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748B' }}>
                        開啟後將停止寄送所有公告、測驗與學習提醒郵件（不影響必寄安全信）
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={preferences.isGloballyMuted}
                      onChange={() => handleTogglePref('isGloballyMuted')}
                      style={{ width: '18px', height: '18px', accentColor: '#526B7B', flexShrink: 0 }}
                    />
                  </label>

                  {/* Optional Preference Toggles */}
                  {[
                    {
                      key: 'emailAnnouncement' as const,
                      title: '平台系統重要公告',
                      desc: '管理員發布重要系統更新、維護或考照公告時通知您',
                    },
                    {
                      key: 'emailExamReminder' as const,
                      title: '模擬測驗提醒',
                      desc: '學科模擬考或班級測驗提醒通知',
                    },
                    {
                      key: 'emailPracticalReminder' as const,
                      title: '術科練習與作業提醒',
                      desc: '術科實作任務與教師派發作業提醒',
                    },
                    {
                      key: 'emailLearningTask' as const,
                      title: '個人化學習任務摘要',
                      desc: '每週自主學習進度與補強建議摘要',
                    },
                    {
                      key: 'emailTeacherNotice' as const,
                      title: '班級與教師相關動態',
                      desc: '班級加入、公告與課程異動通知',
                    },
                  ].map((item) => (
                    <label
                      key={item.key}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        padding: '12px 14px',
                        borderRadius: '10px',
                        border: '1px solid #E2E8F0',
                        opacity: preferences.isGloballyMuted ? 0.55 : 1,
                        cursor: 'pointer',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '14px', fontWeight: 600, color: '#1E293B' }}>{item.title}</div>
                        <div style={{ fontSize: '12px', color: '#64748B' }}>{item.desc}</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={preferences[item.key]}
                        disabled={preferences.isGloballyMuted}
                        onChange={() => handleTogglePref(item.key)}
                        style={{ width: '18px', height: '18px', accentColor: '#526B7B', flexShrink: 0 }}
                      />
                    </label>
                  ))}

                  {prefsFeedback && (
                    <div
                      role="status"
                      style={{
                        padding: '10px 12px',
                        borderRadius: '8px',
                        fontSize: '13px',
                        backgroundColor: prefsFeedback.type === 'success' ? '#ECFDF5' : '#FEF2F2',
                        color: prefsFeedback.type === 'success' ? '#047857' : '#B91C1C',
                        border:
                          prefsFeedback.type === 'success'
                            ? '1px solid #A7F3D0'
                            : '1px solid #FECACA',
                      }}
                    >
                      {prefsFeedback.text}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '4px' }}>
                    <button
                      type="button"
                      onClick={handleSavePreferences}
                      disabled={savingPrefs}
                      style={{
                        padding: '10px 20px',
                        borderRadius: '10px',
                        border: 'none',
                        backgroundColor: savingPrefs ? '#94A3B8' : '#526B7B',
                        color: '#FFFFFF',
                        fontSize: '14px',
                        fontWeight: 600,
                        cursor: savingPrefs ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      {savingPrefs && <Loader2 size={15} className="animate-spin" />}
                      儲存偏好設定
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
