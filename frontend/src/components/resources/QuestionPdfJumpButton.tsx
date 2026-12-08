import React, { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, FileText, Loader2, X } from 'lucide-react';
import { pdfIntelligenceApi, ReverseQuestionPdfLinkItem } from '../../services/api';
import { useNavigation } from '../../context/NavigationContext';

const questionLinksCache = new Map<string, ReverseQuestionPdfLinkItem[]>();

interface QuestionPdfJumpButtonProps {
  questionId: string;
  returnHash?: string;
  returnLabel?: string;
  variant?: 'inline' | 'badge';
}

export const QuestionPdfJumpButton: React.FC<QuestionPdfJumpButtonProps> = ({
  questionId,
  returnHash,
  returnLabel = '返回題目解析',
  variant = 'inline',
}) => {
  const { navigate } = useNavigation();
  const [links, setLinks] = useState<ReverseQuestionPdfLinkItem[] | null>(() =>
    questionLinksCache.has(questionId) ? questionLinksCache.get(questionId)! : null
  );
  const [loading, setLoading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    let active = true;
    if (questionLinksCache.has(questionId)) {
      setLinks(questionLinksCache.get(questionId)!);
      return;
    }

    setLoading(true);
    pdfIntelligenceApi
      .getQuestionPdfLinks(questionId)
      .then((res) => {
        if (!active) return;
        const rows = res.success && res.data ? res.data.links : [];
        questionLinksCache.set(questionId, rows);
        setLinks(rows);
      })
      .catch(() => {
        if (active) setLinks([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [questionId]);

  const jumpToPdfLink = (item: ReverseQuestionPdfLinkItem) => {
    const resourceKey = item.resourceKey || item.pdfResourceId;
    const params = new URLSearchParams();
    params.set('page', String(item.pageNumber));
    params.set('questionId', questionId);
    const activeReturn = returnHash || window.location.hash || '#resources/theory';
    params.set('returnTo', activeReturn);
    params.set('returnLabel', returnLabel);
    setPickerOpen(false);
    navigate(`#resources/pdf/${encodeURIComponent(resourceKey)}?${params.toString()}`);
  };

  if (loading && links === null) {
    return (
      <span style={{ fontSize: '12px', color: '#64748B', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
        <Loader2 size={12} className="animate-spin" />
        <span>查詢教材頁碼...</span>
      </span>
    );
  }

  if (!links || links.length === 0) {
    return (
      <span
        data-testid="question-no-pdf-link"
        style={{
          fontSize: '11px',
          color: '#64748B',
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          padding: '3px 8px',
          borderRadius: '6px',
          backgroundColor: '#F1F5F9',
        }}
      >
        <FileText size={12} />
        <span>尚未建立 PDF 原文頁碼對照</span>
      </span>
    );
  }

  const primary = links[0];

  return (
    <>
      <button
        type="button"
        data-testid="question-view-source-pdf-btn"
        className={variant === 'badge' ? 'btn btn-outline btn-sm' : 'btn btn-outline btn-sm'}
        onClick={() => {
          if (links.length === 1) {
            jumpToPdfLink(primary);
          } else {
            setPickerOpen(true);
          }
        }}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          backgroundColor: '#FAF8F2',
          borderColor: '#BDA77E',
          color: '#26343D',
          fontWeight: 700,
        }}
      >
        <BookOpen size={13} color="#9A783F" />
        <span>
          {links.length === 1
            ? `查看原始教材（${primary.fileName} · 第 ${primary.pageNumber} 頁）`
            : `查看原始教材（共 ${links.length} 份 PDF）`}
        </span>
        <ExternalLink size={12} color="#64748B" />
      </button>

      {pickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="選擇要開啟的原始教材 PDF"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            zIndex: 90,
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '480px',
              backgroundColor: '#FFFFFF',
              borderRadius: '14px',
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 style={{ fontSize: '16px', fontWeight: 800, margin: 0 }}>
                選擇對應原始教材 PDF
              </h4>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setPickerOpen(false)}>
                <X size={14} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {links.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jumpToPdfLink(item)}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid #D9D2C4',
                    backgroundColor: '#FAF8F2',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#26343D' }}>
                    {item.pdfTitle}
                  </div>
                  <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                    {item.fileName} · 第 {item.pageNumber} 頁 · 狀態：{item.verificationStatus}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
