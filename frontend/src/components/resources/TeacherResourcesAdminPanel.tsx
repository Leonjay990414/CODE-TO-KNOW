import React, { useEffect, useState } from 'react';
import { FolderKanban, CheckCircle2, AlertTriangle, RefreshCw, Download } from 'lucide-react';
import {
  resourceApi,
  ResourceCatalogResponse,
  ResourceAudioPairingItem,
  resolveResourceUrl,
} from '../../services/api';
import { formatBytes } from '../../data/ctkResourceCatalog';
import { AudioPairingPlayer } from './AudioPairingPlayer';
import { useAuth } from '../../context/AuthContext';

export const TeacherResourcesAdminPanel: React.FC = () => {
  const { user, openAuth } = useAuth();
  const isAuthenticated = Boolean(user && user.id !== 'demo-teacher' && user.id !== 'demo-student');

  const [catalog, setCatalog] = useState<ResourceCatalogResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [noteByKey, setNoteByKey] = useState<Record<string, string>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const fetchCatalog = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await resourceApi.getCatalog();
      if (res.success && res.data) {
        setCatalog(res.data);
      } else {
        setErrorMsg(res.error?.message || '無法讀取教材資源庫');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '連線失敗');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchCatalog();
  }, []);

  const handleUpdatePairing = async (
    pairing: ResourceAudioPairingItem,
    nextStatus: ResourceAudioPairingItem['status']
  ) => {
    setSavingKey(pairing.pairingKey);
    setStatusMessage(null);
    setErrorMsg(null);
    try {
      const res = await resourceApi.reviewPairing(pairing.pairingKey, {
        status: nextStatus,
        reviewNote: noteByKey[pairing.pairingKey] || pairing.reviewNote || undefined,
      });
      if (res.success) {
        setStatusMessage(`已更新配對 ${pairing.pairingKey} 狀態為 ${nextStatus}`);
        await fetchCatalog();
      } else {
        setErrorMsg(res.error?.message || '更新配對狀態失敗');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '更新失敗');
    } finally {
      setSavingKey(null);
    }
  };

  if (loading) {
    return (
      <div className="card" style={{ padding: '36px', textAlign: 'center', color: 'var(--text-muted)' }}>
        <RefreshCw size={22} className="animate-spin" style={{ margin: '0 auto 10px' }} />
        <div>載入教材資源盤點與音訊配對庫...</div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Summary Header */}
      <div className="card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FolderKanban size={20} color="#5A7D6C" />
            <div>
              <h3 style={{ fontSize: '17px', fontWeight: 700, margin: 0 }}>
                CTK-RESOURCE-01 教材資源庫與 PDF／音訊配對稽核管理
              </h3>
              <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '4px 0 0' }}>
                涵蓋題組一、題組二、題組三、題組四、題組五完整教學素材與學科 90006～90011 音軌確認。
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={fetchCatalog}>
            <RefreshCw size={14} />
            <span style={{ marginLeft: '4px' }}>重新整理</span>
          </button>
        </div>

        {catalog && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', marginTop: '16px' }}>
            <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: '11px', color: '#64748B' }}>原始盤點總檔數</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#1E293B' }}>{catalog.summary.totalIndexedOriginalFiles}</div>
            </div>
            <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: '11px', color: '#64748B' }}>教師講義 / 官方 PDF</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#1E293B' }}>
                {catalog.summary.handoutPdfCount} / {catalog.summary.officialPdfCount}
              </div>
            </div>
            <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: '#F2F7F4', border: '1px solid #A7F3D0' }}>
              <div style={{ fontSize: '11px', color: '#2E4C3E' }}>已確認配對</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#2E7D32' }}>{catalog.summary.confirmedPairingCount}</div>
            </div>
            <div style={{ padding: '12px', borderRadius: '8px', backgroundColor: '#FFFBEB', border: '1px solid #FDE68A' }}>
              <div style={{ fontSize: '11px', color: '#92400E' }}>待人工複核配對</div>
              <div style={{ fontSize: '20px', fontWeight: 800, color: '#B45309' }}>{catalog.summary.manualReviewPairingCount}</div>
            </div>
          </div>
        )}
      </div>

      {statusMessage && (
        <div style={{ padding: '12px 16px', backgroundColor: '#ECFDF5', border: '1px solid #6EE7B7', borderRadius: '8px', color: '#065F46', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <CheckCircle2 size={16} />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMsg && (
        <div style={{ padding: '12px 16px', backgroundColor: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '8px', color: '#991B1B', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <AlertTriangle size={16} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Audio Pairing Audit Table & Actions */}
      {catalog && (
        <div className="card" style={{ padding: '20px' }}>
          <h4 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '14px' }}>
            PDF 與有聲／背景音樂配對審查清單（共 {catalog.audioPairings.length} 組）
          </h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {catalog.audioPairings.map((pairing) => {
              const audioAsset = pairing.publishedAudioRel
                ? catalog.audioTracks.find((a) => a.storageKey === pairing.publishedAudioRel) || null
                : null;
              return (
                <div
                  key={pairing.pairingKey}
                  style={{
                    border: '1px solid #CBD5E1',
                    borderRadius: '10px',
                    padding: '14px',
                    backgroundColor: '#FAF8F2',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <AudioPairingPlayer
                    pairing={pairing}
                    audioAsset={audioAsset}
                    isAuthenticated={isAuthenticated}
                    onRequireLogin={() => openAuth('login')}
                  />

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', justifyContent: 'space-between' }}>
                    <input
                      type="text"
                      placeholder="輸入教師審核備註（例如：已抽聽前 5 題確認與 A10 PDF 吻合）"
                      value={noteByKey[pairing.pairingKey] ?? pairing.reviewNote ?? ''}
                      onChange={(e) =>
                        setNoteByKey((prev) => ({ ...prev, [pairing.pairingKey]: e.target.value }))
                      }
                      style={{
                        flex: '1 1 260px',
                        padding: '6px 10px',
                        borderRadius: '6px',
                        border: '1px solid #CBD5E1',
                        fontSize: '12px',
                      }}
                    />
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={savingKey === pairing.pairingKey}
                        onClick={() => handleUpdatePairing(pairing, 'CONFIRMED')}
                      >
                        標記為 CONFIRMED
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={savingKey === pairing.pairingKey}
                        onClick={() => handleUpdatePairing(pairing, 'MANUAL_REVIEW')}
                      >
                        保留人工複核
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={savingKey === pairing.pairingKey}
                        onClick={() => handleUpdatePairing(pairing, 'UNMATCHED')}
                      >
                        標為不匹配
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Quick Archive Links */}
      {catalog && (
        <div className="card" style={{ padding: '20px' }}>
          <h4 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '10px' }}>
            173003B13 檢定試作壓縮檔快速存取
          </h4>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {catalog.starterDownloads.map((item) => (
              <a
                key={item.assetKey}
                href={resolveResourceUrl(item.downloadUrl)}
                download={item.fileName}
                className="btn btn-outline btn-sm"
                style={{ textDecoration: 'none' }}
              >
                <Download size={13} />
                <span style={{ marginLeft: '5px' }}>
                  {item.fileName} ({formatBytes(item.fileSizeBytes)})
                </span>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
