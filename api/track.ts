import type { IncomingMessage, ServerResponse } from 'node:http';
import { trackShipment } from '../server/tracking/trackOrchestrator.ts';

type VercelRequest = IncomingMessage & {
  body?: unknown;
};

const MAX_BODY_BYTES = 8 * 1024;

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(payload));
}

async function readBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      const parsed = req.body ? JSON.parse(req.body) : {};
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('INVALID_JSON');
      return parsed as Record<string, unknown>;
    }
    if (typeof req.body === 'object' && !Array.isArray(req.body)) {
      return req.body as Record<string, unknown>;
    }
    throw new Error('INVALID_JSON');
  }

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

export default async function handler(req: VercelRequest, res: ServerResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, {
      ok: false,
      error: { code: 'BAD_REQUEST', message: 'Method not allowed. Use POST /api/track.' },
    });
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readBody(req);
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
    console.error('[vercel/api/track] Unhandled error:', err);
    sendJson(res, 500, {
      ok: false,
      error: { code: 'INTERNAL_ERROR', message: 'Unable to complete tracking request right now.' },
    });
  }
}
