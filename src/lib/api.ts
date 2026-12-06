import type { NormalizedTrackingResponse, TrackApiResponse, TrackingErrorCode } from '../../shared/tracking.ts';
import { endpoints, trackingStages } from '../config/site';

export type SubmitOutcome = { kind: 'sent' } | { kind: 'not-configured' } | { kind: 'failed'; message: string };

/** POST JSON to a backend. Only reports success when the server answered 2xx. */
export async function submitJson(endpoint: string, payload: unknown): Promise<SubmitOutcome> {
  if (!endpoint) return { kind: 'not-configured' };
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return { kind: 'failed', message: `The server responded with an error (${res.status}). Please try again.` };
    return { kind: 'sent' };
  } catch {
    return { kind: 'failed', message: 'We couldn’t reach the server. Check your connection and try again.' };
  }
}

export type TrackingOutcome =
  | { kind: 'not-configured' }
  | { kind: 'invalid'; message: string }
  | { kind: 'not-found' }
  | { kind: 'failed'; code?: TrackingErrorCode; message: string }
  | { kind: 'found'; stageIndex: number; tracking: NormalizedTrackingResponse };

/**
 * Multi-carrier tracking API contract:
 *   POST {endpoint}  { trackingNumber: "1Z999AA10123456784" }
 *   200 → { ok: true, data: NormalizedTrackingResponse }
 *   4xx/5xx → { ok: false, error: { code, message } }
 */
export async function fetchTracking(trackingNumber: string): Promise<TrackingOutcome> {
  const endpoint = endpoints.tracking;
  if (!endpoint) return { kind: 'not-configured' };

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ trackingNumber }),
    });

    const isJson = res.headers.get('content-type')?.includes('application/json');
    if (!isJson) {
      // Static hosts / unproxied dev server return HTML/empty responses when backend isn't running
      if (res.status === 404 || res.status === 405 || res.status >= 500) {
        return { kind: 'not-configured' };
      }
      return { kind: 'failed', message: `Unexpected response from the tracking service (${res.status}).` };
    }

    const payload = (await res.json()) as TrackApiResponse;
    if (payload.ok) {
      const stageIndex = trackingStages.findIndex((s) => s.key === payload.data.status.stage);
      return {
        kind: 'found',
        stageIndex: stageIndex >= 0 ? stageIndex : 2,
        tracking: payload.data,
      };
    }

    const { code, message } = payload.error;
    if (code === 'CARRIER_NOT_CONFIGURED') return { kind: 'not-configured' };
    if (code === 'NOT_FOUND') return { kind: 'not-found' };
    if (code === 'INVALID_TRACKING_NUMBER') return { kind: 'invalid', message };
    return { kind: 'failed', code, message };
  } catch {
    return { kind: 'failed', message: 'We couldn’t reach the tracking service. Please try again.' };
  }
}

/** Unsplash-aware responsive image helper. Local images are returned untouched. */
export function imgUrl(src: string, width: number) {
  if (!src.includes('images.unsplash.com')) return src;
  return `${src}?auto=format&fit=crop&q=70&w=${width}`;
}
export function imgSrcSet(src: string, widths = [640, 1024, 1600, 2200]) {
  if (!src.includes('images.unsplash.com')) return undefined;
  return widths.map((w) => `${imgUrl(src, w)} ${w}w`).join(', ');
}

/** Lets a service card pre-select a shipment type in the quote form. */
export const PREFILL_EVENT = 'wera:prefill-quote';
export function prefillQuote(shipmentType: string) {
  window.dispatchEvent(new CustomEvent(PREFILL_EVENT, { detail: { shipmentType } }));
}
