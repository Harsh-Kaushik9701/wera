import fs from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import { CARRIER_REGISTRY } from './tracking/registry.ts';
import { trackShipment } from './tracking/trackOrchestrator.ts';

/**
 * Fallback .env loader when started without `node --env-file-if-exists=.env`.
 * Never overrides variables already present in `process.env`.
 */
function loadEnvFile() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

const PORT = Number(process.env.TRACK_API_PORT || 8787);
const MAX_BODY_BYTES = 8 * 1024;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = Number(process.env.TRACK_RATE_LIMIT || 30);

const rateHits = new Map<string, number[]>();

function isRateLimited(ip: string): { limited: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowStart = now - RATE_WINDOW_MS;
  const recent = (rateHits.get(ip) ?? []).filter((t) => t > windowStart);
  if (recent.length >= RATE_MAX_REQUESTS) {
    rateHits.set(ip, recent);
    const oldest = recent[0] ?? now;
    return { limited: true, retryAfterSec: Math.max(1, Math.ceil((oldest + RATE_WINDOW_MS - now) / 1000)) };
  }
  recent.push(now);
  rateHits.set(ip, recent);
  if (rateHits.size > 2000) {
    for (const [k, times] of rateHits) {
      if (times.every((t) => t <= windowStart)) rateHits.delete(k);
    }
  }
  return { limited: false, retryAfterSec: 0 };
}

function getClientIp(req: IncomingMessage): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  res.end(body);
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];

    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        const parsed = text ? JSON.parse(text) : {};
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(new Error('INVALID_JSON'));
          return;
        }
        resolve(parsed as Record<string, unknown>);
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });

    req.on('error', () => reject(new Error('READ_ERROR')));
  });
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  const corsOrigin = process.env.TRACK_CORS_ORIGIN?.trim();
  if (corsOrigin) {
    res.setHeader('Access-Control-Allow-Origin', corsOrigin);
    res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
  }

  if (urlPath === '/api/health' && req.method === 'GET') {
    const carriers = Object.values(CARRIER_REGISTRY).map((t) => ({
      id: t.id,
      name: t.name,
      configured: t.isConfigured(),
    }));
    sendJson(res, 200, { ok: true, carriers });
    return;
  }

  if (urlPath === '/api/track') {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      sendJson(res, 405, {
        ok: false,
        error: { code: 'BAD_REQUEST', message: 'Method not allowed. Use POST /api/track.' },
      });
      return;
    }

    const rate = isRateLimited(getClientIp(req));
    if (rate.limited) {
      res.setHeader('Retry-After', String(rate.retryAfterSec));
      sendJson(res, 429, {
        ok: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many tracking requests. Please wait a moment and try again.',
        },
      });
      return;
    }

    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      const msg =
        err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE' ? 'Request payload too large.' : 'Invalid JSON request body.';
      sendJson(res, 400, { ok: false, error: { code: 'BAD_REQUEST', message: msg } });
      return;
    }

    const trackingNumber = typeof body.trackingNumber === 'string' ? body.trackingNumber : '';
    const ac = new AbortController();
    req.on('close', () => {
      if (!res.writableEnded) ac.abort();
    });

    try {
      const result = await trackShipment(trackingNumber, ac.signal);
      sendJson(res, result.httpStatus, result.body);
    } catch (err) {
      console.error('[api/track] Unhandled error:', err);
      sendJson(res, 500, {
        ok: false,
        error: { code: 'INTERNAL_ERROR', message: 'Unable to complete tracking request right now.' },
      });
    }
    return;
  }

  sendJson(res, 404, { ok: false, error: { code: 'NOT_FOUND', message: 'Route not found.' } });
});

server.listen(PORT, () => {
  const configured = Object.values(CARRIER_REGISTRY)
    .filter((t) => t.isConfigured())
    .map((t) => t.name);
  console.log(`[wera-tracking-api] Listening on http://localhost:${PORT}`);
  console.log(
    `[wera-tracking-api] Configured carriers: ${configured.length > 0 ? configured.join(', ') : 'none (set keys in .env)'}`,
  );
});
