import type { CarrierId, TrackingErrorCode } from '../../shared/tracking.ts';
import { CarrierApiError } from './types.ts';

const DEFAULT_TIMEOUT_MS = Number(process.env.TRACK_TIMEOUT_MS || 8000);

export async function fetchCarrierJson<T>(
  carrier: CarrierId,
  url: string,
  init: RequestInit,
  parentSignal?: AbortSignal,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<T> {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  const signal = parentSignal ? AbortSignal.any([parentSignal, timeoutSignal]) : timeoutSignal;

  let res: Response;
  try {
    res = await fetch(url, { ...init, signal });
  } catch (err) {
    if (timeoutSignal.aborted || (err instanceof Error && err.name === 'TimeoutError')) {
      throw new CarrierApiError(carrier, 'TIMEOUT', `${carrier.toUpperCase()} tracking request timed out.`, 504);
    }
    if (parentSignal?.aborted) {
      throw new CarrierApiError(carrier, 'TIMEOUT', `${carrier.toUpperCase()} request was cancelled.`, 504);
    }
    throw new CarrierApiError(carrier, 'API_DOWNTIME', `Unable to reach ${carrier.toUpperCase()} API.`, 502);
  }

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    const code = mapHttpStatusToErrorCode(res.status);
    const detail = extractErrorMessage(parsed) || `${carrier.toUpperCase()} API returned HTTP ${res.status}.`;
    throw new CarrierApiError(carrier, code, detail, res.status);
  }

  if (parsed === null) {
    throw new CarrierApiError(carrier, 'API_DOWNTIME', `Invalid JSON response from ${carrier.toUpperCase()} API.`, 502);
  }

  return parsed as T;
}

function mapHttpStatusToErrorCode(status: number): TrackingErrorCode {
  if (status === 401 || status === 403) return 'AUTH_ERROR';
  if (status === 404) return 'NOT_FOUND';
  if (status === 429) return 'RATE_LIMITED';
  if (status === 408 || status === 504) return 'TIMEOUT';
  if (status >= 500) return 'API_DOWNTIME';
  return 'BAD_REQUEST';
}

function extractErrorMessage(payload: unknown): string | undefined {
  if (!payload || typeof payload !== 'object') return undefined;
  const obj = payload as Record<string, unknown>;
  if (typeof obj.message === 'string') return obj.message;
  if (typeof obj.detail === 'string') return obj.detail;
  if (typeof obj.title === 'string') return obj.title;
  if (Array.isArray(obj.errors) && obj.errors.length > 0) {
    const first = obj.errors[0] as Record<string, unknown>;
    if (typeof first?.message === 'string') return first.message;
  }
  return undefined;
}

/**
 * In-memory token cache with expiry buffer and single-flight deduplication
 * so concurrent requests reuse the same OAuth/session refresh call.
 */
export class TokenCache {
  private token: string | null = null;
  private expiresAt = 0;
  private inFlight: Promise<string> | null = null;

  async getToken(fetcher: () => Promise<{ token: string; expiresInSec: number }>): Promise<string> {
    const now = Date.now();
    if (this.token && now < this.expiresAt - 60_000) {
      return this.token;
    }
    if (!this.inFlight) {
      this.inFlight = fetcher()
        .then(({ token, expiresInSec }) => {
          this.token = token;
          this.expiresAt = Date.now() + Math.max(60, expiresInSec) * 1000;
          return token;
        })
        .finally(() => {
          this.inFlight = null;
        });
    }
    return this.inFlight;
  }

  invalidate() {
    this.token = null;
    this.expiresAt = 0;
  }
}
