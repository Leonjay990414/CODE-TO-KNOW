import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  FileText,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { GlassCard, GlassButton, GlassPanel } from '../common';
import { extractPdfTextLayer } from '../../utils/pdfTextExtractor';

interface BankItem {
  id: string;
  title: string;
  description: string;
  subject: string;
  visibility: 'private' | 'classroom' | 'public';
  questionCount: number;
  pendingCandidateCount: number;
  updatedAt: string;
}

interface QuestionItem {
  id: string;
  content: string;
  questionType: string;
  correctAnswer: string;
  explanation: string;
  category: string;
  difficulty: string;
  sourceMaterial: string;
}

interface CandidateItem {
  id: string;
  content: string;
  correctAnswer: string;
  explanation: string;
  sourceMaterial: string;
  sourcePage?: number | null;
  status: string;
  generatedByProvider: string;
  usedFallback: boolean;
}

interface EphemeralMaterial {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  detectedFormat?: string;
  extensionMismatch?: boolean;
  parseStatus: string;
  needsOcr?: boolean;
  pageCount?: number | null;
  statusReason: string;
  excerpt: string;
  tables?: string[][];
  warnings?: string[];
  uploadedAt: string;
}

async function fileToBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

interface EphemeralCandidate {
  id: string;
  materialId: string;
  content: string;
  correctAnswer: string;
  explanation: string;
  provider: string;
  usedFallback: boolean;
  createdAt: string;
  reviewStatus?: 'PENDING' | 'ACCEPTED' | 'REJECTED';
}

const TEXT_EXTENSIONS = new Set(['.txt', '.md', '.csv', '.json', '.xml', '.html']);

function getCsrfToken(): string {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<{ status: number; body: any; data?: T }> {
  const csrf = getCsrfToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (csrf && init?.method && !['GET', 'HEAD'].includes(init.method.toUpperCase())) {
    headers['x-csrf-token'] = csrf;
  }

  const res = await fetch(url, {
    ...init,
    credentials: 'include',
    headers,
  });
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { status: res.status, body, data: body?.data };
}

function getExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx).toLowerCase() : '';
}

export const GenericQuestionBankWorkspace: React.FC<{ onRequireLogin?: () => void }> = ({
  onRequireLogin,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  // Member bank state
  const [banks, setBanks] = useState<BankItem[]>([]);
  const [selectedBankId, setSelectedBankId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [candidates, setCandidates] = useState<CandidateItem[]>([]);
  const [persistenceMode, setPersistenceMode] = useState<string>('');
  const [persistenceNotice, setPersistenceNotice] = useState<string>('');

  // Shared UI state
  const [loading, setLoading] = useState<boolean>(false);
  const [authRequired, setAuthRequired] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Member create bank & AI form
  const [newTitle, setNewTitle] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newVisibility, setNewVisibility] = useState<'private' | 'public'>('private');
  const [materialName, setMaterialName] = useState('');
  const [materialText, setMaterialText] = useState('');
  const [generating, setGenerating] = useState(false);

  // Anonymous ephemeral session state (TTL 30 min)
  const [anonSessionId, setAnonSessionId] = useState<string | null>(null);
  const [anonExpiresAt, setAnonExpiresAt] = useState<string>('');
  const [anonRemainingSec, setAnonRemainingSec] = useState<number>(0);
  const [anonExpired, setAnonExpired] = useState<boolean>(false);
  const [anonMaterials, setAnonMaterials] = useState<EphemeralMaterial[]>([]);
  const [anonCandidates, setAnonCandidates] = useState<EphemeralCandidate[]>([]);
  const [anonPrompt, setAnonPrompt] = useState('請整理此教材的核心重點並產生一題複習題。');
  const [anonBusy, setAnonBusy] = useState(false);

  const ensureAnonSession = useCallback(async (forceNew = false): Promise<string | null> => {
    if (!forceNew && anonSessionId && !anonExpired) return anonSessionId;
    const res = await apiJson<{ sessionId: string; expiresAt: string }>(
      '/api/anonymous-workspace/sessions',
      { method: 'POST' }
    );
    if (res.status === 201 && res.data?.sessionId) {
      setAnonSessionId(res.data.sessionId);
      setAnonExpiresAt(res.data.expiresAt);
      setAnonExpired(false);
      setAnonMaterials([]);
      setAnonCandidates([]);
      return res.data.sessionId;
    }
    setErrorMsg(res.body?.error?.message || `無法建立匿名工作階段（HTTP ${res.status}）`);
    return null;
  }, [anonSessionId, anonExpired]);

  // Live countdown timer for anonymous TTL session
  useEffect(() => {
    if (!authRequired || !anonExpiresAt) return;
    const updateRemaining = () => {
      const diff = Math.max(0, Math.floor((new Date(anonExpiresAt).getTime() - Date.now()) / 1000));
      setAnonRemainingSec(diff);
      if (diff === 0 && anonSessionId) {
        setAnonExpired(true);
        setAnonSessionId(null);
      }
    };
    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [authRequired, anonExpiresAt, anonSessionId]);

  const formatRemaining = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleAnonCandidateDecision = (candidateId: string, decision: 'ACCEPTED' | 'REJECTED') => {
    setAnonCandidates((prev) =>
      prev.map((c) => (c.id === candidateId ? { ...c, reviewStatus: decision } : c))
    );
  };

  const handleAnonCandidateEdit = (candidateId: string, nextContent: string) => {
    setAnonCandidates((prev) =>
      prev.map((c) => (c.id === candidateId ? { ...c, content: nextContent } : c))
    );
  };

  const loadBanks = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiJson<{
        banks: BankItem[];
        persistenceMode?: string;
        notice?: string;
      }>('/api/question-banks');

      if (res.status === 401) {
        setAuthRequired(true);
        setBanks([]);
        return;
      }
      if (res.status >= 400 || !res.body?.success) {
        setErrorMsg(res.body?.error?.message || `無法載入題庫清單（HTTP ${res.status}）。`);
        return;
      }
      setAuthRequired(false);
      const list = res.data?.banks || [];
      setBanks(list);
      setPersistenceMode(res.data?.persistenceMode || '');
      setPersistenceNotice(res.data?.notice || '');
      if (list.length > 0 && !selectedBankId) {
        setSelectedBankId(list[0].id);
      }
    } catch {
      setErrorMsg('目前無法連線至本機後端 API。請確認後端服務已啟動。');
    } finally {
      setLoading(false);
    }
  }, [selectedBankId]);

  const loadBankDetail = useCallback(async (bankId: string) => {
    setErrorMsg(null);
    try {
      const res = await apiJson<{
        questions: QuestionItem[];
        pendingCandidates: CandidateItem[];
        persistenceMode?: string;
      }>(`/api/question-banks/${encodeURIComponent(bankId)}`);
      if (res.status === 401) {
        setAuthRequired(true);
        return;
      }
      if (res.status >= 400 || !res.body?.success) {
        setErrorMsg(res.body?.error?.message || `無法讀取題庫明細（HTTP ${res.status}）。`);
        return;
      }
      setQuestions(res.data?.questions || []);
      setCandidates(res.data?.pendingCandidates || []);
      if (res.data?.persistenceMode) setPersistenceMode(res.data.persistenceMode);
    } catch {
      setErrorMsg('讀取題庫明細失敗，請稍後重試。');
    }
  }, []);

  useEffect(() => {
    void loadBanks();
  }, [loadBanks]);

  useEffect(() => {
    if (selectedBankId && !authRequired) {
      void loadBankDetail(selectedBankId);
    } else {
      setQuestions([]);
      setCandidates([]);
    }
  }, [selectedBankId, authRequired, loadBankDetail]);

  const handleFilesSelected = async (files: FileList | File[]) => {
    const list = Array.from(files);
    if (list.length === 0) return;
    setErrorMsg(null);
    setStatusMsg(null);

    if (authRequired) {
      const sid = await ensureAnonSession();
      if (!sid) return;
      setAnonBusy(true);
      try {
        for (const file of list) {
          if (file.size > 10 * 1024 * 1024) {
            setErrorMsg(`檔案「${file.name}」超過 10 MB 單檔上限，已略過上傳。`);
            continue;
          }
          const isPdf = getExt(file.name) === '.pdf' || file.type === 'application/pdf';
          const contentBase64 = await fileToBase64(file);
          let payload: Record<string, unknown> = {
            fileName: file.name,
            mimeType: file.type || (isPdf ? 'application/pdf' : 'application/octet-stream'),
            sizeBytes: file.size,
            contentBase64,
          };
          if (isPdf) {
            try {
              const pdfRes = await extractPdfTextLayer(file);
              payload.pdfMeta = {
                pageCount: pdfRes.pageCount,
                hasTextLayer: pdfRes.hasTextLayer,
                textContent: pdfRes.textContent,
              };
            } catch (pdfErr) {
              payload.pdfMeta = {
                pageCount: 0,
                hasTextLayer: false,
                textContent: '',
                extractError: pdfErr instanceof Error ? pdfErr.message : 'PDF 檔案結構損壞或無法讀取',
              };
            }
          }

          const res = await apiJson<{ material: EphemeralMaterial }>(
            `/api/anonymous-workspace/sessions/${encodeURIComponent(sid)}/materials`,
            {
              method: 'POST',
              body: JSON.stringify(payload),
            }
          );
          if (res.status === 201 && res.data?.material) {
            setAnonMaterials((prev) => [...prev, res.data!.material]);
            const m = res.data.material;
            const statusLabel = m.needsOcr ? 'NEEDS_OCR' : m.parseStatus;
            const pageLabel = m.pageCount ? ` · ${m.pageCount} 頁` : '';
            setStatusMsg(
              `已處理「${m.fileName}」（格式：${m.detectedFormat || '未知'}${pageLabel}，狀態：${statusLabel}）`
            );
          } else {
            setErrorMsg(res.body?.error?.message || `檔案「${file.name}」匯入失敗（HTTP ${res.status}）`);
          }
        }
      } finally {
        setAnonBusy(false);
      }
      return;
    }

    // Member mode: batch upload to selected bank with real binary + PDF text-layer metadata
    if (selectedBankId) {
      for (const file of list) {
        if (file.size > 10 * 1024 * 1024) {
          setErrorMsg(`檔案「${file.name}」超過 10 MB 單檔上限，已略過上傳。`);
          continue;
        }
        const isPdf = getExt(file.name) === '.pdf' || file.type === 'application/pdf';
        const memberPayload: Record<string, unknown> = {
          fileName: file.name,
          mimeType: file.type || (isPdf ? 'application/pdf' : 'application/octet-stream'),
          sizeBytes: file.size,
          contentBase64: await fileToBase64(file),
          count: 1,
        };
        if (isPdf) {
          try {
            const pdfRes = await extractPdfTextLayer(file);
            memberPayload.pdfMeta = {
              pageCount: pdfRes.pageCount,
              hasTextLayer: pdfRes.hasTextLayer,
              textContent: pdfRes.textContent,
            };
          } catch (pdfErr) {
            memberPayload.pdfMeta = {
              pageCount: 0,
              hasTextLayer: false,
              textContent: '',
              extractError: pdfErr instanceof Error ? pdfErr.message : 'PDF 檔案結構損壞或無法讀取',
            };
          }
        }

        const res = await apiJson<{
          detectedFormat: string;
          parseStatus: string;
          needsOcr?: boolean;
          pageCount?: number | null;
          errorReason?: string | null;
          warnings?: string[];
          candidates?: CandidateItem[];
        }>(`/api/question-banks/${encodeURIComponent(selectedBankId)}/upload-material`, {
          method: 'POST',
          body: JSON.stringify(memberPayload),
        });
        if (res.status === 201 && res.data) {
          const statusLabel = res.data.needsOcr ? 'NEEDS_OCR' : res.data.parseStatus;
          const pageLabel = res.data.pageCount ? ` · ${res.data.pageCount} 頁` : '';
          setStatusMsg(
            res.data.parseStatus === 'PARSED'
              ? `已解析「${file.name}」[${res.data.detectedFormat}${pageLabel}] 並產生 ${(res.data.candidates || []).length} 題待審核候選題。`
              : `已處理「${file.name}」[${res.data.detectedFormat}${pageLabel}]（${statusLabel}：${res.data.errorReason || '尚未啟用對應解析器'}）。`
          );
        } else {
          setErrorMsg(res.body?.error?.message || `檔案「${file.name}」匯入失敗（HTTP ${res.status}）`);
        }
      }
      await loadBankDetail(selectedBankId);
      await loadBanks();
      return;
    }
    const first = list[0];
    setMaterialName(first.name);

    if (TEXT_EXTENSIONS.has(getExt(first.name))) {
      const text = await first.text();
      setMaterialText(text.slice(0, 19000));
      setStatusMsg(`已載入檔案「${first.name}」文字內容，請選擇或建立題庫後產生待審核候選題目。`);
    } else {
      setStatusMsg(`已選取檔案「${first.name}」，請先建立或選擇題庫後再上傳解析。`);
    }
  };

  const handleAnonAnalyze = async (materialId?: string) => {
    const sid = await ensureAnonSession();
    if (!sid) return;
    setAnonBusy(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiJson<{
        provider: string;
        usedFallback: boolean;
        candidate: EphemeralCandidate;
      }>(`/api/anonymous-workspace/sessions/${encodeURIComponent(sid)}/analyze`, {
        method: 'POST',
        body: JSON.stringify({ materialId, prompt: anonPrompt }),
      });
      if (res.status === 201 && res.data?.candidate) {
        setAnonCandidates((prev) => [res.data!.candidate, ...prev]);
        setStatusMsg(
          res.data.usedFallback
            ? `已透過離線回退模式（${res.data.provider}）完成分析並產生暫存候選題。`
            : `已透過 ${res.data.provider} 完成分析。`
        );
      } else {
        setErrorMsg(res.body?.error?.message || `AI 分析失敗（HTTP ${res.status}）`);
      }
    } finally {
      setAnonBusy(false);
    }
  };

  const handleAnonClear = async () => {
    if (!anonSessionId) return;
    await apiJson(`/api/anonymous-workspace/sessions/${encodeURIComponent(anonSessionId)}`, {
      method: 'DELETE',
    });
    setAnonSessionId(null);
    setAnonExpiresAt('');
    setAnonMaterials([]);
    setAnonCandidates([]);
    setStatusMsg('已立即清除所有匿名暫存教材與 AI 候選結果。');
  };

  const handleCreateBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newSubject.trim()) return;
    setErrorMsg(null);
    setStatusMsg(null);
    const res = await apiJson<{ bank: BankItem }>('/api/question-banks', {
      method: 'POST',
      body: JSON.stringify({
        title: newTitle.trim(),
        subject: newSubject.trim(),
        visibility: newVisibility,
      }),
    });
    if (res.status === 201 && res.data?.bank) {
      setNewTitle('');
      setNewSubject('');
      setSelectedBankId(res.data.bank.id);
      setStatusMsg(`已建立題庫「${res.data.bank.title}」`);
      await loadBanks();
    } else {
      setErrorMsg(res.body?.error?.message || `建立題庫失敗（HTTP ${res.status}）`);
    }
  };

  const handleDeleteBank = async (bankId: string) => {
    setErrorMsg(null);
    setStatusMsg(null);
    const res = await apiJson(`/api/question-banks/${encodeURIComponent(bankId)}`, {
      method: 'DELETE',
    });
    if (res.status === 200) {
      setStatusMsg('已刪除題庫。');
      setSelectedBankId(null);
      await loadBanks();
    } else {
      setErrorMsg(res.body?.error?.message || `刪除失敗（HTTP ${res.status}）`);
    }
  };

  const handleGenerateCandidates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBankId || materialText.trim().length < 10) return;
    setGenerating(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await apiJson<{ provider: string; usedFallback: boolean }>(
        `/api/question-banks/${encodeURIComponent(selectedBankId)}/generate-candidates`,
        {
          method: 'POST',
          body: JSON.stringify({
            materialName: materialName.trim() || '匯入教材片段',
            materialText: materialText.trim(),
            count: 1,
          }),
        }
      );
      if (res.status === 201) {
        setMaterialText('');
        setStatusMsg(
          res.data?.usedFallback
            ? `已透過離線回退模式（${res.data.provider}）產生待審核候選題目。`
            : `已透過 ${res.data?.provider} 產生待審核候選題目。`
        );
        await loadBankDetail(selectedBankId);
        await loadBanks();
      } else {
        setErrorMsg(res.body?.error?.message || `AI 建題失敗（HTTP ${res.status}）`);
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleApproveCandidate = async (candidateId: string) => {
    if (!selectedBankId) return;
    const res = await apiJson(
      `/api/question-banks/${encodeURIComponent(selectedBankId)}/candidates/${encodeURIComponent(candidateId)}/approve`,
      { method: 'POST' }
    );
    if (res.status === 201) {
      setStatusMsg('候選題目已核准並寫入正式題庫。');
      await loadBankDetail(selectedBankId);
      await loadBanks();
    } else {
      setErrorMsg(res.body?.error?.message || `核准失敗（HTTP ${res.status}）`);
    }
  };

  const handleRejectCandidate = async (candidateId: string) => {
    if (!selectedBankId) return;
    const res = await apiJson(
      `/api/question-banks/${encodeURIComponent(selectedBankId)}/candidates/${encodeURIComponent(candidateId)}`,
      { method: 'DELETE' }
    );
    if (res.status === 200) {
      setStatusMsg('已退回該筆候選題目。');
      await loadBankDetail(selectedBankId);
      await loadBanks();
    } else {
      setErrorMsg(res.body?.error?.message || `退回失敗（HTTP ${res.status}）`);
    }
  };

  return (
    <GlassCard style={{ padding: '24px', marginTop: '24px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Database size={20} />
            多格式教材匯入與 AI 智慧題庫工作區
          </h2>
          <p style={{ margin: '6px 0 0', fontSize: '12px', color: '#526B7B' }}>
            {authRequired
              ? '目前為「匿名暫存體驗模式（TTL 30 分鐘）」：檔案與 AI 結果僅存暫存記憶體，絕不永久寫入會員資料庫。'
              : `儲存模式：${persistenceMode || '檢驗中'}${persistenceNotice ? ` — ${persistenceNotice}` : ''}`}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {authRequired && onRequireLogin && (
            <GlassButton onClick={onRequireLogin}>登入會員以永久保存</GlassButton>
          )}
          <GlassButton onClick={() => void loadBanks()} disabled={loading}>
            <RefreshCw size={14} /> 重新整理
          </GlassButton>
        </div>
      </div>

      {/* Multi-format Drag & Drop Uploader (Available for BOTH Anonymous & Logged-In Users) */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files?.length) {
            void handleFilesSelected(e.dataTransfer.files);
          }
        }}
        onClick={() => fileInputRef.current?.click()}
        style={{
          padding: '22px',
          borderRadius: '14px',
          border: dragging ? '2px dashed #26343D' : '2px dashed rgba(143,169,184,0.75)',
          background: dragging ? 'rgba(217,226,234,0.55)' : 'rgba(245,242,234,0.45)',
          textAlign: 'center',
          cursor: 'pointer',
          marginBottom: '16px',
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.txt,.md,.html,.json,.xml,image/*,audio/*,video/*,.zip"
          style={{ display: 'none' }}
          onChange={(e) => {
            if (e.target.files?.length) {
              void handleFilesSelected(e.target.files);
              e.target.value = '';
            }
          }}
        />
        <Upload size={24} color="#526B7B" style={{ marginBottom: '6px' }} />
        <div style={{ fontWeight: 700, fontSize: '14px', color: '#26343D' }}>
          拖曳多份教材至此，或點擊選擇檔案
        </div>
        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>
          支援 PDF、Word、PPT、Excel、CSV、TXT、Markdown、HTML、JSON、XML、圖片、音訊、影片與 ZIP（禁止可執行檔與路徑穿越）
        </div>
      </div>

      {errorMsg && (
        <div style={{ padding: '10px 14px', borderRadius: '10px', background: 'rgba(220,38,38,0.08)', color: '#991b1b', marginBottom: '12px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <ShieldAlert size={15} /> {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div style={{ padding: '10px 14px', borderRadius: '10px', background: 'rgba(22,163,74,0.1)', color: '#166534', marginBottom: '12px', fontSize: '13px' }}>
          {statusMsg}
        </div>
      )}

      {authRequired ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
          <GlassPanel style={{ padding: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <h3 style={{ margin: 0, fontSize: '15px' }}>匿名暫存教材（{anonMaterials.length}）</h3>
              {anonSessionId && (
                <GlassButton onClick={() => void handleAnonClear()} disabled={anonBusy}>
                  <Trash2 size={13} /> 立即清除暫存
                </GlassButton>
              )}
            </div>
            {anonExpiresAt && !anonExpired && (
              <p style={{ margin: '0 0 8px', fontSize: '11px', color: '#475569' }}>
                剩餘時間：<strong>{formatRemaining(anonRemainingSec)}</strong>（到期：{new Date(anonExpiresAt).toLocaleTimeString()}）
                · 單程序暫存記憶體，重啟後清除
              </p>
            )}
            {anonExpired && (
              <div style={{ padding: '8px 10px', borderRadius: '8px', background: 'rgba(217,119,6,0.12)', color: '#92400e', fontSize: '12px', marginBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <span>工作階段已到期，請重新建立工作階段。</span>
                <GlassButton onClick={() => void ensureAnonSession(true)}>重新建立</GlassButton>
              </div>
            )}
            {anonMaterials.length === 0 ? (
              <p style={{ fontSize: '13px', color: '#64748b' }}>尚未上傳教材；請使用上方拖曳區匯入檔案開始體驗。</p>
            ) : (
              <div style={{ display: 'grid', gap: '8px' }}>
                {anonMaterials.map((m) => (
                  <div key={m.id} style={{ padding: '10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <div style={{ fontWeight: 600 }}>
                        {m.fileName}
                        {m.detectedFormat ? ` [${m.detectedFormat}]` : ''}
                        {m.pageCount ? ` · ${m.pageCount} 頁` : ''}
                      </div>
                      <button
                        type="button"
                        onClick={() => setAnonMaterials((prev) => prev.filter((item) => item.id !== m.id))}
                        style={{ border: 'none', background: 'transparent', color: '#64748b', cursor: 'pointer', fontSize: '12px' }}
                        title="移除此待匯入檔案"
                      >
                        移除
                      </button>
                    </div>
                    <div style={{ fontSize: '12px', color: m.parseStatus === 'PARSED' ? '#166534' : m.parseStatus === 'FAILED' ? '#991b1b' : '#92400e', margin: '4px 0' }}>
                      {m.parseStatus === 'PARSED'
                        ? '已解析成功（PARSED）'
                        : m.needsOcr
                          ? '需 OCR（NEEDS_OCR）'
                          : m.parseStatus === 'FAILED'
                            ? '解析失敗（FAILED）'
                            : '需外部解析器／OCR'} — {m.statusReason}
                      {m.tables && m.tables.length > 0 ? `（含表格 ${m.tables.length} 列）` : ''}
                    </div>
                    {m.warnings && m.warnings.length > 0 && (
                      <div style={{ fontSize: '11px', color: '#991b1b', marginBottom: '4px' }}>
                        安全提醒：{m.warnings.join('；')}
                      </div>
                    )}
                    <GlassButton onClick={() => void handleAnonAnalyze(m.id)} disabled={anonBusy || m.parseStatus === 'FAILED'}>
                      <Sparkles size={13} /> AI 分析與產生暫存題目
                    </GlassButton>
                  </div>
                ))}
              </div>
            )}
          </GlassPanel>

          <GlassPanel style={{ padding: '16px' }}>
            <h3 style={{ margin: '0 0 10px', fontSize: '15px' }}>AI 問答與暫存候選題（{anonCandidates.length}）</h3>
            <input
              value={anonPrompt}
              onChange={(e) => setAnonPrompt(e.target.value)}
              placeholder="向 AI 助教提問或指定出題方向..."
              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', marginBottom: '12px', boxSizing: 'border-box' }}
            />
            {anonCandidates.length === 0 ? (
              <p style={{ fontSize: '13px', color: '#64748b' }}>尚未產生 AI 分析結果。點擊左側教材的「AI 分析」即可體驗。</p>
            ) : (
              <div style={{ display: 'grid', gap: '8px' }}>
                {anonCandidates.map((c) => (
                  <div key={c.id} style={{ padding: '10px', borderRadius: '8px', border: '1px solid rgba(189,167,126,0.5)', background: c.reviewStatus === 'ACCEPTED' ? 'rgba(22,163,74,0.08)' : c.reviewStatus === 'REJECTED' ? 'rgba(148,163,184,0.18)' : 'rgba(245,242,234,0.65)', fontSize: '13px' }}>
                    <textarea
                      value={c.content}
                      onChange={(e) => handleAnonCandidateEdit(c.id, e.target.value)}
                      rows={2}
                      style={{ width: '100%', boxSizing: 'border-box', fontWeight: 600, marginBottom: '4px', padding: '6px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px' }}
                    />
                    <div style={{ fontSize: '12px', color: '#475569', marginBottom: '6px' }}>{c.explanation}</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>
                        Provider：{c.provider}{c.usedFallback ? '（離線回退模式）' : ''}
                        {c.reviewStatus === 'ACCEPTED' ? ' · 已納入暫存題庫' : c.reviewStatus === 'REJECTED' ? ' · 已拒絕' : ''}
                      </span>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <GlassButton onClick={() => handleAnonCandidateDecision(c.id, 'ACCEPTED')}>
                          <CheckCircle2 size={12} /> 接受
                        </GlassButton>
                        <GlassButton onClick={() => handleAnonCandidateDecision(c.id, 'REJECTED')}>
                          <XCircle size={12} /> 拒絕
                        </GlassButton>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassPanel>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
          <GlassPanel style={{ padding: '16px' }}>
            <h3 style={{ margin: '0 0 12px', fontSize: '15px' }}>建立新題庫</h3>
            <form onSubmit={handleCreateBank} style={{ display: 'grid', gap: '8px', marginBottom: '16px' }}>
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="題庫名稱（例如：資訊安全重點）"
                style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
              <input
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                placeholder="科目分類（例如：資訊科技）"
                style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
              <select
                value={newVisibility}
                onChange={(e) => setNewVisibility(e.target.value as 'private' | 'public')}
                style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              >
                <option value="private">個人題庫（預設私人）</option>
                <option value="public">公開共享題庫（需教師／管理員權限）</option>
              </select>
              <GlassButton type="submit">
                <Plus size={14} /> 新增題庫
              </GlassButton>
            </form>

            <h3 style={{ margin: '0 0 8px', fontSize: '15px' }}>我的題庫（{banks.length}）</h3>
            {banks.length === 0 ? (
              <p style={{ fontSize: '13px', color: '#64748b' }}>目前尚無題庫，請在上方建立第一份題庫。</p>
            ) : (
              <div style={{ display: 'grid', gap: '8px' }}>
                {banks.map((b) => (
                  <div
                    key={b.id}
                    onClick={() => setSelectedBankId(b.id)}
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      cursor: 'pointer',
                      border: selectedBankId === b.id ? '1.5px solid #26343D' : '1px solid rgba(148,163,184,0.35)',
                      background: selectedBankId === b.id ? 'rgba(217,226,234,0.45)' : 'rgba(255,255,255,0.55)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '14px' }}>{b.title}</div>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>
                        {b.subject} · 正式 {b.questionCount} 題 · 待審 {b.pendingCandidateCount} 題
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="刪除題庫"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDeleteBank(b.id);
                      }}
                      style={{ border: 'none', background: 'transparent', color: '#dc2626', cursor: 'pointer' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </GlassPanel>

          <GlassPanel style={{ padding: '16px' }}>
            {!selectedBankId ? (
              <p style={{ fontSize: '13px', color: '#64748b' }}>請先從左側選擇或建立一份題庫。</p>
            ) : (
              <>
                <h3 style={{ margin: '0 0 10px', fontSize: '15px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Sparkles size={15} /> 教材內容 → AI 產生待審核候選題目
                </h3>
                <form onSubmit={handleGenerateCandidates} style={{ display: 'grid', gap: '8px', marginBottom: '16px' }}>
                  <input
                    value={materialName}
                    onChange={(e) => setMaterialName(e.target.value)}
                    placeholder="來源教材名稱（可由上方拖曳自動帶入）"
                    style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                  />
                  <textarea
                    value={materialText}
                    onChange={(e) => setMaterialText(e.target.value)}
                    placeholder="或在此貼上欲解析的教材段落（至少 10 字）..."
                    rows={3}
                    style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', resize: 'vertical' }}
                  />
                  <GlassButton type="submit" disabled={generating || materialText.trim().length < 10}>
                    <FileText size={14} /> {generating ? '產生中...' : '產生待審核候選題目'}
                  </GlassButton>
                </form>

                <h4 style={{ margin: '12px 0 8px', fontSize: '14px' }}>待人工審核候選題目（{candidates.length}）</h4>
                {candidates.length === 0 ? (
                  <p style={{ fontSize: '12px', color: '#64748b' }}>目前沒有待審核候選題目。</p>
                ) : (
                  <div style={{ display: 'grid', gap: '8px', marginBottom: '16px' }}>
                    {candidates.map((c) => (
                      <div key={c.id} style={{ padding: '10px', borderRadius: '8px', border: '1px solid rgba(189,167,126,0.5)', background: 'rgba(245,242,234,0.65)', fontSize: '13px' }}>
                        <div style={{ fontWeight: 600, marginBottom: '4px' }}>{c.content}</div>
                        <div style={{ fontSize: '12px', color: '#475569', marginBottom: '6px' }}>
                          來源：{c.sourceMaterial} · Provider：{c.generatedByProvider}
                          {c.usedFallback ? '（離線回退模式）' : ''}
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <GlassButton onClick={() => void handleApproveCandidate(c.id)}>
                            <CheckCircle2 size={13} /> 核准入庫
                          </GlassButton>
                          <GlassButton onClick={() => void handleRejectCandidate(c.id)}>
                            <XCircle size={13} /> 退回
                          </GlassButton>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <h4 style={{ margin: '12px 0 8px', fontSize: '14px' }}>正式題庫題目（{questions.length}）</h4>
                {questions.length === 0 ? (
                  <p style={{ fontSize: '12px', color: '#64748b' }}>尚未有正式題目；請手動新增或核准上方 AI 候選題目。</p>
                ) : (
                  <div style={{ display: 'grid', gap: '6px' }}>
                    {questions.map((q) => (
                      <div key={q.id} style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '13px' }}>
                        <div style={{ fontWeight: 600 }}>{q.content}</div>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>
                          分類：{q.category} · 難度：{q.difficulty} · 來源：{q.sourceMaterial}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </GlassPanel>
        </div>
      )}
    </GlassCard>
  );
};
