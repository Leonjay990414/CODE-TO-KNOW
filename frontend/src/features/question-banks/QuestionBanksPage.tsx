import React, { useEffect, useRef, useState } from 'react';
import { useAuth, useRouter } from '../../app/providers';
import { apiRequest } from '../../lib/api';
import { Badge, Button, EmptyState, ErrorState, GlassCard, Input, LoadingState, Textarea } from '../../components/ui/Primitives';
import { LightboxModal, StepProgressBar, useZhiqFadeUp } from '../../components/ui/MotionPrimitives';

export const QuestionBanksPage: React.FC = () => {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const gridRef = useRef<HTMLDivElement>(null);
  const [banks, setBanks] = useState<any[]>([]);
  const [visibilityFilter, setVisibilityFilter] = useState<'ALL' | 'PRIVATE' | 'CLASS' | 'PUBLIC'>('ALL');
  const [previewMaterial, setPreviewMaterial] = useState<any | null>(null);
  const [materials, setMaterials] = useState<any[]>([]);
  const [selectedBank, setSelectedBank] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [newBankTitle, setNewBankTitle] = useState('');
  const [newBankSubject, setNewBankSubject] = useState('綜合學科');
  const [matTitle, setMatTitle] = useState('');
  const [matText, setMatText] = useState('');
  const [matType, setMatType] = useState<'TXT' | 'PDF' | 'DOCX' | 'PPTX' | 'XLSX' | 'IMAGE'>('TXT');
  const [qStem, setQStem] = useState('');
  const [qAns, setQAns] = useState('');
  const [qExp, setQExp] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [bData, mData] = await Promise.all([
        apiRequest<{ banks: any[] }>('/api/v1/question-banks'),
        apiRequest<{ materials: any[] }>('/api/v1/materials'),
      ]);
      setBanks(bData.banks);
      setMaterials(mData.materials);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useZhiqFadeUp(gridRef, [banks.length, visibilityFilter]);

  useEffect(() => {
    if (user) void loadAll();
    else setLoading(false);
  }, [user]);

  if (!user) {
    return (
      <EmptyState
        title="請先登入以管理個人教材與題庫"
        description="登入後即可上傳多格式教材、產生待審核候選題，並建立私人或班級題庫。"
        action={<Button onClick={() => navigate('/login')}>前往登入</Button>}
      />
    );
  }

  const handleCreateBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBankTitle.trim()) return;
    await apiRequest('/api/v1/question-banks', {
      method: 'POST',
      body: JSON.stringify({ title: newBankTitle, subject: newBankSubject, visibility: 'PRIVATE' }),
    });
    setNewBankTitle('');
    await loadAll();
  };

  const handleImportMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matTitle.trim()) return;
    const res = await apiRequest<{ material: any }>('/api/v1/materials', {
      method: 'POST',
      body: JSON.stringify({
        title: matTitle,
        sourceType: matType,
        originalName: `${matTitle}.${matType.toLowerCase()}`,
        contentText: matText,
      }),
    });
    setMatTitle('');
    setMatText('');
    await apiRequest(`/api/v1/materials/${res.material.id}/extract-questions`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    await loadAll();
  };

  const openBankDetail = async (id: string) => {
    const data = await apiRequest<{ bank: any }>(`/api/v1/question-banks/${id}`);
    setSelectedBank(data.bank);
  };

  const handleReviewCandidate = async (questionId: string, decision: 'APPROVED' | 'REJECTED') => {
    if (!selectedBank) return;
    await apiRequest(`/api/v1/question-banks/${selectedBank.id}/candidates/review`, {
      method: 'POST',
      body: JSON.stringify({ questionId, decision }),
    });
    await openBankDetail(selectedBank.id);
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBank || !qStem.trim() || !qAns.trim()) return;
    await apiRequest(`/api/v1/question-banks/${selectedBank.id}/questions`, {
      method: 'POST',
      body: JSON.stringify({
        type: 'SHORT_ANSWER',
        stem: qStem,
        correctAnswer: qAns,
        explanation: qExp,
      }),
    });
    setQStem('');
    setQAns('');
    setQExp('');
    await openBankDetail(selectedBank.id);
  };

  const filteredBanks = banks.filter((b) =>
    visibilityFilter === 'ALL' ? true : b.visibility === visibilityFilter
  );
  const importStep = selectedBank ? 2 : materials.length > 0 ? 1 : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div>
          <Badge tone="sky">教材與題庫中心</Badge>
          <h1 className="zhiq-page-title" style={{ marginTop: 8 }}>個人題庫與教材匯入</h1>
        </div>
        <StepProgressBar steps={['匯入教材', '審核候選題', '管理正式題庫']} currentStep={importStep} />
      </div>

      {error && <ErrorState message={error} onRetry={loadAll} />}
      {loading && <LoadingState />}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18 }}>
        <GlassCard>
          <h3 style={{ margin: '0 0 12px' }}>1. 匯入教材並自動擷取候選題</h3>
          <form onSubmit={handleImportMaterial} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Input placeholder="教材標題" required value={matTitle} onChange={(e) => setMatTitle(e.target.value)} />
            <select
              value={matType}
              onChange={(e) => setMatType(e.target.value as any)}
              style={{ padding: '9px 12px', borderRadius: 12, border: '1px solid #DCEAF3' }}
            >
              <option value="TXT">TXT 純文字</option>
              <option value="PDF">PDF 文件</option>
              <option value="DOCX">DOCX Word</option>
              <option value="PPTX">PPTX 簡報</option>
              <option value="XLSX">XLSX 試算表</option>
              <option value="IMAGE">JPG / PNG 圖片</option>
            </select>
            <Textarea rows={4} placeholder="貼上教材內容或重點題目（AI 候選題將進入 PENDING_REVIEW 待審核）" value={matText} onChange={(e) => setMatText(e.target.value)} />
            <Button type="submit">匯入並產生候選題</Button>
          </form>
        </GlassCard>

        <GlassCard>
          <h3 style={{ margin: '0 0 12px' }}>2. 建立空白題庫</h3>
          <form onSubmit={handleCreateBank} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Input placeholder="題庫名稱" required value={newBankTitle} onChange={(e) => setNewBankTitle(e.target.value)} />
            <Input placeholder="科目分類（如：資訊科學、英文）" value={newBankSubject} onChange={(e) => setNewBankSubject(e.target.value)} />
            <Button type="submit" variant="secondary">建立私人題庫</Button>
          </form>
          <p className="zhiq-muted" style={{ fontSize: 12, marginBottom: 8, marginTop: 12 }}>
            已匯入教材數：{materials.length} 份
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {materials.slice(0, 6).map((m) => (
              <Button key={m.id} size="sm" variant="ghost" onClick={() => setPreviewMaterial(m)}>
                預覽：{m.title}
              </Button>
            ))}
          </div>
        </GlassCard>
      </div>

      {/* #208 Filterable Grid Controls */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <span className="zhiq-muted" style={{ fontSize: 13 }}>篩選題庫：</span>
        {(['ALL', 'PRIVATE', 'CLASS', 'PUBLIC'] as const).map((f) => (
          <Button
            key={f}
            size="sm"
            variant={visibilityFilter === f ? 'primary' : 'ghost'}
            onClick={() => setVisibilityFilter(f)}
          >
            {f === 'ALL' ? '全部' : f}
          </Button>
        ))}
      </div>

      <div ref={gridRef} className="bento-grid">
        {filteredBanks.map((b) => (
          <GlassCard key={b.id} data-animate="fade-up" hover className="col-span-4">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Badge tone="neutral">{b.visibility}</Badge>
              <span className="zhiq-muted" style={{ fontSize: 12 }}>{b._count?.questions || 0} 題</span>
            </div>
            <h3 style={{ margin: '10px 0 4px', fontSize: 17 }}>{b.title}</h3>
            <p className="zhiq-muted" style={{ margin: '0 0 12px', fontSize: 13 }}>{b.subject}</p>
            <Button size="sm" variant="secondary" onClick={() => openBankDetail(b.id)}>
              管理與審核題目
            </Button>
          </GlassCard>
        ))}
      </div>

      {selectedBank && (
        <GlassCard style={{ background: 'rgba(255,255,255,0.9)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <h2 className="zhiq-section-title" style={{ margin: 0 }}>{selectedBank.title} — 題目管理</h2>
            <Button size="sm" variant="ghost" onClick={() => setSelectedBank(null)}>關閉</Button>
          </div>

          <form onSubmit={handleAddQuestion} style={{ display: 'grid', gap: 8, marginBottom: 18 }}>
            <Input placeholder="新增題幹" value={qStem} onChange={(e) => setQStem(e.target.value)} />
            <Input placeholder="標準答案" value={qAns} onChange={(e) => setQAns(e.target.value)} />
            <Input placeholder="解析說明（選填）" value={qExp} onChange={(e) => setQExp(e.target.value)} />
            <div><Button size="sm" type="submit">新增正式題目</Button></div>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(selectedBank.questions || []).map((q: any) => (
              <div key={q.id} style={{ padding: 12, borderRadius: 12, border: '1px solid #DCEAF3', background: '#F7F9FB' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
                  <Badge tone={q.reviewStatus === 'APPROVED' ? 'mint' : q.reviewStatus === 'PENDING_REVIEW' ? 'lavender' : 'neutral'}>
                    {q.reviewStatus}
                  </Badge>
                  <span className="zhiq-muted" style={{ fontSize: 12 }}>{q.chapter}</span>
                </div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>{q.stem}</div>
                <div className="zhiq-muted" style={{ fontSize: 13 }}>答案：{q.answer?.correctAnswer}</div>
                {q.reviewStatus === 'PENDING_REVIEW' && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <Button size="sm" onClick={() => handleReviewCandidate(q.id, 'APPROVED')}>核准寫入正式題庫</Button>
                    <Button size="sm" variant="danger" onClick={() => handleReviewCandidate(q.id, 'REJECTED')}>退回</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </GlassCard>
      )}
      <LightboxModal
        open={Boolean(previewMaterial)}
        title={previewMaterial ? `教材預覽：${previewMaterial.title}` : ''}
        onClose={() => setPreviewMaterial(null)}
        content={
          previewMaterial && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <Badge tone="sky">{previewMaterial.sourceType} · {previewMaterial.subject}</Badge>
              <pre style={{ whiteSpace: 'pre-wrap', background: '#F7F9FB', padding: 14, borderRadius: 12, fontSize: 13.5, margin: 0 }}>
                {previewMaterial.extractedText || '（無文字摘要內容）'}
              </pre>
            </div>
          )
        }
      />
    </div>
  );
};
