import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Play,
  RotateCcw,
  Copy,
  Check,
  FileCode,
  ShieldCheck,
  ArrowLeft,
  Award,
  Upload,
  FolderOpen,
  Plus,
  Trash2,
  Image as ImageIcon,
} from 'lucide-react';
import {
  VirtualProject,
  VirtualFile,
  getStudentProject,
  saveStudentProject,
  resetStudentProjectToStandard,
  compileMultiPagePreview,
  guessVirtualFileType,
} from '../../../utils/practicalSandboxEngine';
import {
  findEntryHtmlPath,
  isHtmlFilePath,
  isImageFilePath,
  isTextCodeFilePath,
} from '../../../utils/htmlPreviewUtils';
import {
  evaluateTaskHtml,
} from '../../../data/officialPracticalRules';
import {
  EvaluationSummaryDto,
} from '../../../utils/staticEvaluationEngine';
import { PracticalEvaluationModal } from '../../../components/practical';
import {
  IsolatedHtmlPreviewPane,
  PreviewViewportMode,
} from '../../../components/common/IsolatedHtmlPreviewPane';
import { formatPracticalTaskGroupLabel } from '../../../data/practicalTasksData';
import { useAuth } from '../../../context/AuthContext';
import { practicalApi, resourceApi, resolveResourceUrl, isDemoMode } from '../../../services/api';

interface PracticalSandboxPageProps {
  initialTaskId?: number;
  onBackToHome?: () => void;
  onBackToDetail?: (taskId: number) => void;
}

function readBrowserFile(file: File): Promise<{ content: string; encoding: 'utf8' | 'base64' }> {
  const isText = isTextCodeFilePath(file.name);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      if (isText) {
        resolve({ content: raw, encoding: 'utf8' });
      } else {
        const commaIdx = raw.indexOf(',');
        resolve({
          content: commaIdx >= 0 ? raw.slice(commaIdx + 1) : raw,
          encoding: 'base64',
        });
      }
    };
    reader.onerror = () => reject(new Error(`無法讀取檔案：${file.name}`));
    if (isText) {
      reader.readAsText(file, 'utf-8');
    } else {
      reader.readAsDataURL(file);
    }
  });
}

function stripSharedTopFolder(relPaths: string[]): string[] {
  if (relPaths.length === 0) return relPaths;
  const splitPaths = relPaths.map((p) => p.replace(/\\/g, '/').replace(/^\/+/, ''));
  const firstSegs = splitPaths.map((p) => (p.includes('/') ? p.split('/')[0] : ''));
  const allHaveFolder = firstSegs.every((s) => s.length > 0 && s === firstSegs[0]);
  if (allHaveFolder) {
    return splitPaths.map((p) => p.slice(firstSegs[0].length + 1));
  }
  return splitPaths;
}

export const PracticalSandboxPage: React.FC<PracticalSandboxPageProps> = ({
  initialTaskId = 1,
  onBackToHome,
  onBackToDetail,
}) => {
  const { user } = useAuth();
  const isAuthenticatedUser = Boolean(
    user && user.id !== 'demo-student' && user.id !== 'demo-teacher' && !isDemoMode
  );
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedTaskId, setSelectedTaskId] = useState<number>(initialTaskId);
  const [project, setProject] = useState<VirtualProject>(() => getStudentProject(selectedTaskId));

  // Current active file in Editor & currently previewed HTML/HTM file
  const [activeFilePath, setActiveFilePath] = useState<string>(() => project.defaultEntryPath);
  const [previewPath, setPreviewPath] = useState<string>(() => project.defaultEntryPath);
  const [viewportMode, setViewportMode] = useState<PreviewViewportMode>('full');
  const [mobilePane, setMobilePane] = useState<'editor' | 'preview'>('editor');

  const [copied, setCopied] = useState<boolean>(false);
  const [refreshKey, setRefreshKey] = useState<number>(0);
  const [newFileName, setNewFileName] = useState<string>('');
  const [showNewFileInput, setShowNewFileInput] = useState<boolean>(false);
  const [sandboxNotice, setSandboxNotice] = useState<string | null>(null);
  const [sandboxError, setSandboxError] = useState<string | null>(null);
  const [openingFullPage, setOpeningFullPage] = useState<boolean>(false);

  // Evaluation modal state
  const [isEvalModalOpen, setIsEvalModalOpen] = useState<boolean>(false);
  const [evalSummary, setEvalSummary] = useState<EvaluationSummaryDto | null>(null);
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [evalError, setEvalError] = useState<string | undefined>(undefined);
  const [lastEvalTimestamp, setLastEvalTimestamp] = useState<number>(0);

  const resolvedEntryHtmlPath = useMemo(() => {
    const keys = Object.keys(project.files);
    return findEntryHtmlPath(keys, project.defaultEntryPath);
  }, [project]);

  const handleStartEvaluation = async () => {
    if (isEvaluating) return;
    const now = Date.now();
    if (now - lastEvalTimestamp < 500) return;

    setIsEvaluating(true);
    setIsEvalModalOpen(true);
    setEvalError(undefined);

    try {
      const entryKey = Object.keys(project.files).find(
        (k) => k.toLowerCase() === 'index.html' || k.toLowerCase() === 'index.htm'
      );
      const targetContent = entryKey ? project.files[entryKey]?.content ?? null : null;

      if (targetContent === null) {
        setEvalSummary({
          taskId: selectedTaskId,
          taskCode: `17300-10430${selectedTaskId}`,
          version: 'VERSION_A',
          evaluationRunId: `run_missing_entry_${Date.now()}`,
          executionStatus: 'COMPLETED',
          verdict: 'INSUFFICIENT_DATA',
          manualReviewStatus: 'NOT_REQUIRED',
          totalScore: 0,
          passRate: 0,
          passedCount: 0,
          failedCount: 0,
          evaluatedAt: new Date().toISOString(),
          durationMs: Date.now() - now,
          results: [],
          diagnosticReport: {
            criticalGaps: ['專案中缺少首頁入口檔案（index.html 或 index.htm），無法執行官方版型規格檢核'],
            improvementHints: ['請建立或匯入 index.html／index.htm 首頁主架構後重新評測'],
          },
        });
        setLastEvalTimestamp(Date.now());
        return;
      }

      const summary = await evaluateTaskHtml(selectedTaskId, targetContent);
      setEvalSummary(summary);
      setLastEvalTimestamp(Date.now());
    } catch (err: unknown) {
      setEvalError(err instanceof Error ? err.message : '評測執行異常，請稍候重試');
    } finally {
      setIsEvaluating(false);
    }
  };

  // Switch task & hydrate saved code from PostgreSQL when authenticated
  useEffect(() => {
    const loaded = getStudentProject(selectedTaskId);
    const entry = findEntryHtmlPath(Object.keys(loaded.files), loaded.defaultEntryPath);
    setProject(loaded);
    setActiveFilePath(entry);
    setPreviewPath(entry);
    setSandboxError(null);
    setSandboxNotice(null);
    setRefreshKey((k) => k + 1);

    if (!isAuthenticatedUser) return;
    let isMounted = true;
    practicalApi
      .getSavedCode(selectedTaskId, 'VERSION_A')
      .then((res) => {
        if (!isMounted || !res?.success || !res.data) return;
        const { savedHtmlCode, savedCssCode, savedJsCode } = res.data;
        if (!savedHtmlCode && !savedCssCode && !savedJsCode) return;

        setProject((prev) => {
          const nextFiles = { ...prev.files };
          const entryKey = findEntryHtmlPath(Object.keys(nextFiles), prev.defaultEntryPath);
          if (savedHtmlCode && nextFiles[entryKey]) {
            nextFiles[entryKey] = { ...nextFiles[entryKey], content: savedHtmlCode };
          }
          const cssKey = Object.keys(nextFiles).find((k) => k.toLowerCase().endsWith('.css'));
          if (savedCssCode && cssKey) {
            nextFiles[cssKey] = { ...nextFiles[cssKey], content: savedCssCode };
          }
          const jsKey = Object.keys(nextFiles).find((k) => k.toLowerCase().endsWith('.js'));
          if (savedJsCode && jsKey) {
            nextFiles[jsKey] = { ...nextFiles[jsKey], content: savedJsCode };
          }
          const hydrated = { ...prev, files: nextFiles };
          saveStudentProject(hydrated);
          return hydrated;
        });
        setRefreshKey((k) => k + 1);
      })
      .catch(() => {
        // Fallback silently
      });

    return () => {
      isMounted = false;
    };
  }, [selectedTaskId, isAuthenticatedUser]);

  // Handle postMessage navigation from sandboxed iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'C2K_SANDBOX_NAVIGATION') {
        const { href } = event.data;
        if (!href) return;
        const targetClean = String(href).split('?')[0].split('#')[0].replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
        const matchedKey = Object.keys(project.files).find(
          (k) =>
            k.toLowerCase() === targetClean.toLowerCase() ||
            k.toLowerCase().endsWith('/' + targetClean.toLowerCase()) ||
            targetClean.toLowerCase().endsWith('/' + k.toLowerCase())
        );
        if (matchedKey && isHtmlFilePath(matchedKey)) {
          setPreviewPath(matchedKey);
          setRefreshKey((k) => k + 1);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [project.files]);

  const activeFile: VirtualFile | undefined =
    project.files[activeFilePath] || project.files[resolvedEntryHtmlPath] || Object.values(project.files)[0];

  const handleSelectEditorFile = (filePath: string) => {
    setActiveFilePath(filePath);
    setSandboxError(null);
    // Selecting any .html or .htm file renders it as a real webpage immediately
    if (isHtmlFilePath(filePath)) {
      setPreviewPath(filePath);
      setRefreshKey((k) => k + 1);
    }
  };

  const handleCodeChange = (newContent: string) => {
    if (!activeFile) return;
    const updatedFiles = {
      ...project.files,
      [activeFile.path]: {
        ...activeFile,
        content: newContent,
      },
    };
    const updatedProject = { ...project, files: updatedFiles };
    setProject(updatedProject);
    saveStudentProject(updatedProject);

    if (isAuthenticatedUser) {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        const entryKey = findEntryHtmlPath(Object.keys(updatedFiles), updatedProject.defaultEntryPath);
        const cssKey = Object.keys(updatedFiles).find((k) => k.toLowerCase().endsWith('.css'));
        const jsKey = Object.keys(updatedFiles).find((k) => k.toLowerCase().endsWith('.js'));
        practicalApi
          .saveProgress(selectedTaskId, {
            version: 'VERSION_A',
            savedHtmlCode: updatedFiles[entryKey]?.content,
            savedCssCode: cssKey ? updatedFiles[cssKey]?.content : undefined,
            savedJsCode: jsKey ? updatedFiles[jsKey]?.content : undefined,
          })
          .catch(() => {
            // Non-fatal fallback
          });
      }, 800);
    }
  };

  const handleImportFiles = async (fileListInput: FileList | null, preserveFolderTree: boolean) => {
    if (!fileListInput || fileListInput.length === 0) return;
    setSandboxError(null);
    try {
      const filesArr = Array.from(fileListInput).slice(0, 100);
      const rawPaths = filesArr.map((f) => {
        const withRel = (f as File & { webkitRelativePath?: string }).webkitRelativePath;
        return preserveFolderTree && withRel ? withRel : f.name;
      });
      const normalizedPaths = preserveFolderTree ? stripSharedTopFolder(rawPaths) : rawPaths;

      const importedMap: Record<string, VirtualFile> = {};
      for (let i = 0; i < filesArr.length; i++) {
        const relPath = normalizedPaths[i].replace(/\\/g, '/').replace(/^\/+/, '');
        if (!relPath || relPath.includes('..')) continue;
        const { content, encoding } = await readBrowserFile(filesArr[i]);
        importedMap[relPath] = {
          name: relPath.split('/').pop() || relPath,
          path: relPath,
          type: guessVirtualFileType(relPath),
          content,
          encoding,
          isEntry: /^(?:index\.html?|main\.html?)$/i.test(relPath),
        };
      }

      const importedKeys = Object.keys(importedMap);
      if (importedKeys.length === 0) {
        setSandboxError('未能從選取的檔案中辨識有效網頁或靜態素材。');
        return;
      }

      // If user imported a full project folder or entry index.html/index.htm, merge/replace cleanly
      const nextFiles = preserveFolderTree
        ? importedMap
        : { ...project.files, ...importedMap };
      const allKeys = Object.keys(nextFiles);
      const nextEntry = findEntryHtmlPath(
        allKeys,
        importedKeys.find((k) => /^index\.html?$/i.test(k)) ||
          importedKeys.find((k) => isHtmlFilePath(k))
      );

      const updated: VirtualProject = {
        ...project,
        defaultEntryPath: nextEntry,
        files: nextFiles,
      };
      setProject(updated);
      saveStudentProject(updated);
      setActiveFilePath(isHtmlFilePath(nextEntry) ? nextEntry : importedKeys[0]);
      setPreviewPath(nextEntry);
      setRefreshKey((k) => k + 1);
      setSandboxNotice(`已匯入 ${importedKeys.length} 個檔案並自動渲染入口頁面「${nextEntry}」`);
    } catch (err) {
      setSandboxError(err instanceof Error ? err.message : '匯入檔案失敗');
    }
  };

  const handleAddCustomFile = (e: React.FormEvent) => {
    e.preventDefault();
    setSandboxError(null);
    const cleaned = newFileName.trim().replace(/\\/g, '/').replace(/^\/+/, '');
    if (!cleaned || cleaned.includes('..')) {
      setSandboxError('請輸入合法的相對路徑檔名，例如 index.htm 或 css/theme.css');
      return;
    }
    if (project.files[cleaned]) {
      setActiveFilePath(cleaned);
      if (isHtmlFilePath(cleaned)) setPreviewPath(cleaned);
      setShowNewFileInput(false);
      setNewFileName('');
      return;
    }

    const type = guessVirtualFileType(cleaned);
    const starterContent =
      type === 'html'
        ? `<!DOCTYPE html>\n<html lang="zh-Hant-TW">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>${cleaned}</title>\n</head>\n<body>\n  <h1>${cleaned} 已載入完整網頁渲染</h1>\n  <p>此檔案透過 CODE TO KNOW 隔離沙盒以真實網頁解析執行。</p>\n</body>\n</html>`
        : type === 'css'
        ? '/* 新增自訂樣式檔 */\nbody { font-family: "Noto Sans TC", sans-serif; }\n'
        : type === 'javascript'
        ? '// 新增自訂 JavaScript\nconsole.log("Custom script ready");\n'
        : '';

    const nextFiles: Record<string, VirtualFile> = {
      ...project.files,
      [cleaned]: {
        name: cleaned.split('/').pop() || cleaned,
        path: cleaned,
        type,
        encoding: 'utf8',
        content: starterContent,
        isEntry: /^index\.html?$/i.test(cleaned),
      },
    };
    const nextEntry = findEntryHtmlPath(Object.keys(nextFiles), project.defaultEntryPath);
    const nextProject: VirtualProject = { ...project, defaultEntryPath: nextEntry, files: nextFiles };
    setProject(nextProject);
    saveStudentProject(nextProject);
    setActiveFilePath(cleaned);
    if (isHtmlFilePath(cleaned)) {
      setPreviewPath(cleaned);
    }
    setRefreshKey((k) => k + 1);
    setShowNewFileInput(false);
    setNewFileName('');
    setSandboxNotice(`已建立「${cleaned}」`);
  };

  const handleDeleteCustomFile = (filePath: string) => {
    const keys = Object.keys(project.files);
    if (keys.length <= 1) {
      setSandboxError('專案至少需保留 1 個檔案');
      return;
    }
    const nextFiles = { ...project.files };
    delete nextFiles[filePath];
    const remainingKeys = Object.keys(nextFiles);
    const nextEntry = findEntryHtmlPath(remainingKeys);
    const nextProject: VirtualProject = { ...project, defaultEntryPath: nextEntry, files: nextFiles };
    setProject(nextProject);
    saveStudentProject(nextProject);
    if (activeFilePath === filePath) setActiveFilePath(nextEntry);
    if (previewPath === filePath) setPreviewPath(nextEntry);
    setRefreshKey((k) => k + 1);
  };

  const handleResetToStandard = () => {
    if (window.confirm('確定要將工作區還原至官方標準骨架嗎？您目前的修改與匯入檔案將被重設。')) {
      const standard = resetStudentProjectToStandard(selectedTaskId);
      setProject(standard);
      setActiveFilePath(standard.defaultEntryPath);
      setPreviewPath(standard.defaultEntryPath);
      setSandboxNotice('已還原為題組官方標準骨架');
      setSandboxError(null);
      setRefreshKey((k) => k + 1);
    }
  };

  const handleCopyCode = () => {
    if (navigator?.clipboard && activeFile) {
      navigator.clipboard.writeText(activeFile.content).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      });
    }
  };

  const handleOpenFullPageInNewTab = async () => {
    setSandboxError(null);
    if (isDemoMode) {
      setSandboxError('純靜態展示模式無後端隔離伺服器，無法透過獨立安全來源開啟新分頁；請切換本機／正式 API 環境。');
      return;
    }

    const htmlTarget = isHtmlFilePath(previewPath) ? previewPath : resolvedEntryHtmlPath;
    setOpeningFullPage(true);
    try {
      const payloadFiles = Object.values(project.files).map((f) => ({
        path: f.path,
        content: f.content,
        encoding: (f.encoding || (f.type === 'image' && !f.content.startsWith('data:') && !f.content.startsWith('<svg') ? 'base64' : 'utf8')) as 'utf8' | 'base64',
      }));
      const res = await resourceApi.createSandboxPreview({
        entryFile: htmlTarget,
        files: payloadFiles,
      });
      if (!res.success || !res.data?.entryUrl) {
        setSandboxError(res.error?.message || '建立獨立完整頁面預覽失敗，請確認後端服務是否啟動。');
        return;
      }
      const targetUrl = resolveResourceUrl(res.data.entryUrl);
      const opened = window.open(targetUrl, '_blank', 'noopener,noreferrer');
      if (!opened) {
        setSandboxError(`瀏覽器封鎖了彈出分頁，請手動開啟：${targetUrl}`);
      }
    } catch (err) {
      setSandboxError(err instanceof Error ? err.message : '無法建立獨立沙盒預覽分頁');
    } finally {
      setOpeningFullPage(false);
    }
  };

  const compiledSrcDoc = useMemo(() => {
    return compileMultiPagePreview(project, previewPath);
  }, [project, previewPath, refreshKey]);

  const fileList = Object.keys(project.files);
  const htmlFilesList = fileList.filter((f) => isHtmlFilePath(f));
  const templateKeys = useMemo(() => {
    // Allow deleting user-imported files while protecting template structure or allowing clean delete
    return new Set<string>();
  }, []);
  void templateKeys;

  return (
    <div
      className="practical-sandbox-root"
      style={{ width: '100%', maxWidth: '1600px', margin: '0 auto', padding: '16px 12px 40px', boxSizing: 'border-box' }}
    >
      {/* 頂部功能列 */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
          marginBottom: '14px',
          width: '100%',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', maxWidth: '100%' }}>
          {onBackToDetail ? (
            <button
              type="button"
              onClick={() => onBackToDetail(selectedTaskId)}
              className="btn btn-outline btn-sm"
            >
              <ArrowLeft size={15} />
              <span style={{ marginLeft: '4px' }}>返回教材</span>
            </button>
          ) : onBackToHome ? (
            <button
              type="button"
              onClick={onBackToHome}
              className="btn btn-outline btn-sm"
            >
              <ArrowLeft size={15} />
              <span style={{ marginLeft: '4px' }}>題組總覽</span>
            </button>
          ) : null}

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '13px', fontWeight: 700, color: '#5A7D6C', whiteSpace: 'nowrap' }}>題組切換：</span>
            <select
              value={selectedTaskId}
              onChange={(e) => setSelectedTaskId(Number(e.target.value))}
              style={{
                padding: '6px 10px',
                borderRadius: '6px',
                border: '1px solid #CBD5E0',
                backgroundColor: '#FFFFFF',
                fontSize: '13px',
                fontWeight: 600,
                color: '#26343D',
                cursor: 'pointer',
                minWidth: '150px',
              }}
            >
              <option value={1}>題組一：校園社團介紹網 (104301)</option>
              <option value={2}>題組二：運動廣場連結網 (104302)</option>
              <option value={3}>題組三：國家公園介紹網 (104303)</option>
              <option value={4}>題組四：網路行銷購物網 (104304)</option>
              <option value={5}>題組五：書曼的旅遊相簿 (104305)</option>
            </select>

            <button
              type="button"
              onClick={handleStartEvaluation}
              disabled={isEvaluating}
              aria-label="開始官方術科自動評測"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                backgroundColor: '#5A7D6C',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '6px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: isEvaluating ? 'not-allowed' : 'pointer',
                opacity: isEvaluating ? 0.7 : 1,
                whiteSpace: 'nowrap',
              }}
            >
              <Award size={15} />
              <span>{isEvaluating ? '評測中...' : '開始評測'}</span>
            </button>
          </div>
        </div>

        {/* 匯入與安全隔離標示 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <input
            ref={filesInputRef}
            type="file"
            multiple
            accept=".html,.htm,.css,.js,.txt,.json,.svg,.png,.jpg,.jpeg,.gif,.webp,.bmp,.ico"
            style={{ display: 'none' }}
            onChange={(e) => {
              void handleImportFiles(e.target.files, false);
              e.target.value = '';
            }}
          />
          <input
            ref={folderInputRef}
            type="file"
            {...({ webkitdirectory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
            style={{ display: 'none' }}
            onChange={(e) => {
              void handleImportFiles(e.target.files, true);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => filesInputRef.current?.click()}
            data-testid="sandbox-import-files-btn"
          >
            <Upload size={14} />
            <span style={{ marginLeft: '4px' }}>匯入 .html / .htm / 素材</span>
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => folderInputRef.current?.click()}
            data-testid="sandbox-import-folder-btn"
          >
            <FolderOpen size={14} />
            <span style={{ marginLeft: '4px' }}>匯入整組網站資料夾</span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: '#2E7D32', backgroundColor: '#EBF2EE', padding: '5px 10px', borderRadius: '12px', border: '1px solid #C6E0D0', whiteSpace: 'nowrap' }}>
            <ShieldCheck size={14} />
            <span>支援 index.html / index.htm · 嚴格 null-origin CSP 隔離</span>
          </div>
        </div>
      </div>

      {sandboxNotice && (
        <div
          style={{
            marginBottom: '12px',
            padding: '8px 14px',
            borderRadius: '8px',
            backgroundColor: '#ECFDF5',
            border: '1px solid #A7F3D0',
            color: '#065F46',
            fontSize: '12px',
            fontWeight: 600,
          }}
        >
          {sandboxNotice}
        </div>
      )}

      {sandboxError && (
        <div
          role="alert"
          style={{
            marginBottom: '12px',
            padding: '10px 14px',
            borderRadius: '8px',
            backgroundColor: '#FEF2F2',
            border: '1px solid #FECACA',
            color: '#991B1B',
            fontSize: '12px',
            fontWeight: 600,
          }}
        >
          {sandboxError}
        </div>
      )}

      {/* 手機版雙視圖切換列 */}
      <div className="mobile-pane-switcher" style={{ display: 'none', marginBottom: '12px' }}>
        <div style={{ display: 'flex', width: '100%', backgroundColor: '#E2E8F0', padding: '4px', borderRadius: '8px', boxSizing: 'border-box' }}>
          <button
            type="button"
            onClick={() => setMobilePane('editor')}
            style={{
              flex: 1,
              padding: '8px',
              border: 'none',
              borderRadius: '6px',
              backgroundColor: mobilePane === 'editor' ? '#FFFFFF' : 'transparent',
              fontWeight: mobilePane === 'editor' ? 700 : 500,
              color: '#26343D',
              cursor: 'pointer',
            }}
          >
            檔案樹與原始碼
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('preview')}
            style={{
              flex: 1,
              padding: '8px',
              border: 'none',
              borderRadius: '6px',
              backgroundColor: mobilePane === 'preview' ? '#FFFFFF' : 'transparent',
              fontWeight: mobilePane === 'preview' ? 700 : 500,
              color: '#26343D',
              cursor: 'pointer',
            }}
          >
            即時網頁渲染
          </button>
        </div>
      </div>

      {/* 主雙欄工作區 */}
      <div
        className="sandbox-dual-container"
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 0.95fr) minmax(0, 1.35fr)',
          gap: '16px',
          alignItems: 'stretch',
          width: '100%',
          boxSizing: 'border-box',
        }}
      >
        {/* ================= 左欄：多檔案程式碼編輯器 ================= */}
        <div
          className={`sandbox-editor-panel ${mobilePane === 'preview' ? 'mobile-hidden' : ''}`}
          style={{
            backgroundColor: '#1E293B',
            borderRadius: '12px',
            border: '1px solid #334155',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 4px 16px rgba(0,0,0,0.1)',
            minWidth: 0,
            minHeight: 'clamp(640px, 76vh, 920px)',
          }}
        >
          {/* 檔案頁籤標籤列 */}
          <div
            style={{
              backgroundColor: '#0F172A',
              display: 'flex',
              alignItems: 'center',
              overflowX: 'auto',
              borderBottom: '1px solid #334155',
              gap: '2px',
            }}
          >
            {fileList.map((fPath) => {
              const isActive = activeFile?.path === fPath;
              const fIsHtml = isHtmlFilePath(fPath);
              return (
                <div
                  key={fPath}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    backgroundColor: isActive ? '#1E293B' : 'transparent',
                    borderTop: isActive ? '2px solid #5A7D6C' : '2px solid transparent',
                  }}
                >
                  <button
                    type="button"
                    data-testid={`sandbox-file-tab-${fPath}`}
                    onClick={() => handleSelectEditorFile(fPath)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '10px 10px 10px 12px',
                      backgroundColor: 'transparent',
                      color: isActive ? '#F8FAFC' : '#94A3B8',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontFamily: 'monospace',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {isImageFilePath(fPath) ? (
                      <ImageIcon size={13} color={isActive ? '#BDA77E' : '#64748B'} />
                    ) : (
                      <FileCode size={13} color={fIsHtml ? '#4ADE80' : isActive ? '#BDA77E' : '#64748B'} />
                    )}
                    <span>{fPath}</span>
                  </button>
                  {fileList.length > 1 && (
                    <button
                      type="button"
                      aria-label={`移除 ${fPath}`}
                      onClick={() => handleDeleteCustomFile(fPath)}
                      style={{
                        border: 'none',
                        backgroundColor: 'transparent',
                        color: '#64748B',
                        cursor: 'pointer',
                        padding: '4px 6px 4px 0',
                      }}
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => setShowNewFileInput((v) => !v)}
              title="新增檔案 (.html / .htm / .css / .js)"
              data-testid="sandbox-new-file-toggle"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '8px 12px',
                backgroundColor: 'transparent',
                color: '#7DD3FC',
                border: 'none',
                cursor: 'pointer',
                fontSize: '12px',
                whiteSpace: 'nowrap',
              }}
            >
              <Plus size={13} />
              <span>新增檔案</span>
            </button>
          </div>

          {showNewFileInput && (
            <form
              onSubmit={handleAddCustomFile}
              style={{
                display: 'flex',
                gap: '6px',
                padding: '8px 12px',
                backgroundColor: '#0F172A',
                borderBottom: '1px solid #334155',
              }}
            >
              <input
                type="text"
                placeholder="例如：index.htm、pages/about.htm、css/theme.css"
                value={newFileName}
                onChange={(e) => setNewFileName(e.target.value)}
                data-testid="sandbox-new-file-input"
                style={{
                  flex: 1,
                  padding: '5px 8px',
                  borderRadius: '4px',
                  border: '1px solid #475569',
                  backgroundColor: '#1E293B',
                  color: '#F8FAFC',
                  fontSize: '12px',
                }}
              />
              <button
                type="submit"
                data-testid="sandbox-new-file-submit"
                style={{
                  padding: '5px 12px',
                  borderRadius: '4px',
                  border: 'none',
                  backgroundColor: '#5A7D6C',
                  color: '#FFFFFF',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                建立
              </button>
            </form>
          )}

          {/* 編輯器工具條 */}
          <div
            style={{
              padding: '8px 14px',
              backgroundColor: '#1E293B',
              borderBottom: '1px solid #334155',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
            }}
          >
            <div style={{ fontSize: '12px', color: '#94A3B8', fontFamily: 'monospace' }}>
              編輯中：<strong style={{ color: '#BDA77E' }}>{activeFile?.path || activeFilePath}</strong>
            </div>

            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleCopyCode}
                title="複製此檔案內容"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '4px 10px',
                  backgroundColor: '#334155',
                  color: '#F8FAFC',
                  border: 'none',
                  borderRadius: '4px',
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                {copied ? <Check size={13} color="#4ADE80" /> : <Copy size={13} />}
                <span>{copied ? '已複製' : '複製'}</span>
              </button>

              <button
                type="button"
                onClick={handleResetToStandard}
                title="重設回官方標準骨架"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '4px 10px',
                  backgroundColor: '#334155',
                  color: '#F8FAFC',
                  border: 'none',
                  borderRadius: '4px',
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                <RotateCcw size={13} />
                <span>重設</span>
              </button>

              <button
                type="button"
                onClick={() => setRefreshKey((k) => k + 1)}
                title="手動刷新預覽"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '4px 12px',
                  backgroundColor: '#5A7D6C',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Play size={13} />
                <span>執行渲染</span>
              </button>
            </div>
          </div>

          {/* 程式碼輸入或圖片素材預覽區 */}
          <div style={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column' }}>
            {activeFile && isImageFilePath(activeFile.path) && (
              <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '10px', color: '#E2E8F0', borderBottom: activeFile.path.toLowerCase().endsWith('.svg') ? '1px solid #334155' : 'none', flex: activeFile.path.toLowerCase().endsWith('.svg') ? undefined : 1 }}>
                <img
                  src={
                    activeFile.content.startsWith('data:')
                      ? activeFile.content
                      : activeFile.path.toLowerCase().endsWith('.svg')
                      ? `data:image/svg+xml;utf8,${encodeURIComponent(activeFile.content)}`
                      : `data:image/png;base64,${activeFile.content}`
                  }
                  alt={activeFile.path}
                  style={{ maxWidth: '100%', maxHeight: activeFile.path.toLowerCase().endsWith('.svg') ? '160px' : '360px', borderRadius: '8px', backgroundColor: '#FFFFFF', padding: '6px' }}
                />
                <div style={{ fontSize: '12px', color: '#94A3B8', fontFamily: 'monospace' }}>
                  圖片素材：{activeFile.path}（可供 HTML / CSS 相對路徑直接載入）
                </div>
              </div>
            )}
            {(!activeFile || !isImageFilePath(activeFile.path) || activeFile.path.toLowerCase().endsWith('.svg')) && (
              <textarea
                value={activeFile?.content || ''}
                onChange={(e) => handleCodeChange(e.target.value)}
                spellCheck={false}
                data-testid="sandbox-code-textarea"
                aria-label={`${activeFile?.path || activeFilePath} 程式碼編輯區`}
                style={{
                  flex: 1,
                  width: '100%',
                  height: '100%',
                  minHeight: activeFile?.path.toLowerCase().endsWith('.svg') ? '260px' : '520px',
                  backgroundColor: '#1E293B',
                  color: '#F8FAFC',
                  border: 'none',
                  outline: 'none',
                  resize: 'none',
                  padding: '16px',
                  fontFamily: 'Consolas, Monaco, "Courier New", monospace',
                  fontSize: '13px',
                  lineHeight: 1.6,
                  boxSizing: 'border-box',
                }}
              />
            )}
          </div>
        </div>

        {/* ================= 右欄：統一隔離網頁即時渲染視窗 ================= */}
        <div
          className={`sandbox-preview-panel ${mobilePane === 'editor' ? 'mobile-hidden' : ''}`}
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '12px',
            border: '1px solid #D9E2EA',
            padding: '12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            boxShadow: '0 4px 16px rgba(0,0,0,0.06)',
            minWidth: 0,
            width: '100%',
            boxSizing: 'border-box',
          }}
        >
          <IsolatedHtmlPreviewPane
            title="CODE TO KNOW 網頁實作隔離即時預覽"
            srcDoc={compiledSrcDoc}
            frameKey={`${selectedTaskId}-${previewPath}-${refreshKey}`}
            viewportMode={viewportMode}
            onViewportChange={setViewportMode}
            onReload={() => setRefreshKey((k) => k + 1)}
            onOpenFullPage={handleOpenFullPageInNewTab}
            openingFullPage={openingFullPage}
            openFullPageTestId="sandbox-open-full-page"
            iframeTestId="sandbox-preview-iframe"
            minHeight="clamp(600px, 72vh, 880px)"
            modalTitle={`${project.taskTitle} — ${previewPath}`}
            modalSubtitle="以完整網頁渲染並支援 CSS / JavaScript / 相對路徑圖片；已套用 null-origin CSP 隔離"
            toolbarExtra={
              <select
                value={previewPath}
                onChange={(e) => {
                  setPreviewPath(e.target.value);
                  setRefreshKey((k) => k + 1);
                }}
                aria-label="選擇即時預覽 HTML 頁面"
                data-testid="sandbox-preview-page-select"
                style={{
                  padding: '5px 8px',
                  borderRadius: '6px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: '#FFFFFF',
                  fontFamily: 'monospace',
                  fontSize: '12px',
                  fontWeight: 700,
                  color: '#2D4E5E',
                  cursor: 'pointer',
                  maxWidth: '220px',
                }}
              >
                {htmlFilesList.map((htmlFile) => (
                  <option key={htmlFile} value={htmlFile}>
                    {htmlFile} {htmlFile === resolvedEntryHtmlPath ? '(入口網頁)' : ''}
                  </option>
                ))}
              </select>
            }
          />
        </div>
      </div>

      {/* 專用響應式樣式 */}
      <style>{`
        @media (max-width: 960px) {
          .sandbox-dual-container {
            grid-template-columns: 1fr !important;
          }
          .mobile-pane-switcher {
            display: block !important;
          }
          .mobile-hidden {
            display: none !important;
          }
        }
      `}</style>

      <PracticalEvaluationModal
        isOpen={isEvalModalOpen}
        onClose={() => setIsEvalModalOpen(false)}
        summary={evalSummary}
        isLoading={isEvaluating}
        onReevaluate={handleStartEvaluation}
        targetFileName={
          Object.keys(project.files).find((k) => /^index\.html?$/i.test(k)) || '缺少 index.html / index.htm'
        }
        taskTitle={
          project.taskTitle.startsWith('題組')
            ? project.taskTitle
            : `${formatPracticalTaskGroupLabel(selectedTaskId)}：${project.taskTitle}`
        }
        errorMessage={evalError}
      />
    </div>
  );
};
