import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Code2,
  Columns,
  Copy,
  ExternalLink,
  Eye,
  FileCode2,
  LayoutGrid,
  ShieldCheck,
} from 'lucide-react';
import { getPracticalAnswerSpec } from '../../data/practicalAnswerCatalog';
import { TASK_DIAGRAM_CONFIGS } from '../../data/practicalHotspotsData';
import {
  PracticalCodeBundleResponse,
  resolveResourceUrl,
  resourceApi,
} from '../../services/api';
import { formatBytes } from '../../data/ctkResourceCatalog';
import { HTML_PREVIEW_SANDBOX_ATTR, isHtmlFilePath } from '../../utils/htmlPreviewUtils';

interface PracticalCodeExplorerPanelProps {
  taskNumber: number;
  onJumpToZoneDiagram?: () => void;
}

/**
 * Pure-React line-by-line syntax tokenizer (HTML / CSS / JS) returning safe JSX spans
 * without dangerouslySetInnerHTML so angle brackets, CSS selectors, and JS scripts render accurately.
 */
function highlightCodeLine(line: string, ext: string): React.ReactNode {
  if (!line) return ' ';
  const lowerExt = ext.toLowerCase();

  // HTML / HTM tokenizer: comments, tags, attributes, values
  if (lowerExt === '.html' || lowerExt === '.htm') {
    const tokens = line.split(/(<!--.*?-->|<\/?[a-zA-Z0-9-]+[^>]*>)/g);
    return tokens.map((tok, i) => {
      if (!tok) return null;
      if (tok.startsWith('<!--')) {
        return (
          <span key={i} style={{ color: '#94A3B8', fontStyle: 'italic' }}>
            {tok}
          </span>
        );
      }
      if (tok.startsWith('<')) {
        const parts = tok.split(/("[^"]*"|'[^']*'|\b[a-zA-Z-]+(?==))/g);
        return (
          <span key={i} style={{ color: '#7DD3FC' }}>
            {parts.map((p, j) => {
              if (!p) return null;
              if (p.startsWith('"') || p.startsWith("'")) {
                return (
                  <span key={j} style={{ color: '#A7F3D0' }}>
                    {p}
                  </span>
                );
              }
              if (/^[a-zA-Z-]+$/.test(p) && tok.includes(`${p}=`)) {
                return (
                  <span key={j} style={{ color: '#FDE68A' }}>
                    {p}
                  </span>
                );
              }
              return p;
            })}
          </span>
        );
      }
      return (
        <span key={i} style={{ color: '#F8FAFC' }}>
          {tok}
        </span>
      );
    });
  }

  // CSS / JS tokenizer: comments, strings, selectors/keywords
  if (line.trim().startsWith('/*') || line.trim().startsWith('*') || line.trim().startsWith('//')) {
    return <span style={{ color: '#94A3B8', fontStyle: 'italic' }}>{line}</span>;
  }

  const subTokens = line.split(/("[^"]*"|'[^']*'|`[^`]*`|\b(?:function|const|let|var|return|document|querySelectorAll|addEventListener|forEach|px|calc|url|important)\b)/g);
  return subTokens.map((tok, i) => {
    if (!tok) return null;
    if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('`')) {
      return (
        <span key={i} style={{ color: '#A7F3D0' }}>
          {tok}
        </span>
      );
    }
    if (
      /^(function|const|let|var|return|document|querySelectorAll|addEventListener|forEach)$/.test(
        tok
      )
    ) {
      return (
        <span key={i} style={{ color: '#C4B5FD', fontWeight: 600 }}>
          {tok}
        </span>
      );
    }
    if (/^(px|calc|url|important)$/.test(tok)) {
      return (
        <span key={i} style={{ color: '#FCD34D' }}>
          {tok}
        </span>
      );
    }
    return (
      <span key={i} style={{ color: '#E2E8F0' }}>
        {tok}
      </span>
    );
  });
}

export const PracticalCodeExplorerPanel: React.FC<PracticalCodeExplorerPanelProps> = ({
  taskNumber,
  onJumpToZoneDiagram,
}) => {
  const spec = getPracticalAnswerSpec(taskNumber);
  const diagramConfig = TASK_DIAGRAM_CONFIGS[taskNumber] || TASK_DIAGRAM_CONFIGS[1];

  const [edition, setEdition] = useState<'answer' | 'teaching'>('answer');
  const [bundle, setBundle] = useState<PracticalCodeBundleResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [selectedFilePath, setSelectedFilePath] = useState<string>(spec.entryFile);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [sideBySidePreview, setSideBySidePreview] = useState<boolean>(false);
  const [usingStaticMirror, setUsingStaticMirror] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg('');
    setUsingStaticMirror(false);

    const loadStaticMirrorBundle = async (): Promise<PracticalCodeBundleResponse | null> => {
      const candidateSet = new Set<string>([
        spec.entryFile,
        ...spec.subPages.map((p) => p.relPath),
        ...Object.keys(spec.codeAnnotations || {}),
      ]);
      const files: PracticalCodeBundleResponse['files'] = [];
      const base = spec.staticMirrorBasePath.replace(/^\/+/, '');
      for (const rel of candidateSet) {
        try {
          const resp = await fetch(`./${base}/${rel}`, { method: 'GET', cache: 'no-store' });
          if (!resp.ok) continue;
          const text = await resp.text();
          if (text.includes('<div id="root">')) continue;
          const ext = rel.includes('.') ? `.${rel.split('.').pop()!.toLowerCase()}` : '.html';
          files.push({
            path: rel,
            sizeBytes: new Blob([text]).size,
            sha256: 'static-mirror',
            extension: ext,
            isCode: true,
            isOverriddenInTeaching: false,
            content: text,
            previewUrl: `./${base}/${rel}`,
          });
        } catch {
          // ignore individual fetch error
        }
      }
      if (files.length === 0) return null;
      return {
        taskNumber,
        groupLabel: spec.groupLabel,
        title: spec.title,
        edition: 'answer',
        entryPreviewUrl: `./${base}/${spec.entryFile}`,
        fileCount: files.length,
        codeFileCount: files.length,
        editionChanges: [],
        files,
      };
    };

    resourceApi
      .getPublicPracticalCode(taskNumber, edition)
      .then(async (res) => {
        if (!active) return;
        if (res.success && res.data) {
          setBundle(res.data);
          const hasCurrent = res.data.files.some((f) => f.path === selectedFilePath);
          if (!hasCurrent) {
            const firstCode =
              res.data.files.find((f) => f.path === spec.entryFile) ||
              res.data.files.find((f) => f.isCode);
            setSelectedFilePath(firstCode?.path || res.data.files[0]?.path || spec.entryFile);
          }
        } else {
          const fallback = await loadStaticMirrorBundle();
          if (!active) return;
          if (fallback) {
            setBundle(fallback);
            setUsingStaticMirror(true);
            setSelectedFilePath(fallback.files[0]?.path || spec.entryFile);
          } else {
            setErrorMsg(res.error?.message || '無法讀取參考解答程式碼清單');
          }
        }
      })
      .catch(async (err) => {
        const fallback = await loadStaticMirrorBundle();
        if (!active) return;
        if (fallback) {
          setBundle(fallback);
          setUsingStaticMirror(true);
          setSelectedFilePath(fallback.files[0]?.path || spec.entryFile);
        } else {
          setErrorMsg(err instanceof Error ? err.message : '程式碼讀取失敗');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [taskNumber, edition, spec]);

  const activeFile = useMemo(
    () => bundle?.files.find((f) => f.path === selectedFilePath) || null,
    [bundle, selectedFilePath]
  );

  const fileAnnotation = spec.codeAnnotations[selectedFilePath] || null;
  const codeLines = useMemo(
    () => (activeFile?.content ? activeFile.content.replace(/\r\n/g, '\n').split('\n') : []),
    [activeFile]
  );

  const previewTargetFile =
    activeFile && isHtmlFilePath(activeFile.path) ? activeFile.path : spec.entryFile;
  const livePreviewUrl =
    usingStaticMirror || edition === 'answer'
      ? `./${spec.staticMirrorBasePath.replace(/^\/+/, '')}/${previewTargetFile}`
      : resolveResourceUrl(`/api/resources/preview/${edition}/${taskNumber}/${previewTargetFile}`);

  const handleCopy = async (content: string, path: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedPath(path);
      setTimeout(() => setCopiedPath(null), 1600);
    } catch {
      // Clipboard fallback unavailable
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Header & Edition Switcher */}
      <div
        style={{
          padding: '14px 16px',
          borderRadius: '14px',
          backgroundColor: '#F5F2EA',
          border: '1px solid #D9D2C4',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '16px', fontWeight: 800, color: '#26343D' }}>
            <Code2 size={18} color="#3D6B58" />
            <span>{spec.groupLabel}（{spec.taskCode}）完整真實原始碼與考點地雷解析</span>
          </div>
          <div style={{ fontSize: '12px', color: '#475569', marginTop: '4px' }}>
            直接讀取 <code>{spec.sourceAnswerFolder}</code> 全部真實檔案（HTML / CSS / JS / 文字素材），唯讀檢視且不會改動實作沙盒。
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
          <button
            type="button"
            className={`btn btn-sm ${edition === 'answer' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setEdition('answer')}
          >
            官方原版答案碼
          </button>
          <button
            type="button"
            className={`btn btn-sm ${edition === 'teaching' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setEdition('teaching')}
          >
            教學勘誤修正碼
          </button>
          <button
            type="button"
            className={`btn btn-sm ${sideBySidePreview ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setSideBySidePreview((v) => !v)}
          >
            <Columns size={14} />
            <span style={{ marginLeft: '4px' }}>
              {sideBySidePreview ? '關閉並排預覽' : '並排即時預覽'}
            </span>
          </button>
        </div>
      </div>

      {/* File Selector Pills */}
      {bundle && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '6px',
            padding: '10px 12px',
            borderRadius: '12px',
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
          }}
        >
          {bundle.files
            .filter((f) => f.isCode)
            .map((f) => {
              const active = f.path === selectedFilePath;
              return (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => setSelectedFilePath(f.path)}
                  className={`btn btn-sm ${active ? 'btn-primary' : 'btn-outline'}`}
                  style={{ fontFamily: 'monospace', fontSize: '12px' }}
                >
                  <FileCode2 size={13} />
                  <span style={{ marginLeft: '4px' }}>{f.path}</span>
                  {f.isOverriddenInTeaching && (
                    <span
                      style={{
                        marginLeft: '6px',
                        fontSize: '10px',
                        padding: '1px 5px',
                        borderRadius: '4px',
                        backgroundColor: '#FEF3C7',
                        color: '#92400E',
                      }}
                    >
                      已修
                    </span>
                  )}
                </button>
              );
            })}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          style={{
            padding: '14px 16px',
            borderRadius: '10px',
            backgroundColor: '#FEF2F2',
            border: '1px solid #FECACA',
            color: '#991B1B',
            fontSize: '13px',
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* Annotations + Pitfalls Card for Selected File */}
      {fileAnnotation && (
        <div
          style={{
            padding: '16px',
            borderRadius: '14px',
            backgroundColor: '#FFFFFF',
            border: '1px solid var(--border-default)',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <div>
              <div style={{ fontSize: '14px', fontWeight: 800, color: '#26343D' }}>
                <code>{fileAnnotation.filePath}</code> — 重點程式片段與版面區塊對照
              </div>
              <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>
                {fileAnnotation.summary}
              </div>
            </div>

            {onJumpToZoneDiagram && fileAnnotation.mappedZoneIds.length > 0 && (
              <button type="button" className="btn btn-outline btn-sm" onClick={onJumpToZoneDiagram}>
                <LayoutGrid size={13} />
                <span style={{ marginLeft: '4px' }}>檢視對應版面區塊圖解</span>
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))', gap: '10px' }}>
            {fileAnnotation.highlights.map((hl, idx) => {
              const mappedSpot = hl.mappedZoneId
                ? diagramConfig.hotspots.find((h) => h.id === hl.mappedZoneId)
                : undefined;
              return (
                <div
                  key={idx}
                  style={{
                    padding: '12px',
                    borderRadius: '10px',
                    backgroundColor: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                    lineHeight: 1.6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                    <strong style={{ color: '#26343D', fontSize: '13px' }}>{hl.title}</strong>
                    {mappedSpot && (
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: '999px',
                          backgroundColor: '#EBF2EE',
                          color: '#2E5B45',
                        }}
                      >
                        {mappedSpot.shortTag}
                      </span>
                    )}
                  </div>
                  <div
                    style={{
                      fontFamily: 'monospace',
                      fontSize: '11px',
                      padding: '4px 8px',
                      borderRadius: '6px',
                      backgroundColor: '#1E293B',
                      color: '#A7F3D0',
                      marginBottom: '6px',
                      overflowX: 'auto',
                    }}
                  >
                    {hl.selectorOrTag}
                  </div>
                  <div style={{ color: '#334155', marginBottom: '6px' }}>{hl.explanation}</div>
                  <div
                    style={{
                      padding: '6px 8px',
                      borderRadius: '6px',
                      backgroundColor: hl.pitfallType === 'OFFICIAL_SPEC' ? '#FEF3C7' : '#EFF6FF',
                      color: hl.pitfallType === 'OFFICIAL_SPEC' ? '#92400E' : '#1E40AF',
                      display: 'flex',
                      gap: '5px',
                      alignItems: 'flex-start',
                    }}
                  >
                    <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>
                      <strong>
                        {hl.pitfallType === 'OFFICIAL_SPEC' ? '規範/地雷提醒：' : '參考解答註記：'}
                      </strong>
                      {hl.pitfallNote}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Code Viewer (+ Optional Side-by-Side Sandboxed Live Preview) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: sideBySidePreview ? 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))' : 'minmax(0, 1fr)',
          gap: '14px',
          alignItems: 'stretch',
        }}
      >
        {/* Syntax-Highlighted Code Window */}
        <div
          style={{
            borderRadius: '14px',
            overflow: 'hidden',
            border: '1px solid #334155',
            backgroundColor: '#0F172A',
            display: 'flex',
            flexDirection: 'column',
            minWidth: 0,
          }}
        >
          <div
            style={{
              padding: '10px 14px',
              backgroundColor: '#1E293B',
              borderBottom: '1px solid #334155',
              color: '#F8FAFC',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
            }}
          >
            <div style={{ fontSize: '12px', fontFamily: 'monospace', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>{selectedFilePath}</span>
              {activeFile && (
                <span style={{ color: '#94A3B8' }}>
                  ({formatBytes(activeFile.sizeBytes)} · {codeLines.length} 行)
                </span>
              )}
            </div>
            {activeFile?.content && (
              <button
                type="button"
                onClick={() => handleCopy(activeFile.content!, activeFile.path)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  backgroundColor: '#334155',
                  border: '1px solid #475569',
                  color: '#FFFFFF',
                  fontSize: '11px',
                  cursor: 'pointer',
                }}
              >
                {copiedPath === activeFile.path ? <Check size={13} color="#4ADE80" /> : <Copy size={13} />}
                <span>{copiedPath === activeFile.path ? '已複製程式碼' : '複製此檔原始碼'}</span>
              </button>
            )}
          </div>

          <div
            style={{
              maxHeight: '540px',
              overflow: 'auto',
              padding: '12px 0',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: '12px',
              lineHeight: 1.6,
            }}
          >
            {loading ? (
              <div style={{ padding: '24px', color: '#94A3B8', textAlign: 'center' }}>
                載入真實原始碼中...
              </div>
            ) : activeFile?.isCode ? (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <tbody>
                  {codeLines.map((line, idx) => (
                    <tr key={idx}>
                      <td
                        style={{
                          width: '44px',
                          minWidth: '44px',
                          textAlign: 'right',
                          padding: '0 10px 0 8px',
                          color: '#94A3B8',
                          userSelect: 'none',
                          verticalAlign: 'top',
                          borderRight: '1px solid #1E293B',
                        }}
                      >
                        {idx + 1}
                      </td>
                      <td
                        style={{
                          padding: '0 14px',
                          whiteSpace: 'pre',
                        }}
                      >
                        {highlightCodeLine(line, activeFile.extension)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div style={{ padding: '24px', color: '#94A3B8', textAlign: 'center' }}>
                請由上方選擇 HTML / CSS / JS / TXT 文字原始碼檔案。
              </div>
            )}
          </div>
        </div>

        {/* Side-by-Side Live Preview */}
        {sideBySidePreview && (
          <div
            style={{
              borderRadius: '14px',
              overflow: 'hidden',
              border: '1px solid var(--border-default)',
              backgroundColor: '#FFFFFF',
              display: 'flex',
              flexDirection: 'column',
              minWidth: 0,
            }}
          >
            <div
              style={{
                padding: '10px 14px',
                backgroundColor: '#F8FAFC',
                borderBottom: '1px solid #E2E8F0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '8px',
                flexWrap: 'wrap',
              }}
            >
              <span style={{ fontSize: '12px', fontWeight: 700, color: '#26343D', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Eye size={14} color="#3D6B58" />
                即時隔離對照預覽 ({activeFile && isHtmlFilePath(activeFile.path) ? activeFile.path : spec.entryFile})
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '11px', color: '#3D6B58', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <ShieldCheck size={13} /> CSP 隔離
                </span>
                <a
                  href={livePreviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline btn-sm"
                  style={{ textDecoration: 'none', padding: '3px 8px', fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <ExternalLink size={12} /> 開啟完整頁面
                </a>
              </div>
            </div>
            <div
              style={{
                width: '100%',
                maxWidth: '100%',
                maxHeight: 'clamp(560px, 68vh, 800px)',
                overflowX: 'auto',
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch',
                touchAction: 'pan-x pan-y',
                minHeight: 0,
                backgroundColor: '#FFFFFF',
              }}
            >
              <iframe
                key={`split-${usingStaticMirror ? 'static' : 'api'}-${edition}-${taskNumber}-${livePreviewUrl}`}
                title={`${spec.groupLabel} 程式碼並排預覽`}
                src={livePreviewUrl}
                sandbox={HTML_PREVIEW_SANDBOX_ATTR}
                scrolling="yes"
                style={{
                  width: '1024px',
                  minWidth: '1024px',
                  height: '790px',
                  border: 'none',
                  display: 'block',
                  backgroundColor: '#FFFFFF',
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
