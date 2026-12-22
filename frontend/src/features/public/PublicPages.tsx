import React from 'react';
import { GlassCard, Badge } from '../../components/ui/Primitives';

export const AboutPage: React.FC = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
    <Badge tone="sky">關於知趣 ZHIQ</Badge>
    <h1 className="zhiq-page-title">問題有去處，學習更知趣。</h1>
    <GlassCard>
      <p style={{ marginTop: 0 }}>
        知趣 ZHIQ 是一套通用型 AI 個人化學習平台，不綁定單一考科或證照，專為自主學習者與教育工作者打造。
      </p>
      <p className="zhiq-muted" style={{ marginBottom: 0 }}>
        我們相信 AI 的角色是協助整理教材、建立可驗證的題庫與引導思考，所有 AI 產生的題目均須經過人工審核才可寫入正式題庫，確保學習品質與資料準確性。
      </p>
    </GlassCard>
  </div>
);

export const FeaturesPage: React.FC = () => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
    <Badge tone="lavender">平台核心能力</Badge>
    <h1 className="zhiq-page-title">完整學習與教學功能</h1>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
      {[
        ['多格式教材解析', '支援 PDF、DOCX、PPTX、XLSX、TXT、JPG/PNG 匯入與重點段落切分，保留原始來源與頁碼。'],
        ['候選題人工審核', 'AI 辨識之候選題一律進入 PENDING_REVIEW 狀態，由使用者確認修正後才寫入正式題庫。'],
        ['模擬考與間隔複習', '支援倒數計時、伺服器端計分、錯題自動納入複習排程。'],
        ['個人知識地圖', '自動依章節建立知識節點與關聯邊，依實際答題正確率更新掌握度。'],
        ['多輪 AI 助理與 RAG', '僅檢索使用者有權存取的教材與題庫段落，並附帶來源引用。'],
        ['教師中心與稽核治理', '教育者資格採管理員審核制，支援班級邀請碼、作業指派與操作稽核紀錄。'],
      ].map(([title, desc]) => (
        <GlassCard key={title} hover>
          <h3 style={{ margin: '0 0 8px', fontSize: 17 }}>{title}</h3>
          <p className="zhiq-muted" style={{ margin: 0, fontSize: 14 }}>{desc}</p>
        </GlassCard>
      ))}
    </div>
  </div>
);

export const PolicyPage: React.FC<{ kind: 'privacy' | 'security' | 'cookies' | 'terms' }> = ({ kind }) => {
  const map = {
    privacy: {
      title: '隱私權政策',
      items: [
        '資料最小化原則：僅收集註冊帳號、身分驗證、學習紀錄與個人設定所需之必要欄位。',
        '資料儲存與隔離：所有教材、題庫、筆記與 AI 對話均以使用者 ID 進行嚴格權限隔離，絕不跨帳號存取私人資料。',
        '第三方服務：僅於設定並取得授權時使用 Google OAuth、Google reCAPTCHA v3、Email 寄信服務與設定之 AI 模型供應商。',
        '使用者權利：您可於學習中心隨時匯出個人學習紀錄，或透過資料刪除申請移除帳號資料。',
      ],
    },
    security: {
      title: '資訊安全與資料保護',
      items: [
        '密碼採用單向安全雜湊儲存；Session 採用 HttpOnly Cookie 搭配 CSRF Token 雙重防護。',
        '所有高風險操作與教師／管理員權限異動皆由伺服器端進行 RBAC 驗證並寫入稽核日誌。',
        '私人教材與附件儲存於受保護空間，禁止未授權者透過猜測路徑存取他人檔案。',
        '本平台持續強化資安防護，不對外宣稱未取得之第三方稽核認證標章。',
      ],
    },
    cookies: {
      title: 'Cookie 政策',
      items: [
        '必要 Cookie：用於維持登入 Session（zhiq_session）與 CSRF 防護（zhiq_csrf），無法關閉。',
        '功能 Cookie：保存介面與學習偏好設定。',
        '分析 Cookie：僅於您明確點擊同意後啟用，並可隨時於頁尾「管理 Cookie 偏好」撤回。',
      ],
    },
    terms: {
      title: '使用條款',
      items: [
        '使用者應對所上傳之教材內容擁有合法使用授權。',
        'AI 輔助生成之題目與解說僅供學習參考，正式題庫需由使用者自行審核確認。',
        '禁止未經授權存取他人資料、進行自動化惡意掃描或濫用平台 API 資源。',
      ],
    },
  }[kind];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Badge tone="neutral">知趣 ZHIQ 官方政策文件</Badge>
      <h1 className="zhiq-page-title">{map.title}</h1>
      <GlassCard>
        <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {map.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </GlassCard>
    </div>
  );
};
