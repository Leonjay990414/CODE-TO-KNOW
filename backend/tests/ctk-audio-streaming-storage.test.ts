import { describe, expect, it } from 'vitest';
import { classifySupabaseStorageKey } from '../src/utils/supabase-storage-auth.js';

describe('ZHIQ Storage Key Classification & Auth Hardening', () => {
  it('classifies sb_secret_ and opaque keys accurately without exposing raw values', () => {
    expect(classifySupabaseStorageKey('sb_secret_example_placeholder_key')).toBe('sb_secret');
    expect(classifySupabaseStorageKey('not-a-valid-key')).toBe('opaque');
    expect(classifySupabaseStorageKey('')).toBe('empty');
  });
});
