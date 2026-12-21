import React, { useCallback, useEffect, useState } from 'react';
import {
  Image as ImageIcon,
  Layers,
  Palette,
  RefreshCw,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { Navbar } from '../../components/Navbar';
import { Footer } from '../../components/Footer';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  FormField,
  Heading,
  Input,
  LoadingState,
  PageHeader,
  Select,
  Tabs,
  Text,
  Textarea,
} from '../../components/common';
import { useAuth } from '../../context/AuthContext';

interface AiImageStatusDto {
  provider: string;
  modelId: string;
  status: 'READY' | 'NOT_CONFIGURED' | 'DISABLED' | 'UNAVAILABLE';
  configured: boolean;
  maxOutputSize: string;
  maxConcurrency: number;
  notice: string;
}

interface BrandStylePresetDto {
  id: string;
  name: string;
  paletteHex: string[];
  illustrationStyle: string;
  lightingStyle: string;
  backgroundStyle: string;
  mascotReference: string;
}

interface ArtworkDto {
  id: string;
  title: string;
  prompt: string;
  taskType: string;
  modelId: string;
  aspectRatio: string;
  resolution: string;
  outputFormat: string;
  transparency: boolean;
  previewDataUrl: string;
  createdAt: string;
}

function getCsrfToken(): string {
  const m = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}

export const AiImageStudioPage: React.FC<{ onOpenTeacherApply?: () => void }> = ({
  onOpenTeacherApply,
}) => {
  const { user, openAuth } = useAuth();
  const [activeTab, setActiveTab] = useState<'generate' | 'edit' | 'gallery'>('generate');
  const [statusInfo, setStatusInfo] = useState<AiImageStatusDto | null>(null);
  const [brandStyles, setBrandStyles] = useState<BrandStylePresetDto[]>([]);
  const [artworks, setArtworks] = useState<ArtworkDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Generation form state
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [brandStyleId, setBrandStyleId] = useState('zhiq-editorial-warmth');
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '16:9' | '4:3' | '3:4' | '9:16'>('16:9');
  const [resolution, setResolution] = useState<'1K' | '2K' | '4K'>('1K');
  const [transparency, setTransparency] = useState(false);
  const [editTaskType, setEditTaskType] = useState<'IMAGE_TO_IMAGE' | 'REMOVE_BG' | 'EDIT_MASK' | 'UPSCALE'>('REMOVE_BG');
  const [refImagePreview, setRefImagePreview] = useState<string | null>(null);
  const [refImageBase64, setRefImageBase64] = useState<{ mimeType: string; dataBase64: string } | null>(null);
  const [latestPreview, setLatestPreview] = useState<ArtworkDto | null>(null);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, bRes] = await Promise.all([
        fetch('/api/ai-image/status', { credentials: 'include' }).then((r) => r.json()).catch(() => null),
        fetch('/api/ai-image/brand-style', { credentials: 'include' }).then((r) => r.json()).catch(() => null),
      ]);
      if (sRes?.success) setStatusInfo(sRes.data);
      if (bRes?.success) setBrandStyles(bRes.data.presets || []);

      if (user) {
        const aRes = await fetch('/api/ai-image/artworks', { credentials: 'include' })
          .then((r) => r.json())
          .catch(() => null);
        if (aRes?.success) setArtworks(aRes.data.artworks || []);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const handleSubmitGeneration = async (taskType: 'TEXT_TO_IMAGE' | 'IMAGE_TO_IMAGE' | 'REMOVE_BG' | 'EDIT_MASK' | 'UPSCALE') => {
    if (!user) {
      openAuth('login');
      return;
    }
    if (prompt.trim().length < 2) {
      setErrorMsg('請先輸入至少 2 個字的圖像描述。');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetch('/api/ai-image/generate', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(getCsrfToken() ? { 'x-csrf-token': getCsrfToken() } : {}),
        },
        body: JSON.stringify({
          taskType,
          title: title.trim() || undefined,
          prompt: prompt.trim(),
          aspectRatio,
          resolution,
          transparency,
          outputFormat: transparency ? 'png' : 'png',
          brandStyleId,
          referenceImages: refImageBase64 ? [refImageBase64] : undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setErrorMsg(json?.error?.message || `圖像生成無法執行（HTTP ${res.status}）`);
        return;
      }
      if (json.data?.artwork) {
        setLatestPreview(json.data.artwork);
        setArtworks((prev) => [json.data.artwork, ...prev]);
        setFeedbackMsg('已完成圖像生成並加入您的作品集。');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteArtwork = async (artworkId: string) => {
    const res = await fetch(`/api/ai-image/artworks/${encodeURIComponent(artworkId)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: getCsrfToken() ? { 'x-csrf-token': getCsrfToken() } : {},
    });
    if (res.ok) {
      setArtworks((prev) => prev.filter((a) => a.id !== artworkId));
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg)' }}>
      <Navbar onOpenTeacherApply={onOpenTeacherApply} />

      <main className="container-workspace" style={{ flex: 1, paddingTop: 'var(--space-8)', paddingBottom: 'var(--space-16)' }}>
        <PageHeader
          title="ZHIQ AI 圖像創作中心"
          description="整合 Gemini Nano Banana 3（gemini-nano-banana-3）的教材插圖、透明去背與品牌視覺工作區"
          rightAction={
            <Button variant="secondary" size="sm" onClick={() => void loadInitial()}>
              <RefreshCw size={14} /> 重新檢查服務狀態
            </Button>
          }
        />

        {loading ? (
          <LoadingState message="正在檢查 AI 圖像服務狀態..." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
            <Alert
              tone={statusInfo?.status === 'READY' ? 'success' : 'warning'}
              title={`服務狀態：${statusInfo?.status || 'NOT_CONFIGURED'}（模型：${statusInfo?.modelId || 'gemini-nano-banana-3'}）`}
            >
              {statusInfo?.notice ||
                '後端尚未設定 GEMINI_API_KEY 或未啟用 GEMINI_IMAGE_ENABLED，圖片生成目前保持停用。'}
            </Alert>

            {errorMsg && <Alert tone="error" title="操作無法完成">{errorMsg}</Alert>}
            {feedbackMsg && <Alert tone="success" title="完成">{feedbackMsg}</Alert>}

            <Tabs
              activeId={activeTab}
              onChange={(id) => setActiveTab(id as 'generate' | 'edit' | 'gallery')}
              items={[
                { id: 'generate', label: '文字生成圖片' },
                { id: 'edit', label: '圖片編輯與去背' },
                { id: 'gallery', label: '我的作品管理', badge: artworks.length },
              ]}
            />

            {activeTab === 'generate' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--space-6)' }}>
                <Card>
                  <Heading level="h3" style={{ marginBottom: 'var(--space-4)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Wand2 size={18} /> 建立圖像生成任務
                  </Heading>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                    <FormField label="作品名稱（選填）" htmlFor="ai-img-title">
                      <Input
                        id="ai-img-title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="例：幾何函數教學插圖"
                      />
                    </FormField>

                    <FormField label="圖像描述 Prompt" htmlFor="ai-img-prompt" required>
                      <Textarea
                        id="ai-img-prompt"
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder="描述教材主題、構圖與希望呈現的教育科技風格..."
                      />
                    </FormField>

                    <FormField label="ZHIQ 品牌風格（Brand Style）" htmlFor="ai-img-style">
                      <Select
                        id="ai-img-style"
                        value={brandStyleId}
                        onChange={(e) => setBrandStyleId(e.target.value)}
                      >
                        {brandStyles.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </Select>
                    </FormField>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
                      <FormField label="圖片比例" htmlFor="ai-img-ratio">
                        <Select
                          id="ai-img-ratio"
                          value={aspectRatio}
                          onChange={(e) => setAspectRatio(e.target.value as any)}
                        >
                          <option value="16:9">16:9（橫幅／簡報）</option>
                          <option value="1:1">1:1（正方形圖示）</option>
                          <option value="4:3">4:3（教學卡片）</option>
                          <option value="3:4">3:4（直式海報）</option>
                          <option value="9:16">9:16（行動端）</option>
                        </Select>
                      </FormField>

                      <FormField label="輸出解析度" htmlFor="ai-img-res">
                        <Select
                          id="ai-img-res"
                          value={resolution}
                          onChange={(e) => setResolution(e.target.value as any)}
                        >
                          <option value="1K">1K（標準）</option>
                          <option value="2K">2K（高畫質）</option>
                          <option value="4K">4K（高解析）</option>
                        </Select>
                      </FormField>
                    </div>

                    <Checkbox
                      label="輸出透明背景 PNG（RGBA Alpha Channel）"
                      checked={transparency}
                      onChange={(e) => setTransparency(e.target.checked)}
                    />

                    <Button
                      variant="primary"
                      loading={submitting}
                      disabled={!statusInfo?.configured || submitting}
                      onClick={() => void handleSubmitGeneration('TEXT_TO_IMAGE')}
                    >
                      <Sparkles size={15} />
                      {statusInfo?.configured ? '開始生成圖像' : '尚未設定 API 金鑰，無法生成'}
                    </Button>
                  </div>
                </Card>

                <Card variant="elevated">
                  <Heading level="h3" style={{ marginBottom: 'var(--space-4)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Palette size={18} /> 品牌風格與預覽區
                  </Heading>
                  {latestPreview ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                      <img
                        src={latestPreview.previewDataUrl}
                        alt={latestPreview.title}
                        style={{ width: '100%', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}
                      />
                      <Text variant="body-sm">{latestPreview.prompt}</Text>
                    </div>
                  ) : (
                    <EmptyState
                      title="尚無生成預覽"
                      description={
                        statusInfo?.configured
                          ? '輸入左側 Prompt 並點擊「開始生成圖像」即可即時預覽。'
                          : '目前為離線未授權狀態，不會回傳假圖片。管理員可於後端設定 GEMINI_API_KEY 與 GEMINI_IMAGE_ENABLED=true 啟用。'
                      }
                    />
                  )}
                </Card>
              </div>
            )}

            {activeTab === 'edit' && (
              <Card>
                <Heading level="h3" style={{ marginBottom: 'var(--space-4)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Layers size={18} /> 參考圖片編輯、局部修改與背景去除
                </Heading>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 'var(--space-6)' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                    <FormField label="編輯作業類型" htmlFor="ai-edit-task">
                      <Select
                        id="ai-edit-task"
                        value={editTaskType}
                        onChange={(e) => setEditTaskType(e.target.value as any)}
                      >
                        <option value="REMOVE_BG">背景去除（透明 PNG）</option>
                        <option value="IMAGE_TO_IMAGE">參考圖片風格轉換</option>
                        <option value="EDIT_MASK">局部修改（保留未選區域）</option>
                        <option value="UPSCALE">圖片高解析放大</option>
                      </Select>
                    </FormField>

                    <FormField label="上傳參考圖片（PNG / JPEG / WebP）" htmlFor="ai-edit-file">
                      <input
                        id="ai-edit-file"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="zhiq-input"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            const result = String(reader.result || '');
                            setRefImagePreview(result);
                            const comma = result.indexOf(',');
                            if (comma > 0) {
                              setRefImageBase64({
                                mimeType: file.type || 'image/png',
                                dataBase64: result.slice(comma + 1),
                              });
                            }
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </FormField>

                    <FormField label="編輯指令" htmlFor="ai-edit-prompt" required>
                      <Textarea
                        id="ai-edit-prompt"
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder="說明希望修改的物件、背景去除或配色調整..."
                      />
                    </FormField>

                    <Button
                      variant="primary"
                      loading={submitting}
                      disabled={!statusInfo?.configured || submitting}
                      onClick={() => void handleSubmitGeneration(editTaskType)}
                    >
                      {statusInfo?.configured ? '執行圖片編輯' : '尚未設定 API 金鑰，無法編輯'}
                    </Button>
                  </div>

                  <div>
                    <Text variant="body-sm" style={{ marginBottom: '8px' }}>參考原圖預覽</Text>
                    {refImagePreview ? (
                      <img
                        src={refImagePreview}
                        alt="參考原圖"
                        style={{ maxWidth: '100%', maxHeight: '320px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}
                      />
                    ) : (
                      <EmptyState title="尚未選擇參考圖片" description="上傳 PNG、JPEG 或 WebP 後可進行前後比對。" />
                    )}
                  </div>
                </div>
              </Card>
            )}

            {activeTab === 'gallery' && (
              <Card>
                <Heading level="h3" style={{ marginBottom: 'var(--space-4)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ImageIcon size={18} /> 我的圖像作品（僅顯示本人有權限之作品）
                </Heading>
                {artworks.length === 0 ? (
                  <EmptyState
                    title="尚無已儲存作品"
                    description={
                      user
                        ? '生成後的圖像會安全保存於您的個人作品清單，並可管理或刪除。'
                        : '登入會員後即可保存與管理您生成的教學圖像作品。'
                    }
                  />
                ) : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 'var(--space-4)' }}>
                    {artworks.map((art) => (
                      <Card key={art.id} variant="elevated" style={{ padding: 'var(--space-4)' }}>
                        <img
                          src={art.previewDataUrl}
                          alt={art.title}
                          loading="lazy"
                          style={{ width: '100%', height: '160px', objectFit: 'cover', borderRadius: 'var(--radius-sm)', marginBottom: 'var(--space-3)' }}
                        />
                        <Heading level="h4">{art.title}</Heading>
                        <Text variant="caption" style={{ marginBottom: 'var(--space-2)' }}>
                          {art.modelId} · {art.aspectRatio} · {art.resolution}
                        </Text>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Badge tone="gold">{art.taskType}</Badge>
                          <Button
                            variant="tertiary"
                            size="sm"
                            onClick={() => void handleDeleteArtwork(art.id)}
                          >
                            <Trash2 size={14} /> 刪除
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </Card>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
};
