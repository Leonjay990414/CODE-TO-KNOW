import React, { useEffect, useState } from 'react';
import {
  FileCode2,
  Plus,
  RefreshCw,
  Eye,
  ExternalLink,
  Copy,
  Check,
  Trash2,
  Upload,
  History,
  X,
  Lock,
  Globe,
} from 'lucide-react';
import {
  adminApi,
  AdminHtmlMaterialDetail,
  AdminHtmlMaterialFileInput,
  AdminHtmlMaterialItem,
} from '../../services/api';

const STARTER_FILES: AdminHtmlMaterialFileInput[] = [
  {
    relativePath: 'index.html',
    encoding: 'utf8',
    contentText: `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>互動教材範例</title>
  <link rel="stylesheet" href="css/style.css" />
</head>
<body>
  <main class="card">
    <h1>CODE TO KNOW｜網頁設計教學範例</h1>
    <p>本頁面運行於隔離沙盒環境（null-origin sandbox），支援獨立 CSS 與互動腳本。</p>
    <button id="demoBtn" type="button">測試互動按鈕</button>
    <p id="output"></p>
  </main>
  <script src="js/app.js"></script>
</body>
</html>`,
  },
  {
    relativePath: 'css/style.css',
    encoding: 'utf8',
    contentText: `body {
  font-family: "Noto Sans TC", sans-serif;
  background: #F5F2EA;
  color: #26343D;
  margin: 0;
  padding: 24px;
}
.card {
  max-width: 720px;
  margin: 0 auto;
  background: #FFFFFF;
  border: 1px solid #D9D2C4;
  border-radius: 12px;
  padding: 24px;
}
button {
  background: #526B7B;
  color: #FFFFFF;
  border: 0;
  padding: 10px 16px;
  border-radius: 8px;
  cursor: pointer;
}`,
  },
  {
    relativePath: 'js/app.js',
    encoding: 'utf8',
    contentText: `document.getElementById('demoBtn')?.addEventListener('click', () => {
  const out = document.getElementById('output');
  if (out) out.textContent = '互動腳本正常執行（時間：' + new Date().toLocaleTimeString('zh-TW') + '）';
});`,
  },
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('讀取檔案失敗'));
    reader.readAsDataURL(file);
  });
}

const TEXT_EXTENSIONS = new Set(['.html', '.htm', '.css', '.js', '.json', '.svg', '.txt', '.md']);

export const AdminHtmlMaterialsPanel: React.FC = () => {
  const [materials, setMaterials] = useState<AdminHtmlMaterialItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [search, setSearch] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  // Create / Edit Modal State
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formSlug, setFormSlug] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<'PRACTICAL_REF' | 'LESSON' | 'INTERACTIVE' | 'GENERAL'>('LESSON');
  const [formDescription, setFormDescription] = useState('');
  const [formEntryFile, setFormEntryFile] = useState('index.html');
  const [formStatus, setFormStatus] = useState<'DRAFT' | 'PUBLISHED' | 'ARCHIVED'>('PUBLISHED');
  const [formAccessLevel, setFormAccessLevel] = useState<'PUBLIC' | 'AUTHENTICATED'>('PUBLIC');
  const [formNote, setFormNote] = useState('');
  const [formFiles, setFormFiles] = useState<AdminHtmlMaterialFileInput[]>(STARTER_FILES);
  const [activeFilePath, setActiveFilePath] = useState<string>('index.html');
  const [newFilePathInput, setNewFilePathInput] = useState('');
  const [saving, setSaving] = useState(false);

  // Preview & Revisions State
  const [previewMaterial, setPreviewMaterial] = useState<AdminHtmlMaterialItem | null>(null);
  const [detailHistory, setDetailHistory] = useState<AdminHtmlMaterialDetail | null>(null);

  const loadList = async () => {
    setLoading(true);
    setErrorMsg(null);
    const res = await adminApi.listHtmlMaterials({
      status: statusFilter,
      category: categoryFilter,
      search: search.trim() || undefined,
    });
    if (res.success && res.data) {
      setMaterials(res.data.materials);
    } else {
      setErrorMsg(res.error?.message || '無法載入 HTML 教材清單');
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadList();
  }, [statusFilter, categoryFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setFormSlug(`lesson-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(10 + Math.random() * 89)}`);
    setFormTitle('');
    setFormCategory('LESSON');
    setFormDescription('');
    setFormEntryFile('index.html');
    setFormStatus('PUBLISHED');
    setFormAccessLevel('PUBLIC');
    setFormNote('建立 HTML 多檔案互動教材');
    setFormFiles(STARTER_FILES.map((f) => ({ ...f })));
    setActiveFilePath('index.html');
    setEditorOpen(true);
  };

  const openEditModal = async (id: string) => {
    setErrorMsg(null);
    const res = await adminApi.getHtmlMaterialDetail(id);
    if (!res.success || !res.data) {
      setErrorMsg(res.error?.message || '讀取教材專案失敗');
      return;
    }
    const m = res.data.material;
    setEditingId(m.id);
    setFormSlug(m.slug);
    setFormTitle(m.title);
    setFormCategory((m.category as any) || 'LESSON');
    setFormDescription(m.description || '');
    setFormEntryFile(m.entryFile);
    setFormStatus(m.status);
    setFormAccessLevel(m.accessLevel);
    setFormNote(`更新 ${m.title}`);
    setFormFiles(
      m.files.map((f) => ({
        relativePath: f.relativePath,
        encoding: f.encoding,
        mimeType: f.mimeType,
        contentText: f.contentText,
      }))
    );
    setActiveFilePath(m.entryFile || m.files[0]?.relativePath || 'index.html');
    setEditorOpen(true);
  };

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const nextMap = new Map(formFiles.map((f) => [f.relativePath, f]));
    let lastAdded = '';

    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      // Preserve folder structure when uploaded via directory picker or fall back to filename
      const rawRel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
      const parts = rawRel.replace(/\\/g, '/').split('/').filter(Boolean);
      const rel = parts.length > 1 ? parts.slice(1).join('/') : parts[0];
      if (!rel) continue;

      const dotIdx = rel.lastIndexOf('.');
      const ext = dotIdx >= 0 ? rel.slice(dotIdx).toLowerCase() : '';
      const isText = TEXT_EXTENSIONS.has(ext);

      if (isText) {
        const text = await f.text();
        nextMap.set(rel, {
          relativePath: rel,
          encoding: 'utf8',
          contentText: text,
        });
      } else {
        const b64 = await fileToBase64(f);
        nextMap.set(rel, {
          relativePath: rel,
          encoding: 'base64',
          mimeType: f.type || undefined,
          contentText: b64,
        });
      }
      lastAdded = rel;
    }

    const updated = Array.from(nextMap.values());
    setFormFiles(updated);
    if (lastAdded) setActiveFilePath(lastAdded);
    setFeedback(`已匯入 ${fileList.length} 個檔案至編輯緩衝區`);
  };

  const handleAddInlineFile = () => {
    const clean = newFilePathInput.trim().replace(/^\/+/, '').replace(/\\/g, '/');
    if (!clean) return;
    if (formFiles.some((f) => f.relativePath === clean)) {
      setActiveFilePath(clean);
      setNewFilePathInput('');
      return;
    }
    setFormFiles((prev) => [...prev, { relativePath: clean, encoding: 'utf8', contentText: '' }]);
    setActiveFilePath(clean);
    setNewFilePathInput('');
  };

  const handleRemoveFile = (relPath: string) => {
    if (formFiles.length <= 1) return;
    const filtered = formFiles.filter((f) => f.relativePath !== relPath);
    setFormFiles(filtered);
    if (activeFilePath === relPath) {
      setActiveFilePath(filtered[0]?.relativePath || '');
    }
  };

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      if (editingId) {
        const res = await adminApi.updateHtmlMaterial(editingId, {
          title: formTitle.trim(),
          category: formCategory,
          description: formDescription.trim() || null,
          entryFile: formEntryFile.trim(),
          status: formStatus,
          accessLevel: formAccessLevel,
          summaryNote: formNote.trim() || undefined,
          files: formFiles,
        });
        if (res.success) {
          setFeedback(`已更新 HTML 教材「${formTitle}」並產生新版本紀錄`);
          setEditorOpen(false);
          await loadList();
        } else {
          setErrorMsg(res.error?.message || '儲存失敗');
        }
      } else {
        const res = await adminApi.createHtmlMaterial({
          slug: formSlug.trim().toLowerCase(),
          title: formTitle.trim(),
          category: formCategory,
          description: formDescription.trim() || null,
          entryFile: formEntryFile.trim(),
          status: formStatus,
          accessLevel: formAccessLevel,
          summaryNote: formNote.trim() || undefined,
          files: formFiles,
        });
        if (res.success) {
          setFeedback(`已建立 HTML 教材「${formTitle}」，直連網址：#html/${formSlug.trim().toLowerCase()}`);
          setEditorOpen(false);
          await loadList();
        } else {
          setErrorMsg(res.error?.message || '建立失敗');
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (item: AdminHtmlMaterialItem) => {
    const nextStatus = item.status === 'PUBLISHED' ? 'ARCHIVED' : 'PUBLISHED';
    const res = await adminApi.updateHtmlMaterial(item.id, {
      status: nextStatus,
      summaryNote: nextStatus === 'PUBLISHED' ? '由管理員發布上線' : '由管理員封存下架',
    });
    if (res.success) {
      setFeedback(`已將「${item.title}」切換為 ${nextStatus}`);
      await loadList();
    } else {
      setErrorMsg(res.error?.message || '狀態切換失敗');
    }
  };

  const handleDelete = async (item: AdminHtmlMaterialItem) => {
    if (!window.confirm(`確定要永久刪除 HTML 教材「${item.title}」(/html/${item.slug}) 嗎？`)) return;
    const res = await adminApi.deleteHtmlMaterial(item.id);
    if (res.success) {
      setFeedback(`已刪除 HTML 教材「${item.title}」`);
      await loadList();
    } else {
      setErrorMsg(res.error?.message || '刪除失敗');
    }
  };

  const handleCopyDirectLink = (slug: string) => {
    const url = `${window.location.origin}/#html/${slug}`;
    void navigator.clipboard?.writeText(url);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  const openHistoryDrawer = async (id: string) => {
    const res = await adminApi.getHtmlMaterialDetail(id);
    if (res.success && res.data) {
      setDetailHistory(res.data.material);
    }
  };

  const activeFile = formFiles.find((f) => f.relativePath === activeFilePath);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header Banner */}
      <div className="card" style={{ padding: '18px 20px', backgroundColor: '#FFFFFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 style={{ margin: '0 0 4px', fontSize: '18px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileCode2 size={19} color="#526B7B" />
            <span>HTML 數位教材與獨立沙盒連結管理</span>
          </h2>
          <p style={{ margin: 0, fontSize: '13px', color: '#64748B' }}>
            支援多檔案網頁套件（保留 HTML / CSS / JS / Images 相對目錄結構），透過嚴格 CSP 隔離沙盒（<code>null</code>-origin）安全預覽與產生全站直連網址。
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
            <Plus size={14} /> 新增 HTML 教材
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadList}>
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ padding: '14px', backgroundColor: '#FFFFFF', display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadList();
          }}
          style={{ display: 'flex', gap: '8px', flex: '1 1 240px' }}
        >
          <input
            type="text"
            placeholder="搜尋教材標題、Slug 或說明..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1, padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
          />
          <button type="submit" className="btn btn-outline btn-sm">搜尋</button>
        </form>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}>
          <option value="ALL">全部分類</option>
          <option value="PRACTICAL_REF">術科參考頁面 (PRACTICAL_REF)</option>
          <option value="LESSON">互動教學單元 (LESSON)</option>
          <option value="INTERACTIVE">專題實作展示 (INTERACTIVE)</option>
          <option value="GENERAL">一般教材 (GENERAL)</option>
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}>
          <option value="ALL">全部發布狀態</option>
          <option value="PUBLISHED">已發布 (PUBLISHED)</option>
          <option value="DRAFT">草稿 (DRAFT)</option>
          <option value="ARCHIVED">已封存 (ARCHIVED)</option>
        </select>
      </div>

      {feedback && (
        <div style={{ padding: '10px 14px', borderRadius: '8px', backgroundColor: '#ECFDF5', border: '1px solid #6EE7B7', color: '#065F46', fontSize: '13px' }}>
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div style={{ padding: '10px 14px', borderRadius: '8px', backgroundColor: '#FEF2F2', border: '1px solid #FECACA', color: '#991B1B', fontSize: '13px' }}>
          {errorMsg}
        </div>
      )}

      {/* List */}
      <div className="card" style={{ padding: '16px', backgroundColor: '#FFFFFF' }}>
        {loading ? (
          <div style={{ padding: '24px', textAlign: 'center', color: '#64748B' }}>載入 HTML 教材庫中...</div>
        ) : materials.length === 0 ? (
          <div style={{ padding: '28px', textAlign: 'center', color: '#64748B', fontSize: '13px' }}>
            目前尚無任何 HTML 教材套件。點擊右上方「新增 HTML 教材」即可建立並產生獨立站內連結。
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {materials.map((m) => (
              <div key={m.id} style={{ padding: '14px 16px', borderRadius: '10px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                <div style={{ flex: '1 1 320px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                    <span className={`badge ${m.status === 'PUBLISHED' ? 'badge-gold' : 'badge-neutral'}`}>{m.status}</span>
                    <span className="badge badge-slate">{m.category}</span>
                    <span style={{ fontSize: '11px', color: '#64748B', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      {m.accessLevel === 'AUTHENTICATED' ? <Lock size={12} /> : <Globe size={12} />}
                      {m.accessLevel === 'AUTHENTICATED' ? '僅限登入者' : '公開教材'}
                    </span>
                    <span style={{ fontSize: '11px', color: '#64748B' }}>v{m.version} · {m.fileCount} 檔 ({Math.max(1, Math.round(m.totalBytes / 1024))} KB)</span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '15px', color: '#1E293B' }}>{m.title}</div>
                  {m.description && <div style={{ fontSize: '12px', color: '#475569', marginTop: '2px' }}>{m.description}</div>}
                  <div style={{ fontSize: '12px', color: '#526B7B', marginTop: '6px', display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                    <span>入口：<code>{m.entryFile}</code></span>
                    <span>站內獨立連結：<code>{m.directSiteHash}</code></span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => handleCopyDirectLink(m.slug)}
                      style={{ padding: '2px 8px', fontSize: '11px' }}
                    >
                      {copiedSlug === m.slug ? <><Check size={12} /> 已複製</> : <><Copy size={12} /> 複製連結</>}
                    </button>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setPreviewMaterial(m)}>
                    <Eye size={13} /> 隔離預覽
                  </button>
                  <a
                    href={`/#html/${m.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-outline btn-sm"
                    style={{ textDecoration: 'none' }}
                  >
                    <ExternalLink size={13} /> 獨立開啟
                  </a>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => openEditModal(m.id)}>
                    編輯程式碼
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => openHistoryDrawer(m.id)}>
                    <History size={13} /> 版本 ({m.version})
                  </button>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => handleTogglePublish(m)}>
                    {m.status === 'PUBLISHED' ? '下架封存' : '發布上線'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ color: '#DC2626', borderColor: '#FCA5A5' }}
                    onClick={() => handleDelete(m)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {editorOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1200, backgroundColor: 'rgba(15,23,42,0.58)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div className="card" style={{ maxWidth: '980px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '22px', backgroundColor: '#FFFFFF' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700 }}>
                {editingId ? `編輯 HTML 教材（Slug：${formSlug}）` : '新增多檔案 HTML 教材與直連網址'}
              </h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditorOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveMaterial} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600 }}>教材名稱</label>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="例：17300 HTML5 表單與版面實作範例"
                    style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600 }}>URL 識別碼 (Slug)</label>
                  <input
                    type="text"
                    required
                    disabled={Boolean(editingId)}
                    value={formSlug}
                    onChange={(e) => setFormSlug(e.target.value.toLowerCase())}
                    placeholder="example-html5-layout"
                    style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px', backgroundColor: editingId ? '#F1F5F9' : '#FFFFFF' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600 }}>入口頁面 (Entry HTML)</label>
                  <input
                    type="text"
                    required
                    value={formEntryFile}
                    onChange={(e) => setFormEntryFile(e.target.value)}
                    style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <select value={formCategory} onChange={(e) => setFormCategory(e.target.value as any)} style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}>
                  <option value="LESSON">互動教學單元 (LESSON)</option>
                  <option value="PRACTICAL_REF">術科參考頁面 (PRACTICAL_REF)</option>
                  <option value="INTERACTIVE">專題實作展示 (INTERACTIVE)</option>
                  <option value="GENERAL">一般教材 (GENERAL)</option>
                </select>
                <select value={formStatus} onChange={(e) => setFormStatus(e.target.value as any)} style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}>
                  <option value="PUBLISHED">立即發布 (PUBLISHED)</option>
                  <option value="DRAFT">存為草稿 (DRAFT)</option>
                  <option value="ARCHIVED">封存下架 (ARCHIVED)</option>
                </select>
                <select value={formAccessLevel} onChange={(e) => setFormAccessLevel(e.target.value as any)} style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}>
                  <option value="PUBLIC">公開可開啟連結</option>
                  <option value="AUTHENTICATED">需登入帳號才可開啟</option>
                </select>
                <input
                  type="text"
                  placeholder="版本異動摘要說明..."
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                  style={{ flex: 1, minWidth: '180px', padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
                />
              </div>

              <input
                type="text"
                placeholder="教材簡介說明..."
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                style={{ width: '100%', padding: '7px 10px', borderRadius: '6px', border: '1px solid #CBD5E1', fontSize: '13px' }}
              />

              {/* Multi-file Manager */}
              <div style={{ border: '1px solid #CBD5E1', borderRadius: '8px', overflow: 'hidden' }}>
                <div style={{ padding: '10px 12px', backgroundColor: '#FAF8F2', borderBottom: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700 }}>多檔案套件 ({formFiles.length} 檔案)</div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', margin: 0 }}>
                      <Upload size={13} /> 匯入本機檔案
                      <input type="file" multiple style={{ display: 'none' }} onChange={(e) => void handleUploadFiles(e.target.files)} />
                    </label>
                    <input
                      type="text"
                      placeholder="新增路徑如 css/custom.css"
                      value={newFilePathInput}
                      onChange={(e) => setNewFilePathInput(e.target.value)}
                      style={{ padding: '5px 8px', borderRadius: '4px', border: '1px solid #CBD5E1', fontSize: '12px' }}
                    />
                    <button type="button" className="btn btn-outline btn-sm" onClick={handleAddInlineFile}>＋ 新增檔案</button>
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', padding: '8px 12px', borderBottom: '1px solid #F1F5F9', backgroundColor: '#F8FAFC' }}>
                  {formFiles.map((f) => (
                    <div
                      key={f.relativePath}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        fontSize: '12px',
                        cursor: 'pointer',
                        backgroundColor: activeFilePath === f.relativePath ? '#526B7B' : '#FFFFFF',
                        color: activeFilePath === f.relativePath ? '#FFFFFF' : '#334155',
                        border: '1px solid #CBD5E1',
                      }}
                      onClick={() => setActiveFilePath(f.relativePath)}
                    >
                      <span>{f.relativePath}</span>
                      {formFiles.length > 1 && (
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            handleRemoveFile(f.relativePath);
                          }}
                          style={{ border: 0, background: 'transparent', color: 'inherit', cursor: 'pointer', padding: 0 }}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {activeFile && (
                  activeFile.encoding === 'base64' ? (
                    <div style={{ padding: '16px', fontSize: '12px', color: '#475569' }}>
                      二進位資產檔案：<strong>{activeFile.relativePath}</strong>（Base64 編碼，字元數 {activeFile.contentText.length}）
                    </div>
                  ) : (
                    <textarea
                      rows={12}
                      value={activeFile.contentText}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormFiles((prev) =>
                          prev.map((f) => (f.relativePath === activeFile.relativePath ? { ...f, contentText: val } : f))
                        );
                      }}
                      style={{ width: '100%', padding: '12px', border: 0, fontFamily: 'monospace', fontSize: '12px', resize: 'vertical' }}
                    />
                  )
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditorOpen(false)}>取消</button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                  {saving ? '儲存中...' : editingId ? '儲存並建立新版本' : '建立 HTML 教材'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Isolated Sandbox Preview Modal */}
      {previewMaterial && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1250, backgroundColor: 'rgba(15,23,42,0.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div className="card" style={{ maxWidth: '1040px', width: '100%', height: '86vh', display: 'flex', flexDirection: 'column', padding: '16px', backgroundColor: '#FFFFFF' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <strong style={{ fontSize: '15px' }}>沙盒預覽：{previewMaterial.title}</strong>
                <div style={{ fontSize: '11px', color: '#15803D' }}>
                  安全隔離：iframe sandbox + null-origin CSP（禁止存取管理員 Cookie 與後端憑證）
                </div>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setPreviewMaterial(null)}>
                <X size={14} /> 關閉預覽
              </button>
            </div>
            <div
              style={{
                flex: 1,
                minHeight: 0,
                width: '100%',
                overflow: 'auto',
                WebkitOverflowScrolling: 'touch',
                touchAction: 'pan-x pan-y',
                border: '1px solid #CBD5E1',
                borderRadius: '10px',
                backgroundColor: '#FFFFFF',
              }}
            >
              <iframe
                title={`preview-${previewMaterial.slug}`}
                src={`${previewMaterial.isolatedRenderUrl}?preview=1`}
                sandbox="allow-scripts allow-forms allow-modals allow-popups"
                scrolling="yes"
                style={{ width: '100%', minWidth: '100%', height: '100%', minHeight: '600px', border: 'none', display: 'block', backgroundColor: '#FFFFFF' }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Version History Drawer */}
      {detailHistory && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1250, backgroundColor: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div className="card" style={{ maxWidth: '640px', width: '100%', maxHeight: '80vh', overflowY: 'auto', padding: '20px', backgroundColor: '#FFFFFF' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700 }}>HTML 教材版本紀錄：{detailHistory.title}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDetailHistory(null)}><X size={16} /></button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {detailHistory.revisions.map((r) => (
                <div key={r.id} style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                    <span>v{r.version} ({r.status}) — 入口：{r.entryFile}</span>
                    <span>{new Date(r.createdAt).toLocaleString('zh-TW')}</span>
                  </div>
                  <div style={{ color: '#475569', marginTop: '2px' }}>
                    {r.summaryNote || '--'} · 修改人：{r.createdBy?.displayName || '系統'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
