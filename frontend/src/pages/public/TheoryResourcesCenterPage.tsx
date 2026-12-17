import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  Headphones,
  Search,
  StickyNote,
  Volume2,
  XCircle,
} from 'lucide-react';
import { Navbar } from '../../components/Navbar';
import { Footer } from '../../components/Footer';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import officialBank from '../../data/officialTheoryQuestionBank.json';
import commonBank from '../../data/commonTheoryQuestionBank.json';
import {
  getCachedDeepExplanationById,
  loadDeepExplanationByIdAsync,
} from '../../data/questionBankAdapter';
import { DeepExplanationAiPanel } from '../../components/theory/DeepExplanationAiPanel';
import {
  CuratedResourceAsset,
  downloadResourceSafely,
  resolveResourceUrl,
  resourceApi,
  ResourceCatalogResponse,
} from '../../services/api';
import { PdfViewerPanel } from '../../components/resources/PdfViewerPanel';
import { GuestResourceMergeBanner } from '../../components/resources/GuestResourceMergeBanner';
import { QuestionPdfJumpButton } from '../../components/resources/QuestionPdfJumpButton';
import { AudioWaveformPlayer } from '../../components/motion';
import {
  listGuestAnnotations,
  saveGuestAnnotation,
} from '../../utils/resourceLearningIdb';

interface TheoryResourcesCenterPageProps {
  onOpenTeacherApply?: () => void;
}

type TrackId = '173003' | '90011' | '90006-90009';
type ModeId = 'questions' | 'pdf' | 'audio';

interface NormalizedQuestion {
  id: string;
  track: TrackId;
  subjectCode: string;
  sectionCode: string;
  sectionName: string;
  questionNumber: number;
  question: string;
  options: Record<'A' | 'B' | 'C' | 'D', string>;
  correctAnswer: 'A' | 'B' | 'C' | 'D';
  sourceDoc: string;
  pageRef?: number;
}

const OFFICIAL_173003_WORK_ITEMS = [
  { code: '01', name: '作業準備', count: 236 },
  { code: '02', name: '應用軟體安裝及使用', count: 233 },
  { code: '03', name: '系統軟體安裝及使用', count: 71 },
  { code: '04', name: '資訊及安全', count: 65 },
];

const WORK_ITEMS_90011 = [
  { code: '01', name: '電腦硬體架構', count: 20 },
  { code: '02', name: '網路概論應用', count: 20 },
  { code: '03', name: '作業系統處理', count: 10 },
  { code: '04', name: '資訊運算', count: 20 },
  { code: '05', name: '人工智慧應用', count: 20 },
  { code: '06', name: '資訊安全防護', count: 30 },
];

const SUBJECTS_COMMON = [
  { code: '90006', name: '90006 職業安全衛生共同科目', count: 99, pdfFile: '900060A10.pdf', audioFile: '900060A19-web.mp3' },
  { code: '90007', name: '90007 工作倫理與職業道德共同科目', count: 100, pdfFile: '900070A19.pdf', audioFile: '900070A18-web.mp3' },
  { code: '90008', name: '90008 環境保護共同科目', count: 100, pdfFile: '900080A16.pdf', audioFile: '900080A15-web.mp3' },
  { code: '90009', name: '90009 節能減碳共同科目', count: 100, pdfFile: '900090A11.pdf', audioFile: '900090A12-web.mp3' },
];

export const TheoryResourcesCenterPage: React.FC<TheoryResourcesCenterPageProps> = ({
  onOpenTeacherApply,
}) => {
  const { user, isDemoMode, openAuth } = useAuth();
  const isAuthenticated = Boolean(user && !isDemoMode);
  const { navigate } = useNavigation();

  const [track, setTrack] = useState<TrackId>('173003');
  const [mode, setMode] = useState<ModeId>('questions');
  const [sectionFilter, setSectionFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [pageIdx, setPageIdx] = useState<number>(1);

  const [catalog, setCatalog] = useState<ResourceCatalogResponse | null>(null);
  const [activePdfAsset, setActivePdfAsset] = useState<CuratedResourceAsset | null>(null);

  // Interactive per-question answer & notes/bookmarks state
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [bookmarkedQuestions, setBookmarkedQuestions] = useState<Record<string, boolean>>({});
  const [questionNotes, setQuestionNotes] = useState<Record<string, string>>({});
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [expandedDeepQuestionId, setExpandedDeepQuestionId] = useState<string | null>(null);
  const [returnPdfInfo, setReturnPdfInfo] = useState<{ assetKey: string; page: number } | null>(null);
  const [reloadTick, setReloadTick] = useState(0);
  const [audioDownloadErrorByCode, setAudioDownloadErrorByCode] = useState<Record<string, string>>({});

  // Sync URL hash query (?track=...&questionId=...&fromPdf=...&fromPage=...)
  useEffect(() => {
    const syncFromHash = () => {
      const rawHash = window.location.hash || '';
      const qIdx = rawHash.indexOf('?');
      if (qIdx === -1) {
        setReturnPdfInfo(null);
        return;
      }
      const qp = new URLSearchParams(rawHash.slice(qIdx + 1));
      const t = qp.get('track');
      if (t === '173003' || t === '90011' || t === '90006-90009') {
        setTrack(t);
        setMode('questions');
      }
      const qid = qp.get('questionId');
      if (qid) {
        setSearchQuery(qid);
        setSectionFilter('ALL');
        setPageIdx(1);
        setExpandedDeepQuestionId(qid);
      }
      const fp = qp.get('fromPdf');
      const fPage = Number(qp.get('fromPage') || '1');
      if (fp) {
        setReturnPdfInfo({
          assetKey: fp,
          page: Number.isFinite(fPage) && fPage >= 1 ? fPage : 1,
        });
      } else {
        setReturnPdfInfo(null);
      }
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const [, setLazyExpVersion] = useState(0);
  useEffect(() => {
    if (!expandedDeepQuestionId || getCachedDeepExplanationById(expandedDeepQuestionId)) return;
    let active = true;
    void loadDeepExplanationByIdAsync(expandedDeepQuestionId).then(() => {
      if (active) setLazyExpVersion((v) => v + 1);
    });
    return () => {
      active = false;
    };
  }, [expandedDeepQuestionId]);

  // Normalize all questions cleanly once
  const allQuestions = useMemo<NormalizedQuestion[]>(() => {
    const out: NormalizedQuestion[] = [];
    for (const q of officialBank.questions) {
      out.push({
        id: q.id,
        track: '173003',
        subjectCode: '173003',
        sectionCode: q.officialSection,
        sectionName: q.sectionName,
        questionNumber: q.questionNumber,
        question: q.question,
        options: q.options as Record<'A' | 'B' | 'C' | 'D', string>,
        correctAnswer: q.correctAnswer as 'A' | 'B' | 'C' | 'D',
        sourceDoc: '173003A17.pdf',
        pageRef: q.officialPage,
      });
    }
    for (const q of commonBank.questions) {
      const is90011 = q.subjectCode === '90011';
      out.push({
        id: q.id,
        track: is90011 ? '90011' : '90006-90009',
        subjectCode: q.subjectCode,
        sectionCode: is90011 ? q.officialSection : q.subjectCode,
        sectionName: is90011 ? q.sectionName : q.subjectName,
        questionNumber: q.questionNumber,
        question: q.question,
        options: q.options as Record<'A' | 'B' | 'C' | 'D', string>,
        correctAnswer: q.correctAnswer as 'A' | 'B' | 'C' | 'D',
        sourceDoc: q.sourceDoc,
        pageRef: q.pdfPage,
      });
    }
    return out;
  }, []);

  useEffect(() => {
    let active = true;
    resourceApi
      .getCatalog()
      .then((res) => {
        if (active && res.success && res.data) {
          setCatalog(res.data);
        }
      })
      .catch(() => {
        // graceful fallback
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  // Hydrate question notes & bookmarks stored via resource annotation state (`qnote::<id>`)
  useEffect(() => {
    let active = true;
    async function hydrateQuestionStudy() {
      const bm: Record<string, boolean> = {};
      const nt: Record<string, string> = {};
      try {
        if (isAuthenticated) {
          const stRes = await resourceApi.getState();
          for (const rec of stRes.data?.annotations || []) {
            if (!rec.assetKey.startsWith('qnote::')) continue;
            const qId = rec.assetKey.slice('qnote::'.length);
            if (rec.bookmarked) bm[qId] = true;
            if (rec.personalNote) nt[qId] = rec.personalNote;
          }
        } else {
          const rows = await listGuestAnnotations();
          for (const rec of rows) {
            if (!rec.assetKey.startsWith('qnote::')) continue;
            const qId = rec.assetKey.slice('qnote::'.length);
            if (rec.bookmarked) bm[qId] = true;
            if (rec.personalNote) nt[qId] = rec.personalNote;
          }
        }
        if (active) {
          setBookmarkedQuestions(bm);
          setQuestionNotes(nt);
        }
      } catch {
        // keep current state
      }
    }
    void hydrateQuestionStudy();
    return () => {
      active = false;
    };
  }, [isAuthenticated, reloadTick]);

  const persistQuestionStudy = async (qId: string, nextBookmarked: boolean, nextNote: string) => {
    const assetKey = `qnote::${qId}`;
    try {
      if (isAuthenticated) {
        await resourceApi.saveAnnotation({
          assetKey,
          pageNumber: 1,
          annotationsJson: [],
          personalNote: nextNote || null,
          readingPage: 1,
          bookmarked: nextBookmarked,
        });
      } else {
        await saveGuestAnnotation({
          assetKey,
          pageNumber: 1,
          annotationsJson: [],
          personalNote: nextNote || null,
          readingPage: 1,
          bookmarked: nextBookmarked,
        });
      }
    } catch {
      // ignore transient error
    }
  };

  // Reset subfilter & select default PDF when switching track
  useEffect(() => {
    setSectionFilter('ALL');
    setPageIdx(1);
    if (!catalog) return;
    const pdfs = catalog.officialPdfs || [];
    if (track === '173003') {
      setActivePdfAsset(pdfs.find((p) => p.fileName.includes('173003A17')) || null);
    } else if (track === '90011') {
      setActivePdfAsset(pdfs.find((p) => p.fileName.includes('900110A11')) || null);
    } else {
      setActivePdfAsset(pdfs.find((p) => p.fileName.includes('90006')) || null);
    }
  }, [track, catalog]);

  const filteredQuestions = useMemo(() => {
    const kw = searchQuery.trim().toLowerCase();
    return allQuestions.filter((q) => {
      if (q.track !== track) return false;
      if (sectionFilter !== 'ALL' && q.sectionCode !== sectionFilter) return false;
      if (!kw) return true;
      return (
        q.id.toLowerCase().includes(kw) ||
        q.question.toLowerCase().includes(kw) ||
        q.options.A.toLowerCase().includes(kw) ||
        q.options.B.toLowerCase().includes(kw) ||
        q.options.C.toLowerCase().includes(kw) ||
        q.options.D.toLowerCase().includes(kw) ||
        q.sectionName.toLowerCase().includes(kw)
      );
    });
  }, [allQuestions, track, sectionFilter, searchQuery]);

  const PAGE_SIZE = 12;
  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const pagedQuestions = filteredQuestions.slice((pageIdx - 1) * PAGE_SIZE, pageIdx * PAGE_SIZE);

  const trackPdfs = useMemo(() => {
    const list = catalog?.officialPdfs || [];
    if (track === '173003') return list.filter((a) => a.fileName.includes('173003A'));
    if (track === '90011') return list.filter((a) => a.fileName.includes('90011'));
    return list.filter((a) => /^9000[6-9]/.test(a.fileName));
  }, [catalog, track]);

  const trackAudioPairings = useMemo(() => {
    const list = catalog?.audioPairings || [];
    if (track === '90006-90009') {
      return list.filter((p) => p.domain === 'THEORY' && ['90006', '90007', '90008', '90009'].includes(p.subjectCode));
    }
    return [];
  }, [catalog, track]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-primary)' }}>
      <Navbar onOpenTeacherApply={onOpenTeacherApply} />

      <main style={{ flex: 1, paddingTop: '90px', paddingBottom: '64px' }}>
        <div className="container-workspace">
          {/* Breadcrumb & Top Bar */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#526B7B' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => navigate('#resources')}
              >
                <ArrowLeft size={14} />
                <span>返回教材中心首頁</span>
              </button>
              <span>/</span>
              <strong style={{ color: '#26343D' }}>學科資源中心</strong>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => navigate('#theory')}>
                前往傳統刷題練習 (#theory)
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('#mock-exam')}>
                進入 80 題全真模考
              </button>
            </div>
          </div>

          <div style={{ marginBottom: '18px' }}>
            <GuestResourceMergeBanner
              isAuthenticated={isAuthenticated}
              onRequireLogin={() => openAuth('login')}
              onMerged={() => setReloadTick((t) => t + 1)}
            />
          </div>

          {/* Track Switcher: Strictly Separating 173003 / 90011 / 90006-90009 */}
          <section
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-default)',
              borderRadius: '18px',
              padding: '22px',
              marginBottom: '20px',
            }}
          >
            <h1 style={{ fontSize: 'clamp(22px, 2.5vw, 28px)', fontWeight: 800, color: '#26343D', marginBottom: '8px' }}>
              學科數位教材分類總覽
            </h1>
            <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '16px' }}>
              依據勞動部官方規範清楚拆分 <strong>專業學科 173003</strong>、<strong>共用科目 90011</strong> 與 <strong>共同科目 90006–90009</strong>，各自擁有獨立題庫、工作項目篩選、PDF 線上標註與音檔狀態。
            </p>

            <div className="ctk-card-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
              <button
                type="button"
                onClick={() => setTrack('173003')}
                style={{
                  textAlign: 'left',
                  padding: '16px',
                  borderRadius: '14px',
                  border: track === '173003' ? '2px solid #26343D' : '1px solid var(--border-default)',
                  backgroundColor: track === '173003' ? '#F5F2EA' : '#FFFFFF',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#526B7B', marginBottom: '4px' }}>
                  專業學科 · 173003（A17 版）
                </div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: '#26343D', marginBottom: '4px' }}>
                  網頁設計丙級專業學科（605 題）
                </div>
                <div style={{ fontSize: '12px', color: '#475569' }}>
                  工作項目 01 作業準備～04 資訊及安全｜173003A17（A17 為版本流水號）
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTrack('90011')}
                style={{
                  textAlign: 'left',
                  padding: '16px',
                  borderRadius: '14px',
                  border: track === '90011' ? '2px solid #26343D' : '1px solid var(--border-default)',
                  backgroundColor: track === '90011' ? '#F5F2EA' : '#FFFFFF',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#3D6B58', marginBottom: '4px' }}>
                  共用科目 · 90011（900110A11）
                </div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: '#26343D', marginBottom: '4px' }}>
                  資訊相關職類共用工作項目（120 題）
                </div>
                <div style={{ fontSize: '12px', color: '#475569' }}>
                  獨立收錄全部 6 項工作項目：硬體架構、網路概論、作業系統、運算、AI 應用、資安防護
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTrack('90006-90009')}
                style={{
                  textAlign: 'left',
                  padding: '16px',
                  borderRadius: '14px',
                  border: track === '90006-90009' ? '2px solid #26343D' : '1px solid var(--border-default)',
                  backgroundColor: track === '90006-90009' ? '#F5F2EA' : '#FFFFFF',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#9A783F', marginBottom: '4px' }}>
                  共同科目 · 90006–90009（含音檔）
                </div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: '#26343D', marginBottom: '4px' }}>
                  職安／倫理／環保／節能（399 題）
                </div>
                <div style={{ fontSize: '12px', color: '#475569' }}>
                  四科獨立分類 + 實證比對工作項目有聲 MP3（900060A19～900090A12）
                </div>
              </button>
            </div>

            {/* Study Mode Switcher */}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', marginTop: '18px', paddingTop: '16px', borderTop: '1px solid var(--border-default)' }}>
              <span style={{ fontSize: '13px', fontWeight: 700, color: '#526B7B' }}>切換學習模式：</span>
              <button
                type="button"
                className={`btn btn-sm ${mode === 'questions' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setMode('questions')}
              >
                <BookOpen size={14} />
                <span style={{ marginLeft: '6px' }}>題庫互動與筆記模式</span>
              </button>
              <button
                type="button"
                className={`btn btn-sm ${mode === 'pdf' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setMode('pdf')}
              >
                <FileText size={14} />
                <span style={{ marginLeft: '6px' }}>PDF 線上閱讀＋畫筆標註模式</span>
              </button>
              <button
                type="button"
                className={`btn btn-sm ${mode === 'audio' ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setMode('audio')}
              >
                <Headphones size={14} />
                <span style={{ marginLeft: '6px' }}>語音音檔複習模式</span>
              </button>
            </div>
          </section>

          {/* Mode 1: Question Bank with Bookmarks, Notes & Sub-Item Filters */}
          {mode === 'questions' && (
            <section style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid var(--border-default)',
                  borderRadius: '14px',
                  padding: '16px 20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${sectionFilter === 'ALL' ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => {
                        setSectionFilter('ALL');
                        setPageIdx(1);
                      }}
                    >
                      全部顯示 ({track === '173003' ? 605 : track === '90011' ? 120 : 399})
                    </button>
                    {track === '173003' &&
                      OFFICIAL_173003_WORK_ITEMS.map((item) => (
                        <button
                          key={item.code}
                          type="button"
                          className={`btn btn-sm ${sectionFilter === item.code ? 'btn-primary' : 'btn-outline'}`}
                          onClick={() => {
                            setSectionFilter(item.code);
                            setPageIdx(1);
                          }}
                        >
                          {item.code} {item.name} ({item.count})
                        </button>
                      ))}
                    {track === '90011' &&
                      WORK_ITEMS_90011.map((item) => (
                        <button
                          key={item.code}
                          type="button"
                          className={`btn btn-sm ${sectionFilter === item.code ? 'btn-primary' : 'btn-outline'}`}
                          onClick={() => {
                            setSectionFilter(item.code);
                            setPageIdx(1);
                          }}
                        >
                          {item.code} {item.name} ({item.count})
                        </button>
                      ))}
                    {track === '90006-90009' &&
                      SUBJECTS_COMMON.map((s) => (
                        <button
                          key={s.code}
                          type="button"
                          className={`btn btn-sm ${sectionFilter === s.code ? 'btn-primary' : 'btn-outline'}`}
                          onClick={() => {
                            setSectionFilter(s.code);
                            setPageIdx(1);
                          }}
                        >
                          {s.name} ({s.count})
                        </button>
                      ))}
                  </div>

                  <div style={{ position: 'relative', minWidth: '240px', flex: '0 1 300px' }}>
                    <Search size={14} color="#64748B" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setPageIdx(1);
                      }}
                      placeholder="搜尋題幹或選項關鍵字..."
                      style={{
                        width: '100%',
                        padding: '7px 12px 7px 30px',
                        borderRadius: '8px',
                        border: '1px solid #CBD5E1',
                        fontSize: '13px',
                      }}
                    />
                  </div>
                </div>

                <div style={{ fontSize: '12px', color: '#64748B' }}>
                  目前符合條件共 <strong>{filteredQuestions.length}</strong> 題｜第 {pageIdx} / {totalPages} 頁（每頁顯示 {PAGE_SIZE} 題）
                </div>
              </div>

              <div key={`${track}-${sectionFilter}-${pageIdx}`} className="ctk-dual-grid ctk-filterable-grid">
                {pagedQuestions.map((q) => {
                  const chosen = selectedAnswers[q.id];
                  const isCorrect = chosen === q.correctAnswer;
                  const isBookmarked = Boolean(bookmarkedQuestions[q.id]);
                  const noteText = questionNotes[q.id] || '';
                  const isEditingNote = editingNoteId === q.id;

                  return (
                    <article key={q.id} className="card ctk-glass-card ctk-card-stretch ctk-hover-zoom-card" style={{ padding: '18px 20px' }}>
                      <div className="ctk-card-body">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                          <span style={{ fontSize: '11px', fontWeight: 700, padding: '3px 9px', borderRadius: '999px', backgroundColor: '#F5F2EA', color: '#26343D' }}>
                            {q.subjectCode} · {q.sectionCode} {q.sectionName} #{q.questionNumber}
                          </span>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <button
                              type="button"
                              className={`btn btn-sm ${isBookmarked ? 'btn-primary' : 'btn-outline'}`}
                              onClick={() => {
                                const next = !isBookmarked;
                                setBookmarkedQuestions((prev) => ({ ...prev, [q.id]: next }));
                                void persistQuestionStudy(q.id, next, noteText);
                              }}
                              aria-label="加入題目書籤"
                            >
                              <Bookmark size={13} />
                            </button>
                            <button
                              type="button"
                              className={`btn btn-sm ${isEditingNote || noteText ? 'btn-primary' : 'btn-outline'}`}
                              onClick={() => setEditingNoteId(isEditingNote ? null : q.id)}
                              aria-label="題目個人筆記"
                            >
                              <StickyNote size={13} />
                            </button>
                          </div>
                        </div>

                        <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#26343D', lineHeight: 1.55, marginBottom: '12px' }}>
                          {q.question}
                        </h3>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {(['A', 'B', 'C', 'D'] as const).map((opt) => {
                            const selected = chosen === opt;
                            const showRight = chosen && opt === q.correctAnswer;
                            const showWrong = selected && opt !== q.correctAnswer;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => setSelectedAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                                style={{
                                  textAlign: 'left',
                                  padding: '8px 12px',
                                  borderRadius: '8px',
                                  fontSize: '13px',
                                  border: showRight
                                    ? '1px solid #3D6B58'
                                    : showWrong
                                      ? '1px solid #B91C1C'
                                      : '1px solid #CBD5E1',
                                  backgroundColor: showRight
                                    ? '#ECFDF5'
                                    : showWrong
                                      ? '#FEF2F2'
                                      : '#FFFFFF',
                                  color: '#1E293B',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '8px',
                                }}
                              >
                                <strong style={{ minWidth: '18px' }}>({opt})</strong>
                                <span style={{ flex: 1 }}>{q.options[opt]}</span>
                                {showRight && <CheckCircle2 size={15} color="#3D6B58" />}
                                {showWrong && <XCircle size={15} color="#B91C1C" />}
                              </button>
                            );
                          })}
                        </div>

                        {chosen && (
                          <div
                            style={{
                              marginTop: '10px',
                              padding: '8px 10px',
                              borderRadius: '8px',
                              fontSize: '12px',
                              backgroundColor: isCorrect ? '#F2F7F4' : '#FFF7ED',
                              color: '#1E293B',
                            }}
                          >
                            <div>
                              {isCorrect ? '作答正確！' : `正解為 (${q.correctAnswer})。`}
                              <span style={{ color: '#64748B', marginLeft: '6px' }}>
                                出處：{q.sourceDoc}{q.pageRef ? ` 第 ${q.pageRef} 頁` : ''}
                              </span>
                            </div>
                            {q.track === '173003' && (
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                style={{ marginTop: '8px' }}
                                onClick={() =>
                                  setExpandedDeepQuestionId(expandedDeepQuestionId === q.id ? null : q.id)
                                }
                              >
                                {expandedDeepQuestionId === q.id ? '收合深度解析與 AI 追問' : '查看 6 面向深度解析與 AI 錯題追問'}
                              </button>
                            )}
                            {expandedDeepQuestionId === q.id && (
                              <DeepExplanationAiPanel
                                questionId={q.id}
                                selectedAnswer={chosen}
                                correctAnswer={q.correctAnswer}
                                localExplanation={getCachedDeepExplanationById(q.id)}
                                isAuthenticated={isAuthenticated}
                                onRequireLogin={() => openAuth('login')}
                                onJumpToQuestion={(targetId) => {
                                  setSearchQuery('');
                                  setSectionFilter('ALL');
                                  const idxInAll = filteredQuestions.findIndex((fq) => fq.id === targetId);
                                  if (idxInAll !== -1) {
                                    setPageIdx(Math.floor(idxInAll / PAGE_SIZE) + 1);
                                  }
                                  setExpandedDeepQuestionId(targetId);
                                }}
                              />
                            )}
                          </div>
                        )}

                        {isEditingNote && (
                          <div style={{ marginTop: '10px' }}>
                            <textarea
                              rows={2}
                              value={noteText}
                              onChange={(e) => {
                                const val = e.target.value;
                                setQuestionNotes((prev) => ({ ...prev, [q.id]: val }));
                              }}
                              onBlur={(e) => void persistQuestionStudy(q.id, isBookmarked, e.target.value)}
                              placeholder="輸入這題的記憶口訣或常錯筆記（離開欄位自動存檔）..."
                              style={{
                                width: '100%',
                                padding: '7px 10px',
                                borderRadius: '8px',
                                border: '1px solid #CBD5E1',
                                fontSize: '12px',
                              }}
                            />
                          </div>
                        )}
                      </div>

                      <div className="ctk-card-actions" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '11px', color: '#64748B' }}>
                        <QuestionPdfJumpButton questionId={q.id} variant="badge" />
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {returnPdfInfo && (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() =>
                                navigate(
                                  `#resources/pdf/${encodeURIComponent(returnPdfInfo.assetKey)}?page=${returnPdfInfo.page}&questionId=${encodeURIComponent(q.id)}`
                                )
                              }
                            >
                              返回 PDF 第 {returnPdfInfo.page} 頁
                            </button>
                          )}
                          {noteText && !isEditingNote && <span style={{ color: '#3D6B58', fontWeight: 600 }}>已記錄個人筆記</span>}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '10px', paddingTop: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={pageIdx <= 1}
                    onClick={() => setPageIdx((p) => Math.max(1, p - 1))}
                  >
                    <ArrowLeft size={14} /> 上一頁
                  </button>
                  <span style={{ fontSize: '13px', fontWeight: 700, color: '#26343D' }}>
                    {pageIdx} / {totalPages}
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={pageIdx >= totalPages}
                    onClick={() => setPageIdx((p) => Math.min(totalPages, p + 1))}
                  >
                    下一頁 <ArrowRight size={14} />
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Mode 2: Official PDF Viewer with Drawing / Highlighter / Text Annotations */}
          {mode === 'pdf' && (
            <section style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  border: '1px solid var(--border-default)',
                  borderRadius: '14px',
                  padding: '16px 20px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <div style={{ fontSize: '14px', fontWeight: 700, color: '#26343D' }}>
                  選擇要開啟標註的官方 PDF 文件：
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  {trackPdfs.length > 0 ? (
                    trackPdfs.map((pdf) => (
                      <button
                        key={pdf.assetKey}
                        type="button"
                        className={`btn btn-sm ${activePdfAsset?.assetKey === pdf.assetKey ? 'btn-primary' : 'btn-outline'}`}
                        onClick={() => setActivePdfAsset(pdf)}
                      >
                        <FileText size={13} />
                        <span style={{ marginLeft: '4px' }}>{pdf.fileName}</span>
                      </button>
                    ))
                  ) : (
                    <span style={{ fontSize: '13px', color: '#64748B' }}>
                      無法連線後端教材目錄，請確認 API 伺服器狀態。
                    </span>
                  )}
                </div>
              </div>

              {activePdfAsset ? (
                <PdfViewerPanel
                  asset={activePdfAsset}
                  isAuthenticated={isAuthenticated}
                  onRequireLogin={() => openAuth('login')}
                  onStateUpdated={() => setReloadTick((t) => t + 1)}
                />
              ) : (
                <div style={{ padding: '24px', backgroundColor: '#FFFFFF', borderRadius: '12px', border: '1px solid var(--border-default)', fontSize: '14px', color: '#475569' }}>
                  請先點選上方任一官方 PDF 文件以啟用畫筆、螢光筆與個人筆記標註工具。
                </div>
              )}
            </section>
          )}

          {/* Mode 3: Audio Integration (Honest availability for 173003/90011 vs 90006-90009) */}
          {mode === 'audio' && (
            <section>
              {track !== '90006-90009' ? (
                <div
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E5D6B8',
                    borderRadius: '16px',
                    padding: '28px',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '14px',
                  }}
                >
                  <AlertCircle size={24} color="#9A783F" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <div>
                    <h2 style={{ fontSize: '18px', fontWeight: 800, color: '#26343D', marginBottom: '6px' }}>
                      {track === '173003' ? '專業學科 173003' : '共用科目 90011'} 有聲教材狀態：官方尚未匯入
                    </h2>
                    <p style={{ fontSize: '14px', color: '#475569', lineHeight: 1.75, marginBottom: '14px' }}>
                      經盤點實體教材包與版本比對清單（173003A17 / 900110A11），目前官方尚未提供該科目之 MP3 有聲朗讀檔案；平台嚴格遵守不偽造配對原則，因此顯示實際未匯入狀態。您可以切換至「共同科目 90006–90009」使用完整工作項目有聲教材，或使用本軌的「題庫互動模式」與「PDF 畫筆標註模式」。
                    </p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => setTrack('90006-90009')}>
                        前往共同科目 90006–90009 收聽音檔
                      </button>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setMode('pdf')}>
                        切換至 PDF 線上標註閱讀
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="ctk-dual-grid ctk-filterable-grid">
                  {SUBJECTS_COMMON.map((subj) => {
                    const pairing = trackAudioPairings.find((p) => p.subjectCode === subj.code);
                    const audioAsset = (catalog?.audioTracks || []).find(
                      (a) => a.fileName.includes(subj.audioFile) || a.subjectCode === subj.code
                    );
                    return (
                      <article key={subj.code} className="card ctk-glass-card ctk-card-stretch ctk-hover-zoom-card" style={{ padding: '22px' }}>
                        <div className="ctk-card-body">
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                            <span style={{ fontSize: '12px', fontWeight: 700, padding: '3px 10px', borderRadius: '999px', backgroundColor: '#F5F2EA', color: '#26343D' }}>
                              {pairing ? `配對狀態：${pairing.status}` : '實證 MP3 已收錄'}
                            </span>
                            <Volume2 size={18} color="#3D6B58" />
                          </div>
                          <h3 style={{ fontSize: '17px', fontWeight: 800, color: '#26343D', marginBottom: '6px' }}>
                            {subj.name}
                          </h3>
                          <p style={{ fontSize: '13px', color: '#475569', marginBottom: '12px', lineHeight: 1.6 }}>
                            對應官方 PDF：{subj.pdfFile}｜音檔：{subj.audioFile}
                            {pairing?.evidence ? `｜${pairing.evidence}` : ''}
                          </p>

                          {audioAsset ? (
                            <div style={{ marginTop: '6px' }}>
                              <AudioWaveformPlayer
                                src={resolveResourceUrl(audioAsset.contentUrl)}
                                downloadUrl={resolveResourceUrl(audioAsset.downloadUrl)}
                                downloadFileName={audioAsset.fileName}
                                title={subj.name}
                                subtitle={`檔案：${audioAsset.fileName}`}
                              />
                            </div>
                          ) : (
                            <div style={{ padding: '12px', borderRadius: '10px', backgroundColor: '#F8FAFC', border: '1px solid #CBD5E1', fontSize: '13px', color: '#475569' }}>
                              音檔索引準備中，請確認後端資源服務連線或重整目錄。
                            </div>
                          )}
                        </div>

                        <div className="ctk-card-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => {
                              setSectionFilter(subj.code);
                              setMode('questions');
                            }}
                          >
                            練習 {subj.code} 題庫 ({subj.count} 題)
                          </button>
                          {audioAsset && (
                            <a
                              href={resolveResourceUrl(audioAsset.downloadUrl)}
                              download={audioAsset.fileName}
                              className="btn btn-outline btn-sm"
                              onClick={async (e) => {
                                e.preventDefault();
                                setAudioDownloadErrorByCode((prev) => {
                                  const next = { ...prev };
                                  delete next[subj.code];
                                  return next;
                                });
                                const result = await downloadResourceSafely(
                                  resolveResourceUrl(audioAsset.downloadUrl),
                                  audioAsset.fileName
                                );
                                if (!result.ok && result.message) {
                                  setAudioDownloadErrorByCode((prev) => ({ ...prev, [subj.code]: result.message! }));
                                }
                              }}
                            >
                              <Download size={13} />
                              <span style={{ marginLeft: '4px' }}>下載 MP3</span>
                            </a>
                          )}
                        </div>
                        {audioDownloadErrorByCode[subj.code] && (
                          <div role="alert" style={{ marginTop: '8px', fontSize: '12px', color: '#B91C1C' }}>
                            {audioDownloadErrorByCode[subj.code]}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};
