import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Sparkles,
  GraduationCap,
  School,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  EyeOff,
  KeyRound,
  ArrowLeft,
  ArrowRight,
  Check,
  ShieldCheck,
  Mail,
  Lock,
} from 'lucide-react';
import { authApi, User, isProductionApiMissing } from '../services/api';
import { AuthModalMode, useAuth } from '../context/AuthContext';
import { AuthLoadingView } from './AuthLoadingView';
import { SuccessCheckmark } from './motion/InteractiveControls';
import { PasswordStrengthMeter } from './motion/ExtendedMotionKit';
import { BRAND_CONFIG } from '../config/brand';

export type RegistrationStepNumber = 1 | 2 | 3 | 4;

export interface RegisterStepMeta {
  step: RegistrationStepNumber;
  label: string;
  description: string;
}

export const REGISTER_STEPS: readonly RegisterStepMeta[] = [
  { step: 1, label: '基本資料', description: '填寫姓名、信箱與學習身份' },
  { step: 2, label: '帳號密碼', description: '設定高強度安全登入密碼' },
  { step: 3, label: '信箱驗證', description: '寄送並驗證 6 位數 OTP 驗證碼' },
  { step: 4, label: '完成註冊', description: '確認資料並建立會員帳號' },
];

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;
export const DISPLAY_NAME_CONTROL_REGEX = /^[^\x00-\x1f\x7f<>]+$/;

export function isStrongPassword(pw: string): boolean {
  return pw.length >= 9 && /[A-Z]/.test(pw) && /[a-z]/.test(pw) && /[0-9]/.test(pw);
}

export const OTP_DIGIT_COUNT = 6;

export function applyOtpBoxInput(
  slots: readonly string[],
  index: number,
  rawInput: string
): { nextSlots: string[]; nextOtp: string; nextFocusIndex: number } {
  const safeIndex = Math.max(0, Math.min(OTP_DIGIT_COUNT - 1, index));
  const nextSlots = Array.from({ length: OTP_DIGIT_COUNT }, (_, i) =>
    (slots[i] || '').replace(/\D/g, '').slice(0, 1)
  );
  const cleaned = rawInput.replace(/\D/g, '');

  if (cleaned.length === 0) {
    nextSlots[safeIndex] = '';
    return {
      nextSlots,
      nextOtp: nextSlots.join(''),
      nextFocusIndex: safeIndex,
    };
  }

  const startIndex = cleaned.length >= OTP_DIGIT_COUNT ? 0 : safeIndex;
  let lastFilled = startIndex;
  for (let offset = 0; offset < cleaned.length && startIndex + offset < OTP_DIGIT_COUNT; offset += 1) {
    nextSlots[startIndex + offset] = cleaned[offset];
    lastFilled = startIndex + offset;
  }

  return {
    nextSlots,
    nextOtp: nextSlots.join(''),
    nextFocusIndex: Math.min(OTP_DIGIT_COUNT - 1, lastFilled + 1),
  };
}

export function computeRegisterProgressScale(
  currentStep: RegistrationStepNumber,
  completed = false
): number {
  if (completed || currentStep >= 4) return 1;
  return Number(((currentStep - 1) / (REGISTER_STEPS.length - 1)).toFixed(4));
}

export function validateRegisterStepOne(input: {
  displayName: string;
  email: string;
  birthday?: string;
}): string | null {
  const trimmedName = input.displayName.trim();
  if (!trimmedName || trimmedName.length < 2) {
    return '請填寫至少 2 個字元的姓名或顯示名稱';
  }
  if (trimmedName.length > 50 || !DISPLAY_NAME_CONTROL_REGEX.test(trimmedName)) {
    return '姓名／顯示名稱長度須在 2–50 字元內，且不可包含控制符號或尖括號';
  }
  const trimmedEmail = input.email.trim().toLowerCase();
  if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
    return '請輸入包含合法網域的電子郵件地址';
  }
  if (input.birthday && input.birthday.trim()) {
    const b = input.birthday.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b)) {
      return '生日格式必須為 YYYY-MM-DD';
    }
    const dt = new Date(`${b}T00:00:00.000Z`);
    const min = new Date('1900-01-01T00:00:00.000Z');
    const now = new Date();
    if (Number.isNaN(dt.getTime()) || dt < min || dt > now) {
      return '請輸入有效的出生日期';
    }
  }
  return null;
}

export function validateRegisterStepTwo(input: {
  password: string;
  confirmPassword: string;
}): string | null {
  if (!input.password || !isStrongPassword(input.password)) {
    return '密碼長度至少需 9 個字元，且必須包含英文大寫、小寫與數字（允許特殊符號）';
  }
  if (input.password !== input.confirmPassword) {
    return '兩次輸入的密碼不一致，請重新確認';
  }
  return null;
}

export function validateRegisterStepThreeFormat(input: {
  email: string;
  registerOtp: string;
  otpSentEmail: string | null;
  isDemoMode?: boolean;
}): string | null {
  const cleanOtp = input.registerOtp.trim();
  const normalizedTarget = input.email.trim().toLowerCase();
  if (!/^\d{6,8}$/.test(cleanOtp)) {
    return '請先點擊「寄送驗證碼」並輸入信箱收到的 6 位數驗證碼';
  }
  if (!input.isDemoMode && !input.otpSentEmail) {
    return '請先點擊「寄送驗證碼」取得並驗證您的 6 位數電子郵件驗證碼';
  }
  if (!input.isDemoMode && input.otpSentEmail && input.otpSentEmail !== normalizedTarget) {
    return '您變更了電子郵件地址，請為新信箱重新取得驗證碼';
  }
  return null;
}

interface AuthModalProps {
  isOpen: boolean;
  mode: AuthModalMode;
  initialResetToken?: string;
  initialRegisterStep?: RegistrationStepNumber;
  onClose: () => void;
  onSuccess?: (user: User, context?: { registeredRoleHint?: 'student' | 'teacher' }) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  mode: initialMode,
  initialResetToken,
  initialRegisterStep = 1,
  onClose,
  onSuccess,
}) => {
  const { isDemoMode, loginAsDemo } = useAuth();
  const [currentMode, setCurrentMode] = useState<AuthModalMode>(initialMode);
  const [selectedRoleType, setSelectedRoleType] = useState<'student' | 'teacher'>('student');

  // Multi-Step Registration State
  const [registerStep, setRegisterStep] = useState<RegistrationStepNumber>(initialRegisterStep);
  const [stepDirection, setStepDirection] = useState<'forward' | 'back'>('forward');
  const [registerCompleted, setRegisterCompleted] = useState(false);

  // Form Fields (preserved across Back/Next transitions)
  const [displayName, setDisplayName] = useState('');
  const [nickname, setNickname] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE' | 'UNDISCLOSED'>('UNDISCLOSED');
  const [birthday, setBirthday] = useState('');
  const [registerOtp, setRegisterOtp] = useState('');
  const [otpSlots, setOtpSlots] = useState<string[]>(() => Array(OTP_DIGIT_COUNT).fill(''));
  const [otpVisualState, setOtpVisualState] = useState<'idle' | 'error' | 'verified'>('idle');
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const otpAdvanceTimerRef = useRef<number | null>(null);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpSentEmail, setOtpSentEmail] = useState<string | null>(null);
  const [otpVerifiedEmail, setOtpVerifiedEmail] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Password Visibility States
  const [showPassword, setShowPassword] = useState(false);
  const [showRegisterConfirmPassword, setShowRegisterConfirmPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Status States
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Google OAuth Status (GET /api/auth/google/status)
  const [googleOAuthStatus, setGoogleOAuthStatus] = useState<'checking' | 'available' | 'unavailable'>('checking');
  const [googleRedirecting, setGoogleRedirecting] = useState(false);

  // Refs for Accessibility & Focus Management
  const modalRef = useRef<HTMLDivElement>(null);
  const mouseDownOnBackdropRef = useRef(false);
  const triggerElementRef = useRef<HTMLElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const submitLockRef = useRef(false);

  // Synchronize initial mode when opened
  useEffect(() => {
    if (isOpen) {
      setCurrentMode(initialMode);
      setRegisterStep(initialRegisterStep);
      setStepDirection('forward');
      setRegisterCompleted(false);
      if (initialMode === 'reset-password' && initialResetToken) {
        setResetToken(initialResetToken);
      }
      setErrorMessage(null);
      setErrorCode(null);
      setSuccessMessage(null);
      setShowPassword(false);
      setShowRegisterConfirmPassword(false);
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      triggerElementRef.current = document.activeElement as HTMLElement | null;
    } else {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    }
  }, [initialMode, initialResetToken, initialRegisterStep, isOpen]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  // Probe GET /api/auth/google/status when login/register modal is open
  useEffect(() => {
    if (!isOpen || (currentMode !== 'login' && currentMode !== 'register')) {
      return;
    }
    if (isDemoMode || isProductionApiMissing) {
      setGoogleOAuthStatus('unavailable');
      return;
    }
    let active = true;
    setGoogleOAuthStatus('checking');
    authApi
      .getGoogleStatus()
      .then((res) => {
        if (!active) return;
        setGoogleOAuthStatus(res.success && res.data?.configured ? 'available' : 'unavailable');
      })
      .catch(() => {
        if (!active) return;
        setGoogleOAuthStatus('unavailable');
      });
    return () => {
      active = false;
    };
  }, [isOpen, currentMode, isDemoMode]);

  const handleGoogleLogin = async () => {
    if (loading || googleRedirecting) return;
    setErrorMessage(null);
    setErrorCode(null);
    setSuccessMessage(null);

    if (isDemoMode) {
      setErrorCode('DEMO_MODE_UNSUPPORTED');
      setErrorMessage('靜態展示模式未連接真實後端，無法使用 Google 帳號登入，請改用示範帳號登入。');
      return;
    }

    if (isProductionApiMissing) {
      setErrorCode('API_URL_MISSING');
      setErrorMessage('尚未設定後端 API 連線位址，無法發起 Google 帳號登入。');
      return;
    }

    let effectiveStatus = googleOAuthStatus;
    if (effectiveStatus === 'checking') {
      try {
        const res = await authApi.getGoogleStatus();
        effectiveStatus = res.success && res.data?.configured ? 'available' : 'unavailable';
        setGoogleOAuthStatus(effectiveStatus);
      } catch {
        effectiveStatus = 'unavailable';
        setGoogleOAuthStatus('unavailable');
      }
    }

    if (effectiveStatus !== 'available') {
      setErrorCode('GOOGLE_OAUTH_NOT_CONFIGURED');
      setErrorMessage('此環境尚未完成 Google OAuth 設定，請改用 Email 與密碼登入或聯繫管理員。');
      return;
    }

    setGoogleRedirecting(true);
    const currentHash =
      typeof window !== 'undefined' && window.location.hash && !window.location.hash.startsWith('#auth-callback')
        ? window.location.hash
        : '#hero';
    const loginUrl = authApi.getGoogleLoginUrl(currentHash);
    if (typeof window !== 'undefined') {
      window.location.assign(loginUrl);
    }
  };

  // Modal Focus Trap & Keyboard Handling
  useEffect(() => {
    if (!isOpen) return;

    const focusFirst = () => {
      if (!modalRef.current) return;
      const focusables = modalRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length > 0) {
        const firstInput = Array.from(focusables).find((el) => el.tagName === 'INPUT');
        (firstInput || focusables[0]).focus();
      }
    };

    const timer = setTimeout(focusFirst, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
        return;
      }

      if (e.key === 'Tab') {
        if (!modalRef.current) return;
        const focusables = modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;

        const firstElement = focusables[0];
        const lastElement = focusables[focusables.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            e.preventDefault();
            lastElement.focus();
          }
        } else {
          if (document.activeElement === lastElement) {
            e.preventDefault();
            firstElement.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, currentMode, registerStep, registerCompleted]);

  const handleClose = () => {
    onClose();
    if (triggerElementRef.current && typeof triggerElementRef.current.focus === 'function') {
      setTimeout(() => {
        triggerElementRef.current?.focus();
      }, 50);
    }
  };

  const switchMode = (newMode: AuthModalMode, opts?: { step?: RegistrationStepNumber }) => {
    setCurrentMode(newMode);
    if (newMode === 'register') {
      setRegisterStep(opts?.step ?? 1);
      setStepDirection('forward');
      setRegisterCompleted(false);
    }
    setErrorMessage(null);
    setErrorCode(null);
    setSuccessMessage(null);
  };

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = setTimeout(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [otpCooldown]);

  const handleEmailChange = (nextEmail: string) => {
    setEmail(nextEmail);
    const normalized = nextEmail.trim().toLowerCase();
      if (otpSentEmail && normalized !== otpSentEmail) {
      setOtpSentEmail(null);
      setOtpVerifiedEmail(null);
      setRegisterOtp('');
      setOtpSlots(Array(OTP_DIGIT_COUNT).fill(''));
      setOtpVisualState('idle');
    }
  };

  useEffect(() => {
    return () => {
      if (otpAdvanceTimerRef.current !== null) {
        window.clearTimeout(otpAdvanceTimerRef.current);
      }
    };
  }, []);

  const goToRegisterStep = (targetStep: RegistrationStepNumber, direction: 'forward' | 'back') => {
    setStepDirection(direction);
    setErrorMessage(null);
    setErrorCode(null);
    setOtpVisualState('idle');
    if (direction === 'back') {
      setSuccessMessage(null);
    }
    setRegisterStep(targetStep);
  };

  const handleStepNext = async () => {
    if (otpSending || otpVerifying || loading) return;
    setErrorMessage(null);
    setErrorCode(null);
    setSuccessMessage(null);

    if (registerStep === 1) {
      const err = validateRegisterStepOne({ displayName, email, birthday });
      if (err) {
        setErrorMessage(err);
        return;
      }
      goToRegisterStep(2, 'forward');
      return;
    }

    if (registerStep === 2) {
      const err = validateRegisterStepTwo({ password, confirmPassword: registerConfirmPassword });
      if (err) {
        setErrorMessage(err);
        return;
      }
      goToRegisterStep(3, 'forward');
      return;
    }

    if (registerStep === 3) {
      const formatErr = validateRegisterStepThreeFormat({
        email,
        registerOtp,
        otpSentEmail,
        isDemoMode,
      });
      if (formatErr) {
        setOtpVisualState('error');
        setErrorMessage(formatErr);
        return;
      }

      const normalizedEmail = email.trim().toLowerCase();
      setOtpVerifying(true);
      try {
        const verifyRes = await authApi.verifyVerificationCode({
          purpose: 'REGISTER',
          email: normalizedEmail,
          code: registerOtp.trim(),
        });
        if (verifyRes.success && verifyRes.data?.verified) {
          setOtpVerifiedEmail(normalizedEmail);
          setOtpVisualState('verified');
          const reduced =
            typeof window !== 'undefined' &&
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          if (reduced) {
            goToRegisterStep(4, 'forward');
          } else {
            if (otpAdvanceTimerRef.current !== null) {
              window.clearTimeout(otpAdvanceTimerRef.current);
            }
            otpAdvanceTimerRef.current = window.setTimeout(() => {
              goToRegisterStep(4, 'forward');
            }, 340);
          }
        } else {
          setOtpVisualState('error');
          setErrorCode(verifyRes.error?.code || 'INVALID_CODE');
          setErrorMessage(verifyRes.error?.message || '驗證碼無效或已過期，請重新確認');
        }
      } catch {
        setOtpVisualState('error');
        setErrorMessage('無法連線至驗證碼核銷服務，請稍後再試');
      } finally {
        setOtpVerifying(false);
      }
    }
  };

  const handleSendRegisterOtp = async () => {
    if (otpSending || otpCooldown > 0 || loading) return;
    setErrorMessage(null);
    setErrorCode(null);
    setSuccessMessage(null);
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setErrorMessage('請先確認註冊電子郵件格式有效，再發送驗證碼');
      return;
    }
    setOtpSending(true);
    setOtpVerifiedEmail(null);
    try {
      const res = await authApi.issueVerificationCode({
        purpose: 'REGISTER',
        email: trimmedEmail,
        displayName: displayName.trim() || undefined,
      });
      if (res.success && (res.data?.dispatched || isDemoMode)) {
        setOtpSentEmail(trimmedEmail);
        setOtpCooldown(res.data?.cooldownSeconds || 60);
        setSuccessMessage(
          isDemoMode
            ? '【展示模式模擬】已產生示範驗證碼（可輸入任意 6 位數字體驗驗證流程）。'
            : '註冊驗證碼已送出（由郵件服務接受派送），請至信箱查收 6 位數驗證碼並於 15 分鐘內完成輸入。'
        );
      } else {
        setErrorCode(res.error?.code || 'EMAIL_DISPATCH_FAILED');
        setErrorMessage(res.error?.message || '發送驗證碼失敗，請確認郵件服務狀態後再試');
      }
    } catch {
      setErrorMessage('無法連線至驗證碼服務，請稍後再試');
    } finally {
      setOtpSending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || loading) {
      return;
    }

    // Intercept Enter key inside register steps 1–3 to advance cleanly rather than prematurely submitting
    if (currentMode === 'register' && registerStep < 4) {
      await handleStepNext();
      return;
    }

    setErrorMessage(null);
    setErrorCode(null);
    setSuccessMessage(null);

    // 1. Forgot Password Mode
    if (currentMode === 'forgot-password') {
      if (!email || !EMAIL_REGEX.test(email.trim())) {
        setErrorMessage('請輸入有效格式的電子郵件地址');
        return;
      }

      submitLockRef.current = true;
      setLoading(true);
      try {
        const [tokenRes, otpRes] = await Promise.all([
          authApi.forgotPassword(email.trim()),
          authApi.issueVerificationCode({ purpose: 'PASSWORD_RESET', email: email.trim() }).catch(() => null),
        ]);
        if (tokenRes.success || otpRes?.success) {
          setSuccessMessage(
            tokenRes.message ||
              '若帳號存在，系統已寄出密碼重設說明與 6 位數安全驗證碼，請點擊下方直接輸入驗證碼或代碼重設。'
          );
        } else {
          setErrorMessage(tokenRes.error?.message || '發送失敗，請稍後再試');
        }
      } catch {
        setErrorMessage('連線至伺服器失敗，請確認網路或後端狀態');
      } finally {
        submitLockRef.current = false;
        setLoading(false);
      }
      return;
    }

    // 2. Reset Password Mode (supports both 6-digit OTP & Token link)
    if (currentMode === 'reset-password') {
      const codeOrToken = resetToken.trim();
      if (!codeOrToken) {
        setErrorMessage('請輸入重設代碼或 6 位數 Email 驗證碼');
        return;
      }
      if (!newPassword || !isStrongPassword(newPassword)) {
        setErrorMessage('新密碼長度至少需 9 個字元，且包含英文大寫、小寫與數字（可含特殊符號）');
        return;
      }
      if (newPassword !== confirmPassword) {
        setErrorMessage('兩次輸入的新密碼不一致');
        return;
      }

      const isSixToEightDigitOtp = /^\d{6,8}$/.test(codeOrToken);
      if (isSixToEightDigitOtp && (!email || !EMAIL_REGEX.test(email.trim()))) {
        setErrorMessage('使用 6 位數驗證碼重設密碼時，請填寫對應的帳號電子郵件');
        return;
      }

      submitLockRef.current = true;
      setLoading(true);
      try {
        const response = isSixToEightDigitOtp
          ? await authApi.resetPasswordWithCode({
              email: email.trim(),
              code: codeOrToken,
              newPassword,
            })
          : await authApi.resetPassword({
              token: codeOrToken,
              newPassword,
            });

        if (response.success) {
          setSuccessMessage('密碼已成功更新，舊登入階段已全部撤銷！即將切換至登入畫面...');
          timerRef.current = setTimeout(() => {
            switchMode('login');
            setPassword('');
            setResetToken('');
            setNewPassword('');
            setConfirmPassword('');
          }, 1500);
        } else {
          setErrorMessage(response.error?.message || '重設密碼失敗，代碼可能已逾期或無效');
        }
      } catch {
        setErrorMessage('連線至伺服器失敗，請確認網路或後端狀態');
      } finally {
        submitLockRef.current = false;
        setLoading(false);
      }
      return;
    }

    // 3. Login & Final Register Submit
    if (!email || !EMAIL_REGEX.test(email.trim())) {
      setErrorMessage('請輸入包含合法網域的電子郵件地址');
      return;
    }

    if (currentMode === 'login') {
      if (!password || password.length < 8) {
        setErrorMessage('請輸入有效密碼（至少 8 個字元）');
        return;
      }
    } else {
      const s1Err = validateRegisterStepOne({ displayName, email, birthday });
      if (s1Err) {
        setErrorMessage(s1Err);
        return;
      }
      const s2Err = validateRegisterStepTwo({ password, confirmPassword: registerConfirmPassword });
      if (s2Err) {
        setErrorMessage(s2Err);
        return;
      }
      const s3Err = validateRegisterStepThreeFormat({
        email,
        registerOtp,
        otpSentEmail,
        isDemoMode,
      });
      if (s3Err) {
        setErrorMessage(s3Err);
        return;
      }
    }

    submitLockRef.current = true;
    setLoading(true);

    try {
      if (currentMode === 'login') {
        const response = await authApi.login({ email: email.trim(), password });
        if (response.success && response.data?.user) {
          setSuccessMessage('登入成功！正在為您同步學習進度...');
          if (onSuccess) onSuccess(response.data.user);
          timerRef.current = setTimeout(() => {
            handleClose();
          }, 900);
        } else {
          setErrorCode(response.error?.code || null);
          setErrorMessage(response.error?.message || '登入失敗，請確認帳號與密碼');
        }
      } else {
        const response = await authApi.register({
          email: email.trim(),
          password,
          displayName: displayName.trim(),
          nickname: nickname.trim() || null,
          gender,
          birthday: birthday.trim() ? birthday.trim() : null,
          verificationCode: registerOtp.trim(),
        });
        if (response.success && response.data?.user) {
          setRegisterOtp('');
          setOtpSlots(Array(OTP_DIGIT_COUNT).fill(''));
          setOtpVisualState('idle');
          setOtpSentEmail(null);
          setOtpVerifiedEmail(null);
          setRegisterCompleted(true);
          setSuccessMessage(
            selectedRoleType === 'teacher'
              ? '信箱驗證通過且帳號已建立！您可立即填寫教師資格申請表單。'
              : '信箱驗證通過，註冊成功並已自動建立安全連線！'
          );
          if (onSuccess) {
            onSuccess(response.data.user, { registeredRoleHint: selectedRoleType });
          }
        } else {
          setErrorCode(response.error?.code || null);
          setErrorMessage(response.error?.message || '註冊失敗，請稍後再試');
        }
      }
    } catch {
      setErrorMessage('系統連線異常，請確認後端服務是否已啟動');
    } finally {
      submitLockRef.current = false;
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const progressScale = computeRegisterProgressScale(registerStep, registerCompleted);
  const passwordChecks = [
    { label: '至少 9 個字元', ok: password.length >= 9 },
    { label: '英文大寫 (A-Z)', ok: /[A-Z]/.test(password) },
    { label: '英文小寫 (a-z)', ok: /[a-z]/.test(password) },
    { label: '數字 (0-9)', ok: /[0-9]/.test(password) },
  ];

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(38, 52, 61, 0.65)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        zIndex: 'var(--z-index-modal)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '12px',
      }}
      onMouseDown={(e) => {
        mouseDownOnBackdropRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && mouseDownOnBackdropRef.current) {
          handleClose();
        }
        mouseDownOnBackdropRef.current = false;
      }}
      aria-hidden="false"
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="card ctk-glass-panel ctk-modal-panel-enter ctk-auth-dialog"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="關閉對話框"
          className="ctk-glass-button is-ivory"
          style={{
            position: 'absolute',
            top: '16px',
            right: '16px',
            width: '44px',
            height: '44px',
            minWidth: '44px',
            minHeight: '44px',
            padding: 0,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-muted)',
            cursor: 'pointer',
          }}
        >
          <X size={18} />
        </button>

        {/* Modal Header */}
        <div style={{ textAlign: 'center', marginBottom: '16px', padding: '0 32px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '10px' }}>
            <img
              src={BRAND_CONFIG.brandLogo}
              alt={`${BRAND_CONFIG.brandName} Logo`}
              style={{ height: '68px', width: 'auto', objectFit: 'contain', backgroundColor: 'transparent', border: 'none', boxShadow: 'none', padding: 0 }}
            />
          </div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
            <Sparkles size={14} color="var(--color-brand-gold)" />
            <span className="badge badge-gold">
              {currentMode === 'login' && '會員登入'}
              {currentMode === 'register' && '註冊加入知趣'}
              {currentMode === 'forgot-password' && '密碼求助'}
              {currentMode === 'reset-password' && '安全重設'}
            </span>
          </div>

          <h2
            id="auth-modal-title"
            className="text-h3"
            style={{ fontSize: '21px', marginBottom: '4px', color: 'var(--color-brand-charcoal)' }}
          >
            {currentMode === 'login' && '歡迎回到知趣'}
            {currentMode === 'register' &&
              (registerCompleted ? '歡迎加入 知趣 ZHIQ' : '開啟您的自主學習新篇章')}
            {currentMode === 'forgot-password' && '找回您的帳號密碼'}
            {currentMode === 'reset-password' && '設定新的安全密碼'}
          </h2>

          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
            {currentMode === 'login' && '登入帳號以同步您的測驗題庫、歷程紀錄與 AI 思考鷹架'}
            {currentMode === 'register' &&
              (registerCompleted
                ? '電子郵件驗證通過，您的學習帳號與安全連線已準備就緒'
                : REGISTER_STEPS[registerStep - 1].description)}
            {currentMode === 'forgot-password' && '請輸入您註冊的電子郵件，系統將寄出安全重設指示'}
            {currentMode === 'reset-password' && '輸入信件內的重設代碼或 6 位數 OTP 與新密碼'}
          </p>
        </div>

        {/* Loading View or Interactive Auth Stage */}
        {loading ? (
          <AuthLoadingView
            mode={currentMode}
            onCancel={() => {
              submitLockRef.current = false;
              setLoading(false);
            }}
            onRetry={() => {
              submitLockRef.current = false;
              setLoading(false);
            }}
          />
        ) : (
          <div key={currentMode} className="ctk-auth-mode-stage">
            {/* Segmented Mode Switcher between Login & Register */}
            {(currentMode === 'login' || currentMode === 'register') && !registerCompleted && (
              <div className="ctk-auth-mode-tabs" role="tablist" aria-label="登入或註冊模式切換">
                <button
                  type="button"
                  role="tab"
                  aria-selected={currentMode === 'login'}
                  className={`ctk-auth-mode-tab ${currentMode === 'login' ? 'on' : ''}`}
                  onClick={() => switchMode('login')}
                >
                  會員登入
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={currentMode === 'register'}
                  className={`ctk-auth-mode-tab ${currentMode === 'register' ? 'on' : ''}`}
                  onClick={() => switchMode('register', { step: registerStep })}
                >
                  免費註冊（4 步驟）
                </button>
              </div>
            )}

            {/* 4-Step Dynamic Progress Bar (Register Mode) */}
            {currentMode === 'register' && (
              <nav aria-label="註冊步驟進度" className="ctk-auth-step-progress">
                <div className="ctk-auth-step-track" aria-hidden="true">
                  <div
                    className="ctk-auth-step-track-fill"
                    style={{ '--ctk-step-scale': String(progressScale) } as React.CSSProperties}
                  />
                </div>
                <div className="ctk-auth-step-list">
                  {REGISTER_STEPS.map((item) => {
                    const isDone = registerCompleted || item.step < registerStep;
                    const isCurrent = !registerCompleted && item.step === registerStep;
                    const nodeClasses = [
                      'ctk-auth-step-node',
                      isDone ? 'done' : '',
                      isCurrent ? 'on' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');
                    return (
                      <button
                        key={item.step}
                        type="button"
                        className={nodeClasses}
                        disabled={!isDone || registerCompleted}
                        aria-current={isCurrent ? 'step' : undefined}
                        aria-label={`步驟 ${item.step}：${item.label}${isDone ? '（已完成，點擊返回修改）' : isCurrent ? '（目前步驟）' : '（未完成）'}`}
                        onClick={() => {
                          if (isDone && !registerCompleted) {
                            goToRegisterStep(item.step, 'back');
                          }
                        }}
                      >
                        <span className="ctk-auth-step-circle">
                          {isDone ? (
                            <span className="ctk-auth-step-check">
                              <Check size={15} strokeWidth={2.8} />
                            </span>
                          ) : (
                            item.step
                          )}
                        </span>
                        <span className="ctk-auth-step-label">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </nav>
            )}

            {/* Demo Mode Notice & Quick Switch */}
            {isDemoMode && !registerCompleted && (
              <div
                style={{
                  backgroundColor: 'rgba(189, 167, 126, 0.12)',
                  border: '1px solid var(--border-gold)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '12px 14px',
                  marginBottom: '16px',
                  textAlign: 'left',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                  <Sparkles size={15} style={{ color: 'var(--color-brand-champagne-gold)', flexShrink: 0 }} />
                  <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-brand-deep-slate)' }}>
                    GitHub Pages 公開展示模式
                  </span>
                </div>
                <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.45, margin: '0 0 10px 0' }}>
                  目前為純前端展示版，無真實資料庫與寄信連線，可使用下方示範帳號體驗：
                </p>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      loginAsDemo('STUDENT');
                      handleClose();
                    }}
                    style={{ flex: 1, minWidth: '128px', minHeight: '40px', fontSize: '12px', gap: '6px' }}
                  >
                    <GraduationCap size={14} />
                    一鍵示範學員登入
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      loginAsDemo('TEACHER');
                      handleClose();
                    }}
                    style={{ flex: 1, minWidth: '128px', minHeight: '40px', fontSize: '12px', gap: '6px' }}
                  >
                    <School size={14} />
                    一鍵示範教師登入
                  </button>
                </div>
              </div>
            )}

            {/* Missing API Guard */}
            {isProductionApiMissing && !isDemoMode && (
              <div
                style={{
                  backgroundColor: 'var(--status-error-bg, #F8EFEF)',
                  border: '1px solid #FCA5A5',
                  borderRadius: 'var(--radius-md)',
                  padding: '12px 14px',
                  marginBottom: '16px',
                  textAlign: 'left',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <AlertCircle size={15} color="var(--status-error, #A24B46)" />
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#991B1B' }}>
                    尚未設定後端 API 連線位址
                  </span>
                </div>
                <p style={{ fontSize: '12px', color: '#7F1D1D', lineHeight: 1.5, margin: 0 }}>
                  此環境已停用展示模式，請確認 <code>VITE_API_URL</code> 已正確設定後再試。
                </p>
              </div>
            )}

            {/* Error Alert */}
            {errorMessage && (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  padding: '10px 14px',
                  backgroundColor: 'var(--status-error-bg, #FDF2F2)',
                  color: '#991B1B',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '13px',
                  marginBottom: '14px',
                  border: '1px solid #FCA5A5',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{errorMessage}</span>
                </div>
                {currentMode === 'login' && errorCode === 'EMAIL_NOT_VERIFIED' && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => switchMode('register', { step: 3 })}
                    style={{ alignSelf: 'flex-start', minHeight: '34px', fontSize: '12px' }}
                  >
                    前往信箱 OTP 驗證完成帳號啟用
                  </button>
                )}
                {currentMode === 'register' &&
                  registerStep === 4 &&
                  (errorCode === 'CODE_EXPIRED' ||
                    errorCode === 'INVALID_CODE' ||
                    errorCode === 'CODE_ALREADY_USED' ||
                    errorCode === 'CODE_MAX_ATTEMPTS_EXCEEDED') && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => goToRegisterStep(3, 'back')}
                      style={{ alignSelf: 'flex-start', minHeight: '34px', fontSize: '12px' }}
                    >
                      返回步驟 3 重新取得驗證碼
                    </button>
                  )}
              </div>
            )}

            {/* Success Alert */}
            {successMessage && !registerCompleted && (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '8px',
                  padding: '10px 14px',
                  backgroundColor: 'var(--status-success-bg, #EAF3EF)',
                  color: '#166534',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '13px',
                  marginBottom: '14px',
                  border: '1px solid #86EFAC',
                }}
              >
                <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>{successMessage}</span>
              </div>
            )}

            {/* Registration Completed Celebration State */}
            {currentMode === 'register' && registerCompleted ? (
              <div
                className="ctk-auth-step-panel"
                data-direction="forward"
                style={{
                  padding: '20px 18px',
                  borderRadius: 'var(--radius-lg)',
                  backgroundColor: 'var(--color-brand-cream, #FAF8F2)',
                  border: '1px solid var(--border-default, #D9E2EA)',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    width: '52px',
                    height: '52px',
                    margin: '0 auto 12px',
                    borderRadius: '50%',
                    backgroundColor: 'var(--color-brand-sage-light, #EBF2EE)',
                    color: 'var(--color-brand-sage, #5A7D6C)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <ShieldCheck size={28} />
                </div>
                <h3 style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>
                  帳號建立與信箱驗證已完成
                </h3>
                <p style={{ margin: '0 0 18px', fontSize: '13px', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                  {successMessage || '歡迎加入 知趣 ZHIQ！您現在已登入並可開始自主學習。'}
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleClose}
                    style={{ width: '100%', minHeight: '44px' }}
                  >
                    {selectedRoleType === 'teacher' ? '前往填寫教師資格申請表單' : '立即進入學習平台'}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {/* ========================================================== */}
                {/* REGISTER MULTI-STEP PANELS (Steps 1 – 4)                   */}
                {/* ========================================================== */}
                {currentMode === 'register' && registerStep === 1 && (
                  <div
                    key="reg-step-1"
                    className="ctk-auth-step-panel"
                    data-direction={stepDirection}
                    style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
                  >
                    {/* Role Type Cards */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <button
                        type="button"
                        onClick={() => setSelectedRoleType('student')}
                        aria-pressed={selectedRoleType === 'student'}
                        style={{
                          padding: '10px',
                          borderRadius: 'var(--radius-md)',
                          border:
                            selectedRoleType === 'student'
                              ? '2px solid var(--color-brand-deep-slate)'
                              : '1px solid var(--border-default)',
                          backgroundColor: selectedRoleType === 'student' ? 'var(--color-brand-ice-slate)' : '#FFFFFF',
                          textAlign: 'center',
                          cursor: 'pointer',
                        }}
                      >
                        <GraduationCap
                          size={19}
                          color={selectedRoleType === 'student' ? 'var(--color-brand-deep-slate)' : 'var(--text-muted)'}
                          style={{ margin: '0 auto 4px auto' }}
                        />
                        <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>我是學習者</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>題庫練習與 AI 引導</div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedRoleType('teacher')}
                        aria-pressed={selectedRoleType === 'teacher'}
                        style={{
                          padding: '10px',
                          borderRadius: 'var(--radius-md)',
                          border:
                            selectedRoleType === 'teacher'
                              ? '2px solid var(--color-brand-deep-slate)'
                              : '1px solid var(--border-default)',
                          backgroundColor: selectedRoleType === 'teacher' ? 'var(--color-brand-ice-slate)' : '#FFFFFF',
                          textAlign: 'center',
                          cursor: 'pointer',
                        }}
                      >
                        <School
                          size={19}
                          color={selectedRoleType === 'teacher' ? 'var(--color-brand-deep-slate)' : 'var(--text-muted)'}
                          style={{ margin: '0 auto 4px auto' }}
                        />
                        <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>我是教育者</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>班級管理與教學分析</div>
                      </button>
                    </div>

                    {selectedRoleType === 'teacher' && (
                      <div
                        style={{
                          padding: '9px 12px',
                          backgroundColor: 'rgba(189, 167, 126, 0.14)',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '12px',
                          color: 'var(--color-brand-gold-text)',
                          lineHeight: 1.5,
                          border: '1px solid rgba(189, 167, 126, 0.35)',
                        }}
                      >
                        ✦ <strong>教育者帳號說明</strong>：註冊並完成信箱 OTP 驗證後，系統將自動引導您送出教師認證申請審核。
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="auth-display-name"
                        style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}
                      >
                        1. 真實姓名（2–4 字） <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      <input
                        id="auth-display-name"
                        type="text"
                        placeholder="請輸入真實姓名（國際姓名可填寫簡稱或向教師協助）"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        required
                        style={{
                          width: '100%',
                          height: '42px',
                          padding: '0 14px',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--border-default)',
                          backgroundColor: '#FFFFFF',
                          color: 'var(--text-primary)',
                          fontSize: '14px',
                        }}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="auth-nickname"
                        style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}
                      >
                        2. 暱稱（不限 2–4 字，與真實姓名分開保存）
                      </label>
                      <input
                        id="auth-nickname"
                        data-testid="auth-nickname-input"
                        type="text"
                        maxLength={50}
                        placeholder="例如：程式小達人"
                        value={nickname}
                        onChange={(e) => setNickname(e.target.value)}
                        style={{
                          width: '100%',
                          height: '42px',
                          padding: '0 14px',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--border-default)',
                          backgroundColor: '#FFFFFF',
                          color: 'var(--text-primary)',
                          fontSize: '14px',
                        }}
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div>
                        <label
                          htmlFor="auth-birthday"
                          style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}
                        >
                          3. 出生年月日
                        </label>
                        <input
                          id="auth-birthday"
                          type="date"
                          max={new Date().toISOString().slice(0, 10)}
                          value={birthday}
                          onChange={(e) => setBirthday(e.target.value)}
                          style={{
                            width: '100%',
                            height: '40px',
                            padding: '0 10px',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border-default)',
                            backgroundColor: '#FFFFFF',
                            fontSize: '13px',
                          }}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="auth-gender"
                          style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}
                        >
                          4. 性別
                        </label>
                        <select
                          id="auth-gender"
                          value={gender}
                          onChange={(e) => setGender(e.target.value as 'MALE' | 'FEMALE' | 'UNDISCLOSED')}
                          style={{
                            width: '100%',
                            height: '40px',
                            padding: '0 10px',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border-default)',
                            backgroundColor: '#FFFFFF',
                            fontSize: '13px',
                          }}
                        >
                          <option value="UNDISCLOSED">不公開</option>
                          <option value="MALE">男生</option>
                          <option value="FEMALE">女生</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="auth-email"
                        style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}
                      >
                        5. 電子郵件帳號（接收 OTP 驗證碼） <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      <div style={{ position: 'relative' }}>
                        <input
                          id="auth-email"
                          type="email"
                          placeholder="name@example.com（將作為接收 OTP 驗證信箱）"
                          value={email}
                          onChange={(e) => handleEmailChange(e.target.value)}
                          required
                          style={{
                            width: '100%',
                            height: '42px',
                            padding: '0 14px 0 38px',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border-default)',
                            backgroundColor: '#FFFFFF',
                            color: 'var(--text-primary)',
                            fontSize: '14px',
                          }}
                        />
                        <Mail
                          size={16}
                          color="var(--text-muted)"
                          style={{ position: 'absolute', left: '12px', top: '13px', pointerEvents: 'none' }}
                        />
                      </div>
                    </div>

                    <div className="ctk-auth-step-actions">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => void handleStepNext()}
                        style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                      >
                        <span>下一步：設定密碼</span>
                        <ArrowRight size={16} />
                      </button>
                    </div>
                  </div>
                )}

                {currentMode === 'register' && registerStep === 2 && (
                  <div
                    key="reg-step-2"
                    className="ctk-auth-step-panel"
                    data-direction={stepDirection}
                    style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
                  >
                    <div
                      style={{
                        padding: '9px 12px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--color-brand-cream, #FAF8F2)',
                        border: '1px solid var(--border-default)',
                        fontSize: '12px',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      註冊信箱：<strong>{email.trim().toLowerCase() || '尚未填寫'}</strong>
                    </div>

                    <div>
                      <label
                        htmlFor="auth-password"
                        style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}
                      >
                        密碼 <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      <div style={{ position: 'relative' }}>
                        <input
                          id="auth-password"
                          type={showPassword ? 'text' : 'password'}
                          placeholder="至少 9 碼，含大寫、小寫英文字母與數字"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          style={{
                            width: '100%',
                            height: '42px',
                            padding: '0 44px 0 38px',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border-default)',
                            backgroundColor: '#FFFFFF',
                            color: 'var(--text-primary)',
                            fontSize: '14px',
                          }}
                        />
                        <Lock
                          size={16}
                          color="var(--text-muted)"
                          style={{ position: 'absolute', left: '12px', top: '13px', pointerEvents: 'none' }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          aria-label={showPassword ? '隱藏密碼' : '顯示密碼'}
                          style={{
                            position: 'absolute',
                            right: '2px',
                            top: 0,
                            bottom: 0,
                            width: '44px',
                            minWidth: '44px',
                            minHeight: '44px',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            color: 'var(--text-muted)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                      <div style={{ marginTop: '10px' }}>
                        {(() => {
                          const passedCount = passwordChecks.filter((r) => r.ok).length;
                          const strengthScale = password.length === 0 ? 0 : passedCount / passwordChecks.length;
                          const strengthColor =
                            passedCount <= 1 ? '#DC2626' : passedCount <= 3 ? '#BDA77E' : '#5A7D6C';
                          return (
                            <>
                              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: 'var(--text-secondary)', marginBottom: '6px' }}>
                                <span>密碼安全強度</span>
                                <span style={{ fontWeight: 700, color: strengthColor }}>
                                  {passedCount} / {passwordChecks.length} 項條件達成
                                </span>
                              </div>
                              <PasswordStrengthMeter password={password} />
                              <div className="ctk-pw-meter-track" aria-hidden="true" style={{ marginTop: '6px', height: '3px' }}>
                                <div
                                  className="ctk-pw-meter-fill"
                                  style={
                                    {
                                      '--pw-scale': String(strengthScale),
                                      backgroundColor: strengthColor,
                                    } as React.CSSProperties
                                  }
                                />
                              </div>
                            </>
                          );
                        })()}
                      </div>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr 1fr',
                          gap: '4px 10px',
                          marginTop: '8px',
                          fontSize: '11.5px',
                        }}
                      >
                        {passwordChecks.map((rule) => (
                          <div
                            key={rule.label}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '5px',
                              color: rule.ok ? '#166534' : 'var(--text-muted)',
                              fontWeight: rule.ok ? 600 : 400,
                            }}
                          >
                            <Check size={12} />
                            <span>{rule.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="auth-register-confirm-password"
                        style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}
                      >
                        確認密碼 <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      <div style={{ position: 'relative' }}>
                        <input
                          id="auth-register-confirm-password"
                          type={showRegisterConfirmPassword ? 'text' : 'password'}
                          placeholder="請再次輸入相同密碼"
                          value={registerConfirmPassword}
                          onChange={(e) => setRegisterConfirmPassword(e.target.value)}
                          required
                          style={{
                            width: '100%',
                            height: '42px',
                            padding: '0 44px 0 38px',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border-default)',
                            backgroundColor: '#FFFFFF',
                            color: 'var(--text-primary)',
                            fontSize: '14px',
                          }}
                        />
                        <Lock
                          size={16}
                          color="var(--text-muted)"
                          style={{ position: 'absolute', left: '12px', top: '13px', pointerEvents: 'none' }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowRegisterConfirmPassword(!showRegisterConfirmPassword)}
                          aria-label={showRegisterConfirmPassword ? '隱藏確認密碼' : '顯示確認密碼'}
                          style={{
                            position: 'absolute',
                            right: '2px',
                            top: 0,
                            bottom: 0,
                            width: '44px',
                            minWidth: '44px',
                            minHeight: '44px',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            color: 'var(--text-muted)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {showRegisterConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>

                    <div className="ctk-auth-step-actions">
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => goToRegisterStep(1, 'back')}
                        style={{ minWidth: '100px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}
                      >
                        <ArrowLeft size={15} />
                        <span>上一步</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => void handleStepNext()}
                        style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                      >
                        <span>下一步：信箱驗證</span>
                        <ArrowRight size={16} />
                      </button>
                    </div>
                  </div>
                )}

                {currentMode === 'register' && registerStep === 3 && (
                  <div
                    key="reg-step-3"
                    className="ctk-auth-step-panel"
                    data-direction={stepDirection}
                    style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
                  >
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--color-brand-cream, #FAF8F2)',
                        border: '1px solid var(--border-default)',
                        fontSize: '12.5px',
                        color: 'var(--text-secondary)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span>
                        驗證信箱：<strong>{email.trim().toLowerCase() || '尚未填寫'}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => goToRegisterStep(1, 'back')}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          color: 'var(--color-brand-deep-slate)',
                          fontWeight: 700,
                          fontSize: '12px',
                          textDecoration: 'underline',
                          cursor: 'pointer',
                        }}
                      >
                        更換信箱
                      </button>
                    </div>

                    <div>
                      <label
                        htmlFor="auth-register-otp"
                        style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}
                      >
                        信箱 6 位數驗證碼 <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <div
                          className={`ctk-otp-group ${
                            otpVisualState === 'error'
                              ? 'is-error'
                              : otpVisualState === 'verified' ||
                                  (otpVerifiedEmail && otpVerifiedEmail === email.trim().toLowerCase() && registerOtp.length === 6)
                                ? 'is-verified'
                                : ''
                          }`}
                          role="group"
                          aria-label="信箱 6 位數驗證碼輸入框"
                        >
                          {Array.from({ length: OTP_DIGIT_COUNT }, (_, idx) => {
                            const digitValue = otpSlots[idx] || '';
                            return (
                              <input
                                key={idx}
                                ref={(el) => {
                                  otpInputRefs.current[idx] = el;
                                }}
                                id={idx === 0 ? 'auth-register-otp' : `auth-register-otp-${idx + 1}`}
                                type="text"
                                inputMode="numeric"
                                autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                                spellCheck={false}
                                pattern="[0-9]*"
                                maxLength={idx === 0 ? OTP_DIGIT_COUNT : 1}
                                required={idx === 0}
                                aria-required={idx === 0 ? 'true' : undefined}
                                aria-label={`驗證碼第 ${idx + 1} 碼`}
                                aria-describedby={idx === 0 ? 'auth-register-otp-help' : undefined}
                                value={digitValue}
                                className={`ctk-otp-box ${digitValue ? 'is-filled' : ''}`}
                                style={{ '--otp-idx': String(idx) } as React.CSSProperties}
                                onChange={(e) => {
                                  setOtpVerifiedEmail(null);
                                  setOtpVisualState('idle');
                                  const { nextSlots, nextOtp, nextFocusIndex } = applyOtpBoxInput(
                                    otpSlots,
                                    idx,
                                    e.target.value
                                  );
                                  setOtpSlots(nextSlots);
                                  setRegisterOtp(nextOtp);
                                  if (e.target.value.replace(/\D/g, '').length > 0 && nextFocusIndex !== idx) {
                                    otpInputRefs.current[nextFocusIndex]?.focus();
                                  }
                                }}
                                onPaste={(e) => {
                                  const pasted = e.clipboardData.getData('text');
                                  if (!pasted) return;
                                  e.preventDefault();
                                  setOtpVerifiedEmail(null);
                                  setOtpVisualState('idle');
                                  const { nextSlots, nextOtp, nextFocusIndex } = applyOtpBoxInput(
                                    otpSlots,
                                    idx,
                                    pasted
                                  );
                                  setOtpSlots(nextSlots);
                                  setRegisterOtp(nextOtp);
                                  otpInputRefs.current[nextFocusIndex]?.focus();
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Backspace' && !digitValue && idx > 0) {
                                    e.preventDefault();
                                    const nextSlots = [...otpSlots];
                                    nextSlots[idx - 1] = '';
                                    setOtpSlots(nextSlots);
                                    setRegisterOtp(nextSlots.join(''));
                                    setOtpVerifiedEmail(null);
                                    setOtpVisualState('idle');
                                    otpInputRefs.current[idx - 1]?.focus();
                                  } else if (e.key === 'ArrowLeft' && idx > 0) {
                                    e.preventDefault();
                                    otpInputRefs.current[idx - 1]?.focus();
                                  } else if (e.key === 'ArrowRight' && idx < OTP_DIGIT_COUNT - 1) {
                                    e.preventDefault();
                                    otpInputRefs.current[idx + 1]?.focus();
                                  }
                                }}
                              />
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          disabled={otpSending || otpCooldown > 0 || otpVerifying || loading}
                          aria-busy={otpSending}
                          onClick={() => {
                            setOtpVisualState('idle');
                            void handleSendRegisterOtp();
                          }}
                          style={{ whiteSpace: 'nowrap', minHeight: '46px', flexShrink: 0 }}
                        >
                          {otpCooldown > 0
                            ? `重新寄送 (${otpCooldown}s)`
                            : otpSending
                              ? '寄送中...'
                              : otpSentEmail
                                ? '重新寄送驗證碼'
                                : '寄送驗證碼'}
                        </button>
                      </div>
                      <p
                        id="auth-register-otp-help"
                        style={{
                          margin: '6px 0 0',
                          fontSize: '12px',
                          lineHeight: 1.5,
                          color:
                            otpSentEmail && otpSentEmail === email.trim().toLowerCase()
                              ? '#166534'
                              : 'var(--text-muted)',
                        }}
                      >
                        {otpSentEmail && otpSentEmail === email.trim().toLowerCase()
                          ? `✓ 驗證碼已派送至 ${otpSentEmail}（15 分鐘內有效），輸入後請點擊「下一步」。`
                          : '點擊「寄送驗證碼」後，系統將透過官方 Email Service 與 Gmail 寄出 6 位數一次性驗證碼。'}
                      </p>
                    </div>

                    <div className="ctk-auth-step-actions">
                      <button
                        type="button"
                        className="btn btn-outline"
                        disabled={otpVerifying}
                        onClick={() => goToRegisterStep(2, 'back')}
                        style={{ minWidth: '100px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}
                      >
                        <ArrowLeft size={15} />
                        <span>上一步</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={otpVerifying || otpSending}
                        aria-busy={otpVerifying}
                        onClick={() => void handleStepNext()}
                        style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                      >
                        {otpVerifying ? <Loader2 size={16} className="animate-spin" /> : null}
                        <span>{otpVerifying ? '正在核對驗證碼...' : '下一步：確認資料'}</span>
                        {!otpVerifying && <ArrowRight size={16} />}
                      </button>
                    </div>
                  </div>
                )}

                {currentMode === 'register' && registerStep === 4 && (
                  <div
                    key="reg-step-4"
                    className="ctk-auth-step-panel"
                    data-direction={stepDirection}
                    style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
                  >
                    <div
                      style={{
                        padding: '14px 16px',
                        borderRadius: 'var(--radius-md)',
                        backgroundColor: 'var(--color-brand-cream, #FAF8F2)',
                        border: '1px solid var(--border-default)',
                        fontSize: '13px',
                        lineHeight: 1.75,
                        color: 'var(--color-brand-charcoal)',
                      }}
                    >
                      <div style={{ fontWeight: 700, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <SuccessCheckmark size={20} label="完成郵件與資料核驗" />
                        <span>註冊資料總覽確認</span>
                      </div>
                      <div>
                        <strong>學習身份：</strong>
                        {selectedRoleType === 'teacher' ? '教育者（註冊後送出審核）' : '學習者'}
                      </div>
                      <div>
                        <strong>姓名／暱稱：</strong>
                        {displayName.trim() || '未填寫'}
                      </div>
                      <div>
                        <strong>電子郵件：</strong>
                        {email.trim().toLowerCase()}{' '}
                        {otpVerifiedEmail === email.trim().toLowerCase() && (
                          <span style={{ color: '#166534', fontWeight: 700 }}>（✓ 驗證碼已核驗）</span>
                        )}
                      </div>
                      <div>
                        <strong>性別／生日：</strong>
                        {gender === 'MALE' ? '男生' : gender === 'FEMALE' ? '女生' : '不公開'}
                        {birthday.trim() ? ` · ${birthday.trim()}` : ''}
                      </div>
                    </div>

                    <div className="ctk-auth-step-actions">
                      <button
                        type="button"
                        className="btn btn-outline"
                        disabled={loading}
                        onClick={() => goToRegisterStep(3, 'back')}
                        style={{ minWidth: '100px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}
                      >
                        <ArrowLeft size={15} />
                        <span>上一步</span>
                      </button>
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={loading}
                        style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
                      >
                        {loading && <Loader2 size={16} className="animate-spin" />}
                        <span>完成註冊 · 確認建立帳號</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* ========================================================== */}
                {/* LOGIN / FORGOT PASSWORD / RESET PASSWORD MODES             */}
                {/* ========================================================== */}
                {currentMode === 'login' && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '2px' }}>
                    <button
                      type="button"
                      onClick={() => setSelectedRoleType('student')}
                      aria-pressed={selectedRoleType === 'student'}
                      style={{
                        padding: '10px',
                        borderRadius: 'var(--radius-md)',
                        border:
                          selectedRoleType === 'student'
                            ? '2px solid var(--color-brand-deep-slate)'
                            : '1px solid var(--border-default)',
                        backgroundColor: selectedRoleType === 'student' ? 'var(--color-brand-ice-slate)' : '#FFFFFF',
                        textAlign: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <GraduationCap
                        size={19}
                        color={selectedRoleType === 'student' ? 'var(--color-brand-deep-slate)' : 'var(--text-muted)'}
                        style={{ margin: '0 auto 4px auto' }}
                      />
                      <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>我是學習者</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>同步題庫與學習進度</div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedRoleType('teacher')}
                      aria-pressed={selectedRoleType === 'teacher'}
                      style={{
                        padding: '10px',
                        borderRadius: 'var(--radius-md)',
                        border:
                          selectedRoleType === 'teacher'
                            ? '2px solid var(--color-brand-deep-slate)'
                            : '1px solid var(--border-default)',
                        backgroundColor: selectedRoleType === 'teacher' ? 'var(--color-brand-ice-slate)' : '#FFFFFF',
                        textAlign: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <School
                        size={19}
                        color={selectedRoleType === 'teacher' ? 'var(--color-brand-deep-slate)' : 'var(--text-muted)'}
                        style={{ margin: '0 auto 4px auto' }}
                      />
                      <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>我是教育者</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>班級管理與組卷批改</div>
                    </button>
                  </div>
                )}

                {(currentMode === 'login' || currentMode === 'forgot-password') && (
                  <div>
                    <label
                      htmlFor="auth-email"
                      style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}
                    >
                      電子郵件 <span style={{ color: '#DC2626' }}>*</span>
                    </label>
                    <div style={{ position: 'relative' }}>
                      <input
                        id="auth-email"
                        type="email"
                        placeholder="name@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        style={{
                          width: '100%',
                          height: '42px',
                          padding: '0 14px 0 38px',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--border-default)',
                          backgroundColor: '#FFFFFF',
                          color: 'var(--text-primary)',
                          fontSize: '14px',
                        }}
                      />
                      <Mail
                        size={16}
                        color="var(--text-muted)"
                        style={{ position: 'absolute', left: '12px', top: '13px', pointerEvents: 'none' }}
                      />
                    </div>
                  </div>
                )}

                {currentMode === 'login' && (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                      <label htmlFor="auth-password" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                        密碼 <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => switchMode('forgot-password')}
                        style={{
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          fontSize: '12px',
                          color: 'var(--color-brand-deep-slate)',
                          cursor: 'pointer',
                          fontWeight: 600,
                          textDecoration: 'underline',
                        }}
                      >
                        忘記密碼？
                      </button>
                    </div>
                    <div style={{ position: 'relative' }}>
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="請輸入登入密碼"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        style={{
                          width: '100%',
                          height: '42px',
                          padding: '0 44px 0 38px',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--border-default)',
                          backgroundColor: '#FFFFFF',
                          color: 'var(--text-primary)',
                          fontSize: '14px',
                        }}
                      />
                      <Lock
                        size={16}
                        color="var(--text-muted)"
                        style={{ position: 'absolute', left: '12px', top: '13px', pointerEvents: 'none' }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? '隱藏密碼' : '顯示密碼'}
                        style={{
                          position: 'absolute',
                          right: '2px',
                          top: 0,
                          bottom: 0,
                          width: '44px',
                          minWidth: '44px',
                          minHeight: '44px',
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: 'var(--text-muted)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>
                )}

                {currentMode === 'reset-password' && (
                  <>
                    <div>
                      <label
                        htmlFor="auth-reset-email"
                        style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}
                      >
                        帳號電子郵件（使用 6 位數驗證碼重設時必填）
                      </label>
                      <input
                        id="auth-reset-email"
                        type="email"
                        placeholder="name@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        style={{
                          width: '100%',
                          height: '42px',
                          padding: '0 14px',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--border-default)',
                          fontSize: '14px',
                        }}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="auth-reset-token"
                        style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}
                      >
                        重設代碼 (Token / OTP) <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      <div style={{ position: 'relative' }}>
                        <input
                          id="auth-reset-token"
                          type="text"
                          placeholder="請輸入信件重設代碼或 6 位數驗證碼"
                          value={resetToken}
                          onChange={(e) => setResetToken(e.target.value)}
                          required
                          style={{
                            width: '100%',
                            height: '42px',
                            padding: '0 14px 0 38px',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border-default)',
                            fontSize: '14px',
                            fontFamily: 'var(--font-mono)',
                          }}
                        />
                        <KeyRound
                          size={16}
                          color="var(--text-muted)"
                          style={{ position: 'absolute', left: '12px', top: '13px', pointerEvents: 'none' }}
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="auth-new-password"
                        style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}
                      >
                        新密碼 <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      <div style={{ position: 'relative' }}>
                        <input
                          id="auth-new-password"
                          type={showNewPassword ? 'text' : 'password'}
                          placeholder="至少 9 碼，含英文大寫、小寫與數字"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          required
                          style={{
                            width: '100%',
                            height: '42px',
                            padding: '0 44px 0 38px',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border-default)',
                            fontSize: '14px',
                          }}
                        />
                        <Lock
                          size={16}
                          color="var(--text-muted)"
                          style={{ position: 'absolute', left: '12px', top: '13px', pointerEvents: 'none' }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          aria-label={showNewPassword ? '隱藏新密碼' : '顯示新密碼'}
                          style={{
                            position: 'absolute',
                            right: '2px',
                            top: 0,
                            bottom: 0,
                            width: '44px',
                            minWidth: '44px',
                            minHeight: '44px',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            color: 'var(--text-muted)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="auth-confirm-password"
                        style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}
                      >
                        再次確認新密碼 <span style={{ color: '#DC2626' }}>*</span>
                      </label>
                      <div style={{ position: 'relative' }}>
                        <input
                          id="auth-confirm-password"
                          type={showConfirmPassword ? 'text' : 'password'}
                          placeholder="請再次輸入相同的新密碼"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          required
                          style={{
                            width: '100%',
                            height: '42px',
                            padding: '0 44px 0 38px',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border-default)',
                            fontSize: '14px',
                          }}
                        />
                        <Lock
                          size={16}
                          color="var(--text-muted)"
                          style={{ position: 'absolute', left: '12px', top: '13px', pointerEvents: 'none' }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          aria-label={showConfirmPassword ? '隱藏確認密碼' : '顯示確認密碼'}
                          style={{
                            position: 'absolute',
                            right: '2px',
                            top: 0,
                            bottom: 0,
                            width: '44px',
                            minWidth: '44px',
                            minHeight: '44px',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            color: 'var(--text-muted)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {currentMode !== 'register' && (
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={loading}
                    style={{
                      width: '100%',
                      minHeight: '44px',
                      marginTop: '6px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                    }}
                  >
                    {loading && <Loader2 size={16} className="animate-spin" />}
                    <span>
                      {currentMode === 'login' && '立即登入'}
                      {currentMode === 'forgot-password' && '發送重設密碼說明'}
                      {currentMode === 'reset-password' && '確認更新密碼'}
                    </span>
                  </button>
                )}
              </form>
            )}

            {/* Authorized Minimal Google OAuth Login Entry (Login & Register Step 1) */}
            {(currentMode === 'login' || (currentMode === 'register' && registerStep === 1)) && !registerCompleted && (
              <div style={{ marginTop: '14px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    marginBottom: '12px',
                    fontSize: '12px',
                    color: 'var(--text-muted)',
                  }}
                >
                  <span style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-subtle)' }} aria-hidden="true" />
                  <span>或</span>
                  <span style={{ flex: 1, height: '1px', backgroundColor: 'var(--border-subtle)' }} aria-hidden="true" />
                </div>
                <button
                  type="button"
                  data-testid="google-oauth-login-btn"
                  data-google-oauth-status={googleOAuthStatus}
                  className="btn btn-outline"
                  disabled={loading || googleRedirecting}
                  aria-busy={googleRedirecting}
                  onClick={() => void handleGoogleLogin()}
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                  }}
                >
                  {googleRedirecting ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                      />
                    </svg>
                  )}
                  <span>{googleRedirecting ? '正在前往 Google 驗證...' : '使用 Google 登入'}</span>
                </button>
              </div>
            )}

            {/* Footer Mode Navigation */}
            {!registerCompleted && (
              <div
                style={{
                  textAlign: 'center',
                  marginTop: '18px',
                  paddingTop: '14px',
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                {currentMode === 'login' && (
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
                    還沒有知趣帳號？{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('register', { step: 1 })}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--color-brand-deep-slate)',
                        fontWeight: 700,
                        cursor: 'pointer',
                        textDecoration: 'underline',
                        padding: 0,
                      }}
                    >
                      立即免費註冊
                    </button>
                  </p>
                )}

                {currentMode === 'register' && (
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
                    已經是知趣學員？{' '}
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--color-brand-deep-slate)',
                        fontWeight: 700,
                        cursor: 'pointer',
                        textDecoration: 'underline',
                        padding: 0,
                      }}
                    >
                      直接登入帳號
                    </button>
                  </p>
                )}

                {currentMode === 'forgot-password' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={() => switchMode('reset-password')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--color-brand-deep-slate)',
                        fontWeight: 600,
                        fontSize: '13px',
                        cursor: 'pointer',
                        textDecoration: 'underline',
                      }}
                    >
                      我已收到重設代碼或驗證碼？前往重設密碼
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--text-muted)',
                        fontSize: '13px',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      <ArrowLeft size={14} />
                      <span>返回登入</span>
                    </button>
                  </div>
                )}

                {currentMode === 'reset-password' && (
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'var(--color-brand-deep-slate)',
                      fontWeight: 600,
                      fontSize: '13px',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <ArrowLeft size={14} />
                    <span>返回登入</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        <div
          style={{
            marginTop: '14px',
            paddingTop: '12px',
            borderTop: '1px solid var(--border-subtle, #E2E8F0)',
            textAlign: 'center',
            fontSize: '12px',
            color: 'var(--text-muted, #64748B)',
            lineHeight: 1.5,
          }}
        >
          登入或註冊即表示您同意平台之{' '}
          <a
            href="#privacy"
            onClick={() => onClose()}
            style={{ color: 'var(--color-brand-deep-slate, #334155)', fontWeight: 600, textDecoration: 'underline' }}
          >
            隱私權政策
          </a>
          、{' '}
          <a
            href="#security"
            onClick={() => onClose()}
            style={{ color: 'var(--color-brand-deep-slate, #334155)', fontWeight: 600, textDecoration: 'underline' }}
          >
            資訊安全中心
          </a>
          與{' '}
          <a
            href="#terms"
            onClick={() => onClose()}
            style={{ color: 'var(--color-brand-deep-slate, #334155)', fontWeight: 600, textDecoration: 'underline' }}
          >
            服務條款
          </a>
          。
        </div>
      </div>
    </div>
  );
};
