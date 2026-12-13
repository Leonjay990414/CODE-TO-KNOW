import { describe, it, expect } from 'vitest';
import { resolveAllowedCorsOrigins } from '../src/app.js';

describe('CORS Origin Resolution', () => {
  it('permits standard local loopback dev/preview origins in development without loosening production', () => {
    const devOrigins = resolveAllowedCorsOrigins('http://localhost:3000', 'development');
    expect(devOrigins).toContain('http://localhost:3000');
    expect(devOrigins).toContain('http://127.0.0.1:3000');
    expect(devOrigins).toContain('http://localhost:4173');
    expect(devOrigins).toContain('http://localhost:5173');
    expect(devOrigins).not.toContain('https://evil.example.com');
  });

  it('strictly restricts production CORS to explicit CORS_ORIGIN values only', () => {
    const prodOrigins = resolveAllowedCorsOrigins(
      'https://code-to-know-web.onrender.com/, https://code-to-know-staging-web.onrender.com',
      'production'
    );
    expect(prodOrigins).toEqual([
      'https://code-to-know-web.onrender.com',
      'https://code-to-know-staging-web.onrender.com',
    ]);
    expect(prodOrigins).not.toContain('http://localhost:3000');
    expect(prodOrigins).not.toContain('http://127.0.0.1:3000');
  });
});
