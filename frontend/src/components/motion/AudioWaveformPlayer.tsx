import React, { useEffect, useMemo, useRef, useState } from 'react';
import { trackAudioPlayback } from '../../utils/firstPartyAnalytics';
import {
  AlertCircle,
  Download,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { downloadResourceSafely, resolveResourceUrl } from '../../services/api';

export interface AudioWaveformPlayerProps {
  src: string;
  playbackRate?: number;
  onPlaybackRateChange?: (rate: number) => void;
  downloadUrl?: string;
  downloadFileName?: string;
  title?: string;
  subtitle?: string;
  showSpeedControls?: boolean;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

const formatTime = (sec: number): string => {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const MEDIA_ERROR_LABELS: Record<number, string> = {
  1: '音訊載入已中止',
  2: '網路連線中斷，無法串流音訊檔案',
  3: '音訊解碼失敗（瀏覽器不支援此編碼格式或檔案受損）',
  4: '找不到可用的音訊來源或格式不被支援（HTTP / MIME 異常）',
};

export const AudioWaveformPlayer: React.FC<AudioWaveformPlayerProps> = ({
  src,
  playbackRate,
  onPlaybackRateChange,
  downloadUrl,
  downloadFileName,
  title,
  subtitle,
  showSpeedControls = true,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const scrubbingRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.95);
  const [muted, setMuted] = useState(false);
  const [internalRate, setInternalRate] = useState<number>(playbackRate ?? 1);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const effectiveSrc = useMemo(() => {
    const resolved = src.startsWith('blob:') || src.startsWith('data:') ? src : resolveResourceUrl(src);
    if (!reloadNonce || resolved.startsWith('blob:') || resolved.startsWith('data:')) return resolved;
    const sep = resolved.includes('?') ? '&' : '?';
    return `${resolved}${sep}_retry=${reloadNonce}`;
  }, [src, reloadNonce]);

  const effectiveDownloadUrl = useMemo(() => {
    if (!downloadUrl) return effectiveSrc;
    return downloadUrl.startsWith('blob:') || downloadUrl.startsWith('data:')
      ? downloadUrl
      : resolveResourceUrl(downloadUrl);
  }, [downloadUrl, effectiveSrc]);

  const activeRate = playbackRate ?? internalRate;

  const bars = useMemo(
    () =>
      Array.from({ length: 36 }, (_, idx) => {
        const wave = Math.sin(idx * 0.65) * 0.45 + Math.cos(idx * 1.1) * 0.25 + 0.55;
        return Math.max(0.2, Math.min(1, wave));
      }),
    []
  );

  // Sync playback rate
  useEffect(() => {
    if (playbackRate !== undefined) {
      setInternalRate(playbackRate);
    }
    if (audioRef.current) {
      audioRef.current.playbackRate = activeRate;
    }
  }, [playbackRate, activeRate]);

  // Sync volume & mute
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
      audioRef.current.muted = muted;
    }
  }, [volume, muted]);

  // Reset state whenever src changes
  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setAudioError(null);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current.playbackRate = activeRate;
      audioRef.current.load();
    }
  }, [effectiveSrc]);

  const handleSpeedSelect = (rate: number) => {
    setInternalRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
    onPlaybackRateChange?.(rate);
  };

  const diagnoseAudioFailure = async (mediaErrorCode?: number) => {
    const baseMsg = (mediaErrorCode && MEDIA_ERROR_LABELS[mediaErrorCode]) || '音訊載入失敗';
    try {
      const head = await fetch(effectiveSrc, { method: 'HEAD', credentials: 'include' });
      if (!head.ok) {
        if (head.status === 401 || head.status === 403) {
          setAudioError(`無法播放（HTTP ${head.status}）：此音訊資源需要授權或登入後存取。`);
          return;
        }
        if (head.status === 404) {
          setAudioError(`找不到音訊檔案（HTTP 404），請確認教材音訊資產是否已同步至伺服器。`);
          return;
        }
        setAudioError(`${baseMsg}（伺服器回應 HTTP ${head.status}）`);
        return;
      }
      const ctype = head.headers.get('content-type') || 'unknown';
      setAudioError(`${baseMsg}（Content-Type: ${ctype}）`);
    } catch {
      setAudioError(`${baseMsg}（請確認後端串流服務連線是否正常）`);
    }
  };

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    setAudioError(null);
    if (playing) {
      el.pause();
      setPlaying(false);
      return;
    }
    try {
      setLoading(true);
      await el.play();
      setPlaying(true);
      trackAudioPlayback('audio_waveform_player', typeof window !== 'undefined' ? (window.location.hash || '#audio') : '#audio', true);
    } catch (err) {
      setPlaying(false);
      trackAudioPlayback('audio_waveform_player', typeof window !== 'undefined' ? (window.location.hash || '#audio') : '#audio', false, el.error?.code ? `MEDIA_ERR_${el.error.code}` : 'PLAYBACK_ERROR');
      const msg = err instanceof Error ? err.message : '';
      if (msg && msg.toLowerCase().includes('abort')) {
        setAudioError('瀏覽器中斷播放請求，請再試一次。');
      } else {
        await diagnoseAudioFailure(el.error?.code);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleReplay = async () => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = 0;
    setCurrentTime(0);
    setAudioError(null);
    try {
      await el.play();
      setPlaying(true);
    } catch {
      await diagnoseAudioFailure(el.error?.code);
    }
  };

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const seekToRatio = (ratio: number) => {
    const el = audioRef.current;
    if (!el || !duration || Number.isNaN(duration)) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    const nextTime = clamped * duration;
    el.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const handleDownloadClick = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setAudioError(null);
    const result = await downloadResourceSafely(effectiveDownloadUrl, downloadFileName);
    if (!result.ok && result.message) {
      setAudioError(result.message);
    }
  };

  return (
    <div
      data-testid="audio-waveform-player"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        padding: '14px 16px',
        borderRadius: '14px',
        background: 'linear-gradient(135deg, #26343D 0%, #30424D 100%)',
        color: '#F5F2EA',
        border: '1px solid rgba(189, 167, 126, 0.35)',
        boxShadow: '0 8px 20px rgba(38, 52, 61, 0.14)',
      }}
    >
      <audio
        ref={audioRef}
        src={effectiveSrc}
        preload="metadata"
        crossOrigin="use-credentials"
        onLoadStart={() => setLoading(true)}
        onWaiting={() => setLoading(true)}
        onCanPlay={() => {
          setLoading(false);
          setAudioError(null);
        }}
        onLoadedMetadata={(e) => {
          setLoading(false);
          const d = e.currentTarget.duration;
          if (Number.isFinite(d)) setDuration(d);
        }}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime);
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(duration);
        }}
        onError={(e) => {
          setLoading(false);
          setPlaying(false);
          void diagnoseAudioFailure(e.currentTarget.error?.code);
        }}
      />

      {/* Top row: Play/Replay + Title + Time + Download */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => void togglePlay()}
          aria-label={playing ? '暫停播放' : '播放音訊'}
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '50%',
            border: 'none',
            backgroundColor: '#BDA77E',
            color: '#1F2A30',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
            boxShadow: '0 4px 12px rgba(189,167,126,0.35)',
          }}
        >
          {loading ? (
            <Loader2 size={17} className="animate-spin" />
          ) : playing ? (
            <Pause size={17} />
          ) : (
            <Play size={17} style={{ marginLeft: '2px' }} />
          )}
        </button>

        <button
          type="button"
          onClick={() => void handleReplay()}
          aria-label="從頭重播"
          title="從頭重播"
          style={{
            width: '32px',
            height: '32px',
            borderRadius: '50%',
            border: '1px solid rgba(255,255,255,0.2)',
            backgroundColor: 'rgba(255,255,255,0.08)',
            color: '#F5F2EA',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          <RotateCcw size={14} />
        </button>

        <div style={{ flex: '1 1 160px', minWidth: 0 }}>
          {title && (
            <div
              style={{
                fontSize: '13px',
                fontWeight: 700,
                color: '#F5F2EA',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {title}
            </div>
          )}
          <div style={{ fontSize: '11px', color: '#D9E2EA', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
            {subtitle && <span style={{ opacity: 0.85 }}>{subtitle}</span>}
          </div>
        </div>

        {(downloadUrl || src) && (
          <a
            href={effectiveDownloadUrl}
            download={downloadFileName || true}
            onClick={(e) => void handleDownloadClick(e)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '12px',
              padding: '5px 10px',
              borderRadius: '8px',
              backgroundColor: 'rgba(255,255,255,0.12)',
              color: '#F5F2EA',
              textDecoration: 'none',
              fontWeight: 600,
            }}
          >
            <Download size={13} />
            <span>下載音檔</span>
          </a>
        )}
      </div>

      {/* Waveform Progress Scrubber */}
      <div
        role="slider"
        tabIndex={0}
        aria-label="音訊播放進度條"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(currentTime)}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          if (rect.width > 0) {
            seekToRatio((e.clientX - rect.left) / rect.width);
          }
        }}
        onPointerDown={(e) => {
          scrubbingRef.current = true;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          const rect = e.currentTarget.getBoundingClientRect();
          if (rect.width > 0) {
            seekToRatio((e.clientX - rect.left) / rect.width);
          }
        }}
        onPointerMove={(e) => {
          if (!scrubbingRef.current) return;
          const rect = e.currentTarget.getBoundingClientRect();
          if (rect.width > 0) {
            seekToRatio((e.clientX - rect.left) / rect.width);
          }
        }}
        onPointerUp={(e) => {
          scrubbingRef.current = false;
          e.currentTarget.releasePointerCapture?.(e.pointerId);
        }}
        onPointerCancel={() => {
          scrubbingRef.current = false;
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' && duration > 0) {
            e.preventDefault();
            seekToRatio((currentTime + 5) / duration);
          } else if (e.key === 'ArrowLeft' && duration > 0) {
            e.preventDefault();
            seekToRatio((currentTime - 5) / duration);
          }
        }}
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${bars.length}, 1fr)`,
          alignItems: 'end',
          gap: '3px',
          height: '34px',
          cursor: 'pointer',
          padding: '4px 0',
          touchAction: 'none',
        }}
      >
        {bars.map((heightRatio, idx) => {
          const barPct = ((idx + 1) / bars.length) * 100;
          const active = barPct <= progressPct;
          const animScale = playing
            ? Math.max(0.25, heightRatio * (0.75 + Math.sin(currentTime * 6 + idx) * 0.25))
            : heightRatio;

          return (
            <div
              key={idx}
              style={{
                height: `${Math.round(animScale * 100)}%`,
                borderRadius: '999px',
                backgroundColor: active ? '#BDA77E' : 'rgba(217, 226, 234, 0.28)',
                transition: 'background-color 0.2s ease, height 0.16s ease',
              }}
            />
          );
        })}
      </div>

      {/* Controls row: Volume/Mute + Playback Speed */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '8px',
          paddingTop: '4px',
          borderTop: '1px solid rgba(255,255,255,0.1)',
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? '取消靜音' : '靜音'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '4px',
              borderRadius: '6px',
              backgroundColor: 'transparent',
              border: 'none',
              color: '#D9E2EA',
              cursor: 'pointer',
            }}
          >
            {muted || volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            aria-label="音量調整"
            onChange={(e) => {
              const nextVol = Number(e.target.value);
              setVolume(nextVol);
              if (nextVol > 0 && muted) setMuted(false);
            }}
            style={{ width: '78px', accentColor: '#BDA77E', cursor: 'pointer' }}
          />
        </div>

        {showSpeedControls && (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '11px', color: '#D9E2EA', marginRight: '2px' }}>語速：</span>
            {SPEED_OPTIONS.map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => handleSpeedSelect(rate)}
                style={{
                  padding: '2px 7px',
                  borderRadius: '6px',
                  fontSize: '11px',
                  fontWeight: 700,
                  border: activeRate === rate ? '1px solid #BDA77E' : '1px solid rgba(255,255,255,0.18)',
                  backgroundColor: activeRate === rate ? '#BDA77E' : 'transparent',
                  color: activeRate === rate ? '#1F2A30' : '#E2E8F0',
                  cursor: 'pointer',
                }}
              >
                {rate}x
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Diagnostic Error Banner with Retry */}
      {audioError && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            flexWrap: 'wrap',
            padding: '8px 10px',
            borderRadius: '8px',
            backgroundColor: 'rgba(153, 27, 27, 0.3)',
            border: '1px solid rgba(254, 202, 202, 0.5)',
            fontSize: '12px',
            color: '#FECACA',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <AlertCircle size={14} style={{ flexShrink: 0 }} />
            <span>{audioError}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              setAudioError(null);
              setReloadNonce((n) => n + 1);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '3px 8px',
              borderRadius: '6px',
              border: '1px solid rgba(255,255,255,0.35)',
              backgroundColor: 'rgba(255,255,255,0.12)',
              color: '#FFFFFF',
              fontSize: '11px',
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={12} />
            <span>重試載入</span>
          </button>
        </div>
      )}
    </div>
  );
};
