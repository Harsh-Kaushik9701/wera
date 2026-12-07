/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  WERA — SITE CONTENT & SETTINGS
 *  Everything a non-developer is likely to change lives in this one file.
 *
 *  ⚠ Anything marked PLACEHOLDER must be replaced with verified business
 *    information before the site goes live. Empty strings are rendered as
 *    clearly-labelled placeholders, never as invented details.
 * ─────────────────────────────────────────────────────────────────────────────
 */

import type { LucideIcon } from 'lucide-react';
import {
  Globe2,
  Zap,
  FileText,
  DoorOpen,
  Building2,
  ShoppingBag,
  PlaneTakeoff,
  Smile,
  CalendarCheck,
  MessagesSquare,
  ShieldCheck,
  Headset,
} from 'lucide-react';

/* ── Brand ─────────────────────────────────────────────────────────────────── */
export const siteUrl = (import.meta.env.VITE_SITE_URL || 'https://weracourier.com').replace(/\/+$/, '');

export const brand = {
  name: 'Wera',
  legalName: 'Wera International Courier Services',
  tagline: 'Next Era of International Courier Services.',
  /**
   * Official logo (supplied by the client, background removed, otherwise unaltered).
   * The artwork is designed for light backgrounds; on dark areas the site places it on a white plate.
   */
  logo: {
    src: '/brand/wera-logo-480.webp',
    src2x: '/brand/wera-logo-960.webp',
    width: 1628, // intrinsic aspect ratio of the artwork
    height: 633,
  },
  mark: '/brand/wera-mark.webp',
};

/* ── Backend endpoints ─────────────────────────────────────────────────────── */
/**
 * Leave empty until a real backend exists. With no endpoint the site says so
 * plainly and never pretends a request was sent or a parcel was found.
 * Set via .env (VITE_QUOTE_ENDPOINT=…) or directly here.
 */
export const endpoints = {
  quote: import.meta.env.VITE_QUOTE_ENDPOINT ?? '',
  contact: import.meta.env.VITE_CONTACT_ENDPOINT ?? '',
  /** POST {tracking} with { trackingNumber } → see README "Tracking API contract" */
  tracking: import.meta.env.VITE_TRACKING_ENDPOINT || '/api/track',
};

/* ── Contact details (PLACEHOLDERS) ────────────────────────────────────────── */
export const contact = {
  phone: '+91 77101 15199',
  email: 'weracourierservices@gmail.com',
  /** Assumed to be the same as the mobile number — confirm with the client (digits only, with country code). */
  whatsapp: '917710115199',
  hours: '', // PLACEHOLDER — e.g. 'Mon–Sat, 9:00–19:00'
};

/** Offices shown in the contact section, footer and structured data. */
export const offices = [
  {
    label: 'India office',
    lines: ['Phagwara Road, near Nice Day Mall', 'Punjab 146105', 'India'],
    phone: '+91 77101 15199',
    country: 'IN',
    mapQuery: '31.3627987,76.0350952',
  },
  {
    label: 'Australia branch',
    lines: ['16 Cobalt Street', 'Carole Park QLD 4300', 'Australia'],
    phone: '+61 404 411 313',
    country: 'AU',
    mapQuery: '16 Cobalt Street, Carole Park QLD 4300, Australia',
  },
  {
    label: 'Canada branch',
    lines: ['725 Queens Ave', 'Victoria BC V8T 1M2', 'Canada'],
    phone: '+1 (604) 404-5116',
    country: 'CA',
    mapQuery: '725 Queens Ave, Victoria, BC V8T 1M2, Canada',
  },
];
export const mapsLink = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
export const telLink = (phone: string) => `tel:${phone.replace(/[^+\d]/g, '')}`;

/** International carriers Wera books shipments with (names only — carrier logos need their permission). */
export const courierPartners = ['FedEx', 'DHL', 'UPS', 'DPD'];

export const socials: { label: 'Instagram' | 'Facebook' | 'LinkedIn' | 'X' | 'YouTube'; url: string }[] = [
  { label: 'Instagram', url: 'https://www.instagram.com/wera_international_courier' },
  { label: 'Facebook', url: 'https://www.facebook.com/share/1JcdZzTchs/' },
];

export const legal = {
  privacyUrl: '', // PLACEHOLDER — link to your published privacy policy
  termsUrl: '', // PLACEHOLDER — link to your published terms
};

/* ── Navigation ────────────────────────────────────────────────────────────── */
export const nav = [
  { label: 'Home', href: '/' },
  { label: 'Our Services', href: '/services' },
  { label: 'How It Works', href: '/how-it-works' },
  { label: 'Global Network', href: '/network' },
  { label: 'About Us', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

/* ── Media ─────────────────────────────────────────────────────────────────── */
/**
 * Demo photography is hot-linked from Unsplash (free licence) so the build
 * looks complete. For production, replace with your own optimised images in
 * /public/media (e.g. './media/hero.jpg'). Any image that fails to load falls
 * back to an on-brand navy panel automatically.
 */
const u = (id: string) => `https://images.unsplash.com/${id}`;

export const media = {
  /** Optional: './media/hero.mp4' (muted, looping, ~6–12 s, < 4 MB). Leave empty to use the image. */
  heroVideo: '',
  heroImage: u('photo-1436491865332-7a61a109cc05'),
  heroAlt: 'Aircraft wing above a sea of clouds at golden hour',
  about: u('photo-1586528116311-ad8dd3c8310d'),
  aboutAlt: 'Logistics warehouse with parcels on shelving',
};

/* ── Services (configurable until confirmed by the business) ───────────────── */
export type Service = {
  id: string;
  title: string;
  description: string;
  image: string;
  alt: string;
  icon: LucideIcon;
  /** Pre-selects this shipment type in the quote form */
  quoteType: string;
};

export const services: Service[] = [
  {
    id: 'international',
    title: 'International Courier Services',
    description:
      'Send parcels and documents overseas with guided booking, documentation support and clear updates from collection to delivery.',
    image: u('photo-1494412574643-ff11b0a5c1c3'),
    alt: 'Aerial view of shipping containers at an international port',
    icon: Globe2,
    quoteType: 'Personal parcel',
  },
  {
    id: 'express',
    title: 'Express Parcel Delivery',
    description:
      'A priority option for time-sensitive shipments, with routing and estimated timelines confirmed for your destination before you book.',
    image: u('photo-1474302770737-173ee21bab63'),
    alt: 'Aircraft taking off into the evening sky',
    icon: Zap,
    quoteType: 'Express parcel',
  },
  {
    id: 'documents',
    title: 'Documents & Personal Parcels',
    description: 'Careful handling for paperwork, gifts and personal items, with packing and paperwork guidance per destination.',
    image: u('photo-1607166452427-7e4477079cb9'),
    alt: 'Neatly packed parcel ready for dispatch',
    icon: FileText,
    quoteType: 'Documents',
  },
  {
    id: 'door-to-door',
    title: 'Door-to-Door Delivery',
    description: 'Doorstep collection and delivery to the recipient’s address, where available — no counter visits needed.',
    image: u('photo-1566576721346-d4a3b4eaeb55'),
    alt: 'Courier handing over a cardboard parcel at a doorstep',
    icon: DoorOpen,
    quoteType: 'Personal parcel',
  },
  {
    id: 'business',
    title: 'Business & Commercial Shipping',
    description:
      'Support for samples, commercial goods and recurring shipments, with documentation guidance for cross-border trade.',
    image: u('photo-1553413077-190dd305871c'),
    alt: 'Warehouse aisle stacked with commercial shipments',
    icon: Building2,
    quoteType: 'Commercial goods',
  },
  {
    id: 'ecommerce',
    title: 'E-commerce Shipping Solutions',
    description: 'Shipping support for online sellers sending orders abroad. Volumes and integrations discussed on request.',
    image: u('photo-1607082348824-0a96f2a4b9da'),
    alt: 'Online orders packed in branded boxes',
    icon: ShoppingBag,
    quoteType: 'E-commerce order',
  },
];

export const shipmentTypes = ['Documents', 'Personal parcel', 'Express parcel', 'Commercial goods', 'E-commerce order', 'Other'];

/* ── Parcel journey ────────────────────────────────────────────────────────── */
export const journey = [
  {
    title: 'Book Your Shipment',
    fig: 'Packed in layers',
    text: 'Share where it’s going and what’s inside. We prepare your booking, guide the paperwork and help you label the parcel correctly.',
    image: u('photo-1556742049-0cfed4f6a45d'),
    alt: 'Parcel being packed and labelled on a table',
  },
  {
    title: 'Doorstep Collection',
    fig: 'Sealed, labelled & scanned',
    text: 'A courier collects the parcel from your address at an agreed time, where collection is available.',
    image: u('photo-1580674285054-bed31e145f59'),
    alt: 'Courier collecting a parcel',
  },
  {
    title: 'International Transit',
    fig: 'Consolidated for air transit',
    text: 'Your shipment travels across borders by air, moving through the network towards its destination country.',
    image: u('photo-1436491865332-7a61a109cc05'),
    alt: 'Aircraft flying above the clouds',
  },
  {
    title: 'Destination Arrival',
    fig: 'Sorted at the destination hub',
    text: 'The parcel arrives in the destination country and is processed, including customs clearance where required.',
    image: u('photo-1553413077-190dd305871c'),
    alt: 'Parcels being sorted at a destination facility',
  },
  {
    title: 'Final Delivery',
    fig: 'Delivered & unboxed',
    text: 'The shipment is delivered to the recipient’s door — the last step of the journey from your doorstep to theirs.',
    image: u('photo-1566576721346-d4a3b4eaeb55'),
    alt: 'Parcel being handed to the recipient',
  },
];

/* ── Tracking stages (labels only — never fake results) ────────────────────── */
export const trackingStages = [
  { key: 'booked', label: 'Shipment booked' },
  { key: 'collected', label: 'Parcel collected' },
  { key: 'in_transit', label: 'In transit' },
  { key: 'out_for_delivery', label: 'Out for delivery' },
  { key: 'delivered', label: 'Delivered' },
] as const;

/* ── Global network (ILLUSTRATIVE ONLY) ────────────────────────────────────── */
/**
 * These points exist purely to visualise the idea of international connectivity.
 * They are labelled "illustrative" on the page. Replace with confirmed routes later.
 */
export type Region = 'North America' | 'Europe' | 'Middle East' | 'Asia-Pacific';

export const networkIllustration = {
  /**
   * Set to false once these destinations are confirmed as served routes —
   * this removes the "illustrative" wording from the globe and the note under the list.
   */
  showIllustrativeNote: true,
  hub: { name: 'India', lat: 20.6, lng: 78.9 },
  /** Popular destinations for shipments from India. Marker sits on a major city in each country. */
  destinations: [
    { name: 'USA', region: 'North America', lat: 40.71, lng: -74.0 },
    { name: 'Canada', region: 'North America', lat: 43.65, lng: -79.38 },
    { name: 'UK', region: 'Europe', lat: 51.5, lng: -0.12 },
    { name: 'Germany', region: 'Europe', lat: 50.11, lng: 8.68 },
    { name: 'France', region: 'Europe', lat: 48.86, lng: 2.35 },
    { name: 'Netherlands', region: 'Europe', lat: 52.37, lng: 4.9 },
    { name: 'Ireland', region: 'Europe', lat: 53.35, lng: -6.26 },
    { name: 'Italy', region: 'Europe', lat: 41.9, lng: 12.5 },
    { name: 'UAE (Dubai)', region: 'Middle East', lat: 25.2, lng: 55.27 },
    { name: 'Saudi Arabia', region: 'Middle East', lat: 24.71, lng: 46.68 },
    { name: 'Qatar', region: 'Middle East', lat: 25.29, lng: 51.53 },
    { name: 'Kuwait', region: 'Middle East', lat: 29.38, lng: 47.99 },
    { name: 'Oman', region: 'Middle East', lat: 23.59, lng: 58.41 },
    { name: 'Singapore', region: 'Asia-Pacific', lat: 1.35, lng: 103.82 },
    { name: 'Malaysia', region: 'Asia-Pacific', lat: 3.14, lng: 101.69 },
    { name: 'Australia', region: 'Asia-Pacific', lat: -27.6, lng: 152.93 }, // Wera's Australia branch (Carole Park, QLD)
    { name: 'New Zealand', region: 'Asia-Pacific', lat: -36.85, lng: 174.76 },
  ] as { name: string; region: Region; lat: number; lng: number }[],
};

/* ── Why choose Wera ───────────────────────────────────────────────────────── */
export const reasons: { title: string; text: string; icon: LucideIcon }[] = [
  {
    title: 'International shipping solutions',
    text: 'Options for documents, personal parcels and business shipments heading abroad.',
    icon: PlaneTakeoff,
  },
  {
    title: 'Customer-focused service',
    text: 'We start from what you need to send and where — then shape the shipment around it.',
    icon: Smile,
  },
  {
    title: 'Convenient shipment booking',
    text: 'Request a quote online in a few steps and book with guidance from our team.',
    icon: CalendarCheck,
  },
  {
    title: 'Transparent communication',
    text: 'Clear information on requirements, timelines and costs before you commit.',
    icon: MessagesSquare,
  },
  {
    title: 'Secure parcel handling',
    text: 'Care taken at every hand-off, from packing advice to final delivery.',
    icon: ShieldCheck,
  },
  {
    title: 'Dedicated customer support',
    text: 'Real people to answer questions before, during and after your shipment.',
    icon: Headset,
  },
];

/* ── FAQ ───────────────────────────────────────────────────────────────────── */
export const faqs = [
  {
    q: 'How do I book an international shipment?',
    a: 'Start with the quote form on this page: tell us the origin, destination, shipment type, weight and dimensions. Our team reviews the details, confirms the price and requirements for your route, and then helps you complete the booking.',
  },
  {
    q: 'How can I track my parcel?',
    a: 'Once your shipment is booked you will receive a tracking number. Enter it in our Track Shipment tool for automatic live updates across FedEx, DHL, UPS and DPD, or contact our support team for assistance.',
  },
  {
    q: 'How much does international shipping cost?',
    a: 'Cost depends on the destination, the actual and volumetric weight, the dimensions, the shipment type and the service level. We do not publish fixed rates; request a quote and we will send you an exact price for your shipment.',
  },
  {
    q: 'Which documents do I need?',
    a: 'Requirements vary by destination and by what you are sending. Commonly this includes identification, an invoice or contents declaration, and sometimes permits. We will confirm the exact documents for your route before collection.',
  },
  {
    q: 'Are there items I can’t send?',
    a: 'Yes. Every country and carrier restricts or prohibits certain goods — for example hazardous materials, some liquids, batteries, medicines and valuables. Tell us what you want to send and we will check it against the rules for your destination.',
  },
  {
    q: 'Do you offer doorstep collection?',
    a: 'Doorstep collection is available in serviceable areas. Share your pickup postal code in the quote form and we will confirm availability and a collection slot.',
  },
  {
    q: 'How long will delivery take?',
    a: 'Delivery timelines depend on the destination, the service chosen and customs processing, which is outside any courier’s full control. We will give you an estimated timeline for your specific route when we confirm your quote.',
  },
  {
    q: 'How do I contact customer support?',
    a: 'Use the contact form at the bottom of this page, call or WhatsApp us on +91 77101 15199, or email weracourierservices@gmail.com. Customers in Australia can reach our Australia branch on +61 404 411 313, and customers in Canada can reach our Canada branch on +1 (604) 404-5116.',
  },
];

/* ── Countries (ISO 3166-1 alpha-2) — names are generated in the visitor’s language ─ */
export const countryCodes =
  'AF AX AL DZ AS AD AO AI AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BA BW BR IO BN BG BF BI CV KH CM CA KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FK FO FJ FI FR GF PF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT VA HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF MK MP NO OM PK PW PS PA PG PY PE PH PN PL PT PR QA RE RO RU RW BL SH KN LC MF PM VC WS SM ST SA SN RS SC SL SG SX SK SI SB SO ZA SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TK TO TT TN TR TM TC TV UG UA AE GB US UY UZ VU VE VN VG VI WF EH YE ZM ZW'.split(
    ' ',
  );
