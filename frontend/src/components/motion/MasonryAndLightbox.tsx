import React, { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, X, ZoomIn, FileCode2, Download } from 'lucide-react';
import { gsap, ScrollTrigger, ensureGsapRegistered, useGsapContext, usePrefersReducedMotion } from '../../utils/motion';

export interface MasonryAssetCardItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  imageUrl?: string;
  aspectHint?: 'square' | 'tall' | 'wide';
  onAction?: () => void;
  actionLabel?: string;
  canLightbox?: boolean;
}

/* ============================================================================
 * 10｜Swipe Down to Dismiss — 從縮圖位置平滑放大，下滑 >15% 或甩動飛回縮圖
 * ============================================================================ */
export interface ActiveLightboxImage {
  src: string;
  title: string;
  subtitle?: string;
  originRect: { left: number; top: number; width: number; height: number };
}

interface SwipeDownImageLightboxProps {
  activeImage: ActiveLightboxImage | null;
  onClose: () => void;
}

export const SwipeDownImageLightbox: React.FC<SwipeDownImageLightboxProps> = ({
  activeImage,
  onClose,
}) => {
  const backdropRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
    lastY: number;
    lastTime: number;
    velocityY: number;
  }>({
    dragging: false,
    startX: 0,
    startY: 0,
    currentX: 0,
    currentY: 0,
    lastY: 0,
    lastTime: 0,
    velocityY: 0,
  });
  const [imgFailed, setImgFailed] = useState(false);
  const reducedMotion = usePrefersReducedMotion();

  const computeTargetRect = () => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
    const targetWidth = Math.min(vw, Math.max(320, vw * 0.92));
    const targetHeight = Math.min(vh * 0.72, targetWidth * 0.78);
    return {
      left: (vw - targetWidth) / 2,
      top: (vh - targetHeight) / 2,
      width: targetWidth,
      height: targetHeight,
    };
  };

  useEffect(() => {
    if (!activeImage || !frameRef.current || !backdropRef.current) return;
    setImgFailed(false);
    ensureGsapRegistered();

    const target = computeTargetRect();
    const { originRect } = activeImage;

    gsap.set(backdropRef.current, { opacity: 0 });
    gsap.set(frameRef.current, {
      left: originRect.left,
      top: originRect.top,
      width: originRect.width,
      height: originRect.height,
      borderRadius: 12,
      x: 0,
      y: 0,
      scale: 1,
    });

    gsap.to(backdropRef.current, {
      opacity: 1,
      duration: reducedMotion ? 0 : 0.35,
      ease: 'power2.out',
    });

    gsap.to(frameRef.current, {
      left: target.left,
      top: target.top,
      width: target.width,
      height: target.height,
      borderRadius: 0,
      duration: reducedMotion ? 0 : 0.42,
      ease: 'power3.out',
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        animateDismissBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeImage]);

  const animateDismissBack = () => {
    if (!activeImage || !frameRef.current || !backdropRef.current) {
      onClose();
      return;
    }

    if (reducedMotion) {
      onClose();
      return;
    }

    const frameEl = frameRef.current;
    const currentBounds = frameEl.getBoundingClientRect();

    // Normalize current transformed rect back to left/top/width/height before flying to originRect
    gsap.set(frameEl, {
      left: currentBounds.left,
      top: currentBounds.top,
      width: currentBounds.width,
      height: currentBounds.height,
      x: 0,
      y: 0,
      scale: 1,
    });

    gsap.to(backdropRef.current, { opacity: 0, duration: 0.32, ease: 'power2.in' });
    gsap.to(frameEl, {
      left: activeImage.originRect.left,
      top: activeImage.originRect.top,
      width: activeImage.originRect.width,
      height: activeImage.originRect.height,
      borderRadius: 12,
      duration: 0.36,
      ease: 'power3.inOut',
      onComplete: onClose,
    });
  };

  if (!activeImage) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStateRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      currentX: 0,
      currentY: 0,
      lastY: e.clientY,
      lastTime: performance.now(),
      velocityY: 0,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st.dragging || !frameRef.current || !backdropRef.current) return;

    const now = performance.now();
    const dt = Math.max(1, now - st.lastTime);
    st.velocityY = (e.clientY - st.lastY) / dt;
    st.lastY = e.clientY;
    st.lastTime = now;

    const rawDx = e.clientX - st.startX;
    const rawDy = e.clientY - st.startY;
    // Strong upward resistance, smooth downward drag
    const effectiveY = rawDy < 0 ? rawDy * 0.22 : rawDy;
    const vh = window.innerHeight || 768;
    const progress = Math.max(0, Math.min(1, effectiveY / (vh * 0.55)));
    const scale = Math.max(0.6, 1 - progress * 0.4);
    const backdropOpacity = Math.max(0.15, 1 - progress * 0.85);

    st.currentX = rawDx * 0.5;
    st.currentY = effectiveY;

    gsap.set(frameRef.current, { x: st.currentX, y: effectiveY, scale });
    gsap.set(backdropRef.current, { opacity: backdropOpacity });
  };

  const handlePointerUp = () => {
    const st = dragStateRef.current;
    if (!st.dragging) return;
    st.dragging = false;

    const vh = window.innerHeight || 768;
    const passedDistance = st.currentY > vh * 0.15;
    const passedVelocity = st.velocityY > 0.55 && st.currentY > 24;

    if (passedDistance || passedVelocity) {
      animateDismissBack();
      return;
    }

    if (frameRef.current && backdropRef.current) {
      gsap.to(frameRef.current, {
        x: 0,
        y: 0,
        scale: 1,
        duration: 0.42,
        ease: 'elastic.out(1, 0.72)',
      });
      gsap.to(backdropRef.current, { opacity: 1, duration: 0.25 });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`全螢幕圖片預覽：${activeImage.title}`}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1500,
        touchAction: 'none',
      }}
    >
      <div
        ref={backdropRef}
        onClick={animateDismissBack}
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: 'rgba(10, 14, 18, 0.94)',
        }}
      />

      <button
        type="button"
        onClick={animateDismissBack}
        aria-label="關閉圖片檢視"
        style={{
          position: 'fixed',
          top: '18px',
          right: '18px',
          zIndex: 1505,
          width: '44px',
          height: '44px',
          borderRadius: '50%',
          border: '1px solid rgba(255,255,255,0.28)',
          backgroundColor: 'rgba(38,52,61,0.75)',
          color: '#FFFFFF',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
        }}
      >
        <X size={20} />
      </button>

      <div
        ref={frameRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{
          position: 'fixed',
          zIndex: 1502,
          overflow: 'hidden',
          backgroundColor: '#111827',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'grab',
          userSelect: 'none',
        }}
      >
        {!imgFailed ? (
          <img
            src={activeImage.src}
            alt={activeImage.title}
            draggable={false}
            onError={() => setImgFailed(true)}
            style={{ width: '100%', height: '100%', objectFit: 'contain' }}
          />
        ) : (
          <div style={{ color: '#CBD5E1', textAlign: 'center', padding: '24px' }}>
            <ImageIcon size={36} style={{ marginBottom: '8px' }} />
            <div>圖片預覽載入失敗（可改以下載原檔檢視）</div>
          </div>
        )}
      </div>

      {/* Bottom drag pill handle + hint */}
      <div
        style={{
          position: 'fixed',
          bottom: '22px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 1504,
          textAlign: 'center',
          pointerEvents: 'none',
          color: '#F5F2EA',
        }}
      >
        <div
          style={{
            width: '46px',
            height: '5px',
            borderRadius: '999px',
            backgroundColor: 'rgba(255, 255, 255, 0.55)',
            margin: '0 auto 8px auto',
          }}
        />
        <div style={{ fontSize: '12px', fontWeight: 600 }}>
          {activeImage.title} · 向下拖曳或按 Esc 關閉
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 04｜Masonry Cascade — 三欄高低錯落瀑布流，依閱讀順序彈跳落下
 * ============================================================================ */
interface MasonryAssetGalleryProps {
  items: MasonryAssetCardItem[];
  heading?: string;
}

export const MasonryAssetGallery: React.FC<MasonryAssetGalleryProps> = ({ items, heading }) => {
  const scopeRef = useRef<HTMLDivElement>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [lightboxImage, setLightboxImage] = useState<ActiveLightboxImage | null>(null);

  useGsapContext(
    scopeRef,
    () => {
      const cardEls = gsap.utils.toArray<HTMLElement>('.ctk-masonry-item');
      if (cardEls.length === 0) return;

      const animateCascade = () => {
        gsap.fromTo(
          cardEls,
          {
            y: -30,
            opacity: 0,
            rotation: () => gsap.utils.random(-5, 5),
          },
          {
            y: 0,
            opacity: 1,
            rotation: 0,
            duration: 0.55,
            stagger: 0.09,
            ease: 'back.out(1.4)',
            clearProps: 'transform',
          }
        );
      };

      ScrollTrigger.create({
        trigger: scopeRef.current,
        start: 'top 86%',
        once: true,
        onEnter: animateCascade,
      });
    },
    [items.length]
  );

  const openLightboxFromTarget = (item: MasonryAssetCardItem, targetEl: HTMLElement) => {
    if (!item.imageUrl || failedImages[item.id]) {
      item.onAction?.();
      return;
    }
    const imgEl = targetEl.querySelector('img') || targetEl;
    const rect = imgEl.getBoundingClientRect();
    setLightboxImage({
      src: item.imageUrl,
      title: item.title,
      subtitle: item.subtitle,
      originRect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
    });
  };

  return (
    <div ref={scopeRef}>
      {heading && (
        <div style={{ fontSize: '13px', fontWeight: 700, color: '#26343D', marginBottom: '12px' }}>
          {heading}
        </div>
      )}

      <div className="ctk-masonry-grid">
        {items.map((item) => {
          const isImg = Boolean(item.imageUrl) && !failedImages[item.id];
          const minThumbH =
            item.aspectHint === 'tall' ? 168 : item.aspectHint === 'wide' ? 108 : 136;

          return (
            <div
              key={item.id}
              className="ctk-masonry-item card"
              style={{
                padding: '10px',
                borderRadius: '14px',
                backgroundColor: '#FFFFFF',
                border: '1px solid var(--border-subtle)',
              }}
            >
              {item.imageUrl ? (
                <button
                  type="button"
                  onClick={(e) => openLightboxFromTarget(item, e.currentTarget)}
                  aria-label={`放大預覽 ${item.title}`}
                  style={{
                    width: '100%',
                    borderRadius: '10px',
                    overflow: 'hidden',
                    border: 'none',
                    padding: 0,
                    cursor: isImg ? 'zoom-in' : 'pointer',
                    position: 'relative',
                    backgroundColor: '#F5F2EA',
                    display: 'block',
                  }}
                >
                  {isImg ? (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      loading="lazy"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                      }
                      style={{
                        width: '100%',
                        height: `${minThumbH}px`,
                        objectFit: 'cover',
                        display: 'block',
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        height: `${minThumbH}px`,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#526B7B',
                        fontSize: '12px',
                        gap: '6px',
                      }}
                    >
                      <ImageIcon size={24} />
                      <span>預覽圖載入失敗（點擊可切換開啟）</span>
                    </div>
                  )}
                  <span
                    style={{
                      position: 'absolute',
                      right: '8px',
                      bottom: '8px',
                      width: '26px',
                      height: '26px',
                      borderRadius: '50%',
                      backgroundColor: 'rgba(38, 52, 61, 0.78)',
                      color: '#FFFFFF',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <ZoomIn size={13} />
                  </span>
                </button>
              ) : (
                <div
                  style={{
                    height: `${minThumbH - 24}px`,
                    borderRadius: '10px',
                    background: 'linear-gradient(135deg, #F5F2EA 0%, #D9E2EA 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#526B7B',
                  }}
                >
                  <FileCode2 size={28} />
                </div>
              )}

              <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                  <span className="badge badge-gold" style={{ fontSize: '10px', padding: '2px 7px' }}>
                    {item.badge}
                  </span>
                  {item.onAction && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={item.onAction}
                      style={{ fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      <Download size={11} />
                      <span>{item.actionLabel || '開啟'}</span>
                    </button>
                  )}
                </div>
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#26343D', overflowWrap: 'anywhere' }}>
                  {item.title}
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                  {item.subtitle}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <SwipeDownImageLightbox activeImage={lightboxImage} onClose={() => setLightboxImage(null)} />
    </div>
  );
};
