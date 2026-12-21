import React, { useState, useEffect, useMemo } from 'react';
import {
  Play,
  RotateCcw,
  Sparkles,
  Laptop,
  Smartphone,
  ShieldCheck,
  Save,
  Database,
  CheckCheck,
  Loader2,
} from 'lucide-react';
import { Navbar } from '../../components/Navbar';
import { Footer } from '../../components/Footer';
import { IsolatedHtmlPreviewPane, PreviewViewportMode } from '../../components/common/IsolatedHtmlPreviewPane';
import { GlassSurface, GlassPanel, GlassButton } from '../../components/common';
import { injectScrollablePreviewSafetyStyle } from '../../utils/htmlPreviewUtils';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import { practicalApi, resourceApi, resolveResourceUrl, isDemoMode } from '../../services/api';
interface PracticalTaskDetail {
  id: number;
  code: string;
  title: string;
  description: string;
  defaultHtml: string;
  defaultCss: string;
  theme?: string;
  [key: string]: any;
}
const OFFICIAL_PRACTICAL_TASKS: PracticalTaskDetail[] = [
  {
    id: 1,
    code: 'SANDBOX-01',
    title: '通用 HTML / CSS 演練範例',
    description: '可自由編輯 HTML 與 CSS 並於右側預覽區即時檢視結果。',
    defaultHtml: '<main style="padding:24px;font-family:sans-serif;"><h1>歡迎使用智慧題庫平台程式碼沙盒</h1><p>在此撰寫與測試你的 HTML / CSS 程式碼。</p></main>',
    defaultCss: 'body { margin: 0; background: #f5f2ea; color: #26343d; }',
  },
];
const PracticalSandboxPage: React.FC<{ initialTaskId?: number; onTaskChange?: (id: number) => void }> = () => (
  <div style={{ padding: '24px', textAlign: 'center', color: '#526B7B' }}>
    已切換為通用單頁程式碼沙盒模式；請使用「單頁程式碼快速演練」自由測試 HTML / CSS。
  </div>
);
import { useStudyTimer } from '../../hooks/useStudyTimer';

interface CodeEditorPageProps {
  onOpenTeacherApply?: () => void;
}

export const CodeEditorPage: React.FC<CodeEditorPageProps> = ({ onOpenTeacherApply }) => {
  const { openAuth } = useAuth();
  const { route, goToHome, goToCertifications, goToPracticalLearning } = useNavigation();

  // Track active study time for practical exercises
  useStudyTimer({ moduleType: 'PRACTICAL' });

  // Selected task id from route or default to 1
  const initialTaskId = route.taskId || 1;
  const [selectedTaskId, setSelectedTaskId] = useState<number>(initialTaskId);
  const [selectedVersion, setSelectedVersion] = useState<'VERSION_A' | 'VERSION_B'>('VERSION_A');
  const [editorMode, setEditorMode] = useState<'multipage' | 'single'>('multipage');
  const [activeTab, setActiveTab] = useState<'html' | 'css' | 'js'>('html');
  const [viewMode, setViewMode] = useState<PreviewViewportMode>('desktop');
  const [mobilePane, setMobilePane] = useState<'code' | 'preview'>('code');
  const [openingFullPage, setOpeningFullPage] = useState<boolean>(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const currentTask: PracticalTaskDetail =
    OFFICIAL_PRACTICAL_TASKS.find((t) => t.id === selectedTaskId) || OFFICIAL_PRACTICAL_TASKS[0];

  const [htmlCode, setHtmlCode] = useState<string>(currentTask.defaultHtmlCode);
  const [cssCode, setCssCode] = useState<string>(currentTask.defaultCssCode);
  const [jsCode, setJsCode] = useState<string>(
    currentTask.defaultJsCode || '/* 官方檢定 JavaScript 互動腳本區 */\nconsole.log("CODE TO KNOW 沙盒已就緒");'
  );
  const [previewKey, setPreviewKey] = useState<number>(0);

  // Database synchronization state
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [isLoadedFromDb, setIsLoadedFromDb] = useState<boolean>(false);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);

  // When task or version changes, try loading from DB or fallback to default
  useEffect(() => {
    let isMounted = true;
    const t = OFFICIAL_PRACTICAL_TASKS.find((item) => item.id === selectedTaskId) || OFFICIAL_PRACTICAL_TASKS[0];

    // Set default baseline
    setHtmlCode(t.defaultHtmlCode);
    setCssCode(t.defaultCssCode);
    setJsCode(t.defaultJsCode || '/* 官方檢定 JavaScript 互動腳本區 */\nconsole.log("CODE TO KNOW 沙盒已就緒");');
    setIsLoadedFromDb(false);
    setSaveStatus('idle');

    // Attempt to load remote saved code from PostgreSQL 17
    practicalApi
      .getSavedCode(selectedTaskId, selectedVersion)
      .then((res) => {
        if (!isMounted) return;
        if (res && res.success && res.data && res.data.hasSavedCode) {
          if (res.data.savedHtmlCode) setHtmlCode(res.data.savedHtmlCode);
          if (res.data.savedCssCode) setCssCode(res.data.savedCssCode);
          if (res.data.savedJsCode !== undefined && res.data.savedJsCode !== null) {
            setJsCode(res.data.savedJsCode);
          }
          setIsLoadedFromDb(true);
          if (res.data.lastPracticedAt) {
            setLastSavedTime(new Date(res.data.lastPracticedAt).toLocaleTimeString('zh-TW'));
          }
        }
      })
      .catch(() => {
        // Fallback to default code quietly
      })
      .finally(() => {
        if (isMounted) setPreviewKey((k) => k + 1);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedTaskId, selectedVersion]);

  const handleReset = () => {
    setHtmlCode(currentTask.defaultHtmlCode);
    setCssCode(currentTask.defaultCssCode);
    setJsCode(currentTask.defaultJsCode || '/* 官方檢定 JavaScript 互動腳本區 */\nconsole.log("CODE TO KNOW 沙盒已就緒");');
    setIsLoadedFromDb(false);
    setPreviewKey((k) => k + 1);
  };

  const handleRun = () => {
    setPreviewError(null);
    setPreviewKey((k) => k + 1);
  };

  const handleOpenSingleFullPage = async () => {
    setPreviewError(null);
    if (isDemoMode) {
      setPreviewError('純靜態展示模式無後端隔離伺服器，無法透過獨立來源開啟新分頁。');
      return;
    }
    setOpeningFullPage(true);
    try {
      const res = await resourceApi.createSandboxPreview({
        entryFile: 'index.html',
        files: [
          { path: 'index.html', content: combinedSrcDoc, encoding: 'utf8' },
          { path: 'css/style.css', content: cssCode, encoding: 'utf8' },
          { path: 'js/app.js', content: jsCode, encoding: 'utf8' },
        ],
      });
      if (!res.success || !res.data?.entryUrl) {
        setPreviewError(res.error?.message || '建立獨立完整頁面失敗');
        return;
      }
      const targetUrl = resolveResourceUrl(res.data.entryUrl);
      const win = window.open(targetUrl, '_blank', 'noopener,noreferrer');
      if (!win) {
        setPreviewError(`瀏覽器封鎖了新分頁，請手動開啟：${targetUrl}`);
      }
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : '開啟獨立預覽分頁失敗');
    } finally {
      setOpeningFullPage(false);
    }
  };

  const handleSaveToDb = async () => {
    setSaveStatus('saving');
    try {
      const res = await practicalApi.saveProgress(selectedTaskId, {
        version: selectedVersion,
        savedHtmlCode: htmlCode,
        savedCssCode: cssCode,
        savedJsCode: jsCode,
        status: 'IN_PROGRESS',
      });
      if (res && res.success) {
        setSaveStatus('saved');
        setIsLoadedFromDb(true);
        setLastSavedTime(new Date().toLocaleTimeString('zh-TW'));
        setTimeout(() => setSaveStatus('idle'), 3000);
      } else {
        setSaveStatus('error');
      }
    } catch (err) {
      console.error('儲存至資料庫失敗:', err);
      setSaveStatus('error');
    }
  };

  // Compile combined HTML document with safe isolated styles and scripts
  // Inject CSP into iframe head to strictly isolate from parent environment
  const combinedSrcDoc = useMemo(() => {
    const rawDoc = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <!-- Safe Sandbox CSP: Prohibit outbound network calls and parent access -->
  <meta http-equiv="Content-Security-Policy" content="default-src 'self' 'unsafe-inline' data:; connect-src 'none';">
  <style>
    ${cssCode}
  </style>
</head>
<body>
  ${htmlCode.replace(/<!DOCTYPE html>[\s\S]*?<body[^>]*>/i, '').replace(/<\/body>[\s\S]*?<\/html>/i, '')}
  <script>
    try {
      ${jsCode}
    } catch (err) {
      console.warn("沙盒腳本執行警告:", err);
    }
  </script>
</body>
</html>`;
    return injectScrollablePreviewSafetyStyle(rawDoc);
  }, [htmlCode, cssCode, jsCode]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--surface-base)' }}>
      <Navbar onOpenAuth={openAuth} onOpenTeacherApply={onOpenTeacherApply} />

      <main style={{ flex: 1, paddingBottom: 'var(--space-16)' }}>
        {/* Breadcrumb Header */}
        <section style={{ backgroundColor: 'var(--surface-base)', borderBottom: '1px solid var(--border-subtle)', padding: 'var(--space-6) 0' }}>
          <div className="container-workspace">
            <nav className="breadcrumb-nav" aria-label="導覽路徑" style={{ marginBottom: '8px' }}>
              <a href="#hero" onClick={(e) => { e.preventDefault(); goToHome(); }}>首頁</a>
              <span>/</span>
              <a href="#certifications" onClick={(e) => { e.preventDefault(); goToCertifications(); }}>證照中心</a>
              <span>/</span>
              <a href="#practical" onClick={(e) => { e.preventDefault(); goToPracticalLearning(); }}>術科工作區</a>
              <span>/</span>
              <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>HTML/CSS 安全程式沙盒</span>
            </nav>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <span className="badge badge-gold">安全隔離沙盒</span>
                  <span className="badge badge-neutral" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <ShieldCheck size={12} color="#2E7D32" />
                    <span>Iframe Sandbox 嚴格隔離防護</span>
                  </span>
                </div>
                <h1 className="text-h2" style={{ fontSize: '24px' }}>
                  線上雙欄即時程式碼沙盒
                </h1>
              </div>

              {/* Task Selector Dropdown */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  選擇題組骨架：
                </span>
                <select
                  value={selectedTaskId}
                  onChange={(e) => setSelectedTaskId(Number(e.target.value))}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-default)',
                    backgroundColor: 'var(--surface-base)',
                    fontSize: '13px',
                    fontWeight: 600,
                    color: 'var(--color-brand-deep-slate)',
                  }}
                >
                  {OFFICIAL_PRACTICAL_TASKS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* Security Isolation Notice */}
        <div className="container-workspace" style={{ marginTop: '16px' }}>
          <div className="demo-banner">
            <Sparkles size={16} />
            <span>
              <strong>安全隔離說明：</strong>本程式碼編輯器採用 W3C 規格之 <code style={{ background: '#EFECE3', padding: '2px 4px', borderRadius: '3px' }}>iframe sandbox="allow-scripts"</code> 與內容安全政策（CSP），有效隔絕外部惡意腳本存取 Cookie 或父層環境，保障系統與使用者資料安全。
            </span>
          </div>
        </div>

        {/* 沙盒模式切換器：多頁網站沙盒 vs 單頁快速演練 */}
        <div className="container-workspace" style={{ marginTop: '16px' }}>
          <GlassPanel style={{ display: 'inline-flex', padding: '4px', borderRadius: '12px', gap: '4px' }}>
            <button
              type="button"
              onClick={() => setEditorMode('multipage')}
              style={{
                padding: '6px 14px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: editorMode === 'multipage' ? '#FFFFFF' : 'transparent',
                fontWeight: editorMode === 'multipage' ? 700 : 500,
                color: editorMode === 'multipage' ? '#5A7D6C' : '#526B7B',
                cursor: 'pointer',
                fontSize: '13px',
              }}
            >
              🌐 多頁 HTML/CSS 網站沙盒 (支援超連結與子頁)
            </button>
            <button
              type="button"
              onClick={() => setEditorMode('single')}
              style={{
                padding: '6px 14px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: editorMode === 'single' ? '#FFFFFF' : 'transparent',
                fontWeight: editorMode === 'single' ? 700 : 500,
                color: editorMode === 'single' ? '#26343D' : '#526B7B',
                cursor: 'pointer',
                fontSize: '13px',
              }}
            >
              📄 單頁程式碼快速演練
            </button>
          </GlassPanel>
        </div>

        {editorMode === 'multipage' ? (
          <div className="container-workspace" style={{ marginTop: '12px' }}>
            <PracticalSandboxPage initialTaskId={selectedTaskId} onTaskChange={setSelectedTaskId} />
          </div>
        ) : (
          /* Dual-Pane Code Sandbox Workspace */
          <div className="container-workspace" style={{ marginTop: '16px' }}>
          <GlassSurface variant="surface" padding="10px">
          {/* Toolbar */}
          <GlassPanel
            style={{
              borderBottomLeftRadius: 0,
              borderBottomRightRadius: 0,
              padding: '10px 16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            {/* Left: Code Tabs & Version Switcher */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              {/* Code Language Tabs */}
              <div style={{ display: 'flex', gap: '4px' }}>
                <button
                  type="button"
                  onClick={() => setActiveTab('html')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 'var(--radius-xs)',
                    border: 'none',
                    backgroundColor: activeTab === 'html' ? '#526B7B' : 'transparent',
                    color: activeTab === 'html' ? '#FFFFFF' : 'var(--text-secondary)',
                    fontWeight: 600,
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <span>HTML 骨架</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('css')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 'var(--radius-xs)',
                    border: 'none',
                    backgroundColor: activeTab === 'css' ? '#526B7B' : 'transparent',
                    color: activeTab === 'css' ? '#FFFFFF' : 'var(--text-secondary)',
                    fontWeight: 600,
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <span>CSS 樣式</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('js')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 'var(--radius-xs)',
                    border: 'none',
                    backgroundColor: activeTab === 'js' ? '#526B7B' : 'transparent',
                    color: activeTab === 'js' ? '#FFFFFF' : 'var(--text-secondary)',
                    fontWeight: 600,
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <span>JS 腳本</span>
                </button>
              </div>

              {/* Version Isolation Switcher */}
              <div style={{ display: 'flex', background: 'var(--surface-base)', borderRadius: 'var(--radius-xs)', border: '1px solid var(--border-subtle)', padding: '2px' }}>
                <button
                  type="button"
                  onClick={() => setSelectedVersion('VERSION_A')}
                  title="版本 A：官方素材與標準規範版"
                  style={{
                    padding: '3px 8px',
                    border: 'none',
                    borderRadius: '2px',
                    backgroundColor: selectedVersion === 'VERSION_A' ? '#D9E2EA' : 'transparent',
                    color: selectedVersion === 'VERSION_A' ? '#26343D' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontSize: '11px',
                    fontWeight: selectedVersion === 'VERSION_A' ? 700 : 500,
                  }}
                >
                  版本 A (官方素材)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedVersion('VERSION_B')}
                  title="版本 B：影音串流教學版"
                  style={{
                    padding: '3px 8px',
                    border: 'none',
                    borderRadius: '2px',
                    backgroundColor: selectedVersion === 'VERSION_B' ? '#D9E2EA' : 'transparent',
                    color: selectedVersion === 'VERSION_B' ? '#26343D' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontSize: '11px',
                    fontWeight: selectedVersion === 'VERSION_B' ? 700 : 500,
                  }}
                >
                  版本 B (影音教學)
                </button>
              </div>
            </div>

            {/* Right: Actions */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {/* Database Sync Status Badge */}
              {isLoadedFromDb && (
                <span
                  style={{
                    fontSize: '11px',
                    padding: '3px 8px',
                    borderRadius: '4px',
                    backgroundColor: '#E8F5E9',
                    color: '#2E7D32',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontWeight: 600,
                  }}
                >
                  <Database size={12} />
                  <span>已載入資料庫保存代碼 {lastSavedTime ? `(${lastSavedTime})` : ''}</span>
                </span>
              )}

              {saveStatus === 'saved' && (
                <span
                  style={{
                    fontSize: '11px',
                    padding: '3px 8px',
                    borderRadius: '4px',
                    backgroundColor: '#E8F5E9',
                    color: '#2E7D32',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontWeight: 600,
                  }}
                >
                  <CheckCheck size={12} />
                  <span>已成功保存至 PG17！</span>
                </span>
              )}

              {/* Viewport Width Switcher */}
              <div style={{ display: 'flex', background: 'var(--surface-base)', borderRadius: 'var(--radius-xs)', border: '1px solid var(--border-subtle)', padding: '2px' }}>
                <button
                  type="button"
                  onClick={() => setViewMode('desktop')}
                  title="1024px 考場標準寬度"
                  style={{
                    padding: '4px 8px',
                    border: 'none',
                    borderRadius: '2px',
                    backgroundColor: viewMode === 'desktop' ? '#D9E2EA' : 'transparent',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '11px',
                    fontWeight: 600,
                  }}
                >
                  <Laptop size={14} />
                  <span>1024px 桌機</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('mobile')}
                  title="手機響應式測試"
                  style={{
                    padding: '4px 8px',
                    border: 'none',
                    borderRadius: '2px',
                    backgroundColor: viewMode === 'mobile' ? '#D9E2EA' : 'transparent',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '11px',
                    fontWeight: 600,
                  }}
                >
                  <Smartphone size={14} />
                  <span>RWD 響應</span>
                </button>
              </div>

              <GlassButton
                tone="ivory"
                className="btn btn-outline btn-sm"
                onClick={handleReset}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              >
                <RotateCcw size={13} />
                <span>重設骨架</span>
              </GlassButton>

              <GlassButton
                tone="ivory"
                className="btn btn-outline btn-sm"
                onClick={handleSaveToDb}
                disabled={saveStatus === 'saving'}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  borderColor: '#526B7B',
                  color: '#26343D',
                  fontWeight: 600,
                }}
              >
                {saveStatus === 'saving' ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                <span>{saveStatus === 'saving' ? '保存中...' : '保存至資料庫'}</span>
              </GlassButton>

              <GlassButton
                tone="slate"
                className="btn btn-primary btn-sm"
                onClick={handleRun}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              >
                <Play size={13} />
                <span>執行預覽</span>
              </GlassButton>
            </div>
          </GlassPanel>

          {/* Mobile Pane Switcher (visible only on screens <= 767px) */}
          <div
            className="editor-mobile-switcher"
            style={{
              padding: '8px 16px',
              backgroundColor: '#FFFFFF',
              borderLeft: '1px solid var(--border-default)',
              borderRight: '1px solid var(--border-default)',
              borderBottom: '1px solid var(--border-subtle)',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)' }}>行動端檢視切換：</span>
            <div style={{ display: 'flex', gap: '4px', background: 'var(--surface-base)', padding: '2px', borderRadius: '4px' }}>
              <button
                type="button"
                onClick={() => setMobilePane('code')}
                style={{
                  padding: '4px 10px',
                  border: 'none',
                  borderRadius: '3px',
                  backgroundColor: mobilePane === 'code' ? 'var(--color-brand-deep-slate)' : 'transparent',
                  color: mobilePane === 'code' ? '#FFFFFF' : 'var(--text-secondary)',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                程式碼編輯區
              </button>
              <button
                type="button"
                onClick={() => setMobilePane('preview')}
                style={{
                  padding: '4px 10px',
                  border: 'none',
                  borderRadius: '3px',
                  backgroundColor: mobilePane === 'preview' ? 'var(--color-brand-gold)' : 'transparent',
                  color: mobilePane === 'preview' ? '#FFFFFF' : 'var(--text-secondary)',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                即時預覽區
              </button>
            </div>
          </div>

          {/* Dual Column Workspace Container */}
          <div
            className={`editor-dual-grid ${mobilePane === 'code' ? 'show-editor-only' : 'show-preview-only'}`}
          >
            {/* Left Column: Code Editor */}
            <div className="editor-pane-code" style={{ display: 'flex', flexDirection: 'column', borderRight: '1px solid var(--border-default)', height: '100%', minHeight: '380px' }}>
              <div style={{ backgroundColor: '#26343D', color: '#D9E2EA', padding: '8px 16px', fontSize: '11px', fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                {activeTab === 'html'
                  ? 'HTML Editor (可即時編輯)'
                  : activeTab === 'css'
                  ? 'CSS Editor (可即時編輯)'
                  : 'JavaScript Editor (可即時編輯)'}
              </div>

              {activeTab === 'html' && (
                <textarea
                  value={htmlCode}
                  onChange={(e) => setHtmlCode(e.target.value)}
                  style={{
                    flex: 1,
                    width: '100%',
                    padding: '16px',
                    fontFamily: 'Consolas, Monaco, "Courier New", monospace',
                    fontSize: '13px',
                    lineHeight: 1.6,
                    border: 'none',
                    outline: 'none',
                    resize: 'none',
                    backgroundColor: '#FAF9F5',
                    color: '#26343D',
                  }}
                  spellCheck={false}
                  aria-label="HTML 編輯區"
                />
              )}

              {activeTab === 'css' && (
                <textarea
                  value={cssCode}
                  onChange={(e) => setCssCode(e.target.value)}
                  style={{
                    flex: 1,
                    width: '100%',
                    padding: '16px',
                    fontFamily: 'Consolas, Monaco, "Courier New", monospace',
                    fontSize: '13px',
                    lineHeight: 1.6,
                    border: 'none',
                    outline: 'none',
                    resize: 'none',
                    backgroundColor: '#FAF9F5',
                    color: '#26343D',
                  }}
                  spellCheck={false}
                  aria-label="CSS 編輯區"
                />
              )}

              {activeTab === 'js' && (
                <textarea
                  value={jsCode}
                  onChange={(e) => setJsCode(e.target.value)}
                  style={{
                    flex: 1,
                    width: '100%',
                    padding: '16px',
                    fontFamily: 'Consolas, Monaco, "Courier New", monospace',
                    fontSize: '13px',
                    lineHeight: 1.6,
                    border: 'none',
                    outline: 'none',
                    resize: 'none',
                    backgroundColor: '#FAF9F5',
                    color: '#26343D',
                  }}
                  spellCheck={false}
                  aria-label="JavaScript 編輯區"
                />
              )}
            </div>

            {/* Right Column: Unified Isolated Preview Pane */}
            <div className="editor-pane-preview" style={{ display: 'flex', flexDirection: 'column', backgroundColor: '#FFFFFF', padding: '12px', gap: '10px', minWidth: 0, minHeight: 0 }}>
              <IsolatedHtmlPreviewPane
                title="程式碼沙盒安全預覽"
                srcDoc={combinedSrcDoc}
                frameKey={previewKey}
                viewportMode={viewMode}
                onViewportChange={setViewMode}
                onReload={handleRun}
                onOpenFullPage={handleOpenSingleFullPage}
                openingFullPage={openingFullPage}
                openFullPageTestId="single-sandbox-open-full-page"
                iframeTestId="single-sandbox-preview-iframe"
                errorMessage={previewError}
                minHeight="clamp(580px, 70vh, 860px)"
                minContentWidth="1024px"
                modalTitle={`${currentTask.title} — 單頁演練放大全覽`}
                modalSubtitle="已套用 null-origin CSP 隔離（禁止讀取主站 Cookie、Token 或父層 DOM）"
              />
            </div>
          </div>
          </GlassSurface>
        </div>
      )}
    </main>

      <Footer />
    </div>
  );
};
