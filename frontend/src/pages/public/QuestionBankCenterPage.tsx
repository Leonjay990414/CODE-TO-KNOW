import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Presentation,
  Search,
  Upload,
} from 'lucide-react';
import { Navbar } from '../../components/Navbar';
import { Footer } from '../../components/Footer';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  LoadingState,
  PageHeader,
} from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';

interface BankSummary {
  id: string;
  title: string;
  description: string;
  subject: string;
  visibility: 'private' | 'classroom' | 'public';
  questionCount: number;
  pendingCandidateCount: number;
  updatedAt: string;
}

interface BankQuestion {
  id: string;
  content: string;
  questionType: string;
  options?: Array<{ key: string; text: string }>;
  correctAnswer: string;
  explanation: string;
  category: string;
  difficulty: string;
  sourceMaterial: string;
  sourcePage?: number | null;
}

function inferFileFormat(fileName: string): string {
  const ext = fileName.split('.').pop()?.toUpperCase() || '';
  if (['PDF', 'DOCX', 'PPTX', 'XLSX', 'CSV', 'TXT', 'MD', 'JSON', 'XML', 'HTML'].includes(ext)) {
    return ext;
  }
  return 'FILE';
}

function formatIcon(format: string) {
  if (format === 'XLSX' || format === 'CSV') return <FileSpreadsheet size={14} />;
  if (format === 'PPTX') return <Presentation size={14} />;
  return <FileText size={14} />;
}

export const QuestionBankCenterPage: React.FC<{ onOpenTeacherApply?: () => void }> = ({
  onOpenTeacherApply,
}) => {
  const { user, openAuth } = useAuth();
  const { navigate } = useNavigation();
  const [banks, setBanks] = useState<BankSummary[]>([]);
  const [selectedBankId, setSelectedBankId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<BankQuestion[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFileFilter, setSelectedFileFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadBanks = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/generic-banks', { credentials: 'include' }).then((r) => r.json());
      if (res?.success) {
        const list: BankSummary[] = res.data?.banks || [];
        setBanks(list);
        if (list.length > 0 && (!selectedBankId || !list.some((b) => b.id === selectedBankId))) {
          setSelectedBankId(list[0].id);
        }
      } else {
        setErrorMsg(res?.error?.message || '無法讀取您的題庫清單。');
      }
    } catch {
      setErrorMsg('讀取題庫清單失敗，請稍後再試。');
    } finally {
      setLoading(false);
    }
  }, [user, selectedBankId]);

  useEffect(() => {
    void loadBanks();
  }, [loadBanks]);

  useEffect(() => {
    if (!user || !selectedBankId) {
      setQuestions([]);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    fetch(`/api/generic-banks/${encodeURIComponent(selectedBankId)}`, { credentials: 'include' })
      .then((r) => r.json())
      .then((res) => {
        if (cancelled) return;
        if (res?.success) {
          setQuestions(res.data?.questions || []);
          setSelectedFileFilter('ALL');
        } else {
          setErrorMsg(res?.error?.message || '無法讀取題庫內容。');
        }
      })
      .catch(() => {
        if (!cancelled) setErrorMsg('讀取題庫明細失敗。');
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, selectedBankId]);

  const sourceFiles = useMemo(() => {
    const map = new Map<string, { name: string; format: string; count: number }>();
    for (const q of questions) {
      const name = q.sourceMaterial || '未指定來源檔案';
      const existing = map.get(name);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(name, { name, format: inferFileFormat(name), count: 1 });
      }
    }
    return Array.from(map.values());
  }, [questions]);

  const filteredQuestions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return questions.filter((q) => {
      const fileMatch = selectedFileFilter === 'ALL' || (q.sourceMaterial || '未指定來源檔案') === selectedFileFilter;
      const textMatch =
        !qLower ||
        q.content.toLowerCase().includes(qLower) ||
        q.explanation.toLowerCase().includes(qLower) ||
        (q.sourceMaterial || '').toLowerCase().includes(qLower);
      return fileMatch && textMatch;
    });
  }, [questions, selectedFileFilter, searchQuery]);

  const selectedBank = banks.find((b) => b.id === selectedBankId) || null;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg)' }}>
      <Navbar onOpenTeacherApply={onOpenTeacherApply} />

      <main className="container-workspace" style={{ flex: 1, paddingTop: 'var(--space-6)', paddingBottom: 'var(--space-12)' }}>
        <PageHeader
          title="題庫中心"
          description="集中瀏覽您匯入的個人題庫、來源教材檔案（PDF／Word／Excel／PowerPoint／CSV／TXT）、題目內容與詳解"
          rightAction={
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <Button variant="primary" size="sm" onClick={() => navigate('#import-system')}>
                <Upload size={14} /> 匯入教材建題
              </Button>
              <Button variant="secondary" size="sm" onClick={() => navigate('#theory')}>
                <BookOpen size={14} /> 前往練習中心
              </Button>
            </div>
          }
        />

        {!user ? (
          <Card>
            <EmptyState
              title="請先登入會員帳號"
              description="登入後即可瀏覽與管理您個人匯入的題庫、來源教材檔案與解析紀錄。系統嚴格保護個人題庫隱私，不會公開他人資料。"
            />
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 'var(--space-4)' }}>
              <Button variant="primary" onClick={() => openAuth('login')}>
                立即登入
              </Button>
            </div>
          </Card>
        ) : loading ? (
          <LoadingState message="正在載入您的個人題庫與來源檔案..." />
        ) : (
          <>
            {errorMsg && <Alert tone="error" style={{ marginBottom: 'var(--space-4)' }}>{errorMsg}</Alert>}

            {banks.length === 0 ? (
              <Card>
                <EmptyState
                  title="目前尚無已匯入的題庫"
                  description="請先上傳 PDF、Word、Excel、PowerPoint、CSV 或 TXT 教材，由 AI 解析並核准題目後即可在此瀏覽。"
                />
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: 'var(--space-4)' }}>
                  <Button variant="primary" onClick={() => navigate('#import-system')}>
                    <Upload size={15} /> 前往匯入教材
                  </Button>
                </div>
              </Card>
            ) : (
              <div className="zhiq-chat-layout">
                {/* Left Sidebar: Imported Question Banks */}
                <Card style={{ padding: 'var(--space-4)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <FolderOpen size={16} /> 已匯入題庫（{banks.length}）
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '520px', overflowY: 'auto' }}>
                    {banks.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBankId(b.id)}
                        style={{
                          textAlign: 'left',
                          padding: '10px 12px',
                          borderRadius: 'var(--radius-sm)',
                          border: b.id === selectedBankId ? '1.5px solid var(--primary)' : '1px solid var(--border)',
                          background: b.id === selectedBankId ? 'var(--surface-elevated)' : 'var(--surface)',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', wordBreak: 'break-word' }}>
                          {b.title}
                        </div>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' }}>
                          <Badge tone="info">{b.questionCount} 題</Badge>
                          <Badge tone={b.visibility === 'private' ? 'neutral' : 'gold'}>
                            {b.visibility === 'private' ? '私人' : b.visibility === 'classroom' ? '班級' : '公開'}
                          </Badge>
                          {b.pendingCandidateCount > 0 && (
                            <Badge tone="warning">待審 {b.pendingCandidateCount}</Badge>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </Card>

                {/* Main Content: Files & Questions */}
                <Card style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                  {selectedBank && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', borderBottom: '1px solid var(--border)', paddingBottom: 'var(--space-3)' }}>
                      <div>
                        <h2 className="type-h3" style={{ margin: 0 }}>{selectedBank.title}</h2>
                        <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
                          共 {questions.length} 題 · 來源檔案 {sourceFiles.length} 份
                        </div>
                      </div>
                      <div style={{ position: 'relative', minWidth: '220px', flex: '0 1 280px' }}>
                        <Input
                          placeholder="搜尋題目、解析或檔案名稱..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          aria-label="搜尋題目"
                        />
                      </div>
                    </div>
                  )}

                  {/* Source File Filter Chips */}
                  {sourceFiles.length > 0 && (
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                      <span style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Search size={12} /> 依來源檔案篩選：
                      </span>
                      <Button
                        size="sm"
                        variant={selectedFileFilter === 'ALL' ? 'primary' : 'secondary'}
                        onClick={() => setSelectedFileFilter('ALL')}
                      >
                        全部檔案（{questions.length}）
                      </Button>
                      {sourceFiles.map((f) => (
                        <Button
                          key={f.name}
                          size="sm"
                          variant={selectedFileFilter === f.name ? 'primary' : 'secondary'}
                          onClick={() => setSelectedFileFilter(f.name)}
                        >
                          {formatIcon(f.format)} {f.name}（{f.format} · {f.count} 題）
                        </Button>
                      ))}
                    </div>
                  )}

                  {detailLoading ? (
                    <LoadingState message="正在載入題目明細..." />
                  ) : filteredQuestions.length === 0 ? (
                    <EmptyState
                      title="此題庫目前沒有符合條件的題目"
                      description="您可以嘗試清除搜尋關鍵字，或至匯入中心審核新產生的候選題目。"
                    />
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                      {filteredQuestions.map((q, idx) => (
                        <div
                          key={q.id}
                          style={{
                            padding: '14px 16px',
                            borderRadius: 'var(--radius-md)',
                            border: '1px solid var(--border)',
                            background: 'var(--surface-elevated)',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                              <Badge tone="info">第 {idx + 1} 題</Badge>
                              <Badge tone="neutral">{inferFileFormat(q.sourceMaterial || '')}</Badge>
                              <Badge tone="gold">{q.sourceMaterial || '未指定檔案'}{q.sourcePage ? ` · P.${q.sourcePage}` : ''}</Badge>
                            </div>
                          </div>
                          <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.6 }}>
                            {q.content}
                          </div>
                          {q.options && q.options.length > 0 && (
                            <ul style={{ margin: '10px 0 0', paddingLeft: '18px', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '14px', color: 'var(--text-secondary)' }}>
                              {q.options.map((opt) => (
                                <li key={opt.key}>
                                  <strong>{opt.key}.</strong> {opt.text}
                                </li>
                              ))}
                            </ul>
                          )}
                          <div style={{ marginTop: '10px', padding: '10px 12px', borderRadius: 'var(--radius-sm)', background: 'var(--status-success-bg)', color: 'var(--status-success)', fontSize: '13px' }}>
                            <strong>正確答案：</strong>{q.correctAnswer}
                          </div>
                          {q.explanation && (
                            <div style={{ marginTop: '8px', fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                              <strong>解析：</strong>{q.explanation}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
};
