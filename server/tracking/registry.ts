import type { CarrierId } from '../../shared/tracking.ts';
import type { CarrierTracker } from './types.ts';
import { fedexTracker } from './carriers/fedex.ts';
import { dhlTracker } from './carriers/dhl.ts';
import { upsTracker } from './carriers/ups.ts';
import { dpdTracker } from './carriers/dpd.ts';

/**
 * Carrier service registry.
 * To onboard ABCSTAR, Atlantic, ShipGlobal, M5, or SME:
 * 1. Create `server/tracking/carriers/<carrier>.ts` implementing `CarrierTracker`.
 * 2. Register it below.
 * 3. Enable its detection rule(s) in `server/tracking/config/carrierDetection.ts`.
 */
export const CARRIER_REGISTRY: Partial<Record<CarrierId, CarrierTracker>> = {
  fedex: fedexTracker,
  dhl: dhlTracker,
  ups: upsTracker,
  dpd: dpdTracker,
};

export function getRegisteredTracker(id: CarrierId): CarrierTracker | undefined {
  return CARRIER_REGISTRY[id];
}
