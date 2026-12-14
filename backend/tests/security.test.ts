import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword, validatePasswordStrength } from '../src/utils/password.js';
import { generateSecureToken, hashToken, safeCompare } from '../src/utils/tokens.js';

describe('Security Utilities', () => {
  describe('Password Hashing & Strength', () => {
    it('should hash a password with Argon2id, verify it, and remain compatible with legacy bcrypt', async () => {
      const bcrypt = (await import('bcryptjs')).default;
      const raw = 'LearnBeyondLimits2026';
      const hashed = await hashPassword(raw);

      expect(hashed).toBeDefined();
      expect(hashed).not.toBe(raw);
      expect(hashed.startsWith('$argon2id$') || hashed.startsWith('$2')).toBe(true);

      expect(await verifyPassword(raw, hashed)).toBe(true);
      expect(await verifyPassword('WrongPassword123', hashed)).toBe(false);

      // Legacy bcrypt backward compatibility
      const legacyHash = bcrypt.hashSync(raw, 10);
      expect(await verifyPassword(raw, legacyHash)).toBe(true);
      expect(await verifyPassword('WrongPassword123', legacyHash)).toBe(false);
    });

    it('should validate password complexity correctly (9+ chars, upper, lower, digit)', () => {
      // Too short (< 9 chars)
      expect(validatePasswordStrength('Abcdef12').valid).toBe(false);

      // Missing uppercase
      expect(validatePasswordStrength('abcdefghi123').valid).toBe(false);

      // Missing lowercase
      expect(validatePasswordStrength('ABCDEFGHI123').valid).toBe(false);

      // Missing numbers
      expect(validatePasswordStrength('Abcdefghijk').valid).toBe(false);

      // Missing letters
      expect(validatePasswordStrength('1234567890').valid).toBe(false);

      // Valid (including symbols)
      expect(validatePasswordStrength('LearnCode2026!').valid).toBe(true);
    });
  });

  describe('Secure Tokens', () => {
    it('should generate secure random tokens of requested length', () => {
      const token1 = generateSecureToken(32);
      const token2 = generateSecureToken(32);

      expect(token1).toHaveLength(64); // 32 bytes in hex = 64 characters
      expect(token2).toHaveLength(64);
      expect(token1).not.toBe(token2);
    });

    it('should create deterministic SHA-256 hashes', () => {
      const token = 'sample_secret_token_12345';
      const hash1 = hashToken(token);
      const hash2 = hashToken(token);

      expect(hash1).toHaveLength(64);
      expect(hash1).toBe(hash2);
      expect(hash1).not.toBe(token);
    });

    it('should compare strings in constant time safely', () => {
      expect(safeCompare('token-abc-123', 'token-abc-123')).toBe(true);
      expect(safeCompare('token-abc-123', 'token-abc-999')).toBe(false);
      expect(safeCompare('token-abc-123', 'different-length')).toBe(false);
    });
  });
});
