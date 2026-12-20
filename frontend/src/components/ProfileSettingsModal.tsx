import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  User as UserIcon,
  Lock,
  CheckCircle2,
  AlertCircle,
  Mail,
  Image as ImageIcon,
  Upload,
  Link2,
  Unlink,
  ShieldCheck,
} from 'lucide-react';
import {
  authApi,
  studentApi,
  User,
  AvatarPresetDto,
  UserSessionDto,
  AuthIdentitiesSummaryDto,
} from '../services/api';
import { DEFAULT_AVATAR_PRESETS, UserAvatarBadge } from './UserAvatarBadge';
import { getPreferredDisplayName } from '../utils/userDisplay';

interface ProfileSettingsModalProps {
  isOpen: boolean;
  user: User | null;
  onClose: () => void;
  onProfileUpdated: () => Promise<void> | void;
}

const STRONG_PASSWORD_REGEX = /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d).{9,100}$/;
const VALID_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

export const ProfileSettingsModal: React.FC<ProfileSettingsModalProps> = ({
  isOpen,
  user,
  onClose,
  onProfileUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'avatar' | 'email' | 'password' | 'identities'>('profile');

  // Sensitive Identity Fields (require Email Verification Code)
  const [displayName, setDisplayName] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE' | 'UNDISCLOSED'>('UNDISCLOSED');
  const [birthday, setBirthday] = useState('');
  const [profileOtp, setProfileOtp] = useState('');

  // General UserProfile Fields
  const [nickname, setNickname] = useState('');
  const [educationLevel, setEducationLevel] = useState('');
  const [timezone, setTimezone] = useState('Asia/Taipei');
  const [language, setLanguage] = useState('zh-TW');
  const [bio, setBio] = useState('');

  // Avatar state
  const [presets, setPresets] = useState<AvatarPresetDto[]>(DEFAULT_AVATAR_PRESETS);
  const [selectedPreset, setSelectedPreset] = useState('preset-scholar');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Email change state (Dual OTP: Old Email + New Email)
  const [newEmail, setNewEmail] = useState('');
  const [oldEmailCode, setOldEmailCode] = useState('');
  const [newEmailCode, setNewEmailCode] = useState('');

  // Password fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordOtp, setPasswordOtp] = useState('');

  // Private Legal Identity (UserPrivateIdentity, strictly isolated from public displayName/nickname)
  const [legalName, setLegalName] = useState('');
  const [legalNameVerifiedAt, setLegalNameVerifiedAt] = useState<string | null>(null);
  const [legalNameSource, setLegalNameSource] = useState<string | null>(null);
  const [savingLegalName, setSavingLegalName] = useState(false);

  // Active Sessions State
  const [sessions, setSessions] = useState<UserSessionDto[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);

  // Connected Identities / Google OAuth State (G-01)
  const [identitiesSummary, setIdentitiesSummary] = useState<AuthIdentitiesSummaryDto | null>(null);
  const [loadingIdentities, setLoadingIdentities] = useState(false);
  const [googleLinkPassword, setGoogleLinkPassword] = useState('');
  const [googleLinkOtp, setGoogleLinkOtp] = useState('');
  const [confirmUnlinkGoogle, setConfirmUnlinkGoogle] = useState(false);
  const [linkingGoogle, setLinkingGoogle] = useState(false);
  const [unlinkingGoogle, setUnlinkingGoogle] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [otpSendingKey, setOtpSendingKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      wasOpenRef.current = false;
      return;
    }
    if (!user) return;

    const profile = user.profile || {};
    setDisplayName(user.displayName || '');
    setGender((user.gender as 'MALE' | 'FEMALE' | 'UNDISCLOSED') || 'UNDISCLOSED');
    setBirthday(user.birthday ? String(user.birthday).slice(0, 10) : '');
    setNickname(profile.nickname || '');
    setEducationLevel(profile.educationLevel || '');
    setTimezone(profile.timezone || 'Asia/Taipei');
    setLanguage(profile.language || 'zh-TW');
    setBio(profile.bio || '');
    setSelectedPreset(user.avatarPresetId || 'preset-scholar');

    // Only reset alerts, transient OTP/password fields, and fetch presets on closed -> open transition
    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      setProfileOtp('');
      setNewEmail('');
      setOldEmailCode('');
      setNewEmailCode('');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordOtp('');
      setGoogleLinkPassword('');
      setGoogleLinkOtp('');
      setConfirmUnlinkGoogle(false);
      setErrorMsg(null);
      setSuccessMsg(null);

      void studentApi.getAvatarPresets().then((res) => {
        if (res.success && res.data?.presets?.length) {
          setPresets(res.data.presets);
        }
      });
      if (typeof authApi.getLegalIdentity === 'function') {
        void authApi.getLegalIdentity().then((res) => {
          if (res.success && res.data) {
            setLegalName(res.data.legalName || '');
            setLegalNameVerifiedAt(res.data.legalNameVerifiedAt || null);
            setLegalNameSource(res.data.legalNameSource || null);
          }
        });
      }
      if (typeof authApi.listSessions === 'function') {
        setLoadingSessions(true);
        void authApi
          .listSessions()
          .then((res) => {
            if (res.success && res.data?.sessions) {
              setSessions(res.data.sessions);
            }
          })
          .finally(() => setLoadingSessions(false));
      }
      if (typeof authApi.listIdentities === 'function') {
        setLoadingIdentities(true);
        void authApi
          .listIdentities()
          .then((res) => {
            if (res.success && res.data) {
              setIdentitiesSummary(res.data);
            }
          })
          .finally(() => setLoadingIdentities(false));
      }
    }
  }, [isOpen, user]);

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

  if (!isOpen || !user) return null;

  const preferredName = getPreferredDisplayName(user, '會員');

  const hasLocalPassword =
    identitiesSummary?.hasLocalPassword ?? user.hasLocalPassword !== false;
  const googleLinked =
    identitiesSummary?.googleLinked ?? Boolean(user.googleLinked);
  const googleEmailVerified =
    identitiesSummary?.googleEmailVerified ?? Boolean(user.googleEmailVerified);
  const googleOAuthConfigured =
    identitiesSummary?.googleOAuthConfigured ?? false;
  const canUnlinkGoogle =
    identitiesSummary?.canUnlinkGoogle ?? (googleLinked && hasLocalPassword);
  const googleIdentity =
    identitiesSummary?.identities?.find((id) => id.provider === 'GOOGLE') ?? null;

  const refreshIdentities = async () => {
    if (typeof authApi.listIdentities !== 'function') return;
    setLoadingIdentities(true);
    try {
      const res = await authApi.listIdentities();
      if (res.success && res.data) {
        setIdentitiesSummary(res.data);
      }
    } finally {
      setLoadingIdentities(false);
    }
  };

  const handleSendOtp = async (
    purpose: 'PROFILE_UPDATE' | 'EMAIL_CHANGE_OLD' | 'EMAIL_CHANGE_NEW' | 'PASSWORD_CHANGE' | 'GOOGLE_LINK',
    targetEmail?: string
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (purpose === 'EMAIL_CHANGE_NEW') {
      const candidate = (targetEmail || '').trim().toLowerCase();
      if (!VALID_EMAIL_REGEX.test(candidate)) {
        setErrorMsg('請先輸入欲更換的有效新電子郵件地址');
        return;
      }
    }
    setOtpSendingKey(purpose);
    try {
      const res = await authApi.issueVerificationCode({
        purpose,
        ...(targetEmail ? { email: targetEmail.trim().toLowerCase() } : {}),
      });
      if (res.success && res.data) {
        setSuccessMsg(
          res.data.dispatched
            ? '安全驗證碼已寄送至對應信箱（15 分鐘內有效），請收信並填入驗證碼。'
            : '驗證碼已產生（目前為測試/本機環境尚未啟用真實寄信）。'
        );
      } else {
        setErrorMsg(res.error?.message || '發送驗證碼失敗，請稍後再試');
      }
    } catch {
      setErrorMsg('無法連線至伺服器，請稍後再試');
    } finally {
      setOtpSendingKey(null);
    }
  };

  const handleSaveGeneralProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      const res = await authApi.updateProfile({
        nickname: nickname.trim() || null,
        educationLevel: educationLevel.trim() || null,
        timezone: timezone.trim() || 'Asia/Taipei',
        language: language.trim() || 'zh-TW',
        bio: bio.trim() || null,
      });
      if (res.success) {
        setSuccessMsg('學習偏好資料已儲存。');
        await onProfileUpdated();
      } else {
        setErrorMsg(res.error?.message || '更新學習偏好資料失敗');
      }
    } catch {
      setErrorMsg('無法連線至伺服器，請稍後再試');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveSensitiveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (displayName.trim().length < 2) {
      setErrorMsg('姓名／顯示名稱至少需 2 個字元');
      return;
    }
    if (!/^\d{6,8}$/.test(profileOtp.trim())) {
      setErrorMsg('修改姓名、性別或生日等關鍵資料，請先取得並輸入 Email 安全驗證碼');
      return;
    }
    setSubmitting(true);
    try {
      const res = await authApi.updateSensitiveProfile({
        displayName: displayName.trim(),
        gender,
        birthday: birthday.trim() || null,
        verificationCode: profileOtp.trim(),
      });
      if (res.success) {
        setSuccessMsg('關鍵個人資料已通過 Email 驗證並完成更新。');
        setProfileOtp('');
        await onProfileUpdated();
      } else {
        setErrorMsg(res.error?.message || '驗證碼無效或關鍵個資更新失敗');
      }
    } catch {
      setErrorMsg('無法連線至伺服器，請稍後再試');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplyPresetAvatar = async (presetId: string) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      setSelectedPreset(presetId);
      const res = await studentApi.updateProfile({ avatarPresetId: presetId });
      if (res.success) {
        setSuccessMsg('已套用系統預設頭像。');
        await onProfileUpdated();
      } else {
        setErrorMsg(res.error?.message || '更新預設頭像失敗');
      }
    } catch {
      setErrorMsg('無法連線至伺服器');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAvatarFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErrorMsg('僅支援 PNG、JPG 或 WEBP 圖片檔案');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setErrorMsg('頭像圖片大小不得超過 2 MB');
      return;
    }
    setUploadingAvatar(true);
    try {
      const res = await studentApi.uploadAvatar(file);
      if (res.success) {
        setSuccessMsg('自訂安全頭像上傳成功！');
        await onProfileUpdated();
      } else {
        setErrorMsg(res.error?.message || '頭像上傳驗證失敗');
      }
    } catch {
      setErrorMsg('頭像上傳連線失敗');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleConfirmEmailChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const trimmedNew = newEmail.trim().toLowerCase();
    if (!VALID_EMAIL_REGEX.test(trimmedNew)) {
      setErrorMsg('請輸入有效網域的新電子郵件地址');
      return;
    }
    if (!/^\d{6,8}$/.test(oldEmailCode.trim()) || !/^\d{6,8}$/.test(newEmailCode.trim())) {
      setErrorMsg('必須同時填寫原信箱與新信箱收到的驗證碼，方能更換電子郵件');
      return;
    }
    setSubmitting(true);
    try {
      const res = await authApi.confirmEmailChange({
        newEmail: trimmedNew,
        oldEmailCode: oldEmailCode.trim(),
        newEmailCode: newEmailCode.trim(),
      });
      if (res.success) {
        setSuccessMsg('電子郵件已成功更換並通過雙重信箱驗證！');
        setOldEmailCode('');
        setNewEmailCode('');
        setNewEmail('');
        await onProfileUpdated();
      } else {
        setErrorMsg(res.error?.message || '更換信箱失敗，請確認驗證碼與新信箱是否正確');
      }
    } catch {
      setErrorMsg('無法連線至伺服器');
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!STRONG_PASSWORD_REGEX.test(newPassword)) {
      setErrorMsg('新密碼至少需 9 個字元，且必須包含英文大寫、小寫與數字（可含特殊符號）');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('兩次輸入的新密碼不一致');
      return;
    }

    if (!hasLocalPassword && !/^\d{6,8}$/.test(passwordOtp.trim())) {
      setErrorMsg('首次設定本機密碼前，請先取得並輸入 Email 安全驗證碼');
      return;
    }

    setSubmitting(true);
    try {
      const payload = hasLocalPassword
        ? {
            currentPassword,
            newPassword,
            ...(passwordOtp.trim() ? { verificationCode: passwordOtp.trim() } : {}),
          }
        : {
            newPassword,
            verificationCode: passwordOtp.trim(),
          };
      const res = await authApi.changePassword(payload);
      if (res.success) {
        setSuccessMsg(
          hasLocalPassword
            ? '密碼已透過安全升級完成變更，其他裝置的舊登入階段已全面撤銷。'
            : '首次本機密碼設定完成！現在您可以同時使用 Email 密碼或 Google 帳號登入。'
        );
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPasswordOtp('');
        await refreshIdentities();
        await onProfileUpdated();
      } else {
        setErrorMsg(
          res.error?.message ||
            (hasLocalPassword
              ? '密碼變更失敗，請確認目前密碼或驗證碼是否正確'
              : '首次密碼設定失敗，請確認 Email 驗證碼是否正確')
        );
      }
    } catch {
      setErrorMsg('無法連線至伺服器，請稍後再試');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartGoogleLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!googleOAuthConfigured) {
      setErrorMsg('平台目前尚未完成 Google OAuth 設定，暫時無法連結 Google 帳號。');
      return;
    }
    const trimmedPassword = googleLinkPassword.trim();
    const trimmedOtp = googleLinkOtp.trim();
    if (!trimmedPassword && !/^\d{6,8}$/.test(trimmedOtp)) {
      setErrorMsg('基於帳號安全，連結 Google 帳號前請輸入目前密碼，或取得並輸入 Email 安全驗證碼。');
      return;
    }
    if (typeof authApi.startGoogleLink !== 'function') return;
    setLinkingGoogle(true);
    try {
      const res = await authApi.startGoogleLink({
        ...(trimmedPassword ? { currentPassword: trimmedPassword } : {}),
        ...(trimmedOtp ? { verificationCode: trimmedOtp } : {}),
        returnTo: '#dashboard',
      });
      if (res.success && res.data?.authorizationUrl) {
        setSuccessMsg('驗證成功，正在導向 Google 授權頁面...');
        setGoogleLinkPassword('');
        setGoogleLinkOtp('');
        window.location.assign(res.data.authorizationUrl);
      } else {
        setErrorMsg(res.error?.message || '無法啟動 Google 帳號連結，請確認密碼或驗證碼是否正確。');
      }
    } catch {
      setErrorMsg('無法連線至伺服器，請稍後再試。');
    } finally {
      setLinkingGoogle(false);
    }
  };

  const handleUnlinkGoogle = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!canUnlinkGoogle) {
      setErrorMsg('這是您最後一種登入方式。請先完成首次本機密碼設定後，再解除 Google 帳號連結。');
      return;
    }
    if (typeof authApi.unlinkGoogle !== 'function') return;
    setUnlinkingGoogle(true);
    try {
      const res = await authApi.unlinkGoogle();
      if (res.success) {
        setSuccessMsg(res.data?.message || '已成功解除 Google 帳號連結。');
        setConfirmUnlinkGoogle(false);
        await refreshIdentities();
        await onProfileUpdated();
      } else {
        setErrorMsg(res.error?.message || '解除 Google 連結失敗，請確認是否仍保留其他登入方式。');
      }
    } catch {
      setErrorMsg('無法連線至伺服器，請稍後再試。');
    } finally {
      setUnlinkingGoogle(false);
    }
  };

  const handleSaveLegalIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const trimmed = legalName.trim();
    if (trimmed && trimmed.length < 2) {
      setErrorMsg('真實姓名若填寫至少需 2 個字元，或清空以移除');
      return;
    }
    if (typeof authApi.updateLegalIdentity !== 'function') return;
    setSavingLegalName(true);
    try {
      const res = await authApi.updateLegalIdentity(trimmed || null);
      if (res.success && res.data) {
        setLegalName(res.data.legalName || '');
        setLegalNameVerifiedAt(res.data.legalNameVerifiedAt || null);
        setLegalNameSource(res.data.legalNameSource || null);
        setSuccessMsg('真實姓名已更新並儲存於隔離隱私資料表，不會對外公開或顯示於排行榜。');
      } else {
        setErrorMsg(res.error?.message || '更新真實身分資料失敗');
      }
    } catch {
      setErrorMsg('無法連線至伺服器，請稍後再試');
    } finally {
      setSavingLegalName(false);
    }
  };

  const refreshSessionList = async () => {
    if (typeof authApi.listSessions !== 'function') return;
    setLoadingSessions(true);
    try {
      const res = await authApi.listSessions();
      if (res.success && res.data?.sessions) {
        setSessions(res.data.sessions);
      }
    } finally {
      setLoadingSessions(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    if (typeof authApi.revokeSession !== 'function') return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await authApi.revokeSession(sessionId);
      if (res.success) {
        setSuccessMsg('已成功登出指定裝置連線階段。');
        await refreshSessionList();
      } else {
        setErrorMsg(res.error?.message || '無法登出指定裝置');
      }
    } catch {
      setErrorMsg('無法連線至伺服器');
    }
  };

  const handleLogoutOtherDevices = async () => {
    if (typeof authApi.logoutAll !== 'function') return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await authApi.logoutAll(false);
      if (res.success) {
        setSuccessMsg(`已登出其他裝置（共撤銷 ${res.data?.revokedCount ?? 0} 筆連線階段），目前裝置維持登入。`);
        await refreshSessionList();
      } else {
        setErrorMsg(res.error?.message || '操作失敗');
      }
    } catch {
      setErrorMsg('無法連線至伺服器');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-settings-title"
      data-testid="profile-settings-modal"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(38, 52, 61, 0.58)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        zIndex: 9999,
      }}
    >
      <div
        className="card ctk-glass-panel ctk-modal-panel-enter"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '600px',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: '24px',
          backgroundColor: 'rgba(255, 255, 255, 0.92)',
          borderRadius: 'var(--radius-glass-xl, 32px)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <UserAvatarBadge
              avatarUrl={user.avatarUrl}
              avatarType={user.avatarType}
              avatarPresetId={user.avatarPresetId}
              displayName={preferredName}
              size={38}
            />
            <div style={{ minWidth: 0 }}>
              <h2 id="profile-settings-title" style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>
                個人資料與帳號安全
              </h2>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {preferredName} · {user.email}
              </div>
            </div>
          </div>
          <button
            type="button"
            data-testid="profile-settings-close"
            aria-label="關閉個人資料視窗"
            onClick={onClose}
            className="ctk-glass-button is-ivory"
            style={{ width: '40px', height: '40px', minWidth: '40px', minHeight: '40px', borderRadius: '50%', padding: 0, color: '#526B7B' }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '10px' }}>
          {(
            [
              { key: 'profile', label: '基本資料', icon: UserIcon },
              { key: 'avatar', label: '個人頭像', icon: ImageIcon },
              { key: 'email', label: '更換信箱', icon: Mail },
              { key: 'password', label: hasLocalPassword ? '變更密碼' : '設定密碼', icon: Lock },
              { key: 'identities', label: '連結帳號', icon: Link2 },
            ] as const
          ).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              className={`btn btn-sm ${activeTab === key ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => {
                setActiveTab(key);
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <Icon size={14} />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {errorMsg && (
          <div role="alert" data-testid="profile-error-alert" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '6px', backgroundColor: '#FEF2F2', color: '#991B1B', fontSize: '13px', marginBottom: '14px' }}>
            <AlertCircle size={16} />
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div role="status" data-testid="profile-success-alert" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', borderRadius: '6px', backgroundColor: '#F0FDF4', color: '#166534', fontSize: '13px', marginBottom: '14px' }}>
            <CheckCircle2 size={16} />
            <span>{successMsg}</span>
          </div>
        )}

        {activeTab === 'profile' && (
          <div style={{ display: 'grid', gap: '18px' }}>
            <form onSubmit={handleSaveSensitiveIdentity} style={{ display: 'grid', gap: '10px', padding: '14px', borderRadius: '8px', backgroundColor: '#F8FAFC', border: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#1E293B' }}>
                重要身分資料（修改姓名、性別或生日須經過 Email 驗證）
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>姓名／顯示名稱</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={50}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                />
              </div>
              <div className="ctk-grid-2-responsive" style={{ gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>性別</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'MALE' | 'FEMALE' | 'UNDISCLOSED')}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                  >
                    <option value="UNDISCLOSED">不公開</option>
                    <option value="MALE">男</option>
                    <option value="FEMALE">女</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>生日（選填）</label>
                  <input
                    type="date"
                    value={birthday}
                    onChange={(e) => setBirthday(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  value={profileOtp}
                  onChange={(e) => setProfileOtp(e.target.value)}
                  placeholder="輸入 Email 安全驗證碼"
                  style={{ flex: 1, padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={otpSendingKey === 'PROFILE_UPDATE'}
                  onClick={() => void handleSendOtp('PROFILE_UPDATE')}
                >
                  {otpSendingKey === 'PROFILE_UPDATE' ? '寄送中...' : '發送驗證碼'}
                </button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
                  {submitting ? '驗證並儲存中...' : '驗證並更新身分資料'}
                </button>
              </div>
            </form>

            <form onSubmit={handleSaveGeneralProfile} style={{ display: 'grid', gap: '10px' }}>
              <div>
                <label htmlFor="profile-nickname-input" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  顯示暱稱（留白則預設顯示身分名稱：{user.displayName || '學習者'}）
                </label>
                <input
                  id="profile-nickname-input"
                  data-testid="profile-nickname-input"
                  type="text"
                  value={nickname}
                  placeholder={user.displayName || '請輸入顯示暱稱'}
                  onChange={(e) => setNickname(e.target.value)}
                  maxLength={50}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                />
              </div>
              <div className="ctk-grid-2-responsive" style={{ gap: '10px' }}>
                <div>
                  <label htmlFor="profile-education-input" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>學習階段 / 教育程度</label>
                  <input
                    id="profile-education-input"
                    data-testid="profile-education-input"
                    type="text"
                    value={educationLevel}
                    onChange={(e) => setEducationLevel(e.target.value)}
                    maxLength={50}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                  />
                </div>
                <div>
                  <label htmlFor="profile-timezone-select" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>偏好時區</label>
                  <select
                    id="profile-timezone-select"
                    data-testid="profile-timezone-select"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                  >
                    <option value="Asia/Taipei">Asia/Taipei (UTC+8)</option>
                    <option value="Asia/Tokyo">Asia/Tokyo (UTC+9)</option>
                    <option value="UTC">UTC</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="profile-language-select" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>介面語言</label>
                <select
                  id="profile-language-select"
                  data-testid="profile-language-select"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                >
                  <option value="zh-TW">繁體中文 (zh-TW)</option>
                  <option value="en-US">English (en-US)</option>
                </select>
              </div>
              <div>
                <label htmlFor="profile-bio-input" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>個人學習簡介</label>
                <textarea
                  id="profile-bio-input"
                  data-testid="profile-bio-input"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={500}
                  rows={2}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>取消／關閉</button>
                <button type="submit" data-testid="profile-save-general-btn" className="btn btn-primary btn-sm" disabled={submitting}>
                  {submitting ? '儲存中...' : '儲存學習偏好'}
                </button>
              </div>
            </form>

            <form
              onSubmit={handleSaveLegalIdentity}
              data-testid="legal-identity-section"
              style={{
                display: 'grid',
                gap: '10px',
                padding: '14px',
                borderRadius: '8px',
                backgroundColor: '#F5F2EA',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#1E293B' }}>
                  真實姓名與身分隔離區（不對外公開）
                </div>
                <span
                  data-testid="legal-identity-status-badge"
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    padding: '2px 8px',
                    borderRadius: '999px',
                    backgroundColor: legalNameVerifiedAt ? '#DCFCE7' : '#E2E8F0',
                    color: legalNameVerifiedAt ? '#166534' : '#334155',
                  }}
                >
                  {legalNameVerifiedAt ? '已實名驗證' : legalNameSource ? '自行申報（未驗證）' : '尚未填寫'}
                </span>
              </div>
              <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.5 }}>
                系統嚴格區分「顯示名稱／暱稱（對外顯示）」與「真實姓名（僅本人與授權行政查核可見，永不出現在排行榜或公開清單）」。
              </div>
              <div>
                <label htmlFor="profile-legal-name-input" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  真實姓名（選填，僅限身分核對與行政審查使用）
                </label>
                <input
                  id="profile-legal-name-input"
                  data-testid="profile-legal-name-input"
                  type="text"
                  value={legalName}
                  placeholder="輸入真實姓名（不會自動沿用顯示暱稱）"
                  onChange={(e) => setLegalName(e.target.value)}
                  maxLength={80}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px', backgroundColor: '#FFFFFF' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="submit"
                  data-testid="profile-save-legal-name-btn"
                  className="btn btn-outline btn-sm"
                  disabled={savingLegalName}
                >
                  {savingLegalName ? '儲存中...' : '儲存真實身分欄位'}
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'avatar' && (
          <div style={{ display: 'grid', gap: '16px' }}>
            <div>
              <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '10px' }}>選擇系統預設頭像</div>
              <div className="ctk-grid-3-responsive" style={{ gap: '10px' }}>
                {presets.map((p) => {
                  const active = user.avatarType !== 'UPLOAD' && selectedPreset === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => void handleApplyPresetAvatar(p.id)}
                      disabled={submitting}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '10px',
                        borderRadius: '8px',
                        border: active ? '2px solid #526B7B' : '1px solid var(--border-default)',
                        backgroundColor: active ? '#EDF3F7' : '#FFFFFF',
                        cursor: 'pointer',
                      }}
                    >
                      <UserAvatarBadge avatarPresetId={p.id} avatarType="PRESET" size={44} />
                      <span style={{ fontSize: '12px', fontWeight: 600 }}>{p.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ padding: '14px', borderRadius: '8px', border: '1px dashed var(--border-default)', backgroundColor: '#F8FAFC' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '6px' }}>上傳自訂圖片頭像（PNG / JPG / WEBP，上限 2 MB）</div>
              <label className="btn btn-outline btn-sm" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <Upload size={14} />
                <span>{uploadingAvatar ? '安全檢查與上傳中...' : '選擇圖片上傳'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploadingAvatar}
                  onChange={(e) => void handleAvatarFileSelected(e)}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>關閉</button>
            </div>
          </div>
        )}

        {activeTab === 'email' && (
          <form onSubmit={handleConfirmEmailChange} style={{ display: 'grid', gap: '12px' }}>
            <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.6 }}>
              更換電子郵件須同時驗證「原信箱擁有權」與「新信箱可收信狀態」，支援各類合法信箱網域。
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>目前電子郵件</label>
              <input type="email" value={user.email} disabled style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', backgroundColor: '#F8FAFC', border: '1px solid var(--border-subtle)', fontSize: '13px' }} />
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                inputMode="numeric"
                maxLength={8}
                placeholder="輸入原信箱驗證碼"
                value={oldEmailCode}
                onChange={(e) => setOldEmailCode(e.target.value)}
                style={{ flex: 1, padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
              />
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={otpSendingKey === 'EMAIL_CHANGE_OLD'}
                onClick={() => void handleSendOtp('EMAIL_CHANGE_OLD')}
              >
                {otpSendingKey === 'EMAIL_CHANGE_OLD' ? '寄送中...' : '寄原信箱驗證碼'}
              </button>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>欲更換的新電子郵件</label>
              <input
                type="email"
                placeholder="new-email@example.edu"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                required
                style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
              />
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                inputMode="numeric"
                maxLength={8}
                placeholder="輸入新信箱驗證碼"
                value={newEmailCode}
                onChange={(e) => setNewEmailCode(e.target.value)}
                style={{ flex: 1, padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
              />
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={otpSendingKey === 'EMAIL_CHANGE_NEW'}
                onClick={() => void handleSendOtp('EMAIL_CHANGE_NEW', newEmail)}
              >
                {otpSendingKey === 'EMAIL_CHANGE_NEW' ? '寄送中...' : '寄新信箱驗證碼'}
              </button>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>關閉</button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
                {submitting ? '驗證更新中...' : '確認雙重驗證並更換信箱'}
              </button>
            </div>
          </form>
        )}

        {activeTab === 'password' && (
          <div style={{ display: 'grid', gap: '16px' }}>
          {!hasLocalPassword && (
            <div
              data-testid="google-only-set-password-notice"
              style={{
                padding: '12px 14px',
                borderRadius: '8px',
                backgroundColor: '#EDF3F7',
                border: '1px solid #C5D5E0',
                color: '#26343D',
                fontSize: '12px',
                lineHeight: 1.6,
              }}
            >
              <strong>首次設定本機密碼：</strong>您目前僅使用 Google 帳號登入，尚未設定本機密碼。請先寄送並輸入 Email 安全驗證碼，設定完成後即可同時使用 Email 密碼與 Google 登入（亦可安全解除 Google 連結）。
            </div>
          )}
          <form onSubmit={handleChangePassword} style={{ display: 'grid', gap: '12px' }}>
            {hasLocalPassword && (
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>目前密碼</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                />
              </div>
            )}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                {hasLocalPassword
                  ? '新密碼（至少 9 碼，必須包含英文大寫、小寫與數字，可含符號）'
                  : '設定本機密碼（至少 9 碼，必須包含英文大寫、小寫與數字，可含符號）'}
              </label>
              <input
                type="password"
                data-testid="profile-new-password-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={9}
                autoComplete="new-password"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>再次確認新密碼</label>
              <input
                type="password"
                data-testid="profile-confirm-password-input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={9}
                autoComplete="new-password"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
              />
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                inputMode="numeric"
                maxLength={8}
                data-testid="profile-password-otp-input"
                placeholder={hasLocalPassword ? 'Email 驗證碼（建議發送驗證）' : '輸入 Email 驗證碼（必填）'}
                value={passwordOtp}
                required={!hasLocalPassword}
                onChange={(e) => setPasswordOtp(e.target.value)}
                style={{ flex: 1, padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
              />
              <button
                type="button"
                className="btn btn-outline btn-sm"
                data-testid="profile-send-password-otp-btn"
                disabled={otpSendingKey === 'PASSWORD_CHANGE'}
                onClick={() => void handleSendOtp('PASSWORD_CHANGE')}
              >
                {otpSendingKey === 'PASSWORD_CHANGE' ? '寄送中...' : '寄送密碼驗證碼'}
              </button>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>關閉</button>
              <button
                type="submit"
                data-testid="profile-submit-password-btn"
                className="btn btn-primary btn-sm"
                disabled={submitting}
              >
                {submitting ? '更新中...' : hasLocalPassword ? '確認變更密碼' : '確認設定本機密碼'}
              </button>
            </div>
          </form>

          <div
            data-testid="active-sessions-section"
            style={{
              padding: '14px',
              borderRadius: '8px',
              backgroundColor: '#F8FAFC',
              border: '1px solid var(--border-subtle)',
              display: 'grid',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#1E293B' }}>
                有效登入裝置與階段管理 ({sessions.length})
              </div>
              <button
                type="button"
                data-testid="logout-other-devices-btn"
                className="btn btn-outline btn-sm"
                onClick={() => void handleLogoutOtherDevices()}
              >
                登出其他所有裝置
              </button>
            </div>
            {loadingSessions ? (
              <div style={{ fontSize: '12px', color: '#64748B' }}>載入裝置連線中...</div>
            ) : sessions.length === 0 ? (
              <div style={{ fontSize: '12px', color: '#64748B' }}>目前無其他有效階段紀錄。</div>
            ) : (
              <div style={{ display: 'grid', gap: '8px', maxHeight: '160px', overflowY: 'auto' }}>
                {sessions.map((sess) => (
                  <div
                    key={sess.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '8px 10px',
                      borderRadius: '6px',
                      backgroundColor: '#FFFFFF',
                      border: '1px solid var(--border-subtle)',
                      fontSize: '12px',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, color: '#1E293B', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '280px' }}>
                          {sess.userAgent}
                        </span>
                        {sess.isCurrent && (
                          <span style={{ fontSize: '10px', padding: '1px 6px', borderRadius: '999px', backgroundColor: '#DBEAFE', color: '#1D4ED8' }}>
                            目前裝置
                          </span>
                        )}
                      </div>
                      <div style={{ color: '#64748B', fontSize: '11px' }}>
                        IP: {sess.ipAddressMasked || 'N/A'} ・ 建立於 {new Date(sess.createdAt).toLocaleString()}
                      </div>
                    </div>
                    {!sess.isCurrent && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => void handleRevokeSession(sess.id)}
                      >
                        登出
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          </div>
        )}
        {activeTab === 'identities' && (
          <div data-testid="identities-tab-panel" style={{ display: 'grid', gap: '16px' }}>
            <div
              style={{
                padding: '14px',
                borderRadius: '8px',
                backgroundColor: '#F5F2EA',
                border: '1px solid var(--border-subtle)',
                display: 'grid',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700, color: '#26343D' }}>
                <ShieldCheck size={16} />
                <span>已連結的登入身分</span>
              </div>

              {loadingIdentities && (
                <div style={{ fontSize: '12px', color: '#64748B' }}>載入登入身分資訊中...</div>
              )}

              {/* Email / Password row */}
              <div
                data-testid="identity-row-email"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#1E293B' }}>Email 與本機密碼</div>
                  <div style={{ fontSize: '12px', color: '#64748B', wordBreak: 'break-all' }}>{user.email}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: '999px',
                      backgroundColor: hasLocalPassword ? '#DCFCE7' : '#FEF3C7',
                      color: hasLocalPassword ? '#166534' : '#92400E',
                    }}
                  >
                    {hasLocalPassword ? '已設定密碼' : '尚未設定密碼'}
                  </span>
                  {!hasLocalPassword && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        setActiveTab('password');
                        setErrorMsg(null);
                        setSuccessMsg(null);
                      }}
                    >
                      前往設定
                    </button>
                  )}
                </div>
              </div>

              {/* Google identity row */}
              <div
                data-testid="identity-row-google"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '10px',
                  flexWrap: 'wrap',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#1E293B' }}>Google 帳號登入</div>
                  <div style={{ fontSize: '12px', color: '#64748B', wordBreak: 'break-all' }}>
                    {googleLinked
                      ? `${googleIdentity?.providerEmail || user.email}${googleEmailVerified ? '（已驗證）' : ''}`
                      : '尚未連結 Google 帳號'}
                  </div>
                </div>
                <span
                  data-testid="google-identity-status-badge"
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    padding: '2px 8px',
                    borderRadius: '999px',
                    backgroundColor: googleLinked ? '#DCFCE7' : '#E2E8F0',
                    color: googleLinked ? '#166534' : '#334155',
                  }}
                >
                  {googleLinked ? '已連結' : '未連結'}
                </span>
              </div>
            </div>

            {googleLinked ? (
              <div
                data-testid="google-unlink-section"
                style={{
                  padding: '14px',
                  borderRadius: '8px',
                  backgroundColor: '#F8FAFC',
                  border: '1px solid var(--border-subtle)',
                  display: 'grid',
                  gap: '10px',
                }}
              >
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#1E293B' }}>解除 Google 帳號連結</div>
                {!canUnlinkGoogle ? (
                  <div
                    data-testid="last-login-method-warning"
                    style={{ fontSize: '12px', color: '#92400E', backgroundColor: '#FFFBEB', padding: '10px 12px', borderRadius: '6px', border: '1px solid #FDE68A', lineHeight: 1.6 }}
                  >
                    這是您目前唯一的登入方式，系統已鎖定解除連結以防止帳號無法登入。請先前往「設定密碼」分頁完成首次本機密碼設定後，再解除 Google 連結。
                  </div>
                ) : (
                  <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.6 }}>
                    解除連結後，您仍可使用 Email 與本機密碼登入。您隨時可於本頁重新驗證並連結 Google 帳號。
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', flexWrap: 'wrap' }}>
                  {!canUnlinkGoogle && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => {
                        setActiveTab('password');
                        setErrorMsg(null);
                        setSuccessMsg(null);
                      }}
                    >
                      前往設定本機密碼
                    </button>
                  )}
                  {!confirmUnlinkGoogle ? (
                    <button
                      type="button"
                      data-testid="google-unlink-trigger-btn"
                      className="btn btn-outline btn-sm"
                      disabled={!canUnlinkGoogle || unlinkingGoogle}
                      onClick={() => setConfirmUnlinkGoogle(true)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <Unlink size={14} />
                      <span>解除 Google 連結</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={unlinkingGoogle}
                        onClick={() => setConfirmUnlinkGoogle(false)}
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        data-testid="google-unlink-confirm-btn"
                        className="btn btn-primary btn-sm"
                        disabled={!canUnlinkGoogle || unlinkingGoogle}
                        onClick={() => void handleUnlinkGoogle()}
                        style={{ backgroundColor: '#B91C1C', borderColor: '#B91C1C' }}
                      >
                        {unlinkingGoogle ? '解除中...' : '確認解除連結'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleStartGoogleLink}
                data-testid="google-link-form"
                style={{
                  padding: '14px',
                  borderRadius: '8px',
                  backgroundColor: '#F8FAFC',
                  border: '1px solid var(--border-subtle)',
                  display: 'grid',
                  gap: '10px',
                }}
              >
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#1E293B' }}>安全連結 Google 帳號</div>
                <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.6 }}>
                  為防止帳號冒用，連結 Google 前必須先重新驗證身分（輸入目前密碼，或使用 Email 安全驗證碼）。系統不會僅因相同 Email 自動合併帳號。
                </div>

                {!googleOAuthConfigured && (
                  <div
                    data-testid="google-oauth-unconfigured-notice"
                    style={{ fontSize: '12px', color: '#475569', backgroundColor: '#E2E8F0', padding: '10px 12px', borderRadius: '6px', lineHeight: 1.5 }}
                  >
                    平台目前尚未完成 Google OAuth 憑證設定，暫時無法啟動外部連結流程。
                  </div>
                )}

                {hasLocalPassword && (
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                      目前本機密碼（與下方驗證碼擇一填寫）
                    </label>
                    <input
                      type="password"
                      data-testid="google-link-password-input"
                      value={googleLinkPassword}
                      onChange={(e) => setGoogleLinkPassword(e.target.value)}
                      autoComplete="current-password"
                      disabled={!googleOAuthConfigured || linkingGoogle}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                    />
                  </div>
                )}

                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    data-testid="google-link-otp-input"
                    placeholder="或輸入 GOOGLE_LINK Email 驗證碼"
                    value={googleLinkOtp}
                    disabled={!googleOAuthConfigured || linkingGoogle}
                    onChange={(e) => setGoogleLinkOtp(e.target.value)}
                    style={{ flex: 1, padding: '8px 10px', borderRadius: '6px', border: '1px solid var(--border-default)', fontSize: '13px' }}
                  />
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    data-testid="google-link-send-otp-btn"
                    disabled={!googleOAuthConfigured || otpSendingKey === 'GOOGLE_LINK'}
                    onClick={() => void handleSendOtp('GOOGLE_LINK')}
                  >
                    {otpSendingKey === 'GOOGLE_LINK' ? '寄送中...' : '寄送驗證碼'}
                  </button>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                  <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>關閉</button>
                  <button
                    type="submit"
                    data-testid="google-link-submit-btn"
                    className="btn btn-primary btn-sm"
                    disabled={!googleOAuthConfigured || linkingGoogle}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Link2 size={14} />
                    <span>{linkingGoogle ? '驗證中...' : '驗證並連結 Google'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
