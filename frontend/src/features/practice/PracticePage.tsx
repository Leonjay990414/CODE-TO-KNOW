import React, { useEffect, useState } from 'react';
import { useAuth, useRouter } from '../../app/providers';
import { apiRequest } from '../../lib/api';
import { Badge, Button, EmptyState, GlassCard, Input } from '../../components/ui/Primitives';

export const PracticePage: React.FC = () => {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const [banks, setBanks] = useState<any[]>([]);
  const [selectedBankId, setSelectedBankId] = useState('');
  const [session, setSession] = useState<any | null>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [idx, setIdx] = useState(0);
  const [answer, setAnswer] = useState('');
  const [feedback, setFeedback] = useState<any | null>(null);
  const [wrongRecords, setWrongRecords] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    void apiRequest<{ banks: any[] }>('/api/v1/question-banks').then((d) => {
      setBanks(d.banks);
      if (d.banks[0]) setSelectedBankId(d.banks[0].id);
    });
    void apiRequest<{ records: any[] }>('/api/v1/practice/wrong-questions').then((d) =>
      setWrongRecords(d.records)
    );
  }, [user]);

  if (!user) {
    return (
      <EmptyState
        title="請先登入以開始練習與模擬測驗"
        description="系統會自動保存作答紀錄、錯題複習排程與知識點掌握程度。"
        action={<Button onClick={() => navigate('/login')}>前往登入</Button>}
      />
    );
  }

  const startPractice = async () => {
    const data = await apiRequest<{ session: any; questions: any[] }>('/api/v1/practice/sessions', {
      method: 'POST',
      body: JSON.stringify({ bankId: selectedBankId || undefined, count: 10 }),
    });
    setSession(data.session);
    setQuestions(data.questions);
    setIdx(0);
    setAnswer('');
    setFeedback(null);
  };

  const submitAnswer = async () => {
    if (!session || !questions[idx] || !answer.trim()) return;
    const res = await apiRequest(`/api/v1/practice/sessions/${session.id}/answer`, {
      method: 'POST',
      body: JSON.stringify({ questionId: questions[idx].id, userAnswer: answer }),
    });
    setFeedback(res);
  };

  const currentQ = questions[idx];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div>
        <Badge tone="mint">練習與模擬考</Badge>
        <h1 className="zhiq-page-title" style={{ marginTop: 8 }}>即時練習與錯題檢討</h1>
      </div>

      <GlassCard style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
        <select
          value={selectedBankId}
          onChange={(e) => setSelectedBankId(e.target.value)}
          style={{ padding: '10px 12px', borderRadius: 12, border: '1px solid #DCEAF3', minWidth: 220 }}
        >
          {banks.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title} ({b._count?.questions || 0} 題)
            </option>
          ))}
        </select>
        <Button onClick={startPractice} disabled={banks.length === 0}>
          開始練習
        </Button>
      </GlassCard>

      {currentQ && (
        <GlassCard>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
            <Badge tone="sky">第 {idx + 1} / {questions.length} 題</Badge>
            <span className="zhiq-muted" style={{ fontSize: 13 }}>{currentQ.chapter}</span>
          </div>
          <p style={{ fontSize: 18, fontWeight: 600, marginTop: 0 }}>{currentQ.stem}</p>
          <div style={{ display: 'flex', gap: 10, marginBottom: 12 }}>
            <Input placeholder="輸入您的答案" value={answer} onChange={(e) => setAnswer(e.target.value)} />
            <Button onClick={submitAnswer}>送出檢查</Button>
          </div>
          {feedback && (
            <div
              style={{
                padding: 12,
                borderRadius: 12,
                background: feedback.isCorrect ? '#DFF1E8' : '#FEE2E2',
                marginBottom: 12,
              }}
            >
              <strong>{feedback.isCorrect ? '回答正確！' : `回答不正確，正確答案：${feedback.correctAnswer}`}</strong>
              {feedback.explanation && <p style={{ margin: '6px 0 0', fontSize: 13 }}>{feedback.explanation}</p>}
            </div>
          )}
          {idx + 1 < questions.length && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setIdx((v) => v + 1);
                setAnswer('');
                setFeedback(null);
              }}
            >
              下一題
            </Button>
          )}
        </GlassCard>
      )}

      <GlassCard>
        <h3 style={{ margin: '0 0 10px' }}>待複習錯題 ({wrongRecords.length})</h3>
        {wrongRecords.length === 0 ? (
          <p className="zhiq-muted" style={{ margin: 0, fontSize: 14 }}>目前沒有待複習錯題。</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {wrongRecords.map((r) => (
              <div key={r.id} style={{ padding: 10, borderRadius: 10, background: '#EFF5F8', fontSize: 14 }}>
                <strong>{r.question?.stem}</strong>
                <div className="zhiq-muted" style={{ fontSize: 12 }}>錯誤次數：{r.wrongCount}</div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
};
