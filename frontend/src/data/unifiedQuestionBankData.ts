/**
 * 知趣 ZHIQ - 通用結構化題庫相容層
 * 已清除舊版 17300 / 11900 靜態證照題庫與術科題組資料，
 * 實際題庫來源統一透過後端 PostgreSQL 通用題庫 API 載入。
 */

import { StructuredQuestion, StructuredPracticalTask } from './questionBankSchema';

export const UNIFIED_QUESTION_BANK: StructuredQuestion[] = [];

export const UNIFIED_PRACTICAL_TASKS: StructuredPracticalTask[] = [];
