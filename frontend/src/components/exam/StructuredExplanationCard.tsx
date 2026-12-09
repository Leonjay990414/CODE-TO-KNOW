import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  FileText,
  Lightbulb,
  Target,
  Wrench,
} from 'lucide-react';
import type { NinePartExplanation } from '../../utils/structuredExplanation';

interface StructuredExplanationCardProps {
  data: NinePartExplanation;
  defaultExpanded?: boolean;
  prefersReducedMotion?: boolean;
  testId?: string;
}

export const StructuredExplanationCard: React.FC<StructuredExplanationCardProps> = ({
  data,
  defaultExpanded = true,
  prefersReducedMotion = false,
  testId,
}) => {
  const [expanded, setExpanded] = useState<boolean>(defaultExpanded);

  const statusTone =
    data.officialSource.verificationStatus === 'VERIFIED'
      ? { bg: '#ECFDF5', border: '#A7F3D0', color: '#166534' }
      : data.officialSource.verificationStatus === 'NEEDS_REVIEW'
        ? { bg: '#FEF3C7', border: '#F59E0B', color: '#92400E' }
        : { bg: '#F1F5F9', border: '#CBD5E1', color: '#475569' };

  return (
    <section
      data-testid={testId}
      style={{
        marginTop: '12px',
        borderRadius: '10px',
        border: '1px solid #D9E2EA',
        backgroundColor: '#FAF8F3',
        overflow: 'hidden',
      }}
    >
      {/* Header Toggle */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
          padding: '10px 14px',
          backgroundColor: '#F2EFE7',
          borderBottom: expanded ? '1px solid #E5DFD2' : 'none',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <BookOpen size={15} color="#526B7B" />
          <span style={{ fontSize: '13px', fontWeight: 700, color: '#26343D' }}>
            完整九段式結構解析
          </span>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: '999px',
              backgroundColor: statusTone.bg,
              color: statusTone.color,
              border: `1px solid ${statusTone.border}`,
              whiteSpace: 'nowrap',
            }}
          >
            {data.officialSource.verificationLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '4px 10px',
            borderRadius: '6px',
            border: '1px solid #CBD5E1',
            backgroundColor: '#FFFFFF',
            color: '#26343D',
            fontSize: '12px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <span>{expanded ? '收合解析' : '展開解析'}</span>
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {/* Expandable 9-part Body */}
      {expanded && (
        <div
          style={{
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
            animation: prefersReducedMotion ? 'none' : 'ctkFadeReveal 0.24s ease-out both',
          }}
        >
          {/* 1. 正確答案 & 2. 題目分類 */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '12px',
            }}
          >
            {/* 1. 正確答案 */}
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '8px',
                backgroundColor: '#F0FDF4',
                border: '1px solid #BBF7D0',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                <CheckCircle2 size={15} color="#15803D" />
                <h4 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#166534' }}>
                  1. 正確答案
                </h4>
              </div>
              <div style={{ fontSize: '13px', color: '#14532D', lineHeight: 1.6 }}>
                <strong>{data.correctAnswerLabel}</strong>：{data.correctAnswerText}
              </div>
            </div>

            {/* 2. 題目分類 */}
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '8px',
                backgroundColor: '#FFFFFF',
                border: '1px solid #D9E2EA',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                <Compass size={15} color="#526B7B" />
                <h4 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#26343D' }}>
                  2. 題目分類（資料庫實際欄位）
                </h4>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '3px 10px', fontSize: '12px', color: '#475569', lineHeight: 1.55 }}>
                <span style={{ color: '#64748B' }}>科目：</span>
                <span>{data.classification.subject}</span>
                <span style={{ color: '#64748B' }}>工作項目：</span>
                <span>{data.classification.workItem}</span>
                <span style={{ color: '#64748B' }}>知識分類：</span>
                <span>{data.classification.knowledgeCategory}</span>
                <span style={{ color: '#64748B' }}>章節／子分類：</span>
                <span>
                  {data.classification.chapter} ／ {data.classification.subCategory}
                </span>
              </div>
            </div>
          </div>

          {/* 3. 核心觀念 & 4. 考點說明 */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '12px',
            }}
          >
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '8px',
                backgroundColor: '#FFFFFF',
                border: '1px solid #E2DDD2',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                <Lightbulb size={15} color="#7C663D" />
                <h4 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#26343D' }}>
                  3. 核心觀念
                </h4>
              </div>
              <p style={{ margin: 0, fontSize: '13px', color: '#334155', lineHeight: 1.7, whiteSpace: 'pre-line' }}>
                {data.coreConcept}
              </p>
            </div>

            <div
              style={{
                padding: '12px 14px',
                borderRadius: '8px',
                backgroundColor: '#FFFFFF',
                border: '1px solid #E2DDD2',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                <Target size={15} color="#526B7B" />
                <h4 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#26343D' }}>
                  4. 考點說明
                </h4>
              </div>
              <p style={{ margin: 0, fontSize: '13px', color: '#334155', lineHeight: 1.7 }}>
                {data.examPoint}
              </p>
            </div>
          </div>

          {/* 5. 正解原理 */}
          <div
            style={{
              padding: '12px 14px',
              borderRadius: '8px',
              backgroundColor: '#FFFFFF',
              border: '1px solid #D9E2EA',
              borderLeft: '3px solid #526B7B',
            }}
          >
            <h4 style={{ margin: '0 0 8px 0', fontSize: '13px', fontWeight: 700, color: '#26343D' }}>
              5. 正解原理
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {data.correctReasoning.map((step, i) => (
                <p
                  key={i}
                  style={{
                    margin: 0,
                    fontSize: '13px',
                    color: '#334155',
                    lineHeight: 1.7,
                    whiteSpace: 'pre-line',
                  }}
                >
                  {step}
                </p>
              ))}
            </div>
          </div>

          {/* 6. 錯誤選項分析 */}
          <div
            style={{
              padding: '12px 14px',
              borderRadius: '8px',
              backgroundColor: '#FFFFFF',
              border: '1px solid #E2DDD2',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' }}>
              <AlertCircle size={15} color="#B45309" />
              <h4 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#26343D' }}>
                6. 錯誤選項分析
              </h4>
            </div>
            {data.distractors.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
                {data.distractors.map((dist) => (
                  <div
                    key={`${dist.displayLabel}-${dist.originalKey}`}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '6px',
                      backgroundColor: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                    }}
                  >
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#1E293B', marginBottom: '4px' }}>
                      選項 ({dist.displayLabel})
                      {dist.originalKey && dist.originalKey !== dist.displayLabel ? ` [原${dist.originalKey}]` : ''}
                      ：{dist.concept}
                    </div>
                    <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#334155', lineHeight: 1.6 }}>
                      {dist.reason}
                    </p>
                    <p style={{ margin: 0, fontSize: '11px', color: '#64748B', lineHeight: 1.5 }}>
                      <strong>與正解差異：</strong>
                      {dist.differenceNote}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: '12px', color: '#64748B' }}>尚無其餘錯誤選項紀錄。</p>
            )}
          </div>

          {/* 7. 實務應用 & 8. 考試記憶重點 */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '12px',
            }}
          >
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '8px',
                backgroundColor: '#FFFFFF',
                border: '1px solid #E2DDD2',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                <Wrench size={15} color="#526B7B" />
                <h4 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#26343D' }}>
                  7. 實務應用（17300 網頁設計丙級）
                </h4>
              </div>
              <p style={{ margin: 0, fontSize: '13px', color: '#334155', lineHeight: 1.7 }}>
                {data.practicalApplication}
              </p>
            </div>

            <div
              style={{
                padding: '12px 14px',
                borderRadius: '8px',
                backgroundColor: '#FFFBEB',
                border: '1px solid #FDE68A',
              }}
            >
              <h4 style={{ margin: '0 0 6px 0', fontSize: '13px', fontWeight: 700, color: '#78350F' }}>
                8. 考試記憶重點
              </h4>
              <p style={{ margin: 0, fontSize: '13px', color: '#78350F', lineHeight: 1.7 }}>
                {data.memoryTip}
              </p>
            </div>
          </div>

          {/* 9. 官方資料來源 */}
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '8px',
              backgroundColor: '#F1F5F9',
              border: '1px solid #CBD5E1',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
              fontSize: '12px',
              color: '#475569',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <FileText size={14} color="#526B7B" />
              <strong>9. 官方資料來源：</strong>
              <span>{data.officialSource.pdfFileName}</span>
              <span>· {data.officialSource.workItemLabel}</span>
              <span>· {data.officialSource.pageLabel}</span>
              <span>· {data.officialSource.questionNumberLabel}</span>
            </div>
            <span style={{ fontWeight: 600 }}>{data.officialSource.verificationLabel}</span>
          </div>
        </div>
      )}
    </section>
  );
};
