import type { CarrierId } from '../../../shared/tracking.ts';

export type DetectionRule = {
  carrierId: CarrierId;
  name: string;
  /** Higher priority runs earlier when multiple carriers match the same tracking number format. */
  priority: number;
  patterns: RegExp[];
  /** Optional extra scorer (e.g., check-digit verification) that boosts or adjusts priority without excluding test IDs. */
  scoreBonus?: (normalized: string) => number;
  enabled: boolean;
  notes?: string;
};

export type DetectionCandidate = {
  carrierId: CarrierId;
  name: string;
  priority: number;
};

/**
 * UPS 1Z Mod-10 check digit validation (characters 3..17 → check digit at index 17).
 * Letters map via (charCode - 63) % 10 per UPS specification.
 */
function isValidUps1Z(code: string): boolean {
  if (!/^1Z[0-9A-Z]{16}$/.test(code)) return false;
  let sum = 0;
  for (let i = 2; i < 17; i++) {
    const ch = code.charCodeAt(i);
    const val = ch >= 48 && ch <= 57 ? ch - 48 : (ch - 63) % 10;
    sum += i % 2 === 1 ? val * 2 : val;
  }
  const check = (10 - (sum % 10)) % 10;
  return check === Number(code[17]);
}

/**
 * Extensible carrier detection rules.
 *
 * Tracking number formats are NOT assumed to be globally unique: a 10-digit, 12-digit, or
 * 14-digit number can belong to multiple carriers, so every matching rule becomes an ordered
 * verification candidate for the orchestrator.
 */
export const CARRIER_DETECTION_RULES: DetectionRule[] = [
  {
    carrierId: 'ups',
    name: 'UPS',
    priority: 85,
    patterns: [/^1Z[0-9A-Z]{16}$/, /^T[0-9]{10}$/, /^[0-9]{9}$/, /^[0-9]{12}$/, /^[0-9]{18}$/],
    scoreBonus: (n) => {
      if (n.startsWith('1Z')) return isValidUps1Z(n) ? 20 : -10;
      if (n.startsWith('T')) return 5;
      if (/^[0-9]{9}$/.test(n)) return -30;
      if (/^[0-9]{12}$/.test(n)) return -45;
      if (/^[0-9]{18}$/.test(n)) return -40;
      return 0;
    },
    enabled: true,
    notes: '1Z (18-char), T+10, 9-digit, 12-digit, and 18-digit formats.',
  },
  {
    carrierId: 'fedex',
    name: 'FedEx',
    priority: 80,
    patterns: [
      /^DT[0-9]{12}$/,
      /^96[0-9]{18,20}$/,
      /^02[0-9]{18}$/,
      /^[0-9]{12}$/,
      /^[0-9]{15}$/,
      /^[0-9]{20}$/,
      /^[0-9]{22}$/,
      /^[0-9]{34}$/,
    ],
    scoreBonus: (n) => {
      if (/^(DT|96|02)/.test(n) || n.length === 34) return 12;
      if (n.length === 15) return 4;
      return 0;
    },
    enabled: true,
    notes: '12, 15, 20, 22, 34-digit Express/Ground/SmartPost & DT door-tag formats.',
  },
  {
    carrierId: 'dhl',
    name: 'DHL',
    priority: 82,
    patterns: [
      /^(JJD|JD)[0-9]{10,20}$/,
      /^(GM|LX|RX)[0-9A-Z]{10,22}$/,
      /^[0-9]{10}$/,
      /^[0-9]{12}$/,
      /^[0-9]{14}$/,
      /^[0-9A-Z]{16,22}$/,
    ],
    scoreBonus: (n) => {
      if (/^(JJD|JD|GM|LX|RX)/.test(n)) return 12;
      if (/^[0-9]{10}$/.test(n)) return 2;
      if (/^[0-9]{12}$/.test(n) || /^[0-9]{14}$/.test(n)) return -47;
      if (/^[0-9A-Z]{16,22}$/.test(n)) return -52;
      return 0;
    },
    enabled: true,
    notes: 'DHL Express 10-digit, JJD/JD, and DHL eCommerce/Parcel alphanumeric formats.',
  },
  {
    carrierId: 'dpd',
    name: 'DPD',
    priority: 86,
    patterns: [/^[0-9]{14}$/, /^[0-9A-Z]{14}$/, /^[0-9]{10}$/, /^[0-9]{12}$/],
    scoreBonus: (n) => {
      if (/^[0-9]{14}$/.test(n)) return 2;
      if (/^[0-9A-Z]{14}$/.test(n)) return -8;
      if (/^[0-9]{10}$/.test(n)) return -41;
      if (/^[0-9]{12}$/.test(n)) return -44;
      return 0;
    },
    enabled: true,
    notes: 'Standard 14-char DPD parcel number and 10/12-digit regional references.',
  },
  // Future carrier detection rules (enable + configure adapter in registry.ts when onboarded)
  {
    carrierId: 'abcstar',
    name: 'ABCSTAR',
    priority: 60,
    patterns: [/^ABC[0-9A-Z]{6,20}$/],
    enabled: false,
  },
  {
    carrierId: 'atlantic',
    name: 'Atlantic',
    priority: 60,
    patterns: [/^ATL[0-9A-Z]{6,20}$/],
    enabled: false,
  },
  {
    carrierId: 'shipglobal',
    name: 'ShipGlobal',
    priority: 60,
    patterns: [/^SG[0-9A-Z]{6,20}$/],
    enabled: false,
  },
  {
    carrierId: 'm5',
    name: 'M5',
    priority: 60,
    patterns: [/^M5[0-9A-Z]{6,20}$/],
    enabled: false,
  },
  {
    carrierId: 'sme',
    name: 'SME',
    priority: 60,
    patterns: [/^SME[0-9A-Z]{6,20}$/],
    enabled: false,
  },
];

/**
 * Normalizes user input (uppercase, trims whitespace, collapses internal spaces) and verifies
 * basic structural safety before running carrier regexes.
 */
export function sanitizeTrackingNumber(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const compact = raw.trim().replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z0-9-]{6,34}$/.test(compact)) return null;
  // Strip hyphens for standard carrier matching if hyphens were pasted in between digits
  const alphanumeric = compact.replace(/-/g, '');
  if (alphanumeric.length < 6 || alphanumeric.length > 34) return null;
  return alphanumeric;
}

/**
 * Returns matching enabled carrier candidates ordered from highest confidence to lowest.
 * Always checks all rules because carrier formats frequently overlap.
 */
export function detectCarrierCandidates(normalizedTrackingNumber: string): DetectionCandidate[] {
  const candidates: DetectionCandidate[] = [];

  for (const rule of CARRIER_DETECTION_RULES) {
    if (!rule.enabled) continue;
    const matched = rule.patterns.some((re) => re.test(normalizedTrackingNumber));
    if (!matched) continue;
    const score = rule.priority + (rule.scoreBonus ? rule.scoreBonus(normalizedTrackingNumber) : 0);
    candidates.push({
      carrierId: rule.carrierId,
      name: rule.name,
      priority: score,
    });
  }

  return candidates.sort((a, b) => b.priority - a.priority);
}
