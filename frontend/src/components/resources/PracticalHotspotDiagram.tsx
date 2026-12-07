import React, { useEffect, useState } from 'react';
import { Layout, Info, AlertCircle, Link2, ArrowRight, FileCode2 } from 'lucide-react';
import { TASK_DIAGRAM_CONFIGS, DiagramHotspot } from '../../data/practicalHotspotsData';
import { getPracticalAnswerSpec } from '../../data/practicalAnswerCatalog';

interface PracticalHotspotDiagramProps {
  taskNumber: number;
  onJumpToStep?: (stepNumber: number) => void;
}

export const PracticalHotspotDiagram: React.FC<PracticalHotspotDiagramProps> = ({
  taskNumber,
  onJumpToStep,
}) => {
  const config = TASK_DIAGRAM_CONFIGS[taskNumber] || TASK_DIAGRAM_CONFIGS[1];
  const answerSpec = getPracticalAnswerSpec(taskNumber);
  const [selectedHotspotId, setSelectedHotspotId] = useState<string>(config.hotspots[0]?.id || '');

  useEffect(() => {
    setSelectedHotspotId(config.hotspots[0]?.id || '');
  }, [taskNumber, config]);

  const activeSpot: DiagramHotspot =
    config.hotspots.find((h) => h.id === selectedHotspotId) || config.hotspots[0];
  const enrichment = activeSpot ? answerSpec.zoneEnrichments[activeSpot.id] : undefined;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Layout size={18} color="#5A7D6C" />
          <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0 }}>{config.title}</h3>
        </div>
        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
          點擊畫布內任一分區熱點檢視尺寸、標籤與考點規範
        </span>
      </div>

      <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>{config.summary}</p>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)',
          gap: '16px',
          alignItems: 'start',
        }}
        className="responsive-diagram-grid"
      >
        {/* Interactive 1024x768 Architecture Canvas */}
        <div
          style={{
            border: '1px solid var(--border-default)',
            borderRadius: '10px',
            backgroundColor: '#FAF8F2',
            padding: '12px',
          }}
        >
          <svg
            viewBox="0 0 1024 768"
            role="img"
            aria-label={config.title}
            style={{
              width: '100%',
              height: 'auto',
              display: 'block',
              borderRadius: '6px',
              backgroundColor: '#FFFFFF',
              border: '1px solid #CBD5E1',
            }}
          >
            {/* Reference Grid Lines */}
            <rect x="0" y="0" width="1024" height="768" fill="#FFFFFF" />
            {config.hotspots.map((spot) => {
              const x = (spot.xPct / 100) * 1024;
              const y = (spot.yPct / 100) * 768;
              const w = (spot.wPct / 100) * 1024;
              const h = (spot.hPct / 100) * 768;
              const isSelected = spot.id === activeSpot?.id;

              return (
                <g
                  key={spot.id}
                  onClick={() => setSelectedHotspotId(spot.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedHotspotId(spot.id);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={spot.label}
                  style={{ cursor: 'pointer' }}
                >
                  <rect
                    x={x + 2}
                    y={y + 2}
                    width={Math.max(10, w - 4)}
                    height={Math.max(10, h - 4)}
                    rx="4"
                    fill={spot.fill}
                    stroke={spot.stroke}
                    strokeWidth={isSelected ? 5 : 2}
                  />
                  <text
                    x={x + w / 2}
                    y={y + h / 2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#1E293B"
                    fontSize={h < 40 ? 16 : 22}
                    fontWeight={isSelected ? 800 : 600}
                    style={{ pointerEvents: 'none', userSelect: 'none' }}
                  >
                    {spot.shortTag}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Hotspot quick pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '10px' }}>
            {config.hotspots.map((spot) => {
              const isSelected = spot.id === activeSpot?.id;
              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => setSelectedHotspotId(spot.id)}
                  style={{
                    padding: '4px 10px',
                    fontSize: '12px',
                    fontWeight: isSelected ? 700 : 500,
                    borderRadius: '6px',
                    border: `1px solid ${isSelected ? spot.stroke : '#CBD5E1'}`,
                    backgroundColor: isSelected ? '#F0F6F3' : '#FFFFFF',
                    color: '#1E293B',
                    cursor: 'pointer',
                  }}
                >
                  {spot.shortTag}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Hotspot Details Card */}
        {activeSpot && (
          <div
            style={{
              border: '1px solid var(--border-default)',
              borderRadius: '10px',
              padding: '16px',
              backgroundColor: '#FFFFFF',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  color: '#5A7D6C',
                  backgroundColor: '#EBF2EE',
                  padding: '2px 8px',
                  borderRadius: '999px',
                }}
              >
                {config.groupLabel} 規格區域解析
              </span>
              <h4 style={{ fontSize: '16px', fontWeight: 700, margin: '8px 0 4px' }}>
                {activeSpot.label}
              </h4>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                標準尺寸：<strong>{activeSpot.dimensionsText}</strong>
              </div>
            </div>

            <div style={{ backgroundColor: '#F8FAFC', padding: '10px 12px', borderRadius: '6px', border: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Info size={13} />
                <span>對應 HTML / CSS 語法</span>
              </div>
              <code style={{ fontSize: '12px', wordBreak: 'break-word', color: '#0F172A' }}>
                {activeSpot.htmlTagOrSelector}
              </code>
            </div>

            <div style={{ fontSize: '13px', color: '#334155', lineHeight: 1.55, display: 'flex', gap: '8px' }}>
              <Link2 size={15} color="#5A7D6C" style={{ flexShrink: 0, marginTop: '3px' }} />
              <div>
                <strong>連結與互動說明：</strong>
                {activeSpot.targetLinkOrAction}
              </div>
            </div>

            <div
              style={{
                backgroundColor: '#FFFBEB',
                border: '1px solid #FDE68A',
                borderRadius: '6px',
                padding: '10px 12px',
                fontSize: '12px',
                color: '#92400E',
                lineHeight: 1.55,
                display: 'flex',
                gap: '8px',
              }}
            >
              <AlertCircle size={15} color="#D97706" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>評分重點與除錯提示：</strong>
                {activeSpot.examPitfall}
              </div>
            </div>

            {enrichment && (
              <div
                style={{
                  borderTop: '1px solid #E2E8F0',
                  paddingTop: '10px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  fontSize: '12px',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                  <span style={{ fontWeight: 700, color: '#26343D', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <FileCode2 size={13} color="#3D6B58" /> 相關檔案與素材：
                  </span>
                  {enrichment.relatedFiles.map((f) => (
                    <span
                      key={f}
                      style={{
                        padding: '2px 7px',
                        borderRadius: '6px',
                        backgroundColor: '#EEF2F6',
                        fontFamily: 'monospace',
                        color: '#26343D',
                      }}
                    >
                      {f}
                    </span>
                  ))}
                  {enrichment.relatedAssets.map((a) => (
                    <span
                      key={a}
                      style={{
                        padding: '2px 7px',
                        borderRadius: '6px',
                        backgroundColor: '#F5F2EA',
                        border: '1px solid #D9D2C4',
                        fontFamily: 'monospace',
                        color: '#526B7B',
                      }}
                    >
                      {a}
                    </span>
                  ))}
                </div>

                {enrichment.syntaxSnippet && (
                  <pre
                    style={{
                      margin: 0,
                      padding: '8px 10px',
                      borderRadius: '6px',
                      backgroundColor: '#0F172A',
                      color: '#A7F3D0',
                      fontSize: '11px',
                      overflowX: 'auto',
                    }}
                  >
                    <code>{enrichment.syntaxSnippet}</code>
                  </pre>
                )}

                {onJumpToStep && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onJumpToStep(enrichment.stepNumber)}
                  >
                    <span>對照 Step {enrichment.stepNumber}：{enrichment.stepTitleHint}</span>
                    <ArrowRight size={13} />
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <style>{`
        @media (max-width: 900px) {
          .responsive-diagram-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
};
