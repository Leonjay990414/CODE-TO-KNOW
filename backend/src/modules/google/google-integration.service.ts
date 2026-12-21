/**
 * 智慧題庫平台 — 統一 Google Integration Layer
 *
 * 原則：
 * - 集中管理 Google Drive / Docs / Sheets / Forms / Classroom / Gemini / GCS / Secret Manager 契約與狀態。
 * - 不自行選擇 Google 帳號、不建立正式 OAuth Client、不虛構已連線狀態。
 * - 所有未授權或未設定之服務一律明確回報 NEEDS_USER_ACTION。
 */

import {
  getAiProviderStatus,
  LocalEnvSecretProvider,
  SecretProviderAdapter,
} from '../ai/providers/ai-provider.adapter.js';

export type GoogleServiceId =
  | 'google_oauth'
  | 'google_drive'
  | 'google_docs'
  | 'google_sheets'
  | 'google_forms'
  | 'google_classroom'
  | 'gemini_api'
  | 'gcs_backup'
  | 'secret_manager';

export type GoogleIntegrationState = 'CONFIGURED_NOT_VERIFIED' | 'NEEDS_USER_ACTION';

export interface GoogleServiceDescriptor {
  id: GoogleServiceId;
  name: string;
  purpose: string;
  status: GoogleIntegrationState;
  requiredEnvVars: string[];
  minimalScopes: string[];
  supportsReadOnly: boolean;
  notes: string;
}

export interface SheetImportRowInput {
  rowNumber: number;
  subject?: string;
  category?: string;
  questionType?: string;
  question?: string;
  optionA?: string;
  optionB?: string;
  optionC?: string;
  optionD?: string;
  correctAnswer?: string;
  explanation?: string;
  difficulty?: string;
}

export interface SheetImportValidationResult {
  totalRows: number;
  validCount: number;
  invalidCount: number;
  duplicateCount: number;
  validRows: SheetImportRowInput[];
  errors: Array<{ rowNumber: number; reason: string }>;
  duplicates: Array<{ rowNumber: number; duplicateOfRow: number; reason: string }>;
}

const SUPPORTED_TYPES = new Set([
  'SINGLE_CHOICE',
  'MULTIPLE_CHOICE',
  'TRUE_FALSE',
  'FILL_IN_BLANK',
  'SHORT_ANSWER',
  'ESSAY',
]);

export function getGoogleIntegrationsStatus(
  secrets: SecretProviderAdapter = new LocalEnvSecretProvider()
): {
  mode: 'LOCAL_CONTRACT_ONLY';
  anySecretExposed: false;
  services: GoogleServiceDescriptor[];
  aiProviders: ReturnType<typeof getAiProviderStatus>;
} {
  const oauthConfigured =
    secrets.hasSecret('GOOGLE_CLIENT_ID') && secrets.hasSecret('GOOGLE_CLIENT_SECRET');
  const gcsConfigured =
    secrets.hasSecret('GCS_BACKUP_BUCKET') && secrets.hasSecret('GCS_PROJECT_ID');
  const geminiConfigured = secrets.hasSecret('GEMINI_API_KEY');
  const secretManagerConfigured =
    secrets.hasSecret('GCP_SECRET_MANAGER_PROJECT_ID') &&
    secrets.hasSecret('USE_GCP_SECRET_MANAGER');

  const services: GoogleServiceDescriptor[] = [
    {
      id: 'google_oauth',
      name: 'Google OAuth 2.0 / OIDC 登入',
      purpose: '提供標準 ID Token 與 sub 識別碼安全登入與帳號關聯',
      status: oauthConfigured ? 'CONFIGURED_NOT_VERIFIED' : 'NEEDS_USER_ACTION',
      requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI'],
      minimalScopes: ['openid', 'email', 'profile'],
      supportsReadOnly: true,
      notes: oauthConfigured
        ? '已偵測 OAuth 環境變數；尚未執行真實帳號端對端授權驗收。'
        : '尚未指定 Google 帳號與 OAuth Client，請依管理員手冊設定。',
    },
    {
      id: 'google_drive',
      name: 'Google Drive 教材匯入',
      purpose: '授權後唯讀瀏覽並匯入 PDF、文件、簡報、試算表至教材中心',
      status: oauthConfigured ? 'CONFIGURED_NOT_VERIFIED' : 'NEEDS_USER_ACTION',
      requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
      minimalScopes: ['https://www.googleapis.com/auth/drive.readonly'],
      supportsReadOnly: true,
      notes: '採最小必要唯讀 Scope，不得擅自修改或刪除使用者原始 Drive 檔案。',
    },
    {
      id: 'google_docs',
      name: 'Google Docs 文件匯入',
      purpose: '將 Google 文件轉換為平台教材並交由 AI 整理重點與候選題目',
      status: oauthConfigured ? 'CONFIGURED_NOT_VERIFIED' : 'NEEDS_USER_ACTION',
      requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
      minimalScopes: ['https://www.googleapis.com/auth/documents.readonly'],
      supportsReadOnly: true,
      notes: '僅唯讀匯入內容並保留來源文件 ID，不修改原始文件。',
    },
    {
      id: 'google_sheets',
      name: 'Google Sheets 題庫批次匯入',
      purpose: '匯入表格並執行欄位對應、格式驗證、預覽與重複檢查',
      status: oauthConfigured ? 'CONFIGURED_NOT_VERIFIED' : 'NEEDS_USER_ACTION',
      requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
      minimalScopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
      supportsReadOnly: true,
      notes: '已實作本機預覽驗證引擎（validateSheetImportRows）；真實 API 連線待 OAuth 授權。',
    },
    {
      id: 'google_forms',
      name: 'Google Forms 題目匯入',
      purpose: '評估並轉換允許存取之表單題目與選項',
      status: 'NEEDS_USER_ACTION',
      requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
      minimalScopes: ['https://www.googleapis.com/auth/forms.body.readonly'],
      supportsReadOnly: true,
      notes: '限制說明：Google Forms API 對於部分複合題型、測驗權重與隱私權限有限制，需於匯入預覽階段人工覆核。',
    },
    {
      id: 'google_classroom',
      name: 'Google Classroom 班級整合（評估）',
      purpose: '班級、課程、學生名單與測驗同步評估',
      status: 'NEEDS_USER_ACTION',
      requiredEnvVars: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
      minimalScopes: ['https://www.googleapis.com/auth/classroom.courses.readonly'],
      supportsReadOnly: true,
      notes: '需取得教師／網域管理員同意與 OAuth 審核；本機目前僅保留架構契約。',
    },
    {
      id: 'gemini_api',
      name: 'Gemini API（後端 AI Provider）',
      purpose: '提供教材解析、AI 自動建題、錯題分析與蘇格拉底式助教',
      status: geminiConfigured ? 'CONFIGURED_NOT_VERIFIED' : 'NEEDS_USER_ACTION',
      requiredEnvVars: ['GEMINI_API_KEY', 'GEMINI_MODEL'],
      minimalScopes: [],
      supportsReadOnly: false,
      notes: 'API Key 嚴禁暴露至前端；未設定時自動回退至 LOCAL_RAG_FALLBACK。',
    },
    {
      id: 'gcs_backup',
      name: 'Google Cloud Storage 備援儲存',
      purpose: '作為 Supabase Storage 的私有備援儲存，含 SHA-256 完整性驗證',
      status: gcsConfigured ? 'CONFIGURED_NOT_VERIFIED' : 'NEEDS_USER_ACTION',
      requiredEnvVars: ['GCS_PROJECT_ID', 'GCS_BACKUP_BUCKET'],
      minimalScopes: [],
      supportsReadOnly: false,
      notes: '目前不啟用 Billing，亦不建立雲端 Bucket 或搬遷既有檔案。',
    },
    {
      id: 'secret_manager',
      name: 'Secret Manager 秘密管理抽象層',
      purpose: '統一管理後端 API Key、OAuth Secret 與資料庫憑證',
      status: secretManagerConfigured ? 'CONFIGURED_NOT_VERIFIED' : 'NEEDS_USER_ACTION',
      requiredEnvVars: ['GCP_SECRET_MANAGER_PROJECT_ID', 'USE_GCP_SECRET_MANAGER'],
      minimalScopes: [],
      supportsReadOnly: true,
      notes: '本機目前使用 LocalEnvSecretProvider；不實際寫入付費雲端 Secret Manager。',
    },
  ];

  return {
    mode: 'LOCAL_CONTRACT_ONLY',
    anySecretExposed: false,
    services,
    aiProviders: getAiProviderStatus(secrets),
  };
}

/**
 * Google Sheets / CSV 題庫匯入驗證器（先預覽、查錯、去重，絕不直接寫入正式題庫）
 */
export function validateSheetImportRows(rows: SheetImportRowInput[]): SheetImportValidationResult {
  const validRows: SheetImportRowInput[] = [];
  const errors: Array<{ rowNumber: number; reason: string }> = [];
  const duplicates: Array<{ rowNumber: number; duplicateOfRow: number; reason: string }> = [];
  const seenQuestions = new Map<string, number>();

  for (const row of rows) {
    const qText = (row.question || '').trim();
    const qType = (row.questionType || 'SINGLE_CHOICE').trim().toUpperCase();
    const answer = (row.correctAnswer || '').trim();

    if (!qText || qText.length < 3) {
      errors.push({ rowNumber: row.rowNumber, reason: '題目內容空白或過短（至少 3 字）。' });
      continue;
    }

    if (!SUPPORTED_TYPES.has(qType)) {
      errors.push({ rowNumber: row.rowNumber, reason: `不支援的題型：${qType}` });
      continue;
    }

    if ((qType === 'SINGLE_CHOICE' || qType === 'MULTIPLE_CHOICE') && (!row.optionA?.trim() || !row.optionB?.trim())) {
      errors.push({ rowNumber: row.rowNumber, reason: '選擇題至少須提供選項 A 與選項 B。' });
      continue;
    }

    if (!answer) {
      errors.push({ rowNumber: row.rowNumber, reason: '缺少正確答案欄位。' });
      continue;
    }

    const normalizedKey = `${qType}::${qText.toLowerCase().replace(/\s+/g, ' ')}`;
    const prevRow = seenQuestions.get(normalizedKey);
    if (prevRow !== undefined) {
      duplicates.push({
        rowNumber: row.rowNumber,
        duplicateOfRow: prevRow,
        reason: `與第 ${prevRow} 列題目內容重複。`,
      });
      continue;
    }

    seenQuestions.set(normalizedKey, row.rowNumber);
    validRows.push({
      ...row,
      question: qText,
      questionType: qType,
      correctAnswer: answer,
    });
  }

  return {
    totalRows: rows.length,
    validCount: validRows.length,
    invalidCount: errors.length,
    duplicateCount: duplicates.length,
    validRows,
    errors,
    duplicates,
  };
}
