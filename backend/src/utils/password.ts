import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';

const ARGON2_MEMORY_KIB = 19456; // OWASP Argon2id interactive baseline (19 MiB)
const ARGON2_PASSES = 2;
const ARGON2_PARALLELISM = 1;
const ARGON2_TAG_LEN = 32;

function hasNativeArgon2(): boolean {
  return typeof (crypto as unknown as { argon2?: unknown }).argon2 === 'function';
}

function hashArgon2idAsync(plainText: string, salt: Buffer, memory: number, passes: number, parallelism: number, tagLength: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const argon2Fn = (crypto as unknown as {
      argon2: (
        algorithm: 'argon2id',
        params: {
          message: Buffer;
          nonce: Buffer;
          parallelism: number;
          tagLength: number;
          memory: number;
          passes: number;
        },
        cb: (err: Error | null, derivedKey: Buffer) => void
      ) => void;
    }).argon2;

    argon2Fn(
      'argon2id',
      {
        message: Buffer.from(plainText, 'utf8'),
        nonce: salt,
        parallelism,
        tagLength,
        memory,
        passes,
      },
      (err, derivedKey) => {
        if (err) reject(err);
        else resolve(derivedKey);
      }
    );
  });
}

function toB64NoPad(buf: Buffer): string {
  return buf.toString('base64').replace(/=+$/g, '');
}

export async function hashPassword(plainText: string): Promise<string> {
  if (hasNativeArgon2()) {
    const salt = crypto.randomBytes(16);
    const derived = await hashArgon2idAsync(
      plainText,
      salt,
      ARGON2_MEMORY_KIB,
      ARGON2_PASSES,
      ARGON2_PARALLELISM,
      ARGON2_TAG_LEN
    );
    return `$argon2id$v=19$m=${ARGON2_MEMORY_KIB},t=${ARGON2_PASSES},p=${ARGON2_PARALLELISM}$${toB64NoPad(salt)}$${toB64NoPad(derived)}`;
  }
  const rounds = env.NODE_ENV === 'test' ? 10 : env.BCRYPT_ROUNDS;
  return bcrypt.hash(plainText, rounds);
}

export async function verifyPassword(plainText: string, hashed: string): Promise<boolean> {
  if (!hashed || typeof hashed !== 'string') return false;
  if (hashed.startsWith('$argon2id$')) {
    if (!hasNativeArgon2()) return false;
    const parts = hashed.split('$');
    // Format: ['', 'argon2id', 'v=19', 'm=...,t=...,p=...', '<salt>', '<hash>']
    if (parts.length !== 6) return false;
    const paramPairs = Object.fromEntries(
      parts[3].split(',').map((kv) => {
        const [k, v] = kv.split('=');
        return [k, Number(v)];
      })
    );
    const memory = paramPairs.m;
    const passes = paramPairs.t;
    const parallelism = paramPairs.p;
    if (!Number.isFinite(memory) || !Number.isFinite(passes) || !Number.isFinite(parallelism)) {
      return false;
    }
    const salt = Buffer.from(parts[4], 'base64');
    const expected = Buffer.from(parts[5], 'base64');
    if (salt.length < 8 || expected.length < 16) return false;
    const actual = await hashArgon2idAsync(
      plainText,
      salt,
      memory,
      passes,
      parallelism,
      expected.length
    );
    return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
  }
  return bcrypt.compare(plainText, hashed);
}

export function needsPasswordRehash(hashed: string): boolean {
  if (!hashed || typeof hashed !== 'string') return false;
  return hasNativeArgon2() && !hashed.startsWith('$argon2id$');
}

export function validatePasswordStrength(password: string): { valid: boolean; message?: string } {
  if (password.length < 9) {
    return { valid: false, message: '密碼長度至少需 9 個字元' };
  }
  if (password.length > 100) {
    return { valid: false, message: '密碼長度不得超過 100 個字元' };
  }
  if (!/[A-Za-z]/.test(password)) {
    return { valid: false, message: '密碼必須包含至少一個英文字母' };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, message: '密碼必須包含至少一個英文大寫字母' };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, message: '密碼必須包含至少一個英文小寫字母' };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, message: '密碼必須包含至少一個數字' };
  }
  return { valid: true };
}
