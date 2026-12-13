import { describe, it, expect, vi } from 'vitest';
import {
  createDatabasePool,
  verifyDatabaseConnectionWithRetry,
} from '../src/config/database.js';

describe('Database Pool Error Handling & Bounded Recovery', () => {
  it('attaches an error listener on created pools so idle client drops do not crash the process', () => {
    const pool = createDatabasePool();
    const errorListeners = pool.listeners('error');
    expect(errorListeners.length).toBeGreaterThanOrEqual(1);

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(() => {
        pool.emit(
          'error',
          new Error('Connection lost at postgresql://app:supersecret@db.host:5432/postgres')
        );
      }).not.toThrow();
      expect(errSpy).toHaveBeenCalled();
      const logged = errSpy.mock.calls.flat().map((v) => String(v)).join(' ');
      expect(logged).not.toContain('supersecret');
    } finally {
      errSpy.mockRestore();
      void pool.end().catch(() => {});
    }
  });

  it('recovers within bounded exponential backoff retries when transient failures resolve', async () => {
    let calls = 0;
    const delays: number[] = [];

    const result = await verifyDatabaseConnectionWithRetry({
      maxAttempts: 3,
      baseDelayMs: 100,
      checkFn: async () => {
        calls += 1;
        if (calls < 3) {
          throw new Error('ECONNRESET transient');
        }
        return [{ '?column?': 1 }];
      },
      delayFn: async (ms) => {
        delays.push(ms);
      },
    });

    expect(result).toEqual({ connected: true, attempts: 3 });
    expect(calls).toBe(3);
    expect(delays).toEqual([100, 200]);
  });

  it('stops cleanly after bounded attempts instead of hanging in an infinite retry loop', async () => {
    let calls = 0;
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const result = await verifyDatabaseConnectionWithRetry({
        maxAttempts: 3,
        baseDelayMs: 10,
        checkFn: async () => {
          calls += 1;
          throw new Error('Connection refused at postgresql://user:dummy_pw@127.0.0.1:5432/db');
        },
        delayFn: async () => {},
      });

      expect(result.connected).toBe(false);
      expect(result.attempts).toBe(3);
      expect(calls).toBe(3);
    } finally {
      errSpy.mockRestore();
    }
  });
});
