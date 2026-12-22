import React from 'react';
import { BookOpen, BrainCircuit, CheckCircle2, Compass, GraduationCap, Sparkles } from 'lucide-react';
import { useAuth, useRouter } from '../../app/providers';
import { Badge, Button, GlassCard } from '../../components/ui/Primitives';

export const HomePage: React.FC = () => {
  const { navigate } = useRouter();
  const { user } = useAuth();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>
      <section
        className="zhiq-panel"
        style={{
          padding: '44px 32px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 28,
          alignItems: 'center',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <Badge tone="lavender">AI-Powered Personal Learning Platform</Badge>
          </div>
          <h1 className="zhiq-hero-title">
            問題有去處，
            <br />
            學習更知趣。
          </h1>
          <p className="zhiq-muted" style={{ margin: 0, fontSize: 16, maxWidth: 540 }}>
            知趣 ZHIQ 將個人教材匯入、AI 題庫建置、即時練習與模擬考試、知識地圖掌握度分析與多輪 AI 學習助理整合在同一個柔霧淺色學習空間。
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
            {user ? (
              <>
                <Button onClick={() => navigate('/question-banks')}>前往題庫中心</Button>
                <Button variant="secondary" onClick={() => navigate('/learning')}>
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

        <GlassCard style={{ background: 'rgba(220, 234, 243, 0.42)' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <strong style={{ fontSize: 16 }}>學習閉環一次打通</strong>
            {[
              '1. 匯入 PDF / DOCX / TXT 教材並擷取重點段落',
              '2. AI 產生待審核候選題，經人工確認寫入正式題庫',
              '3. 隨機練習、計時模擬考與間隔複習錯題追蹤',
              '4. 依實作答紀錄更新個人知識地圖與 AI 診斷建議',
            ].map((step) => (
              <div key={step} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
                <CheckCircle2 size={16} color="#2D6A4F" />
                <span>{step}</span>
              </div>
            ))}
          </div>
        </GlassCard>
      </section>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 18 }}>
        {[
          {
            icon: <BookOpen size={20} />,
            title: '教材匯入與題庫中心',
            desc: '支援多元格式教材匯入、候選題人工審核、章節標籤分類與權限分享。',
            path: '/question-banks',
            tone: 'sky' as const,
          },
          {
            icon: <Sparkles size={20} />,
            title: '練習與模擬考試',
            desc: '自訂題數、難度與考試計時，交卷後自動批改並彙整錯題複習排程。',
            path: '/practice',
            tone: 'mint' as const,
          },
          {
            icon: <BrainCircuit size={20} />,
            title: 'AI 學習助理 (RAG)',
            desc: '支援多輪對話與個人教材段落引用，引導獨立思考而非直接代答。',
            path: '/ai-assistant',
            tone: 'lavender' as const,
          },
          {
            icon: <Compass size={20} />,
            title: 'AI 個人知識地圖',
            desc: '將知識點視覺化連線，依照練習與測驗表現動態更新掌握程度。',
            path: '/knowledge-map',
            tone: 'sky' as const,
          },
          {
            icon: <GraduationCap size={20} />,
            title: '教師班級中心',
            desc: '經審核之教育者可建立班級、發放限期邀請碼、指派作業並查看班級分析。',
            path: '/teacher',
            tone: 'mint' as const,
          },
        ].map((card) => (
          <GlassCard key={card.title} hover style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Badge tone={card.tone}>{card.icon}</Badge>
            <h3 style={{ margin: '4px 0 0', fontSize: 17 }}>{card.title}</h3>
            <p className="zhiq-muted" style={{ margin: 0, fontSize: 14, flex: 1 }}>
              {card.desc}
            </p>
            <div>
              <Button size="sm" variant="ghost" onClick={() => navigate(card.path)}>
                前往使用
              </Button>
            </div>
          </GlassCard>
        ))}
      </section>
    </div>
  );
};
