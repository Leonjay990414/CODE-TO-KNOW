import React from 'react';
import { AlertCircle, ArrowRight, Image as ImageIcon, Layers, Sparkles } from 'lucide-react';
import { AssetChangeType, getPracticalAnswerSpec } from '../../data/practicalAnswerCatalog';

interface PracticalAssetComparisonPanelProps {
  taskNumber: number;
}

const CHANGE_BADGE: Record<AssetChangeType, { label: string; bg: string; fg: string }> = {
  COMPOSITE: { label: '多圖合成 / 看板編修', bg: '#FEF3C7', fg: '#92400E' },
  AUTHORED: { label: '去背 / 動畫製作輸出', bg: '#E0E7FF', fg: '#3730A3' },
  RESIZED: { label: '網頁等比縮放優化', bg: '#DCFCE7', fg: '#166534' },
  REUSED: { label: '原檔直接沿用', bg: '#F1F5F9', fg: '#334155' },
};

export const PracticalAssetComparisonPanel: React.FC<PracticalAssetComparisonPanelProps> = ({
  taskNumber,
}) => {
  const spec = getPracticalAnswerSpec(taskNumber);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div
        style={{
          padding: '16px 18px',
          borderRadius: '14px',
          backgroundColor: '#F5F2EA',
          border: '1px solid #D9D2C4',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '16px', fontWeight: 800, color: '#26343D' }}>
          <Layers size={18} color="#3D6B58" />
          <span>{spec.groupLabel}（{spec.taskCode}）影像合成與素材對照教學</span>
        </div>
        <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.65, margin: '6px 0 0' }}>
          逐一比對勞動部官方 <code>173003B13</code> 原始素材與 <code>{spec.sourceAnswerFolder}</code>{' '}
          完成版圖片之格式、真實像素尺寸、用途與處理步驟。未附於原始素材的合成步驟僅根據可驗證的實際檔案結構呈現，不臆測軟體操作。
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {spec.assetComparisons.map((item) => {
          const badge = CHANGE_BADGE[item.changeType];
          return (
            <article
              key={item.id}
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px solid var(--border-default)',
                borderRadius: '14px',
                padding: '18px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <h4 style={{ fontSize: '16px', fontWeight: 800, color: '#26343D', margin: 0 }}>
                  {item.label}
                </h4>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 700,
                    padding: '3px 10px',
                    borderRadius: '999px',
                    backgroundColor: badge.bg,
                    color: badge.fg,
                  }}
                >
                  {badge.label}
                </span>
              </div>

              {/* Raw vs Output Visual Comparison Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                  gap: '12px',
                  alignItems: 'stretch',
                }}
              >
                {/* Raw Asset Card */}
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: '#F8FAFC',
                    border: '1px solid #CBD5E1',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ fontSize: '12px', fontWeight: 800, color: '#475569', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <ImageIcon size={14} /> 原始素材（B13）
                  </div>
                  <div
                    style={{
                      height: '120px',
                      borderRadius: '8px',
                      backgroundColor: '#FFFFFF',
                      border: '1px dashed #CBD5E1',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '8px',
                      overflow: 'hidden',
                    }}
                  >
                    <img
                      src={item.rawThumbUrl}
                      alt={`原始素材 ${item.rawFileName}`}
                      style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                    />
                  </div>
                  <div style={{ fontSize: '12px', color: '#334155', lineHeight: 1.5 }}>
                    <div><strong>檔名：</strong><code>{item.rawFileName}</code></div>
                    <div><strong>路徑：</strong><code>{item.rawRelPath}</code></div>
                    <div><strong>規格：</strong>{item.rawFormat} · {item.rawDimensions} · {item.rawSizeText}</div>
                  </div>
                </div>

                {/* Output Answer Card */}
                <div
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: '#F0F7F4',
                    border: '1px solid #B7D4C3',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ fontSize: '12px', fontWeight: 800, color: '#2E5B45', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Sparkles size={14} /> 合成／成品輸出（答案資料夾）
                  </div>
                  <div
                    style={{
                      height: '120px',
                      borderRadius: '8px',
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #B7D4C3',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '8px',
                      overflow: 'hidden',
                    }}
                  >
                    <img
                      src={item.outputThumbUrl}
                      alt={`完成輸出 ${item.outputFileName}`}
                      style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                    />
                  </div>
                  <div style={{ fontSize: '12px', color: '#1F3D2E', lineHeight: 1.5 }}>
                    <div><strong>檔名：</strong><code>{item.outputFileName}</code></div>
                    <div><strong>相對路徑：</strong><code>./{item.outputRelPath}</code></div>
                    <div><strong>規格：</strong>{item.outputFormat} · {item.outputDimensions} · {item.outputSizeText}</div>
                  </div>
                </div>
              </div>

              {/* Purpose, Processing Steps & Common Mistakes */}
              <div style={{ fontSize: '13px', color: '#334155', lineHeight: 1.7 }}>
                <div style={{ marginBottom: '6px' }}>
                  <strong style={{ color: '#26343D' }}>頁面用途：</strong>
                  {item.purpose}
                </div>

                <div style={{ marginBottom: '6px' }}>
                  <strong style={{ color: '#26343D' }}>驗證製作／引用要點：</strong>
                  <ul style={{ margin: '4px 0 0 18px', padding: 0 }}>
                    {item.processingSteps.map((st, idx) => (
                      <li key={idx}>{st}</li>
                    ))}
                  </ul>
                </div>

                {item.commonMistakes.length > 0 && (
                  <div
                    style={{
                      marginTop: '8px',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      backgroundColor: '#FFFBEB',
                      border: '1px solid #FDE68A',
                      color: '#92400E',
                      fontSize: '12px',
                    }}
                  >
                    <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '4px' }}>
                      <AlertCircle size={14} /> 常見製作與相對路徑錯誤：
                    </div>
                    <ul style={{ margin: '0 0 0 16px', padding: 0 }}>
                      {item.commonMistakes.map((m, idx) => (
                        <li key={idx}>{m}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div style={{ marginTop: '8px', fontSize: '11px', color: '#64748B', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <ArrowRight size={12} />
                  <span>檔案核對依據：{item.verifiedNote}</span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
