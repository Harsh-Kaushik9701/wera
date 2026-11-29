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

export type TrackingEvent = { stage: string; time?: string; location?: string; note?: string };
export type TrackingOutcome =
  | { kind: 'not-configured' }
  | { kind: 'not-found' }
  | { kind: 'failed'; message: string }
  | { kind: 'found'; stageIndex: number; events: TrackingEvent[] };

/**
 * Tracking API contract (see README):
 *   GET {endpoint}?number=ABC123
 *   200 → { status: 'booked'|'collected'|'in_transit'|'out_for_delivery'|'delivered', events?: TrackingEvent[] }
 *   404 → not found
 */
export async function fetchTracking(number: string): Promise<TrackingOutcome> {
  const endpoint = endpoints.tracking;
  if (!endpoint) return { kind: 'not-configured' };
  try {
    const url = new URL(endpoint, window.location.href);
    url.searchParams.set('number', number);
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (res.status === 404) return { kind: 'not-found' };
    if (!res.ok) return { kind: 'failed', message: `Tracking service error (${res.status}).` };
    const data = (await res.json()) as { status?: string; events?: TrackingEvent[] };
    const stageIndex = trackingStages.findIndex((s) => s.key === data.status);
    if (stageIndex < 0) return { kind: 'failed', message: 'Unexpected response from the tracking service.' };
    return { kind: 'found', stageIndex, events: Array.isArray(data.events) ? data.events : [] };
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
