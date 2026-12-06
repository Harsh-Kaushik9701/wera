import type { NormalizedTrackingResponse, TrackingHistoryItem, TrackingStageKey } from '../../../shared/tracking.ts';
import { fetchCarrierJson, TokenCache } from '../http.ts';
import { CarrierApiError, formatLocation, type CarrierTracker } from '../types.ts';

type DpdLoginResponse = {
  data?: {
    geoSession?: string;
  };
};

type DpdGenericEvent = {
  dateTime?: string;
  timestamp?: string;
  date?: string;
  description?: string;
  statusDescription?: string;
  status?: string;
  code?: string;
  statusCode?: string;
  location?: string | { city?: string; countryCode?: string; postalCode?: string };
  depotName?: string;
  countryCode?: string;
};

type DpdGenericPayload = {
  parcelNumber?: string;
  status?: string | { code?: string; label?: string; description?: string; timestamp?: string };
  statusCode?: string;
  statusDescription?: string;
  estimatedDelivery?: string;
  estimatedDeliveryDate?: string;
  events?: DpdGenericEvent[];
  parcelEvents?: DpdGenericEvent[];
  scanEvents?: DpdGenericEvent[];
  data?: {
    parcelNumber?: string;
    status?: string;
    statusCode?: string;
    statusDescription?: string;
    estimatedDelivery?: string;
    events?: DpdGenericEvent[];
  };
};

const sessionCache = new TokenCache();

function getConfig() {
  const mode = (process.env.DPD_API_MODE?.trim() || 'dpd-connect') as 'dpd-connect' | 'dpd-uk';
  const baseUrl = (process.env.DPD_BASE_URL?.trim() || '').replace(/\/+$/, '');
  const accessToken = process.env.DPD_ACCESS_TOKEN?.trim() ?? '';
  const authUrl = process.env.DPD_AUTH_URL?.trim() ?? '';
  const clientId = process.env.DPD_CLIENT_ID?.trim() ?? '';
  const clientSecret = process.env.DPD_CLIENT_SECRET?.trim() ?? '';
  const username = process.env.DPD_USERNAME?.trim() ?? '';
  const password = process.env.DPD_PASSWORD?.trim() ?? '';
  const accountNumber = process.env.DPD_ACCOUNT_NUMBER?.trim() ?? '';
  const trackPath = process.env.DPD_TRACK_PATH?.trim() || '/api/connect/v1/parcel/status/{trackingNumber}';
  return { mode, baseUrl, accessToken, authUrl, clientId, clientSecret, username, password, accountNumber, trackPath };
}

function mapDpdStage(code?: string, desc?: string): TrackingStageKey {
  const c = (code || '').toUpperCase();
  const d = (desc || '').toLowerCase();
  if (c === 'DELIVERED' || c === 'DL' || d.includes('delivered')) return 'delivered';
  if (c === 'OUT_FOR_DELIVERY' || d.includes('out for delivery') || d.includes('with your dpd driver')) {
    return 'out_for_delivery';
  }
  if (c === 'COLLECTED' || d.includes('collected')) return 'collected';
  if (c === 'PRE_TRANSIT' || d.includes('order information') || d.includes('label')) return 'booked';
  return 'in_transit';
}

async function getDpdUkSession(signal: AbortSignal): Promise<string> {
  const { baseUrl, username, password, accountNumber } = getConfig();
  return sessionCache.getToken(async () => {
    const basic = Buffer.from(`${username}:${password}`).toString('base64');
    const res = await fetchCarrierJson<DpdLoginResponse>(
      'dpd',
      `${baseUrl}/user/?action=login`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basic}`,
          GEOClient: `account/${accountNumber}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
      },
      signal,
    );
    const session = res.data?.geoSession;
    if (!session) {
      throw new CarrierApiError('dpd', 'AUTH_ERROR', 'DPD login did not return a geoSession token.', 401);
    }
    return { token: session, expiresInSec: 3600 };
  });
}

async function getDpdConnectToken(signal: AbortSignal): Promise<string> {
  const { accessToken, authUrl, clientId, clientSecret } = getConfig();
  if (accessToken) return accessToken;
  return sessionCache.getToken(async () => {
    const res = await fetchCarrierJson<{ access_token?: string; token?: string; expires_in?: number }>(
      'dpd',
      authUrl,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ clientId, clientSecret }),
      },
      signal,
    );
    const token = res.access_token || res.token;
    if (!token) {
      throw new CarrierApiError('dpd', 'AUTH_ERROR', 'DPD auth endpoint did not return an access token.', 401);
    }
    return { token, expiresInSec: res.expires_in ?? 3600 };
  });
}

export const dpdTracker: CarrierTracker = {
  id: 'dpd',
  name: 'DPD',

  isConfigured() {
    const cfg = getConfig();
    if (!cfg.baseUrl) return false;
    if (cfg.mode === 'dpd-uk') {
      return Boolean(cfg.username && cfg.password && cfg.accountNumber && process.env.DPD_TRACK_PATH?.trim());
    }
    return Boolean(cfg.accessToken || (cfg.authUrl && cfg.clientId && cfg.clientSecret));
  },

  async track(trackingNumber: string, signal: AbortSignal): Promise<NormalizedTrackingResponse> {
    if (!this.isConfigured()) {
      throw new CarrierApiError('dpd', 'CARRIER_NOT_CONFIGURED', 'DPD credentials are not configured.');
    }

    const cfg = getConfig();
    const resolvedPath = cfg.trackPath.replace('{trackingNumber}', encodeURIComponent(trackingNumber));
    const url = `${cfg.baseUrl}${resolvedPath.startsWith('/') ? resolvedPath : `/${resolvedPath}`}`;

    let payload: DpdGenericPayload;
    if (cfg.mode === 'dpd-uk') {
      let session = await getDpdUkSession(signal);
      const runUk = (geoSession: string) =>
        fetchCarrierJson<DpdGenericPayload>(
          'dpd',
          url,
          {
            method: 'GET',
            headers: {
              GEOClient: `account/${cfg.accountNumber}`,
              GEOSession: geoSession,
              Accept: 'application/json',
            },
          },
          signal,
        );
      try {
        payload = await runUk(session);
      } catch (err) {
        if (err instanceof CarrierApiError && err.code === 'AUTH_ERROR') {
          sessionCache.invalidate();
          session = await getDpdUkSession(signal);
          payload = await runUk(session);
        } else {
          throw err;
        }
      }
    } else {
      let token = await getDpdConnectToken(signal);
      const runConnect = (bearer: string) =>
        fetchCarrierJson<DpdGenericPayload>(
          'dpd',
          url,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${bearer}`,
              Accept: 'application/json',
            },
          },
          signal,
        );
      try {
        payload = await runConnect(token);
      } catch (err) {
        if (err instanceof CarrierApiError && err.code === 'AUTH_ERROR' && !cfg.accessToken) {
          sessionCache.invalidate();
          token = await getDpdConnectToken(signal);
          payload = await runConnect(token);
        } else {
          throw err;
        }
      }
    }

    const root = payload.data ?? payload;
    const rawEvents = payload.events ?? payload.parcelEvents ?? payload.scanEvents ?? payload.data?.events ?? [];
    const statusObj = typeof root.status === 'object' && root.status !== null ? root.status : null;
    const rawLabel =
      statusObj?.label ||
      statusObj?.description ||
      (typeof root.status === 'string' ? root.status : undefined) ||
      root.statusDescription ||
      rawEvents[0]?.statusDescription ||
      rawEvents[0]?.description;

    if (!rawLabel && rawEvents.length === 0) {
      throw new CarrierApiError('dpd', 'NOT_FOUND', 'DPD shipment not found.', 404);
    }

    const statusCode = statusObj?.code || root.statusCode || rawEvents[0]?.statusCode || rawEvents[0]?.code || 'IT';
    const label = rawLabel || 'In transit';
    const stage = mapDpdStage(statusCode, label);

    const history: TrackingHistoryItem[] = rawEvents.map((ev) => {
      const locStr =
        typeof ev.location === 'string' ? ev.location : ev.location ? formatLocation(ev.location) : ev.depotName || undefined;
      const desc = ev.description || ev.statusDescription || ev.status || 'Status update';
      return {
        stage: mapDpdStage(ev.statusCode || ev.code, desc),
        timestamp: ev.dateTime || ev.timestamp || ev.date,
        location: locStr,
        description: desc,
        code: ev.statusCode || ev.code,
      };
    });

    const latestLoc = history[0]?.location;
    const est = root.estimatedDelivery || payload.estimatedDeliveryDate;

    return {
      trackingNumber,
      carrier: { id: 'dpd', name: 'DPD' },
      status: {
        stage,
        code: statusCode,
        label,
        description: statusObj?.description || root.statusDescription,
        updatedAt: statusObj?.timestamp || history[0]?.timestamp,
      },
      location: latestLoc ? { formatted: latestLoc } : null,
      estimatedDelivery: est ? { date: est, formatted: est } : null,
      history,
    };
  },
};
