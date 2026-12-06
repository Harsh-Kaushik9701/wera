import type { NormalizedTrackingResponse, TrackingHistoryItem, TrackingStageKey } from '../../../shared/tracking.ts';
import { fetchCarrierJson } from '../http.ts';
import { CarrierApiError, formatLocation, type CarrierTracker } from '../types.ts';

type DhlAddress = {
  addressLocality?: string;
  postalCode?: string;
  countryCode?: string;
};

type DhlUnifiedResponse = {
  shipments?: Array<{
    id?: string;
    service?: string;
    status?: {
      timestamp?: string;
      statusCode?: string;
      status?: string;
      description?: string;
      location?: { address?: DhlAddress };
    };
    estimatedTimeOfDelivery?: string;
    estimatedDeliveryTimeFrame?: {
      estimatedFrom?: string;
      estimatedThrough?: string;
    };
    events?: Array<{
      timestamp?: string;
      statusCode?: string;
      description?: string;
      location?: { address?: DhlAddress };
    }>;
  }>;
};

function getConfig() {
  const apiKey = process.env.DHL_API_KEY?.trim() ?? '';
  const baseUrl = (process.env.DHL_BASE_URL?.trim() || 'https://api-eu.dhl.com').replace(/\/+$/, '');
  return { apiKey, baseUrl };
}

function mapDhlStage(statusCode?: string, description?: string): TrackingStageKey {
  const c = (statusCode || '').toLowerCase();
  const d = (description || '').toLowerCase();
  if (c === 'delivered' || d.includes('delivered')) return 'delivered';
  if (d.includes('out for delivery') || d.includes('with delivery courier')) return 'out_for_delivery';
  if (c === 'pre-transit' || d.includes('shipment information received') || d.includes('instruction data')) return 'booked';
  if (d.includes('picked up') || d.includes('shipment picked up')) return 'collected';
  return 'in_transit';
}

export const dhlTracker: CarrierTracker = {
  id: 'dhl',
  name: 'DHL',

  isConfigured() {
    return Boolean(getConfig().apiKey);
  },

  async track(trackingNumber: string, signal: AbortSignal): Promise<NormalizedTrackingResponse> {
    if (!this.isConfigured()) {
      throw new CarrierApiError('dhl', 'CARRIER_NOT_CONFIGURED', 'DHL API key is not configured.');
    }

    const { apiKey, baseUrl } = getConfig();
    const url = `${baseUrl}/track/shipments?trackingNumber=${encodeURIComponent(trackingNumber)}`;

    const payload = await fetchCarrierJson<DhlUnifiedResponse>(
      'dhl',
      url,
      {
        method: 'GET',
        headers: {
          'DHL-API-Key': apiKey,
          Accept: 'application/json',
        },
      },
      signal,
    );

    const shipment = payload.shipments?.[0];
    if (!shipment) {
      throw new CarrierApiError('dhl', 'NOT_FOUND', 'DHL shipment not found.', 404);
    }

    const st = shipment.status;
    const addr = st?.location?.address ?? shipment.events?.[0]?.location?.address;
    const locationObj = addr
      ? {
          city: addr.addressLocality,
          postalCode: addr.postalCode,
          countryCode: addr.countryCode,
        }
      : null;

    const statusCode = st?.statusCode || st?.status || 'transit';
    const label = st?.status || st?.description || 'In transit';
    const stage = mapDhlStage(statusCode, `${label} ${st?.description || ''}`);

    const estDate = shipment.estimatedTimeOfDelivery || shipment.estimatedDeliveryTimeFrame?.estimatedFrom;
    const estEnd = shipment.estimatedDeliveryTimeFrame?.estimatedThrough;

    const history: TrackingHistoryItem[] = (shipment.events ?? []).map((ev) => {
      const evAddr = ev.location?.address;
      const evLoc = evAddr
        ? formatLocation({
            city: evAddr.addressLocality,
            postalCode: evAddr.postalCode,
            countryCode: evAddr.countryCode,
          })
        : undefined;
      const desc = ev.description || 'Status update';
      return {
        stage: mapDhlStage(ev.statusCode, desc),
        timestamp: ev.timestamp,
        location: evLoc,
        description: desc,
        code: ev.statusCode,
      };
    });

    return {
      trackingNumber,
      carrier: { id: 'dhl', name: 'DHL' },
      status: {
        stage,
        code: statusCode,
        label,
        description: st?.description,
        updatedAt: st?.timestamp || shipment.events?.[0]?.timestamp,
      },
      location: locationObj ? { ...locationObj, formatted: formatLocation(locationObj) } : null,
      estimatedDelivery: estDate
        ? {
            date: estDate,
            windowEnd: estEnd,
            formatted: estEnd && estEnd !== estDate ? `${estDate} – ${estEnd}` : estDate,
          }
        : null,
      history,
    };
  },
};
