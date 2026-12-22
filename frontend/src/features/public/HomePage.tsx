import React, { useRef } from 'react';
import {
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  Compass,
  FileUp,
  GraduationCap,
  Layers,
  Sparkles,
} from 'lucide-react';
import { useAuth, useRouter } from '../../app/providers';
import { Badge, Button, GlassCard } from '../../components/ui/Primitives';
import { HeroParticleCanvas, useZhiqFadeUp } from '../../components/ui/MotionPrimitives';
import { ZhiqLogo } from '../../components/ui/ZhiqLogo';

export const HomePage: React.FC = () => {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const pageRef = useRef<HTMLDivElement>(null);

  useZhiqFadeUp(pageRef);

  return (
    <div ref={pageRef} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--section-gap)' }}>
      {/* Widescreen 12-Col Hero */}
      <section
        data-animate="fade-up"
        className="zhiq-panel"
        style={{
          position: 'relative',
          overflow: 'hidden',
          padding: 'clamp(28px, 4vw, 56px)',
        }}
      >
        <HeroParticleCanvas />
        <div className="bento-grid" style={{ position: 'relative', zIndex: 1, alignItems: 'center' }}>
          <div className="col-span-6" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <ZhiqLogo size="lg" showText={false} />
              <Badge tone="lavender">AI-Powered Personal Learning Platform</Badge>
            </div>
            <h1 className="zhiq-hero-title">
              問題有去處，
              <br />
              學習更知趣。
            </h1>
            <p className="zhiq-muted" style={{ margin: 0, fontSize: 17, maxWidth: 620 }}>
              知趣 ZHIQ 為自主學習者與教育者打造寬敞、清透的 AI 個人化學習空間。把教材轉成題庫、透過三欄式 AI 工作室釐清觀念，並在互動知識地圖中掌握每一步成長。
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 4 }}>
              {user ? (
                <>
                  <Button onClick={() => navigate('/question-banks')}>前往題庫中心</Button>
                  <Button variant="secondary" onClick={() => navigate('/ai-assistant')}>
                    開啟 AI 學習工作室
                  </Button>
                  <Button variant="ghost" onClick={() => navigate('/learning')}>
                    我的學習中心
                  </Button>
                </>
              ) : (
                <>
                  <Button onClick={() => navigate('/register')}>立即免費註冊</Button>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      window.location.href = '/api/v1/auth/google';
                    }}
                  >
                    使用 Google 帳號登入
                  </Button>
                  <Button variant="ghost" onClick={() => navigate('/features')}>
                    探索平台功能
                  </Button>
                </>
              )}
            </div>
          </div>

          <div className="col-span-6">
            <div className="bento-grid" style={{ gap: 14 }}>
              <GlassCard className="col-span-12" style={{ background: 'rgba(220, 234, 243, 0.52)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <strong style={{ fontSize: 16 }}>ZHIQ 智慧學習閉環</strong>
                  <Badge tone="mint">即時同步</Badge>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
                  {[
                    '1. 多格式教材匯入與重點切分',
                    '2. AI 候選題審核寫入正式題庫',
                    '3. 練習、計時模擬考與間隔複習',
                    '4. 知識地圖動態計算掌握度',
                  ].map((step) => (
                    <div key={step} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                      <CheckCircle2 size={16} color="#2D6A4F" />
                      <span>{step}</span>
                    </div>
                  ))}
                </div>
              </GlassCard>

              <GlassCard className="col-span-6" style={{ background: 'var(--accent-peach)' }}>
                <Badge tone="neutral">AI 三欄工作室</Badge>
                <div style={{ fontWeight: 700, fontSize: 16, marginTop: 8 }}>教材 × 對話 × 筆記</div>
                <p className="zhiq-muted" style={{ margin: '4px 0 0', fontSize: 13 }}>
                  蘇格拉底式引導與 RAG 教材來源引用，不直接代答。
                </p>
              </GlassCard>

              <GlassCard className="col-span-6" style={{ background: 'var(--accent-cyan)' }}>
                <Badge tone="sky">個人知識地圖</Badge>
                <div style={{ fontWeight: 700, fontSize: 16, marginTop: 8 }}>關聯節點追蹤</div>
                <p className="zhiq-muted" style={{ margin: '4px 0 0', fontSize: 13 }}>
                  依實際練習與模擬考正確率自動更新節點掌握程度。
                </p>
              </GlassCard>
            </div>
          </div>
        </div>
      </section>

      {/* Widescreen 12-Col Bento Feature Matrix */}
      <section className="bento-grid">
        <GlassCard
          data-animate="fade-up"
          hover
          className="col-span-8"
          style={{ background: 'linear-gradient(135deg, rgba(220,234,243,0.58), rgba(255,255,255,0.78))', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Badge tone="sky"><FileUp size={14} style={{ marginRight: 6 }} /> 教材匯入與 AI 題庫中心</Badge>
            <span className="zhiq-muted" style={{ fontSize: 12.5 }}>PDF / DOCX / PPTX / XLSX / TXT / 圖片</span>
          </div>
          <div>
            <h2 className="zhiq-section-title">把教材直接轉化為可練習題庫</h2>
            <p className="zhiq-muted" style={{ margin: 0 }}>
              所有由 AI 解析產生的候選題皆進入 <code style={{ fontFamily: 'var(--font-mono)' }}>PENDING_REVIEW</code> 人工確認區，經您核准後才寫入正式題庫，並保留原始教材來源與頁碼。
            </p>
          </div>
          <div>
            <Button size="sm" variant="secondary" onClick={() => navigate('/question-banks')}>
              <BookOpen size={15} /> 開啟題庫中心
            </Button>
          </div>
        </GlassCard>

        <GlassCard
          data-animate="fade-up"
          hover
          className="col-span-4"
          style={{ background: 'var(--accent-gold)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}
        >
          <Badge tone="neutral"><Sparkles size={14} style={{ marginRight: 6 }} /> 練習與模擬考</Badge>
          <div>
            <h3 style={{ margin: '0 0 6px', fontSize: 19 }}>即時回饋與計時模考</h3>
            <p className="zhiq-muted" style={{ margin: 0, fontSize: 14 }}>
              支援隨機出題、倒數交卷、錯題自動收錄與間隔複習排程。
            </p>
          </div>
          <div>
            <Button size="sm" variant="ghost" onClick={() => navigate('/practice')}>
              前往練習系統
            </Button>
          </div>
        </GlassCard>

        <GlassCard
          data-animate="fade-up"
          hover
          className="col-span-4"
          style={{ background: 'var(--brand-lavender)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}
        >
          <Badge tone="lavender"><BrainCircuit size={14} style={{ marginRight: 6 }} /> AI 學習工作室</Badge>
          <div>
            <h3 style={{ margin: '0 0 6px', fontSize: 19 }}>三欄式 RAG 對話</h3>
            <p className="zhiq-muted" style={{ margin: 0, fontSize: 14 }}>
              左側檢視個人教材、中間多輪對話、右側整理摘要與概念筆記。
            </p>
          </div>
          <div>
            <Button size="sm" variant="ghost" onClick={() => navigate('/ai-assistant')}>
              開啟 AI 工作室
            </Button>
          </div>
        </GlassCard>

        <GlassCard
          data-animate="fade-up"
          hover
          className="col-span-4"
          style={{ background: 'var(--brand-mint)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}
        >
          <Badge tone="mint"><Compass size={14} style={{ marginRight: 6 }} /> 個人知識地圖</Badge>
          <div>
            <h3 style={{ margin: '0 0 6px', fontSize: 19 }}>互動概念圖譜</h3>
            <p className="zhiq-muted" style={{ margin: 0, fontSize: 14 }}>
              支援拖曳檢視、掌握度色彩分級與一鍵進入弱項題庫練習。
            </p>
          </div>
          <div>
            <Button size="sm" variant="ghost" onClick={() => navigate('/knowledge-map')}>
              探索知識地圖
            </Button>
          </div>
        </GlassCard>

        <GlassCard
          data-animate="fade-up"
          hover
          className="col-span-4"
          style={{ background: 'rgba(255, 255, 255, 0.78)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}
        >
          <Badge tone="sky"><GraduationCap size={14} style={{ marginRight: 6 }} /> 教師班級與管理</Badge>
          <div>
            <h3 style={{ margin: '0 0 6px', fontSize: 19 }}>教師中心 × 權限治理</h3>
            <p className="zhiq-muted" style={{ margin: 0, fontSize: 14 }}>
              教育者須經管理員審核後方可建立班級、發放限期邀請碼與指派作業。
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button size="sm" variant="ghost" onClick={() => navigate('/teacher')}>
              <Layers size={14} /> 教師中心
            </Button>
          </div>
        </GlassCard>
      </section>
    </div>
  );
};
