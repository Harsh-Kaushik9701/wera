import type { CarrierId, NormalizedTrackingResponse, TrackingErrorCode, TrackingLocation } from '../../shared/tracking.ts';

export class CarrierApiError extends Error {
  readonly code: TrackingErrorCode;
  readonly carrier: CarrierId;
  readonly statusCode?: number;

  constructor(carrier: CarrierId, code: TrackingErrorCode, message: string, statusCode?: number) {
    super(message);
    this.name = 'CarrierApiError';
    this.carrier = carrier;
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface CarrierTracker {
  readonly id: CarrierId;
  readonly name: string;
  isConfigured(): boolean;
  track(trackingNumber: string, signal: AbortSignal): Promise<NormalizedTrackingResponse>;
}

export function formatLocation(loc: TrackingLocation | null | undefined): string | undefined {
  if (!loc) return undefined;
  const parts = [loc.city, loc.state, loc.countryCode].filter((v): v is string => Boolean(v && v.trim()));
  return parts.length > 0 ? parts.join(', ') : loc.postalCode || undefined;
}
