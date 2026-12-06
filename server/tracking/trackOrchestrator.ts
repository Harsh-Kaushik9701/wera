import type { CarrierId, TrackApiResponse, TrackingErrorCode } from '../../shared/tracking.ts';
import { detectCarrierCandidates, sanitizeTrackingNumber } from './config/carrierDetection.ts';
import { getRegisteredTracker } from './registry.ts';
import { CarrierApiError } from './types.ts';

export type OrchestratorResult = {
  httpStatus: number;
  body: TrackApiResponse;
};

const ERROR_HTTP_STATUS: Record<TrackingErrorCode, number> = {
  INVALID_TRACKING_NUMBER: 400,
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  RATE_LIMITED: 429,
  AUTH_ERROR: 502,
  API_DOWNTIME: 502,
  CARRIER_NOT_CONFIGURED: 503,
  TIMEOUT: 504,
  INTERNAL_ERROR: 500,
};

const ERROR_USER_MESSAGES: Record<TrackingErrorCode, string> = {
  INVALID_TRACKING_NUMBER: 'Please enter a valid tracking number (6–34 letters or numbers).',
  BAD_REQUEST: 'The tracking request could not be processed. Please verify the number and try again.',
  NOT_FOUND: 'We could not find a shipment with this tracking number across matching carriers.',
  RATE_LIMITED: 'Carrier tracking services are temporarily busy. Please try again in a moment.',
  AUTH_ERROR: 'Carrier tracking authentication failed on the server. Please verify API credentials.',
  API_DOWNTIME: 'The carrier tracking service is temporarily unavailable. Please try again shortly.',
  CARRIER_NOT_CONFIGURED: 'Live carrier tracking is not configured on the server yet.',
  TIMEOUT: 'The carrier tracking service took too long to respond. Please try again.',
  INTERNAL_ERROR: 'An unexpected error occurred while checking tracking status.',
};

function pickPrimaryError(errors: Array<{ carrier: CarrierId; code: TrackingErrorCode }>): TrackingErrorCode {
  const precedence: TrackingErrorCode[] = ['RATE_LIMITED', 'TIMEOUT', 'AUTH_ERROR', 'API_DOWNTIME', 'BAD_REQUEST'];
  for (const code of precedence) {
    if (errors.some((e) => e.code === code)) return code;
  }
  return 'NOT_FOUND';
}

export async function trackShipment(rawTrackingNumber: string, signal?: AbortSignal): Promise<OrchestratorResult> {
  const trackingNumber = sanitizeTrackingNumber(rawTrackingNumber);
  if (!trackingNumber) {
    return {
      httpStatus: 400,
      body: {
        ok: false,
        error: {
          code: 'INVALID_TRACKING_NUMBER',
          message: ERROR_USER_MESSAGES.INVALID_TRACKING_NUMBER,
        },
      },
    };
  }

  const candidates = detectCarrierCandidates(trackingNumber);
  if (candidates.length === 0) {
    return {
      httpStatus: 400,
      body: {
        ok: false,
        error: {
          code: 'INVALID_TRACKING_NUMBER',
          message: 'This tracking number does not match any supported carrier format.',
        },
      },
    };
  }

  const trackers = candidates.map((c) => getRegisteredTracker(c.carrierId)).filter((t): t is NonNullable<typeof t> => Boolean(t));

  const configuredTrackers = trackers.filter((t) => t.isConfigured());
  if (configuredTrackers.length === 0) {
    return {
      httpStatus: 503,
      body: {
        ok: false,
        error: {
          code: 'CARRIER_NOT_CONFIGURED',
          message: ERROR_USER_MESSAGES.CARRIER_NOT_CONFIGURED,
        },
      },
    };
  }

  const carrierErrors: Array<{ carrier: CarrierId; code: TrackingErrorCode }> = [];
  const effectiveSignal = signal ?? new AbortController().signal;

  for (const tracker of configuredTrackers) {
    try {
      const data = await tracker.track(trackingNumber, effectiveSignal);
      return {
        httpStatus: 200,
        body: { ok: true, data },
      };
    } catch (err) {
      if (err instanceof CarrierApiError) {
        carrierErrors.push({ carrier: err.carrier, code: err.code });
        if (err.code !== 'NOT_FOUND') {
          console.warn(`[track] ${err.carrier} error (${err.code}): ${err.message}`);
        }
        continue;
      }
      console.error(`[track] Unexpected ${tracker.id} error:`, err);
      carrierErrors.push({ carrier: tracker.id, code: 'API_DOWNTIME' });
    }
  }

  const nonNotFoundErrors = carrierErrors.filter((e) => e.code !== 'NOT_FOUND');
  if (nonNotFoundErrors.length > 0) {
    const code = pickPrimaryError(nonNotFoundErrors);
    return {
      httpStatus: ERROR_HTTP_STATUS[code],
      body: {
        ok: false,
        error: {
          code,
          message: ERROR_USER_MESSAGES[code],
          carrierErrors,
        },
      },
    };
  }

  return {
    httpStatus: 404,
    body: {
      ok: false,
      error: {
        code: 'NOT_FOUND',
        message: ERROR_USER_MESSAGES.NOT_FOUND,
        carrierErrors,
      },
    },
  };
}
