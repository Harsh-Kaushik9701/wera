import type { NormalizedTrackingResponse, TrackingHistoryItem, TrackingStageKey } from '../../../shared/tracking.ts';
import { fetchCarrierJson, TokenCache } from '../http.ts';
import { CarrierApiError, formatLocation, type CarrierTracker } from '../types.ts';

type FedExOAuthResponse = {
  access_token?: string;
  expires_in?: number;
};

type FedExScanLocation = {
  city?: string;
  stateOrProvinceCode?: string;
  postalCode?: string;
  countryCode?: string;
};

type FedExTrackResponse = {
  errors?: Array<{ code?: string; message?: string }>;
  output?: {
    completeTrackResults?: Array<{
      trackingNumber?: string;
      trackResults?: Array<{
        error?: { code?: string; message?: string };
        latestStatusDetail?: {
          code?: string;
          derivedCode?: string;
          statusByLocale?: string;
          description?: string;
          scanLocation?: FedExScanLocation;
        };
        estimatedDeliveryTimeWindow?: {
          window?: { begins?: string; ends?: string };
        };
        dateAndTimes?: Array<{ type?: string; dateTime?: string }>;
        scanEvents?: Array<{
          date?: string;
          eventType?: string;
          eventDescription?: string;
          derivedStatusCode?: string;
          derivedStatus?: string;
          scanLocation?: FedExScanLocation;
        }>;
      }>;
    }>;
  };
};

const tokenCache = new TokenCache();

function getConfig() {
  const clientId = process.env.FEDEX_CLIENT_ID?.trim() ?? '';
  const clientSecret = process.env.FEDEX_CLIENT_SECRET?.trim() ?? '';
  const baseUrl = (process.env.FEDEX_BASE_URL?.trim() || 'https://apis.fedex.com').replace(/\/+$/, '');
  return { clientId, clientSecret, baseUrl };
}

function mapFedExStage(code?: string, desc?: string): TrackingStageKey {
  const c = (code || '').toUpperCase();
  const d = (desc || '').toLowerCase();
  if (c === 'DL' || d.includes('delivered')) return 'delivered';
  if (c === 'OD' || d.includes('out for delivery') || d.includes('on fedex vehicle for delivery')) return 'out_for_delivery';
  if (c === 'PU' || d.includes('picked up')) return 'collected';
  if (c === 'OC' || c === 'IN' || d.includes('label created') || d.includes('shipment information sent')) return 'booked';
  return 'in_transit';
}

function isNotFoundCode(code?: string, message?: string): boolean {
  const c = (code || '').toUpperCase();
  const m = (message || '').toLowerCase();
  return (
    c.includes('NOTFOUND') ||
    c.includes('NOT.FOUND') ||
    c === 'TRACKING.TRACKINGNUMBER.EMPTY' ||
    m.includes('cannot be found') ||
    m.includes('not found') ||
    m.includes('no record')
  );
}

async function getAccessToken(signal: AbortSignal): Promise<string> {
  const { clientId, clientSecret, baseUrl } = getConfig();
  return tokenCache.getToken(async () => {
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: clientId,
      client_secret: clientSecret,
    });
    const res = await fetchCarrierJson<FedExOAuthResponse>(
      'fedex',
      `${baseUrl}/oauth/token`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
        body: body.toString(),
      },
      signal,
    );
    if (!res.access_token) {
      throw new CarrierApiError('fedex', 'AUTH_ERROR', 'FedEx OAuth token response did not include an access_token.', 401);
    }
    return { token: res.access_token, expiresInSec: res.expires_in ?? 3600 };
  });
}

export const fedexTracker: CarrierTracker = {
  id: 'fedex',
  name: 'FedEx',

  isConfigured() {
    const { clientId, clientSecret } = getConfig();
    return Boolean(clientId && clientSecret);
  },

  async track(trackingNumber: string, signal: AbortSignal): Promise<NormalizedTrackingResponse> {
    if (!this.isConfigured()) {
      throw new CarrierApiError('fedex', 'CARRIER_NOT_CONFIGURED', 'FedEx credentials are not configured.');
    }

    const { baseUrl } = getConfig();
    let token = await getAccessToken(signal);

    const requestTrack = (bearer: string) =>
      fetchCarrierJson<FedExTrackResponse>(
        'fedex',
        `${baseUrl}/track/v1/trackingnumbers`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${bearer}`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'x-locale': 'en_US',
          },
          body: JSON.stringify({
            includeDetailedScans: true,
            trackingInfo: [{ trackingNumberInfo: { trackingNumber } }],
          }),
        },
        signal,
      );

    let payload: FedExTrackResponse;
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

    if (payload.errors?.length) {
      const e = payload.errors[0];
      if (isNotFoundCode(e.code, e.message)) {
        throw new CarrierApiError('fedex', 'NOT_FOUND', e.message || 'FedEx shipment not found.', 404);
      }
      throw new CarrierApiError('fedex', 'API_DOWNTIME', e.message || 'FedEx tracking error.', 502);
    }

    const result = payload.output?.completeTrackResults?.[0]?.trackResults?.[0];
    if (!result) {
      throw new CarrierApiError('fedex', 'NOT_FOUND', 'FedEx shipment not found.', 404);
    }
    if (result.error) {
      if (isNotFoundCode(result.error.code, result.error.message)) {
        throw new CarrierApiError('fedex', 'NOT_FOUND', result.error.message || 'FedEx shipment not found.', 404);
      }
      throw new CarrierApiError('fedex', 'API_DOWNTIME', result.error.message || 'FedEx tracking error.', 502);
    }

    const latest = result.latestStatusDetail;
    const latestScan = result.scanEvents?.[0];
    const scanLoc = latest?.scanLocation ?? latestScan?.scanLocation;
    const locationObj = scanLoc
      ? {
          city: scanLoc.city,
          state: scanLoc.stateOrProvinceCode,
          postalCode: scanLoc.postalCode,
          countryCode: scanLoc.countryCode,
        }
      : null;

    const statusCode = latest?.derivedCode || latest?.code || latestScan?.derivedStatusCode || 'IT';
    const label = latest?.statusByLocale || latest?.description || latestScan?.eventDescription || 'In transit';
    const stage = mapFedExStage(statusCode, label);

    const estWindow = result.estimatedDeliveryTimeWindow?.window;
    const estDateEntry = result.dateAndTimes?.find((d) => d.type === 'ESTIMATED_DELIVERY');
    const actDateEntry = result.dateAndTimes?.find((d) => d.type === 'ACTUAL_DELIVERY');
    const estStart = estWindow?.begins || estDateEntry?.dateTime || actDateEntry?.dateTime;
    const estEnd = estWindow?.ends;

    const history: TrackingHistoryItem[] = (result.scanEvents ?? []).map((ev) => {
      const evLoc = ev.scanLocation
        ? formatLocation({
            city: ev.scanLocation.city,
            state: ev.scanLocation.stateOrProvinceCode,
            postalCode: ev.scanLocation.postalCode,
            countryCode: ev.scanLocation.countryCode,
          })
        : undefined;
      const evDesc = ev.eventDescription || ev.derivedStatus || 'Status update';
      return {
        stage: mapFedExStage(ev.derivedStatusCode || ev.eventType, evDesc),
        timestamp: ev.date,
        location: evLoc,
        description: evDesc,
        code: ev.eventType || ev.derivedStatusCode,
      };
    });

    return {
      trackingNumber,
      carrier: { id: 'fedex', name: 'FedEx' },
      status: {
        stage,
        code: statusCode,
        label,
        description: latest?.description,
        updatedAt: latestScan?.date || actDateEntry?.dateTime,
      },
      location: locationObj ? { ...locationObj, formatted: formatLocation(locationObj) } : null,
      estimatedDelivery: estStart
        ? {
            date: estStart,
            windowEnd: estEnd,
            formatted: estEnd ? `${estStart} – ${estEnd}` : estStart,
          }
        : null,
      history,
    };
  },
};
