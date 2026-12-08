import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, Volume2 } from 'lucide-react';
import { gsap, ensureGsapRegistered, usePrefersReducedMotion } from '../../utils/motion';

export interface AudioWaveformPlayerProps {
  src: string;
  playbackRate?: number;
  onPlaybackRateChange?: (rate: number) => void;
  downloadUrl?: string;
  downloadFileName?: string;
  title?: string;
}

const BAR_COUNT = 26;

function formatMmSs(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const AudioWaveformPlayer: React.FC<AudioWaveformPlayerProps> = ({
  src,
  playbackRate = 1,
  onPlaybackRateChange,
  title,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [errorText, setErrorText] = useState<string | null>(null);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Reset state if audio source switches
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setErrorText(null);
  }, [src]);

  // GSAP genuine playback-synced waveform animation
  useEffect(() => {
    if (!svgRef.current) return;
    const bars = Array.from(svgRef.current.querySelectorAll<SVGRectElement>('rect'));
    if (tweenRef.current) {
      tweenRef.current.kill();
      tweenRef.current = null;
    }

    ensureGsapRegistered();

    if (isPlaying && !reducedMotion) {
      gsap.set(bars, { transformOrigin: 'center center' });
      tweenRef.current = gsap.to(bars, {
        scaleY: 'random(0.12, 1)',
        duration: 'random(0.22, 0.5)',
        repeat: -1,
        yoyo: true,
        repeatRefresh: true,
        ease: 'sine.inOut',
        stagger: { amount: 0.18, from: 'center' },
      });
    } else {
      gsap.to(bars, {
        scaleY: 0.18,
        duration: reducedMotion ? 0 : 0.22,
        ease: 'power2.out',
        transformOrigin: 'center center',
      });
    }

    return () => {
      if (tweenRef.current) {
        tweenRef.current.kill();
        tweenRef.current = null;
      }
    };
  }, [isPlaying, reducedMotion]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio || !src) return;
    setErrorText(null);
    try {
      if (audio.paused) {
        await audio.play();
      } else {
        audio.pause();
      }
    } catch {
      setIsPlaying(false);
      setErrorText('無法播放音檔（請確認連線或音訊權限）');
    }
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      className="ctk-audio-waveform-shell"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        padding: '10px 14px',
        borderRadius: '12px',
        backgroundColor: '#F5F2EA',
        border: '1px solid #D9D2C4',
      }}
    >
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onTimeUpdate={() => {
          if (audioRef.current) setCurrentTime(audioRef.current.currentTime || 0);
        }}
        onLoadedMetadata={() => {
          if (audioRef.current) {
            setDuration(audioRef.current.duration || 0);
            audioRef.current.playbackRate = playbackRate;
          }
        }}
        onError={() => {
          setIsPlaying(false);
          setErrorText('音訊檔案載入失敗，請稍後重試');
        }}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
        {/* Left circular Play / Pause button */}
        <button
          type="button"
          onClick={() => void togglePlay()}
          aria-label={isPlaying ? `暫停 ${title || '音訊'}` : `播放 ${title || '音訊'}`}
          style={{
            width: '40px',
            height: '40px',
            borderRadius: '50%',
            border: 'none',
            backgroundColor: isPlaying ? '#BDA77E' : '#26343D',
            color: isPlaying ? '#26343D' : '#FFFFFF',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
            transition: 'background-color 0.2s ease, transform 0.15s ease',
          }}
        >
          {isPlaying ? <Pause size={16} /> : <Play size={16} style={{ marginLeft: '2px' }} />}
        </button>

        {/* Center real playback SVG waveform */}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <svg
            ref={svgRef}
            viewBox={`0 0 ${BAR_COUNT * 8} 32`}
            width="100%"
            height="32"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {Array.from({ length: BAR_COUNT }).map((_, idx) => {
              const x = idx * 8 + 2;
              const filled = (idx / BAR_COUNT) * 100 <= progressPct;
              return (
                <rect
                  key={idx}
                  x={x}
                  y={2}
                  width={4}
                  height={28}
                  rx={2}
                  fill={isPlaying ? (filled ? '#26343D' : '#526B7B') : filled ? '#526B7B' : '#B6C3CC'}
                  style={{ transform: 'scaleY(0.18)', transformOrigin: 'center center' }}
                />
              );
            })}
          </svg>

          {/* Clickable seek bar */}
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.5}
            value={Math.min(currentTime, duration || 100)}
            disabled={duration <= 0}
            aria-label="拖曳調整音訊播放進度"
            onChange={(e) => {
              const next = Number(e.target.value);
              setCurrentTime(next);
              if (audioRef.current) {
                audioRef.current.currentTime = next;
              }
            }}
            style={{ width: '100%', accentColor: '#526B7B', height: '4px', cursor: duration > 0 ? 'pointer' : 'default' }}
          />
        </div>

        {/* Right real formatted time */}
        <div
          style={{
            fontSize: '12px',
            fontWeight: 700,
            fontFamily: 'var(--font-sans-en), monospace',
            color: '#26343D',
            whiteSpace: 'nowrap',
            flexShrink: 0,
          }}
        >
          {formatMmSs(currentTime)} / {formatMmSs(duration)}
        </div>
      </div>

      {onPlaybackRateChange && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <Volume2 size={13} color="#526B7B" />
            <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>語速：</span>
            {[0.8, 1, 1.25, 1.5].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => onPlaybackRateChange(r)}
                style={{
                  padding: '2px 8px',
                  fontSize: '11px',
                  fontWeight: playbackRate === r ? 700 : 500,
                  borderRadius: '4px',
                  border: playbackRate === r ? '1px solid #526B7B' : '1px solid #CBD5E1',
                  backgroundColor: playbackRate === r ? '#D9E2EA' : '#FFFFFF',
                  color: playbackRate === r ? '#26343D' : '#475569',
                  cursor: 'pointer',
                }}
              >
                {r}x
              </button>
            ))}
          </div>
          {errorText && <span style={{ fontSize: '11px', color: '#B91C1C' }}>{errorText}</span>}
        </div>
      )}
    </div>
  );
};
