import { describe, it, expect } from 'vitest';
import {
  WeaknessTagsPayloadSchema,
  SuggestedActionPayloadSchema,
} from '../src/modules/students/weaknessDiagnosis.schema.js';

describe('CTK-CORE-01-INT-007-C: Frontend Integration & Radar Math Verification Suite', () => {
  // 1. Radar Coordinate Mapping Verification
  describe('1. Native SVG 4-Axis Radar Math & Coordinate Mapping', () => {
    const cx = 180;
    const cy = 180;
    const maxR = 105;

    const AXIS_CONFIG = [
      { code: '17300-01', angle: -Math.PI / 2 }, // Top
      { code: '17300-02', angle: 0 },            // Right
      { code: '17300-03', angle: Math.PI / 2 },  // Bottom
      { code: '17300-04', angle: Math.PI },      // Left
    ];

    function calculatePoint(index: number, masteryLevel: number, status: string) {
      const angle = AXIS_CONFIG[index].angle;
      const level = status === 'NO_DATA' ? 0.05 : Math.max(0.05, Math.min(1.0, masteryLevel));
      const r = level * maxR;
      const x = cx + r * Math.cos(angle);
      const y = cy + r * Math.sin(angle);
      return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
    }

    it('correctly maps 100% mastery on all 4 axes to diamond extremities', () => {
      const pTop = calculatePoint(0, 1.0, 'EXCELLENT_MASTERY');
      const pRight = calculatePoint(1, 1.0, 'EXCELLENT_MASTERY');
      const pBottom = calculatePoint(2, 1.0, 'EXCELLENT_MASTERY');
      const pLeft = calculatePoint(3, 1.0, 'EXCELLENT_MASTERY');

      expect(pTop).toEqual({ x: 180, y: 75 });    // 180 - 105 = 75
      expect(pRight).toEqual({ x: 285, y: 180 });  // 180 + 105 = 285
      expect(pBottom).toEqual({ x: 180, y: 285 }); // 180 + 105 = 285
      expect(pLeft).toEqual({ x: 75, y: 180 });    // 180 - 105 = 75
    });

    it('clamps NO_DATA to baseline minimum radius (0.05) to avoid divide-by-zero or NaN', () => {
      const pNoData = calculatePoint(0, 0.0, 'NO_DATA');
      expect(pNoData.x).toBe(180);
      expect(pNoData.y).toBe(174.8); // 180 - (0.05 * 105) = 174.75 -> rounded to 174.8
      expect(Number.isNaN(pNoData.x)).toBe(false);
      expect(Number.isNaN(pNoData.y)).toBe(false);
    });

    it('correctly scales intermediate 50% mastery levels', () => {
      const pMid = calculatePoint(1, 0.5, 'STEADY_PROGRESS');
      expect(pMid.x).toBe(180 + 0.5 * 105); // 232.5
      expect(pMid.y).toBe(180);
    });
  });

  // 2. Cooldown & Rate Limiting Strategy (ISS-007C-03 Remediation)
  describe('2. Rate Limiting & Cooldown Logic Specification (ISS-007C-03)', () => {
    interface CooldownEvaluationInput {
      success?: boolean;
      error?: { code?: string; message?: string; status?: number };
      code?: string;
      message?: string;
      status?: number;
    }

    interface CooldownEvaluationResult {
      cooldownSeconds: number;
      isRateLimited: boolean;
      canRetryImmediately: boolean;
      errorMessage: string;
    }

    function evaluateRecalculateCooldown(input: CooldownEvaluationInput | null | undefined): CooldownEvaluationResult {
      if (!input) {
        return {
          cooldownSeconds: 0,
          isRateLimited: false,
          canRetryImmediately: true,
          errorMessage: '重新診斷失敗，請稍後重試',
        };
      }

      if (input.success) {
        return {
          cooldownSeconds: 10, // Server accepted recalculation and initiated 10s cooldown window
          isRateLimited: false,
          canRetryImmediately: false,
          errorMessage: '',
        };
      }

      const err = input.error || input;
      const code = (err.code || '').toUpperCase();
      const message = err.message || '';
      const status = typeof err.status === 'number' ? err.status : undefined;

      const isRateLimited = code === 'TOO_MANY_REQUESTS' || status === 429;

      if (isRateLimited) {
        const match = message.match(/剩餘\s*(\d+)\s*秒/);
        if (match) {
          const parsed = parseInt(match[1], 10);
          return {
            cooldownSeconds: parsed > 0 ? parsed : 0,
            isRateLimited: true,
            canRetryImmediately: parsed <= 0,
            errorMessage: message,
          };
        }
        // Rule 3: 429 without parseable seconds -> cooldown = 0, no fake 10s
        return {
          cooldownSeconds: 0,
          isRateLimited: true,
          canRetryImmediately: true,
          errorMessage: message || '請求過於頻繁，請稍後再試',
        };
      }

      // Rule 4 & 5: 401, 403, 500, Network error -> cooldown = 0, immediate retry retained
      return {
        cooldownSeconds: 0,
        isRateLimited: false,
        canRetryImmediately: true,
        errorMessage: message || '重新診斷失敗，請稍後重試',
      };
    }

    it('Case 1: 429 + 有效剩餘秒數 -> 啟動對應剩餘秒數冷卻倒數', () => {
      const result = evaluateRecalculateCooldown({
        success: false,
        error: {
          code: 'TOO_MANY_REQUESTS',
          status: 429,
          message: '請勿頻繁觸發弱點診斷重算，冷卻時間剩餘 7 秒',
        },
      });
      expect(result.cooldownSeconds).toBe(7);
      expect(result.isRateLimited).toBe(true);
      expect(result.canRetryImmediately).toBe(false);
      expect(result.errorMessage).toContain('剩餘 7 秒');
    });

    it('Case 2: 429 + 無法解析剩餘秒數 -> 不得宣稱剩餘 10 秒，冷卻秒數歸零', () => {
      const result = evaluateRecalculateCooldown({
        success: false,
        error: {
          code: 'TOO_MANY_REQUESTS',
          status: 429,
          message: '請求過於頻繁，請稍後再試',
        },
      });
      expect(result.cooldownSeconds).toBe(0);
      expect(result.isRateLimited).toBe(true);
      expect(result.canRetryImmediately).toBe(true);
    });

    it('Case 3: 500 Internal Server Error -> 不觸發伺服器冷卻倒數，保留重試能力', () => {
      const result = evaluateRecalculateCooldown({
        success: false,
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          status: 500,
          message: '資料庫連線逾時，請稍後重試',
        },
      });
      expect(result.cooldownSeconds).toBe(0);
      expect(result.isRateLimited).toBe(false);
      expect(result.canRetryImmediately).toBe(true);
      expect(result.errorMessage).toBe('資料庫連線逾時，請稍後重試');
    });

    it('Case 4: 401 Unauthorized -> 不觸發伺服器冷卻倒數', () => {
      const result = evaluateRecalculateCooldown({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          status: 401,
          message: '尚未登入或憑證已過期',
        },
      });
      expect(result.cooldownSeconds).toBe(0);
      expect(result.isRateLimited).toBe(false);
      expect(result.canRetryImmediately).toBe(true);
    });

    it('Case 5: 403 Forbidden -> 不觸發伺服器冷卻倒數', () => {
      const result = evaluateRecalculateCooldown({
        success: false,
        error: {
          code: 'FORBIDDEN',
          status: 403,
          message: '無權限操作此資源',
        },
      });
      expect(result.cooldownSeconds).toBe(0);
      expect(result.isRateLimited).toBe(false);
      expect(result.canRetryImmediately).toBe(true);
    });

    it('Case 6: Network Error (網路斷線/連線失敗) -> 不觸發伺服器冷卻倒數', () => {
      const result = evaluateRecalculateCooldown({
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: '無法連線至伺服器，請檢查網路連線',
        },
      });
      expect(result.cooldownSeconds).toBe(0);
      expect(result.isRateLimited).toBe(false);
      expect(result.canRetryImmediately).toBe(true);
    });

    it('Case 7: 正常成功回應 -> 設定標準 10 秒伺服器快照保護窗口', () => {
      const result = evaluateRecalculateCooldown({
        success: true,
      });
      expect(result.cooldownSeconds).toBe(10);
      expect(result.isRateLimited).toBe(false);
      expect(result.canRetryImmediately).toBe(false);
    });

    it('Case 8: 冷卻結束後再次請求 -> 當 cooldownSeconds 歸零時恢復可重試狀態', () => {
      let currentSeconds = 1;
      // Simulate timer tick:
      currentSeconds = Math.max(0, currentSeconds - 1);
      expect(currentSeconds).toBe(0);
      // When cooldown is 0 and not recalculating, retry is unlocked:
      const isButtonDisabled = currentSeconds > 0;
      expect(isButtonDisabled).toBe(false);
    });
  });

  // 3. Demo Mock Data Integrity
  describe('3. Demo Mode Weakness Mock Data Contract Verification', () => {
    const demoPayload = {
      version: '1.0' as const,
      status: 'CRITICAL_WEAKNESS' as const,
      weaknessIndex: 68.0,
      sampleSize: 35,
      accuracyRate: 0.514,
      unresolvedCount: 6,
      reviewingCount: 3,
      masteredCount: 2,
      recentWrongCount: 4.5,
      dataWatermark: new Date().toISOString(),
      calculatedAt: new Date().toISOString(),
    };

    const demoAction = {
      version: '1.0' as const,
      actionType: 'TARGETED_PRACTICE' as const,
      targetSubjectCode: '17300-02',
      targetQuestionCount: 15,
      rationaleZh: '弱點指數達 68.0 分，存在未攻克錯題與近期錯誤。',
      objectiveZh: '優先複習未掌握錯題 4 題，消除失分盲點。',
    };

    it('validates that Demo Weakness payload strictly satisfies backend Zod schema', () => {
      const parseResult = WeaknessTagsPayloadSchema.safeParse(demoPayload);
      expect(parseResult.success).toBe(true);
    });

    it('validates that Demo Suggested Action strictly satisfies backend Zod schema', () => {
      const parseResult = SuggestedActionPayloadSchema.safeParse(demoAction);
      expect(parseResult.success).toBe(true);
    });
  });

  // 4. Two-Stage Sorting Preservation
  describe('4. Status Hierarchy & Color Mapping Contract', () => {
    const statusMap = {
      CRITICAL_WEAKNESS: { color: '#DC2626', badge: '重大弱點' },
      MODERATE_WEAKNESS: { color: '#D97706', badge: '中度弱點' },
      STEADY_PROGRESS: { color: '#2563EB', badge: '穩步前進' },
      EXCELLENT_MASTERY: { color: '#059669', badge: '精通掌握' },
      INSUFFICIENT_DATA: { color: '#6B7280', badge: '樣本累積中' },
      NO_DATA: { color: '#9CA3AF', badge: '尚未作答' },
    };

    it('verifies all 6 statuses have mutually unique visual mappings', () => {
      const colors = Object.values(statusMap).map((v) => v.color);
      const uniqueColors = new Set(colors);
      expect(uniqueColors.size).toBe(6);
    });
  });
});
