import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AudioWaveformPlayer } from '../src/components/motion/AudioWaveformPlayer';
import { AudioPairingPlayer } from '../src/components/resources/AudioPairingPlayer';
import { downloadResourceSafely } from '../src/services/api';

describe('CTK Audio Player, Pointer Scrubbing & Safe Download Preflight', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders AudioWaveformPlayer controls (play, replay, scrubber slider, volume, speed, download) cleanly', () => {
    const html = renderToStaticMarkup(
      React.createElement(AudioWaveformPlayer, {
        src: '/api/resources/assets/audio-theory-900060a19-web.mp3/content',
        downloadUrl: '/api/resources/assets/audio-theory-900060a19-web.mp3/content?download=1',
        downloadFileName: '900060A19-web.mp3',
        title: '90006 職業安全衛生共同科目',
        subtitle: '檔案：900060A19-web.mp3',
      })
    );

    expect(html).toContain('data-testid="audio-waveform-player"');
    expect(html).toContain('crossorigin="use-credentials"');
    expect(html).toContain('preload="metadata"');
    expect(html).toContain('aria-label="播放音訊"');
    expect(html).toContain('aria-label="從頭重播"');
    expect(html).toContain('role="slider"');
    expect(html).toContain('aria-label="音訊播放進度條"');
    expect(html).toContain('touch-action:none');
    expect(html).toContain('aria-label="音量調整"');
    expect(html).toContain('下載音檔');
    expect(html).toContain('1x');
    expect(html).toContain('1.5x');
    expect(html).toContain('900060A19-web.mp3');
  });

  it('renders AudioPairingPlayer with paired audio metadata and verified evidence', () => {
    const html = renderToStaticMarkup(
      React.createElement(AudioPairingPlayer, {
        pairing: {
          pairingKey: 'P-01',
          domain: 'THEORY',
          subjectCode: '90006',
          subjectTitle: '職業安全衛生共同科目',
          taskNumber: null,
          pdfFile: '900060A10.pdf',
          pdfVersionTag: 'A10',
          audioFile: '900060A19.mp3',
          publishedAudioRel: 'audio/theory/900060A19-web.mp3',
          audioVersionTag: 'A19',
          status: 'PROBABLE',
          manualReviewRequired: true,
          evidence: '已配對 90006 有聲朗讀教材',
          audioMeta: {
            publishedBytes: 20866031,
            publishedDurationSec: 2608,
          },
        },
        audioAsset: {
          assetKey: 'audio-theory-900060a19-web.mp3',
          category: 'THEORY_AUDIO',
          title: '90006 共同科目有聲朗讀',
          description: '90006 朗讀',
          taskNumber: null,
          subjectCode: '90006',
          fileName: '900060A19-web.mp3',
          mimeType: 'audio/mpeg',
          fileSizeBytes: 20866031,
          sha256: '774692AC',
          storageKey: 'audio/theory/900060A19-web.mp3',
          mimeMismatchDetected: false,
          contentUrl: '/api/resources/assets/audio-theory-900060a19-web.mp3/content',
          downloadUrl: '/api/resources/assets/audio-theory-900060a19-web.mp3/content?download=1',
        },
      })
    );

    expect(html).toContain('900060A19-web.mp3');
    expect(html).toContain('下載音訊檔案');
    expect(html).toContain('data-testid="audio-waveform-player"');
  });

  it('prevents navigation to raw JSON error pages when audio download preflight returns HTTP 404 or 401', async () => {
    const origFetch = globalThis.fetch;

    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      new Response(null, { status: 404 })
    ) as any;

    try {
      const r404 = await downloadResourceSafely(
        'https://code-to-know-staging-api.onrender.com/api/resources/assets/audio-theory-900060a19-web.mp3/content?download=1',
        '900060A19-web.mp3'
      );
      expect(r404.ok).toBe(false);
      expect(r404.status).toBe(404);
      expect(r404.message).toContain('找不到音訊檔案（HTTP 404）');
    } finally {
      globalThis.fetch = origFetch;
    }

    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      new Response(null, { status: 401 })
    ) as any;

    try {
      const r401 = await downloadResourceSafely(
        'https://code-to-know-staging-api.onrender.com/api/resources/assets/starter-zip-task-1/content?download=1',
        'task-1.zip'
      );
      expect(r401.ok).toBe(false);
      expect(r401.status).toBe(401);
      expect(r401.message).toContain('需要授權或登入後存取');
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('triggers anchor download when preflight HEAD succeeds with HTTP 200', async () => {
    const origFetch = globalThis.fetch;
    const origDoc = (globalThis as any).document;
    const clickSpy = vi.fn();
    const fakeAnchor = { href: '', download: '', rel: '', click: clickSpy };

    (globalThis as any).document = {
      createElement: vi.fn(() => fakeAnchor),
      body: {
        appendChild: vi.fn(),
        removeChild: vi.fn(),
      },
    };
    globalThis.fetch = vi.fn().mockResolvedValueOnce(new Response(null, { status: 200 })) as any;

    try {
      const res = await downloadResourceSafely(
        'http://localhost:4001/api/resources/assets/audio-theory-900060a19-web.mp3/content?download=1',
        '900060A19-web.mp3'
      );
      expect(res.ok).toBe(true);
      expect(res.status).toBe(200);
      expect(fakeAnchor.download).toBe('900060A19-web.mp3');
      expect(clickSpy).toHaveBeenCalledTimes(1);
    } finally {
      globalThis.fetch = origFetch;
      (globalThis as any).document = origDoc;
    }
  });
});
