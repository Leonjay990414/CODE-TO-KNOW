import React, { useEffect, useState } from 'react';
import {
  gsap,
  ensureGsapRegistered,
  usePrefersReducedMotion,
} from '../../utils/motion';

ensureGsapRegistered();

/* ============================================================================
 * 26｜Aurora Gradient — 流動光暈漸層背景 (Warm Ivory / Misty Slate / Gold)
 * Wraps the existing Hero seamlessly without mutating user-edited Hero copy.
 * ============================================================================ */
export const HeroAuroraStage: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const reducedMotion = usePrefersReducedMotion();
  const stageRef = React.useRef<HTMLDivElement>(null);

  // 27｜Z-pattern Reveal — runs once cleanly on initial mount over Hero's real elements
  useEffect(() => {
    const el = stageRef.current;
    if (!el || reducedMotion) return;
    // Prevent replaying animation on tab re-visits within the same session
    const w = window as unknown as { __ctkHeroZRevealed?: boolean };
    if (w.__ctkHeroZRevealed) return;

    const ctx = gsap.context(() => {
      const targets = [
        el.querySelector('.badge-neutral'),
        el.querySelector('h1'),
        el.querySelector('.hero-description'),
        el.querySelector('.hero-demo-card, .hero-visual-panel, [data-hero-visual]'),
        el.querySelector('.hero-cta-group'),
        el.querySelector('.hero-trust-row'),
      ].filter((n): n is Element => Boolean(n));

      if (targets.length === 0) return;

      gsap.fromTo(
        targets,
        { opacity: 0, y: 12 },
        {
          opacity: 1,
          y: 0,
          duration: 0.55,
          stagger: 0.14,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
          onComplete: () => {
            w.__ctkHeroZRevealed = true;
          },
        }
      );
    }, stageRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <div ref={stageRef} className="ctk-hero-aurora-stage" data-testid="hero-aurora-zpattern-stage">
      {!reducedMotion && (
        <div className="ctk-aurora-layer" aria-hidden="true">
          <div className="ctk-aurora-orb ctk-aurora-orb-1" />
          <div className="ctk-aurora-orb ctk-aurora-orb-2" />
          <div className="ctk-aurora-orb ctk-aurora-orb-3" />
          <div className="ctk-aurora-orb ctk-aurora-orb-4" />
        </div>
      )}
      <div style={{ position: 'relative', zIndex: 1 }}>{children}</div>
    </div>
  );
};

/* ============================================================================
 * 29｜Marquee — 四層交替品牌學習關鍵字橫向跑馬燈
 * ============================================================================ */
const MARQUEE_TRACKS = [
  {
    id: 'row-1',
    direction: 'left' as const,
    durationSec: 26,
    fontSize: 'clamp(14px, 1.5vw, 18px)',
    color: '#26343D',
    items: ['LEARN BEYOND LIMITS.', 'CODE TO KNOW', '碼上學，學無止境。', '自主學習 × 知識創造的未來'],
  },
  {
    id: 'row-2',
    direction: 'right' as const,
    durationSec: 32,
    fontSize: 'clamp(16px, 2vw, 22px)',
    color: '#526B7B',
    items: ['HTML / CSS / JAVASCRIPT', '網頁設計丙級 17300', '五大術科實作題組', '學科 605 題與共同科目 519 題'],
  },
  {
    id: 'row-3',
    direction: 'left' as const,
    durationSec: 22,
    fontSize: 'clamp(13px, 1.35vw, 16px)',
    color: '#7C663D',
    items: ['學科練習', '術科實作', '全真模擬測驗', '學習歷程', '錯題複習與解析檢核'],
  },
  {
    id: 'row-4',
    direction: 'right' as const,
    durationSec: 29,
    fontSize: 'clamp(15px, 1.7vw, 20px)',
    color: '#3D6B58',
    items: ['104301 校園社團網', '104302 運動廣場網', '104303 國家公園網', '104304 網路購物網', '104305 書曼相簿網'],
  },
];

export const BrandMarqueeSection: React.FC = () => {
  return (
    <section
      className="ctk-marquee-section"
      aria-label="CODE TO KNOW 學習核心關鍵詞跑馬燈"
      data-testid="brand-marquee-section"
    >
      {MARQUEE_TRACKS.map((track) => {
        const lineText = `${track.items.join('   ·   ')}   ·   `;
        return (
          <div key={track.id} className="ctk-marquee-row">
            <div
              className={`ctk-marquee-track ${track.direction === 'right' ? 'is-reverse' : ''}`}
              style={{
                ['--marquee-duration' as any]: `${track.durationSec}s`,
                fontSize: track.fontSize,
                color: track.color,
              }}
            >
              <span className="ctk-marquee-chunk">{lineText}{lineText}</span>
              <span className="ctk-marquee-chunk" aria-hidden="true">{lineText}{lineText}</span>
            </div>
          </div>
        );
      })}
    </section>
  );
};

/* ============================================================================
 * 30｜Image Filled Text — LEARN BEYOND LIMITS 圖片填字主題橫幅
 * ============================================================================ */
export const ImageFilledBannerSection: React.FC = () => {
  const [imgOk, setImgOk] = useState(true);
  const bgUrl = './practical/104303/answer/images/0301.jpg';

  return (
    <section
      className="ctk-img-filled-section"
      aria-label="CODE TO KNOW 品牌標語視覺橫幅"
      data-testid="image-filled-text-section"
    >
      {/* Hidden preloader to detect real local image load and enable clean fallback if unavailable */}
      <img
        src={bgUrl}
        alt=""
        style={{ display: 'none' }}
        onError={() => setImgOk(false)}
      />
      <div className="container" style={{ textAlign: 'center' }}>
        <div
          style={{
            fontSize: '11px',
            fontWeight: 700,
            letterSpacing: '0.18em',
            color: '#526B7B',
            marginBottom: '10px',
          }}
        >
          CODE TO KNOW · 學習開新頁，程式玩出新境界
        </div>
        <h2
          className={`ctk-img-filled-text ${imgOk ? 'has-bg-image' : 'is-fallback-gradient'}`}
          style={
            imgOk
              ? { backgroundImage: `linear-gradient(rgba(38,52,61,0.18), rgba(38,52,61,0.18)), url('${bgUrl}')` }
              : undefined
          }
        >
          LEARN BEYOND LIMITS
        </h2>
        <p style={{ margin: '10px auto 0', maxWidth: '620px', fontSize: '14px', color: '#526B7B', lineHeight: 1.7 }}>
          碼上學，學無止境。以穩紮穩打的學科觀念與真機隔離實作沙盒，建立終身受用的程式素養。
        </p>
      </div>
    </section>
  );
};
