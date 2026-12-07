import { Request, Response, NextFunction } from 'express';

interface RequestSample {
  timestampMs: number;
  durationMs: number;
  statusCode: number;
  method: string;
  routePath: string;
}

const MAX_SAMPLES = 2000;
const WINDOW_MS = 15 * 60 * 1000; // 15-minute rolling window

const samples: RequestSample[] = [];
let totalRequestsLifetime = 0;
let total4xxLifetime = 0;
let total5xxLifetime = 0;
let total429Lifetime = 0;

function normalizeRoutePath(req: Request): string {
  const baseUrl = req.baseUrl || '';
  const routePath = typeof req.route?.path === 'string' ? req.route.path : '';
  if (baseUrl || routePath) {
    return `${baseUrl}${routePath}`.replace(/\/+/g, '/') || '/';
  }
  // Redact UUIDs / numeric IDs if route is unmatched (e.g. 404)
  return (req.path || '/')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ':uuid')
    .replace(/\/\d+(\/|$)/g, '/:id$1');
}

export function apmMetricsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const startNs = process.hrtime.bigint();

  res.on('finish', () => {
    const elapsedMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
    const statusCode = res.statusCode || 200;

    totalRequestsLifetime += 1;
    if (statusCode === 429) total429Lifetime += 1;
    if (statusCode >= 400 && statusCode < 500) total4xxLifetime += 1;
    if (statusCode >= 500) total5xxLifetime += 1;

    samples.push({
      timestampMs: Date.now(),
      durationMs: Math.round(elapsedMs * 100) / 100,
      statusCode,
      method: req.method,
      routePath: normalizeRoutePath(req),
    });

    if (samples.length > MAX_SAMPLES) {
      samples.splice(0, samples.length - MAX_SAMPLES);
    }
  });

  next();
}

export function getApmSnapshot() {
  const cutoff = Date.now() - WINDOW_MS;
  const recent = samples.filter((s) => s.timestampMs >= cutoff);
  const durations = recent.map((s) => s.durationMs).sort((a, b) => a - b);

  const percentile = (p: number): number | null => {
    if (durations.length === 0) return null;
    const idx = Math.min(durations.length - 1, Math.floor((p / 100) * durations.length));
    return Math.round(durations[idx] * 10) / 10;
  };

  const avgLatencyMs =
    durations.length > 0
      ? Math.round((durations.reduce((sum, d) => sum + d, 0) / durations.length) * 10) / 10
      : null;

  const recent4xx = recent.filter((s) => s.statusCode >= 400 && s.statusCode < 500).length;
  const recent5xx = recent.filter((s) => s.statusCode >= 500).length;
  const recent429 = recent.filter((s) => s.statusCode === 429).length;
  const recentTotal = recent.length;
  const errorRatePct =
    recentTotal > 0 ? Math.round(((recent4xx + recent5xx) / recentTotal) * 1000) / 10 : 0;

  const routeMap = new Map<
    string,
    {
      route: string;
      method: string;
      count: number;
      errors: number;
      totalLatencyMs: number;
      maxLatencyMs: number;
    }
  >();

  for (const s of recent) {
    const key = `${s.method} ${s.routePath}`;
    const entry = routeMap.get(key) || {
      route: s.routePath,
      method: s.method,
      count: 0,
      errors: 0,
      totalLatencyMs: 0,
      maxLatencyMs: 0,
    };
    entry.count += 1;
    if (s.statusCode >= 400) entry.errors += 1;
    entry.totalLatencyMs += s.durationMs;
    if (s.durationMs > entry.maxLatencyMs) entry.maxLatencyMs = s.durationMs;
    routeMap.set(key, entry);
  }

  const hotspots = Array.from(routeMap.values())
    .sort((a, b) => b.errors - a.errors || b.maxLatencyMs - a.maxLatencyMs || b.count - a.count)
    .slice(0, 8)
    .map((h) => ({
      method: h.method,
      route: h.route,
      count: h.count,
      errors: h.errors,
      avgLatencyMs: Math.round((h.totalLatencyMs / h.count) * 10) / 10,
      maxLatencyMs: Math.round(h.maxLatencyMs * 10) / 10,
    }));

  return {
    windowMinutes: 15,
    recentRequests: recentTotal,
    requestsPerMinute: Math.round((recentTotal / 15) * 10) / 10,
    avgLatencyMs,
    p50LatencyMs: percentile(50),
    p95LatencyMs: percentile(95),
    recent4xx,
    recent5xx,
    recent429,
    errorRatePct,
    lifetime: {
      totalRequests: totalRequestsLifetime,
      total4xx: total4xxLifetime,
      total5xx: total5xxLifetime,
      total429: total429Lifetime,
    },
    hotspots,
  };
}
