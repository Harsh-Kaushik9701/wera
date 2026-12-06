import type { IncomingMessage, ServerResponse } from 'node:http';
import { CARRIER_REGISTRY } from '../server/tracking/registry.ts';

export default function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.writeHead(405, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
    return;
  }

  const carriers = Object.values(CARRIER_REGISTRY).map((t) => ({
    id: t.id,
    name: t.name,
    configured: t.isConfigured(),
  }));

  res.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify({ ok: true, carriers }));
}
