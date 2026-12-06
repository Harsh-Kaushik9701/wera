import crypto from 'node:crypto';
import type { NormalizedTrackingResponse, TrackingHistoryItem, TrackingStageKey } from '../../../shared/tracking.ts';
import { fetchCarrierJson, TokenCache } from '../http.ts';
import { CarrierApiError, formatLocation, type CarrierTracker } from '../types.ts';

type UpsOAuthResponse = {
  access_token?: string;
  expires_in?: string | number;
};

type UpsAddress = {
  city?: string;
  stateProvince?: string;
  postalCode?: string;
  countryCode?: string;
};

type UpsTrackResponse = {
  trackResponse?: {
    shipment?: Array<{
      inquiryNumber?: string;
      warnings?: Array<{ code?: string; message?: string }>;
      package?: Array<{
        trackingNumber?: string;
        currentStatus?: {
          code?: string;
          type?: string;
          statusCode?: string;
          description?: string;
          simplifiedTextDescription?: string;
        };
        deliveryDate?: Array<{ date?: string; type?: string }>;
        deliveryTime?: { startTime?: string; endTime?: string; type?: string };
        activity?: Array<{
          date?: string;
          time?: string;
          gmtDate?: string;
          gmtTime?: string;
          gmtOffset?: string;
          status?: { code?: string; type?: string; statusCode?: string; description?: string };
          location?: { address?: UpsAddress };
        }>;
      }>;
    }>;
  };
};

const tokenCache = new TokenCache();

function getConfig() {
  const clientId = process.env.UPS_CLIENT_ID?.trim() ?? '';
  const clientSecret = process.env.UPS_CLIENT_SECRET?.trim() ?? '';
  const baseUrl = (process.env.UPS_BASE_URL?.trim() || 'https://onlinetools.ups.com').replace(/\/+$/, '');
  const transactionSrc = process.env.UPS_TRANSACTION_SRC?.trim() || 'wera-web';
  return { clientId, clientSecret, baseUrl, transactionSrc };
}

function mapUpsStage(type?: string, desc?: string): TrackingStageKey {
  const t = (type || '').toUpperCase();
  const d = (desc || '').toLowerCase();
  if (t === 'D' || d.includes('delivered')) return 'delivered';
  if (t === 'O' || d.includes('out for delivery')) return 'out_for_delivery';
  if (t === 'P' || d.includes('picked up')) return 'collected';
  if (t === 'M' || d.includes('shipper created a label') || d.includes('label created')) return 'booked';
  return 'in_transit';
}

function formatUpsDate(rawDate?: string, rawTime?: string): string | undefined {
  if (!rawDate) return undefined;
  const d = rawDate.replace(/-/g, '');
  const isoDate = d.length === 8 ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : rawDate;
  if (!rawTime) return isoDate;
  const t = rawTime.replace(/:/g, '');
  if (t.length >= 6) return `${isoDate}T${t.slice(0, 2)}:${t.slice(2, 4)}:${t.slice(4, 6)}`;
  if (t.length === 4) return `${isoDate}T${t.slice(0, 2)}:${t.slice(2, 4)}:00`;
  return isoDate;
}

async function getAccessToken(signal: AbortSignal): Promise<string> {
  const { clientId, clientSecret, baseUrl } = getConfig();
  return tokenCache.getToken(async () => {
    const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const body = new URLSearchParams({ grant_type: 'client_credentials' });
    const res = await fetchCarrierJson<UpsOAuthResponse>(
      'ups',
      `${baseUrl}/security/v1/oauth/token`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basic}`,
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: body.toString(),
      },
      signal,
    );
    if (!res.access_token) {
      throw new CarrierApiError('ups', 'AUTH_ERROR', 'UPS OAuth token response did not include an access_token.', 401);
    }
    return { token: res.access_token, expiresInSec: Number(res.expires_in) || 3600 };
  });
}

export const upsTracker: CarrierTracker = {
  id: 'ups',
  name: 'UPS',

  isConfigured() {
    const { clientId, clientSecret } = getConfig();
    return Boolean(clientId && clientSecret);
  },

  async track(trackingNumber: string, signal: AbortSignal): Promise<NormalizedTrackingResponse> {
    if (!this.isConfigured()) {
      throw new CarrierApiError('ups', 'CARRIER_NOT_CONFIGURED', 'UPS credentials are not configured.');
    }

    const { baseUrl, transactionSrc } = getConfig();
    let token = await getAccessToken(signal);

    const requestTrack = (bearer: string) =>
      fetchCarrierJson<UpsTrackResponse>(
        'ups',
        `${baseUrl}/api/track/v1/details/${encodeURIComponent(trackingNumber)}?locale=en_US`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${bearer}`,
            Accept: 'application/json',
            transId: crypto.randomUUID(),
            transactionSrc,
          },
        },
        signal,
      );

    let payload: UpsTrackResponse;
    try {
      payload = await requestTrack(token);
    } catch (err) {
      if (err instanceof CarrierApiError && err.code === 'AUTH_ERROR') {
        tokenCache.invalidate();
        token = await getAccessToken(signal);
        payload = await requestTrack(token);
      } else {
        throw err;
      }
    }

    const shipment = payload.trackResponse?.shipment?.[0];
    const pkg = shipment?.package?.[0];
    if (!pkg) {
      const warning = shipment?.warnings?.[0]?.message || 'UPS shipment not found.';
      throw new CarrierApiError('ups', 'NOT_FOUND', warning, 404);
    }

    const latestAct = pkg.activity?.[0];
    const addr = latestAct?.location?.address;
    const locationObj = addr
      ? {
          city: addr.city,
          state: addr.stateProvince,
          postalCode: addr.postalCode,
          countryCode: addr.countryCode,
        }
      : null;

    const statusCode = pkg.currentStatus?.code || pkg.currentStatus?.statusCode || latestAct?.status?.code || 'IT';
    const label =
      pkg.currentStatus?.simplifiedTextDescription ||
      pkg.currentStatus?.description ||
      latestAct?.status?.description ||
      'In transit';
    const stage = mapUpsStage(pkg.currentStatus?.type || latestAct?.status?.type, label);

    const estEntry = pkg.deliveryDate?.find((d) => d.type === 'EST' || d.type === 'SDD') ?? pkg.deliveryDate?.[0];
    const estDate = formatUpsDate(estEntry?.date);

    const history: TrackingHistoryItem[] = (pkg.activity ?? []).map((act) => {
      const a = act.location?.address;
      const loc = a
        ? formatLocation({
            city: a.city,
            state: a.stateProvince,
            postalCode: a.postalCode,
            countryCode: a.countryCode,
          })
        : undefined;
      const desc = act.status?.description || 'Status update';
      return {
        stage: mapUpsStage(act.status?.type, desc),
        timestamp: formatUpsDate(act.date, act.time),
        location: loc,
        description: desc,
        code: act.status?.code,
      };
    });

    return {
      trackingNumber,
      carrier: { id: 'ups', name: 'UPS' },
      status: {
        stage,
        code: statusCode,
        label,
        description: pkg.currentStatus?.description,
        updatedAt: formatUpsDate(latestAct?.date, latestAct?.time),
      },
      location: locationObj ? { ...locationObj, formatted: formatLocation(locationObj) } : null,
      estimatedDelivery: estDate ? { date: estDate, formatted: estDate } : null,
      history,
    };
  },
};
