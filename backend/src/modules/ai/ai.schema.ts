import { z } from 'zod';

export const aiAssistantRoleSchema = z.enum([
  'RESOURCE_TUTOR',
  'QUESTION_EXPLAINER',
  'CODE_HELPER',
  'WRONG_COACH',
  'LEARNING_ANALYST',
  'GENERAL_ASSISTANT',
]);

export type AiAssistantRole = z.infer<typeof aiAssistantRoleSchema>;

export const aiSessionIdParamSchema = z.object({
  id: z.string().uuid('AI 對話 Session ID 必須為有效的 UUID'),
});

export const createAiSessionSchema = z
  .object({
    contextType: z.enum(['THEORY_QUESTION', 'PRACTICAL_STEP', 'CODE_DEBUG']).default('CODE_DEBUG'),
    contextId: z.string().trim().max(120).nullable().optional(),
    title: z.string().trim().min(1, '標題不可為空').max(120, '標題長度不可超過 120 字元').optional(),
  })
  .strict();

export const sendAiMessageSchema = z
  .object({
    prompt: z.string().trim().min(1, '提問內容不可為空').max(2000, '提問內容不得超過 2000 字元'),
    codeSnippet: z.string().max(8000, '程式碼片段不得超過 8000 字元').optional(),
    stage: z.number().int().min(1).max(4).default(1),
    assistantRole: aiAssistantRoleSchema.optional(),
  })
  .strict();

export const aiAskSchema = z
  .object({
    prompt: z.string().trim().min(1, '提問內容不可為空').max(2000, '提問內容不得超過 2000 字元'),
    assistantRole: aiAssistantRoleSchema.default('GENERAL_ASSISTANT'),
    stage: z.number().int().min(1).max(4).default(1),
    codeSnippet: z.string().max(8000, '程式碼片段不得超過 8000 字元').optional(),
    contextId: z.string().trim().max(120).nullable().optional(),
  })
  .strict();

export const aiRagSearchQuerySchema = z.object({
  q: z.string().trim().min(1, '請輸入檢索關鍵字').max(500, '檢索關鍵字不得超過 500 字元'),
  limit: z.coerce.number().int().min(1).max(20).default(5),
});

export type CreateAiSessionInput = z.infer<typeof createAiSessionSchema>;
export type SendAiMessageInput = z.infer<typeof sendAiMessageSchema>;
export type AiAskInput = z.infer<typeof aiAskSchema>;
export type AiRagSearchQueryInput = z.infer<typeof aiRagSearchQuerySchema>;
