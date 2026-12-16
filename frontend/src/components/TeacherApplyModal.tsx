import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  School,
  Building2,
  BookOpen,
  Link as LinkIcon,
  CheckCircle2,
  AlertCircle,
  Clock,
  Loader2,
  RefreshCw,
  LogIn,
  Upload,
  FileText,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { teacherApi, TeacherApplication } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { FileDropUpload, FloatingLabelInput, SignaturePad, StepProgressBar } from './motion';

interface TeacherApplyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_UPLOAD_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getStatusBadgeMeta(status: TeacherApplication['status']) {
  switch (status) {
    case 'APPROVED':
      return { label: '已核准 (APPROVED)', className: 'badge badge-success' };
    case 'NEEDS_REVISION':
      return { label: '需要補件 (NEEDS_REVISION)', className: 'badge badge-gold' };
    case 'RESUBMITTED':
      return { label: '已補件待複審 (RESUBMITTED)', className: 'badge badge-gold' };
    case 'REJECTED':
      return { label: '未通過 (REJECTED)', className: 'badge badge-neutral' };
    default:
      return { label: '審核中 (PENDING)', className: 'badge badge-gold' };
  }
}

export const TeacherApplyModal: React.FC<TeacherApplyModalProps> = ({
  isOpen,
  onClose,
  onOpenAuth,
}) => {
  const { user, openAuth: contextOpenAuth, isDemoMode, refreshUser } = useAuth();

  // Form Fields
  const [schoolName, setSchoolName] = useState('');
  const [subject, setSubject] = useState('');
  const [reason, setReason] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [revisionNote, setRevisionNote] = useState('');

  // Status & Data
  const [existingApp, setExistingApp] = useState<TeacherApplication | null>(null);
  const [fetchingExisting, setFetchingExisting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [viewingDocId, setViewingDocId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showFormAnyway, setShowFormAnyway] = useState(false);

  // Accessibility Refs
  const modalRef = useRef<HTMLDivElement>(null);
  const mouseDownOnBackdropRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const triggerElementRef = useRef<HTMLElement | null>(null);

  const fetchMyApplication = async () => {
    if (!user) return;
    setFetchingExisting(true);
    setErrorMessage(null);
    try {
      const res = await teacherApi.getMyApplication();
      if (res.success && res.data?.application) {
        setExistingApp(res.data.application);
        setSchoolName(res.data.application.schoolName || '');
        setSubject(res.data.application.subject || '');
        setReason(res.data.application.reason || '');
        setProofUrl(res.data.application.proofUrl || '');
        if (
          res.data.application.status === 'APPROVED' &&
          !user.roles.includes('TEACHER') &&
          !user.roles.includes('ADMIN') &&
          !user.roles.includes('PLATFORM_ADMIN')
        ) {
          await refreshUser({ silent: true });
        }
      } else {
        setExistingApp(null);
      }
    } catch {
      // Silently ignore
    } finally {
      setFetchingExisting(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setErrorMessage(null);
      setSuccessMessage(null);
      setShowFormAnyway(false);
      setRevisionNote('');
      triggerElementRef.current = document.activeElement as HTMLElement | null;

      if (user) {
        fetchMyApplication();
      }
    }
  }, [isOpen, user]);

  // Focus Trap & Keyboard Handling
  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      if (!modalRef.current) return;
      const focusables = modalRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length > 0) {
        const firstInput = Array.from(focusables).find(
          (el) => el.tagName === 'INPUT' || el.tagName === 'TEXTAREA'
        );
        (firstInput || focusables[0]).focus();
      }
    }, 60);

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
  }, [isOpen, existingApp, showFormAnyway]);

  const handleClose = () => {
    onClose();
    if (triggerElementRef.current && typeof triggerElementRef.current.focus === 'function') {
      setTimeout(() => {
        triggerElementRef.current?.focus();
      }, 50);
    }
  };

  const handleGoToLogin = () => {
    handleClose();
    if (onOpenAuth) {
      onOpenAuth('login');
    } else {
      contextOpenAuth('login');
    }
  };

  const handleUploadDocument = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !existingApp) return;

    setErrorMessage(null);
    setSuccessMessage(null);

    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMessage('單一證明文件不得超過 5 MB，請壓縮後重新上傳。');
      e.target.value = '';
      return;
    }

    if (file.type && !ALLOWED_UPLOAD_MIMES.has(file.type.toLowerCase())) {
      setErrorMessage('僅支援 PDF、JPEG、PNG 或 WebP 格式的證明文件。');
      e.target.value = '';
      return;
    }

    const activeDocCount = (existingApp.documents || []).filter((d) => d.status === 'ACTIVE').length;
    if (activeDocCount >= 3) {
      setErrorMessage('每筆申請最多僅可上傳 3 份證明文件。');
      e.target.value = '';
      return;
    }

    setUploadingDoc(true);
    try {
      const res = await teacherApi.uploadDocument(existingApp.id, file);
      if (res.success) {
        setSuccessMessage(`證明文件「${file.name}」已通過格式安全驗證並上傳至私有儲存空間。`);
        await fetchMyApplication();
      } else {
        setErrorMessage(res.error?.message || '證明文件上傳失敗');
      }
    } catch {
      setErrorMessage('上傳證明文件時發生網路異常，請稍後再試');
    } finally {
      setUploadingDoc(false);
      e.target.value = '';
    }
  };

  const handleViewDocument = async (applicationId: string, docId: string) => {
    setErrorMessage(null);
    setViewingDocId(docId);
    try {
      const res = await teacherApi.getDocumentViewUrl(applicationId, docId);
      if (res.success && res.data?.signedUrl) {
        window.open(res.data.signedUrl, '_blank', 'noopener,noreferrer');
      } else {
        setErrorMessage(res.error?.message || '無法取得限時檢視連結');
      }
    } catch {
      setErrorMessage('無法連線至伺服器取得證明文件檢視連結');
    } finally {
      setViewingDocId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const trimmedSchool = schoolName.trim();
    const trimmedSubject = subject.trim();
    const trimmedReason = reason.trim();
    const trimmedProof = proofUrl.trim();
    const trimmedRevisionNote = revisionNote.trim();

    if (trimmedSchool.length < 2 || trimmedSchool.length > 100) {
      setErrorMessage('學校或教育機構名稱長度需介於 2 至 100 個字元');
      return;
    }

    if (trimmedSubject.length < 2 || trimmedSubject.length > 100) {
      setErrorMessage('任教科目領域長度需介於 2 至 100 個字元');
      return;
    }

    if (trimmedReason.length < 10 || trimmedReason.length > 1000) {
      setErrorMessage('申請原因與教學規劃至少需填寫 10 個字元（最多 1000 字元）');
      return;
    }

    if (trimmedProof) {
      try {
        const parsed = new URL(trimmedProof);
        if (parsed.protocol !== 'https:') {
          setErrorMessage('經歷證明連結僅支援安全的 https:// 網址格式');
          return;
        }
      } catch {
        setErrorMessage('經歷證明若有填寫，必須為有效的 https:// 網址格式');
        return;
      }
    }

    setSubmitting(true);

    try {
      const isRevisionMode = existingApp?.status === 'NEEDS_REVISION';
      const res = isRevisionMode
        ? await teacherApi.resubmitApplication(existingApp.id, {
            schoolName: trimmedSchool,
            subject: trimmedSubject,
            reason: trimmedReason,
            proofUrl: trimmedProof || undefined,
            revisionNote: trimmedRevisionNote || undefined,
          })
        : await teacherApi.submitApplication({
            schoolName: trimmedSchool,
            subject: trimmedSubject,
            reason: trimmedReason,
            proofUrl: trimmedProof || undefined,
          });

      if (res.success) {
        setSuccessMessage(
          isRevisionMode
            ? '補件資料已成功重新送審！管理員將儘速完成複審。'
            : '教育者資格申請已成功送出！您可在下方補上傳證明文件，管理員將儘快為您審核。'
        );
        setShowFormAnyway(false);
        setRevisionNote('');
        fetchMyApplication();
      } else {
        setErrorMessage(res.error?.message || '申請送出失敗，請確認資料後再試');
      }
    } catch {
      setErrorMessage('連線至伺服器失敗，請確認網路或後端狀態');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const isTeacherOrAdmin =
    user &&
    (user.roles.includes('TEACHER') ||
      user.roles.includes('ADMIN') ||
      user.roles.includes('PLATFORM_ADMIN'));

  const isRevisionResubmitMode = existingApp?.status === 'NEEDS_REVISION' && showFormAnyway;
  const canUploadDocsForExisting =
    existingApp &&
    (existingApp.status === 'PENDING' || existingApp.status === 'NEEDS_REVISION');
  const activeDocs = (existingApp?.documents || []).filter((d) => d.status === 'ACTIVE');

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
        padding: '16px',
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
        aria-labelledby="teacher-apply-modal-title"
        className="card ctk-glass-panel ctk-modal-panel-enter"
        style={{
          width: '100%',
          maxWidth: '580px',
          padding: '28px',
          borderRadius: 'var(--radius-glass-xl, 32px)',
          position: 'relative',
          maxHeight: '90vh',
          overflowY: 'auto',
          backgroundColor: 'rgba(255, 255, 255, 0.92)',
        }}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={handleClose}
          aria-label="關閉教育者申請對話框"
          style={{
            position: 'absolute',
            top: '20px',
            right: '20px',
            width: '44px',
            height: '44px',
            minWidth: '44px',
            minHeight: '44px',
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-muted)',
            backgroundColor: 'var(--surface-sunken)',
            cursor: 'pointer',
            border: 'none',
            transition: 'background-color var(--duration-fast) var(--ease-out)',
          }}
        >
          <X size={18} />
        </button>

        {/* Modal Header */}
        <div style={{ textAlign: 'center', marginBottom: '22px' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
            <School size={16} color="var(--color-brand-deep-slate)" />
            <span className="badge badge-gold">認證教育者申請</span>
          </div>

          <h2
            id="teacher-apply-modal-title"
            className="text-h3"
            style={{ fontSize: '22px', marginBottom: '6px', color: 'var(--color-brand-charcoal)' }}
          >
            {isRevisionResubmitMode ? '補件並重新送審教師資格' : '加入「碼上學」教學先導計畫'}
          </h2>

          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5, maxWidth: '440px', margin: '0 auto' }}>
            認證教師可享有全班歷程儀表板、出題組卷中心、即時學習卡點熱區圖與 AI 助教自訂派送權限。
          </p>
        </div>

        {/* Demo Mode Notice */}
        {isDemoMode && (
          <div
            style={{
              backgroundColor: 'rgba(189, 167, 126, 0.12)',
              border: '1px solid var(--border-gold)',
              borderRadius: 'var(--radius-md)',
              padding: '12px 14px',
              marginBottom: '18px',
              textAlign: 'left',
              fontSize: '12px',
              color: 'var(--text-secondary)',
              lineHeight: 1.5,
            }}
          >
            <strong style={{ color: 'var(--color-brand-deep-slate)' }}>【公開展示模式】</strong>
            本系統目前為 GitHub Pages 靜態展示模式。在此填寫並送出申請將於當前瀏覽器工作階段中進行模擬記錄，不會發送外部網路請求或寫入遠端資料庫。
          </div>
        )}

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 14px',
              backgroundColor: '#FDF2F2',
              color: '#991B1B',
              borderRadius: 'var(--radius-sm)',
              fontSize: '13px',
              marginBottom: '16px',
              border: '1px solid #FCA5A5',
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Success Alert */}
        {successMessage && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 14px',
              backgroundColor: '#F0FDF4',
              color: '#166534',
              borderRadius: 'var(--radius-sm)',
              fontSize: '13px',
              marginBottom: '16px',
              border: '1px solid #86EFAC',
            }}
          >
            <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
            <span>{successMessage}</span>
          </div>
        )}

        {/* CASE 1: Not Logged In */}
        {!user && (
          <div
            style={{
              padding: '24px',
              backgroundColor: 'var(--surface-sunken)',
              borderRadius: 'var(--radius-md)',
              textAlign: 'center',
              border: '1px solid var(--border-default)',
            }}
          >
            <LogIn size={32} color="var(--color-brand-deep-slate)" style={{ margin: '0 auto 12px auto' }} />
            <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '8px', color: 'var(--text-primary)' }}>
              請先登入或註冊會員
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '18px', lineHeight: 1.6 }}>
              為確保教育資料安全性與教學數據歸屬，教師資格審核需綁定已開通的學員帳號。請先登入後再進行申請。
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleGoToLogin}
              style={{ padding: '0 24px', height: '42px', fontSize: '14px', fontWeight: 600 }}
            >
              前往登入 / 註冊帳號
            </button>
          </div>
        )}

        {/* CASE 2: Already Teacher / Admin */}
        {user && isTeacherOrAdmin && (
          <div
            style={{
              padding: '24px',
              backgroundColor: '#F0FDF4',
              borderRadius: 'var(--radius-md)',
              border: '1px solid #86EFAC',
              textAlign: 'center',
            }}
          >
            <CheckCircle2 size={36} color="#166534" style={{ margin: '0 auto 12px auto' }} />
            <h3 style={{ fontSize: '17px', fontWeight: 700, color: '#166534', marginBottom: '8px' }}>
              您已具備認證教育者權限
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.6, marginBottom: '16px' }}>
              您的帳號已包含{' '}
              <strong style={{ color: 'var(--color-brand-deep-slate)' }}>
                {user.roles.includes('PLATFORM_ADMIN')
                  ? '平台總管理員 (PLATFORM_ADMIN)'
                  : user.roles.includes('ADMIN')
                    ? '系統管理員 (ADMIN)'
                    : '認證教師 (TEACHER)'}
              </strong>{' '}
              權限，無需重複申請。教學中心所有班級數據與組卷功能已全部為您就緒！
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  handleClose();
                  window.location.hash = '#teacher';
                }}
                style={{ height: '40px', padding: '0 20px', fontSize: '13px' }}
              >
                前往教師教學管理中心
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleClose}
                style={{ height: '40px', padding: '0 20px', fontSize: '13px' }}
              >
                我知道了
              </button>
            </div>
          </div>
        )}

        {/* CASE 3: Existing Application Status & Private Proof Documents */}
        {user && !isTeacherOrAdmin && existingApp && !showFormAnyway && (
          <div
            style={{
              padding: '20px',
              backgroundColor: 'var(--surface-sunken)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-default)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', gap: '8px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={18} color="var(--color-brand-gold)" />
                <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  申請審核狀態
                </span>
              </div>
              <span className={getStatusBadgeMeta(existingApp.status).className}>
                {getStatusBadgeMeta(existingApp.status).label}
              </span>
            </div>

            {existingApp.status === 'NEEDS_REVISION' && (
              <div
                style={{
                  marginBottom: '14px',
                  padding: '12px 14px',
                  backgroundColor: '#FFFBEB',
                  border: '1px solid #F59E0B',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '13px',
                  color: '#92400E',
                  lineHeight: 1.6,
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: '4px' }}>管理員要求補充證明或說明</div>
                <div>{existingApp.reviewNote || '請依管理員指示補充相關證明文件並重新送審。'}</div>
                {existingApp.revisionDueAt && (
                  <div style={{ fontSize: '12px', marginTop: '4px' }}>
                    建議補件期限：{new Date(existingApp.revisionDueAt).toLocaleDateString('zh-TW')}
                  </div>
                )}
              </div>
            )}

            <div style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.8, marginBottom: '16px' }}>
              <div><strong>任教單位：</strong>{existingApp.schoolName}</div>
              <div><strong>主要科目：</strong>{existingApp.subject}</div>
              <div><strong>申請時間：</strong>{new Date(existingApp.createdAt).toLocaleString('zh-TW')}</div>
              {typeof existingApp.revisionCount === 'number' && existingApp.revisionCount > 0 && (
                <div><strong>補件次數：</strong>第 {existingApp.revisionCount} 次補件</div>
              )}
              {existingApp.reviewNote && existingApp.status !== 'NEEDS_REVISION' && (
                <div style={{ marginTop: '6px', padding: '8px 12px', backgroundColor: '#FFFFFF', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                  <strong>審核意見：</strong>{existingApp.reviewNote}
                </div>
              )}
            </div>

            {/* Private Proof Documents Panel */}
            <div
              style={{
                padding: '14px',
                backgroundColor: '#FFFFFF',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-subtle)',
                marginBottom: '16px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>
                  <ShieldCheck size={15} color="var(--color-brand-deep-slate)" />
                  <span>加密私有證明文件 ({activeDocs.length} / 3)</span>
                </div>
                {canUploadDocsForExisting && !isDemoMode && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                      onChange={handleUploadDocument}
                      style={{ display: 'none' }}
                    />
                    <button
                      type="button"
                      className="btn btn-outline btn-xs"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingDoc || activeDocs.length >= 3}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px' }}
                    >
                      {uploadingDoc ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                      <span>{uploadingDoc ? '驗證上傳中...' : '上傳證明文件'}</span>
                    </button>
                  </>
                )}
              </div>

              <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: '0 0 10px 0', lineHeight: 1.5 }}>
                僅接受 PDF、JPEG、PNG、WebP（單檔上限 5 MB，最多 3 份）。所有檔案皆儲存於私有加密空間並於結案 30 日後自動清理。
              </p>

              {(existingApp.documents || []).length === 0 ? (
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', padding: '8px 0' }}>
                  尚未上傳證明文件。可上傳教師證、在職證明或聘書掃描檔以加快審核。
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {(existingApp.documents || []).map((doc) => (
                    <div
                      key={doc.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        padding: '8px 10px',
                        backgroundColor: 'var(--surface-sunken)',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: '12px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                        <FileText size={14} color="var(--color-brand-deep-slate)" style={{ flexShrink: 0 }} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {doc.originalFileName}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            {formatFileSize(doc.fileSizeBytes)} · {doc.status === 'PURGED' ? '已依保留政策清理' : '私有安全存檔'}
                          </div>
                        </div>
                      </div>
                      {doc.status === 'ACTIVE' && (
                        <button
                          type="button"
                          className="btn btn-outline btn-xs"
                          disabled={viewingDocId === doc.id}
                          onClick={() => handleViewDocument(existingApp.id, doc.id)}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px' }}
                        >
                          {viewingDocId === doc.id ? <Loader2 size={12} className="animate-spin" /> : <ExternalLink size={12} />}
                          <span>限時檢視</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {(existingApp.status === 'PENDING' || existingApp.status === 'RESUBMITTED') && (
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '16px', lineHeight: 1.5 }}>
                ✦ 管理員通常於 1 至 2 個工作天內完成資格查核。審核完成後，您登入時將自動解鎖教師中心功能。
              </p>
            )}

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={fetchMyApplication}
                disabled={fetchingExisting}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <RefreshCw size={13} className={fetchingExisting ? 'animate-spin' : ''} />
                <span>重新整理狀態</span>
              </button>

              {existingApp.status === 'NEEDS_REVISION' && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setShowFormAnyway(true)}
                >
                  前往補件並重新送審
                </button>
              )}

              {existingApp.status === 'REJECTED' && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setShowFormAnyway(true)}
                >
                  重新編輯並送出新申請
                </button>
              )}
            </div>
          </div>
        )}

        {/* CASE 4: Fresh Application Form or Revision Resubmit Form */}
        {user && !isTeacherOrAdmin && (!existingApp || showFormAnyway) && (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <StepProgressBar
              steps={[
                { key: 'bg', label: '01 基本教學背景' },
                { key: 'plan', label: '02 教學計畫與佐證' },
                { key: 'review', label: '03 確認送審資格' },
              ]}
              currentStepIndex={
                schoolName.trim().length > 0 && subject.trim().length > 0
                  ? reason.trim().length >= 10
                    ? 2
                    : 1
                  : 0
              }
              onSelectStep={(idx) => {
                const targetId =
                  idx === 0 ? 'teacher-school-name' : idx === 1 ? 'teacher-reason' : 'teacher-proof-url';
                document.getElementById(targetId)?.focus();
              }}
            />
            {isRevisionResubmitMode && existingApp?.reviewNote && (
              <div
                style={{
                  padding: '12px 14px',
                  backgroundColor: '#FFFBEB',
                  border: '1px solid #F59E0B',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '12px',
                  color: '#92400E',
                  lineHeight: 1.5,
                }}
              >
                <strong>管理員補件要求：</strong> {existingApp.reviewNote}
              </div>
            )}

            {/* School / Institution Field */}
            <div>
              <label
                htmlFor="teacher-school-name"
                style={{
                  display: 'block',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  marginBottom: '4px',
                }}
              >
                任教學校或教育機構名稱 <span style={{ color: '#DC2626' }}>*</span>
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  id="teacher-school-name"
                  type="text"
                  placeholder="例如：國立臺灣大學資訊工程學系 / 碼上學線上學堂"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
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
                    outline: 'none',
                  }}
                />
                <Building2
                  size={16}
                  color="var(--text-muted)"
                  style={{ position: 'absolute', left: '12px', top: '13px', pointerEvents: 'none' }}
                />
              </div>
            </div>

            {/* Subject Field */}
            <div>
              <label
                htmlFor="teacher-subject"
                style={{
                  display: 'block',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  marginBottom: '4px',
                }}
              >
                主要任教學科或研究領域 <span style={{ color: '#DC2626' }}>*</span>
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  id="teacher-subject"
                  type="text"
                  placeholder="例如：資料結構與演算法、APCS 程式設計、Python 專案開發"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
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
                    outline: 'none',
                  }}
                />
                <BookOpen
                  size={16}
                  color="var(--text-muted)"
                  style={{ position: 'absolute', left: '12px', top: '13px', pointerEvents: 'none' }}
                />
              </div>
            </div>

            {/* Reason & Teaching Goals Field */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <label
                  htmlFor="teacher-reason"
                  style={{
                    fontSize: '12px',
                    fontWeight: 600,
                    color: 'var(--text-secondary)',
                  }}
                >
                  申請原因與教學運用規劃 (至少 10 字) <span style={{ color: '#DC2626' }}>*</span>
                </label>
                <span style={{ fontSize: '11px', color: reason.trim().length >= 10 ? 'var(--status-success)' : 'var(--text-muted)' }}>
                  {reason.trim().length} / 1000 字
                </span>
              </div>
              <textarea
                id="teacher-reason"
                rows={4}
                placeholder="請簡述您預計如何運用「碼上學」進行班級教學、學生作業派送或診斷學習卡點..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-default)',
                  backgroundColor: '#FFFFFF',
                  color: 'var(--text-primary)',
                  fontSize: '14px',
                  outline: 'none',
                  lineHeight: 1.6,
                  resize: 'vertical',
                  fontFamily: 'inherit',
                }}
              />
            </div>

            {/* Teaching Proof Link Field (Optional HTTPS only) */}
            <div>
              <label
                htmlFor="teacher-proof-url"
                style={{
                  display: 'block',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: 'var(--text-secondary)',
                  marginBottom: '4px',
                }}
              >
                任教經歷公開證明連結 (選填，僅限 https://)
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  id="teacher-proof-url"
                  type="url"
                  placeholder="例如：學校教師專頁、LinkedIn 或個人教學網站 (https://...)"
                  value={proofUrl}
                  onChange={(e) => setProofUrl(e.target.value)}
                  style={{
                    width: '100%',
                    height: '42px',
                    padding: '0 14px 0 38px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-default)',
                    backgroundColor: '#FFFFFF',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                    outline: 'none',
                  }}
                />
                <LinkIcon
                  size={16}
                  color="var(--text-muted)"
                  style={{ position: 'absolute', left: '12px', top: '13px', pointerEvents: 'none' }}
                />
              </div>
              <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                ✦ 送出申請後，您可直接上傳 PDF／圖片證明文件至加密私有儲存空間。
              </p>
            </div>

            {/* Revision Note when resubmitting */}
            {isRevisionResubmitMode && (
              <div>
                <label
                  htmlFor="teacher-revision-note"
                  style={{
                    display: 'block',
                    fontSize: '12px',
                    fontWeight: 600,
                    color: 'var(--text-secondary)',
                    marginBottom: '4px',
                  }}
                >
                  本次補件說明 (選填)
                </label>
                <textarea
                  id="teacher-revision-note"
                  rows={2}
                  placeholder="說明您補充了哪些證明資料或修正內容..."
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  maxLength={500}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-default)',
                    backgroundColor: '#FFFFFF',
                    color: 'var(--text-primary)',
                    fontSize: '13px',
                    outline: 'none',
                    fontFamily: 'inherit',
                  }}
                />
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '6px' }}>
              <FloatingLabelInput
                id="teacher-apply-quick-ref"
                label="補充聯絡備註（選填）"
                defaultValue=""
              />
              <FileDropUpload
                accept=".pdf"
                maxSizeMb={10}
                onValidFile={() => {}}
              />
              <SignaturePad label="教師申請真實性切結簽署" />
            </div>

            <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
              {showFormAnyway && existingApp && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowFormAnyway(false)}
                  disabled={submitting}
                  style={{ height: '44px', padding: '0 18px' }}
                >
                  返回申請狀態
                </button>
              )}
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
                style={{
                  flex: 1,
                  height: '44px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  cursor: submitting ? 'not-allowed' : 'pointer',
                  opacity: submitting ? 0.75 : 1,
                }}
              >
                {submitting && <Loader2 size={16} className="animate-spin" />}
                <span>{isRevisionResubmitMode ? '送出補件重新審核' : '送出教育者資格申請'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
