export type CarrierId = 'fedex' | 'dhl' | 'ups' | 'dpd' | 'abcstar' | 'atlantic' | 'shipglobal' | 'm5' | 'sme';

export type TrackingStageKey = 'booked' | 'collected' | 'in_transit' | 'out_for_delivery' | 'delivered';

export type TrackingErrorCode =
  | 'INVALID_TRACKING_NUMBER'
  | 'NOT_FOUND'
  | 'CARRIER_NOT_CONFIGURED'
  | 'AUTH_ERROR'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'API_DOWNTIME'
  | 'BAD_REQUEST'
  | 'INTERNAL_ERROR';

export type TrackingLocation = {
  city?: string;
  state?: string;
  postalCode?: string;
  countryCode?: string;
  formatted?: string;
};

export type TrackingHistoryItem = {
  stage?: TrackingStageKey;
  timestamp?: string;
  location?: string;
  description: string;
  code?: string;
};

export type NormalizedTrackingResponse = {
  trackingNumber: string;
  carrier: {
    id: CarrierId;
    name: string;
  };
  status: {
    stage: TrackingStageKey;
    code: string;
    label: string;
    description?: string;
    updatedAt?: string;
  };
  location: TrackingLocation | null;
  estimatedDelivery: {
    date?: string;
    windowEnd?: string;
    formatted?: string;
  } | null;
  history: TrackingHistoryItem[];
};

export type TrackApiSuccessResponse = {
  ok: true;
  data: NormalizedTrackingResponse;
};

export type TrackApiErrorResponse = {
  ok: false;
  error: {
    code: TrackingErrorCode;
    message: string;
    carrierErrors?: Array<{ carrier: CarrierId; code: TrackingErrorCode }>;
  };
};

export type TrackApiResponse = TrackApiSuccessResponse | TrackApiErrorResponse;
