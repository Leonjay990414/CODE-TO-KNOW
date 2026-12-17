import React, { useState } from 'react';
import { Volume2, AlertTriangle, CheckCircle2, HelpCircle, Download } from 'lucide-react';
import { CuratedResourceAsset, ResourceAudioPairingItem, downloadResourceSafely, resolveResourceUrl } from '../../services/api';
import { formatBytes, formatDuration } from '../../data/ctkResourceCatalog';
import { AudioWaveformPlayer } from '../motion/AudioWaveformPlayer';

interface AudioPairingPlayerProps {
  pairing: ResourceAudioPairingItem;
  audioAsset?: CuratedResourceAsset | null;
  isAuthenticated?: boolean;
  onRequireLogin?: () => void;
}

const STATUS_BADGE: Record<
  ResourceAudioPairingItem['status'],
  { label: string; bg: string; color: string; border: string }
> = {
  CONFIRMED: {
    label: '已驗證配對 (CONFIRMED)',
    bg: '#E8F5E9',
    color: '#2E7D32',
    border: '#A5D6A7',
  },
  PROBABLE: {
    label: '版次差異待人工複核 (PROBABLE)',
    bg: '#FFF8E1',
    color: '#B45309',
    border: '#FCD34D',
  },
  MANUAL_REVIEW: {
    label: '待教師人工確認 (MANUAL_REVIEW)',
    bg: '#FFF3E0',
    color: '#C2410C',
    border: '#FDBA74',
  },
  UNMATCHED: {
    label: '無對應音檔 (UNMATCHED)',
    bg: '#F1F5F9',
    color: '#475569',
    border: '#CBD5E1',
  },
};

export const AudioPairingPlayer: React.FC<AudioPairingPlayerProps> = ({
  pairing,
  audioAsset,
}) => {
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const badge = STATUS_BADGE[pairing.status] || STATUS_BADGE.MANUAL_REVIEW;

  const streamUrl = audioAsset ? resolveResourceUrl(audioAsset.contentUrl) : '';
  const downloadUrl = audioAsset ? resolveResourceUrl(audioAsset.downloadUrl) : '';
  const durationSec = pairing.audioMeta?.publishedDurationSec ?? pairing.audioMeta?.sourceDurationSec;

  const handleSpeedChange = (rate: number) => {
    setPlaybackRate(rate);
  };

  return (
    <div
      style={{
        width: '100%',
        maxWidth: '100%',
        minWidth: 0,
        border: '1px solid var(--border-default)',
        borderRadius: '10px',
        padding: '16px',
        backgroundColor: '#FFFFFF',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '8px', minWidth: 0 }}>
        <div style={{ minWidth: 0, maxWidth: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <Volume2 size={16} color="#5A7D6C" />
            <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>
              {pairing.subjectCode} · {pairing.subjectTitle}
            </span>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                padding: '2px 8px',
                borderRadius: '999px',
                backgroundColor: badge.bg,
                color: badge.color,
                border: `1px solid ${badge.border}`,
              }}
            >
              {badge.label}
            </span>
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px', overflowWrap: 'anywhere' }}>
            PDF 版次：<strong>{pairing.pdfFile || '無'}</strong> ({pairing.pdfVersionTag || '-'})
            {'  |  '}
            音訊來源：<strong>{pairing.audioFile || '無對應音檔'}</strong>
            {durationSec ? `（片長 ${formatDuration(durationSec)}）` : ''}
            {audioAsset ? ` · Web 發行大小 ${formatBytes(audioAsset.fileSizeBytes)}` : ''}
          </div>
        </div>
      </div>

      {/* Verification / Mismatch Notice */}
      <div
        style={{
          fontSize: '12px',
          lineHeight: 1.55,
          padding: '8px 12px',
          borderRadius: '6px',
          backgroundColor: pairing.status === 'CONFIRMED' ? '#F4F8F5' : '#FFFDF5',
          border: `1px solid ${pairing.status === 'CONFIRMED' ? '#D6E4DA' : '#F3E3B8'}`,
          color: '#374151',
          display: 'flex',
          alignItems: 'flex-start',
          gap: '8px',
        }}
      >
        {pairing.status === 'CONFIRMED' ? (
          <CheckCircle2 size={15} color="#2E7D32" style={{ flexShrink: 0, marginTop: '2px' }} />
        ) : pairing.status === 'UNMATCHED' ? (
          <HelpCircle size={15} color="#64748B" style={{ flexShrink: 0, marginTop: '2px' }} />
        ) : (
          <AlertTriangle size={15} color="#D97706" style={{ flexShrink: 0, marginTop: '2px' }} />
        )}
        <span>{pairing.evidence}</span>
      </div>

      {pairing.reviewNote && (
        <div style={{ fontSize: '11px', color: '#475569' }}>
          教師複核備註：{pairing.reviewNote}
        </div>
      )}

      {/* Player Controls (11｜Real Playback Audio Waveform — Public + Authenticated) */}
      {pairing.publishedAudioRel && audioAsset ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <AudioWaveformPlayer
            src={streamUrl}
            playbackRate={playbackRate}
            onPlaybackRateChange={handleSpeedChange}
            downloadUrl={downloadUrl}
            downloadFileName={audioAsset.fileName}
            title={pairing.subjectTitle}
            subtitle={`檔案：${audioAsset.fileName}`}
          />
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
            <a
              href={downloadUrl}
              download={audioAsset.fileName}
              onClick={async (e) => {
                e.preventDefault();
                setDownloadError(null);
                const result = await downloadResourceSafely(downloadUrl, audioAsset.fileName);
                if (!result.ok && result.message) {
                  setDownloadError(result.message);
                }
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '12px',
                fontWeight: 600,
                color: '#26343D',
                textDecoration: 'none',
                padding: '4px 10px',
                borderRadius: '6px',
                border: '1px solid #CBD5E1',
                backgroundColor: '#FAF8F2',
              }}
            >
              <Download size={13} />
              <span>下載音訊檔案</span>
            </a>
            {downloadError && (
              <span role="alert" style={{ fontSize: '11px', color: '#B91C1C' }}>
                {downloadError}
              </span>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};
