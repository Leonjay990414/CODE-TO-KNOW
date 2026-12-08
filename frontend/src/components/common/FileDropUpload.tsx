import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, FileText, Trash2, UploadCloud } from 'lucide-react';
import {
  TeacherAttachmentItem,
  teacherExamApi,
  uploadTeacherAttachmentWithProgress,
} from '../../services/api';
import { useToast } from './ToastProvider';

interface FileDropUploadProps {
  paperId?: string | null;
  maxBytes?: number;
  title?: string;
}

const MAX_BYTES_DEFAULT = 5 * 1024 * 1024;
const ALLOWED_ACCEPT = '.pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.json';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const FileDropUpload: React.FC<FileDropUploadProps> = ({
  paperId,
  maxBytes = MAX_BYTES_DEFAULT,
  title = '教師私人教學與試卷附件拖放上傳',
}) => {
  const { showToast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [justDropped, setJustDropped] = useState(false);
  const [uploadingName, setUploadingName] = useState<string | null>(null);
  const [progressPct, setProgressPct] = useState<number | null>(null);
  const [uploadJustCompleted, setUploadJustCompleted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<TeacherAttachmentItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  const loadAttachments = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await teacherExamApi.listAttachments(paperId || undefined);
      if (res.success && Array.isArray(res.data)) {
        setAttachments(res.data);
      }
    } catch {
      // ignore transient list failure
    } finally {
      setLoadingList(false);
    }
  }, [paperId]);

  useEffect(() => {
    void loadAttachments();
  }, [loadAttachments]);

  const validateAndUpload = async (file: File) => {
    setErrorMsg(null);
    setUploadJustCompleted(false);

    const ext = file.name.includes('.') ? `.${file.name.split('.').pop()!.toLowerCase()}` : '';
    const allowedSet = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.txt', '.csv', '.json']);
    if (!allowedSet.has(ext)) {
      const msg = `不支援的檔案格式「${ext || '未知'}」。僅支援 PDF、PNG、JPG、WEBP、TXT、CSV、JSON。`;
      setErrorMsg(msg);
      showToast({ type: 'error', title: '檔案格式驗證失敗', message: msg, persistent: true });
      return;
    }

    if (file.size <= 0 || file.size > maxBytes) {
      const msg = `檔案大小無效或超過 ${formatBytes(maxBytes)} 上限。`;
      setErrorMsg(msg);
      showToast({ type: 'error', title: '檔案大小超過限制', message: msg, persistent: true });
      return;
    }

    setUploadingName(file.name);
    setProgressPct(0);

    const res = await uploadTeacherAttachmentWithProgress(
      file,
      paperId || undefined,
      (pct) => {
        setProgressPct(pct);
      }
    );

    if (res.success && res.data) {
      setProgressPct(100);
      setUploadJustCompleted(true);
      showToast({
        type: 'success',
        title: '教學附件上傳成功',
        message: `「${res.data.fileName}」(${formatBytes(res.data.fileSizeBytes)}) 已加密保存。`,
      });
      await loadAttachments();
      window.setTimeout(() => {
        setUploadingName(null);
        setProgressPct(null);
        setUploadJustCompleted(false);
      }, 1500);
    } else {
      const msg = res.error?.message || '上傳失敗，請確認檔案格式與權限。';
      setErrorMsg(msg);
      setUploadingName(null);
      setProgressPct(null);
      showToast({ type: 'error', title: '附件上傳失敗', message: msg, persistent: true });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }} data-testid="file-drop-upload-panel">
      <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--color-brand-charcoal)' }}>{title}</div>

      <div
        role="button"
        tabIndex={0}
        aria-label="拖曳檔案至此或點擊選取檔案上傳"
        data-testid="file-drop-zone"
        className={`ctk-dropzone ${dragging ? 'is-dragging' : ''} ${justDropped ? 'is-dropped' : ''}`}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setDragging(false);
          setJustDropped(true);
          window.setTimeout(() => setJustDropped(false), 380);
          const file = e.dataTransfer.files?.[0];
          if (file) {
            void validateAndUpload(file);
          }
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ALLOWED_ACCEPT}
          style={{ display: 'none' }}
          data-testid="file-drop-input"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              void validateAndUpload(file);
            }
            e.target.value = '';
          }}
        />
        <div className="ctk-dropzone-icon">
          {uploadJustCompleted ? (
            <CheckCircle2 size={28} color="#166534" />
          ) : (
            <UploadCloud size={28} color={dragging ? '#26343D' : '#526B7B'} />
          )}
        </div>
        <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#26343D' }}>
          {dragging ? '放開滑鼠即可安全上傳檔案' : '拖放檔案到此處，或點擊選取教師參考素材'}
        </div>
        <div style={{ fontSize: '12px', color: '#64748B' }}>
          支援 PDF / PNG / JPG / WEBP / TXT / CSV / JSON · 單檔上限 {formatBytes(maxBytes)} · 私人加密存放（拒絕可執行腳本）
        </div>

        {uploadingName && (
          <div style={{ width: '100%', maxWidth: '340px', marginTop: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11.5px', color: '#26343D', marginBottom: '4px' }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{uploadingName}</span>
              <strong>{progressPct !== null ? `${progressPct}%` : '傳送中'}</strong>
            </div>
            <div style={{ height: '6px', borderRadius: '999px', backgroundColor: '#E2E8F0', overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: `${progressPct ?? 0}%`,
                  backgroundColor: uploadJustCompleted ? '#166534' : '#526B7B',
                  transition: 'width 0.15s ease',
                }}
              />
            </div>
          </div>
        )}
      </div>

      {errorMsg && (
        <div role="alert" style={{ padding: '10px 12px', borderRadius: '8px', backgroundColor: '#FEF2F2', border: '1px solid #FCA5A5', color: '#991B1B', fontSize: '12px' }}>
          {errorMsg}
        </div>
      )}

      {attachments.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }} data-testid="file-drop-list">
          <div style={{ fontSize: '12px', fontWeight: 700, color: '#475569' }}>
            已保存之私人教學附件 ({loadingList ? '載入中...' : attachments.length})
          </div>
          {attachments.map((att) => (
            <div key={att.id} className="ctk-drop-file-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                <FileText size={15} color="#526B7B" style={{ flexShrink: 0 }} />
                <span style={{ fontSize: '12.5px', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {att.fileName}
                </span>
                <span style={{ fontSize: '11px', color: '#64748B', flexShrink: 0 }}>
                  ({formatBytes(att.fileSizeBytes)})
                </span>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn btn-outline btn-xs"
                  onClick={() => void teacherExamApi.downloadAttachment(att.id, att.fileName)}
                >
                  <Download size={12} /> <span>下載</span>
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  style={{ color: '#991B1B' }}
                  onClick={async () => {
                    const res = await teacherExamApi.deleteAttachment(att.id);
                    if (res.success) {
                      showToast({ type: 'info', title: '已刪除附件', message: att.fileName });
                      void loadAttachments();
                    }
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
