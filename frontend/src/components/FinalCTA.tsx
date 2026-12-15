import React from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNavigation } from '../context/NavigationContext';
import { NeonGlowButton, SplitTextHover } from './motion/ExtendedMotionKit';

export const FinalCTA: React.FC = () => {
  const { openAuth } = useAuth();
  const { navigate } = useNavigation();

  return (
    <section className="section-padding" style={{ backgroundColor: 'var(--surface-base)', position: 'relative' }}>
      <div className="container">
        <div
          style={{
            backgroundColor: 'var(--color-brand-charcoal)',
            borderRadius: 'var(--radius-xl)',
            padding: 'var(--space-16) var(--space-8)',
            textAlign: 'center',
            position: 'relative',
            overflow: 'hidden',
            boxShadow: 'var(--shadow-xl)',
          }}
          className="cta-banner"
        >
          {/* Subtle Golden Ambient Light */}
          <div
            style={{
              position: 'absolute',
              top: '-50%',
              left: '50%',
              transform: 'translateX(-50%)',
              width: '600px',
              height: '300px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(189, 167, 126, 0.25) 0%, rgba(38, 52, 61, 0) 70%)',
              pointerEvents: 'none',
            }}
          />

          <div
            data-testid="final-cta-stack"
            style={{
              position: 'relative',
              zIndex: 1,
              maxWidth: '680px',
              margin: '0 auto',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '16px',
            }}
          >
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <Sparkles size={14} color="var(--color-brand-gold)" />
              <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--color-brand-gold)', letterSpacing: '0.15em', textTransform: 'uppercase' }}>
                LEARN BEYOND LIMITS // 學無止境
              </span>
            </div>

            <h2 style={{ fontSize: 'clamp(2rem, 3.5vw, 2.75rem)', fontWeight: 700, color: '#FFFFFF', lineHeight: 1.3, margin: 0, letterSpacing: '-0.02em' }}>
              <SplitTextHover text="學習開新頁，程式玩出新境界" />
            </h2>

            <p style={{ fontSize: 'var(--font-size-md)', color: 'var(--color-brand-sand)', lineHeight: 1.8, margin: '0 0 12px 0' }}>
              從網頁設計丙級（17300）學科觀念打底，到五大術科題組沙盒與全真模擬考實戰。自主學習 × 知識創造的未來，現在即可開始練習。
            </p>

            <div
              data-testid="final-cta-actions"
              style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '16px', flexWrap: 'wrap', width: '100%' }}
            >
              <NeonGlowButton
                type="button"
                className="btn btn-gold btn-lg btn-mobile-full ctk-btn-shine"
                style={{
                  backgroundColor: 'var(--color-brand-gold, #BDA77E)',
                  color: '#1E293B',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                }}
                onClick={() => openAuth('register')}
              >
                <span>立即免費開始學習</span>
                <ArrowRight size={16} aria-hidden="true" />
              </NeonGlowButton>
              <button
                type="button"
                className="btn btn-outline btn-lg btn-mobile-full"
                style={{
                  borderColor: 'rgba(217, 210, 196, 0.55)',
                  backgroundColor: 'rgba(255, 255, 255, 0.06)',
                  color: '#FFFFFF',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                }}
                onClick={() => navigate('#user-guide')}
              >
                <span>閱讀平台使用指南</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @media (max-width: 639px) {
          .cta-banner {
            padding: var(--space-10) var(--space-4) !important;
          }
        }
      `}</style>
    </section>
  );
};
