import { brand, contact, faqs, offices, services, socials, siteUrl } from './site';

export type RoutePath = '/' | '/track' | '/services' | '/how-it-works' | '/network' | '/quote' | '/about' | '/faq' | '/contact';

export type RouteMeta = {
  path: RoutePath;
  label: string;
  title: string;
  description: string;
  eyebrow?: string;
  h1?: string;
  lead?: string;
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
};

export const ROUTES: Record<RoutePath, RouteMeta> = {
  '/': {
    path: '/',
    label: 'Home',
    title: 'Wera International Courier Services — Worldwide Parcel & Document Delivery',
    description:
      'Reliable international courier services from India, Australia, and Canada to the world via FedEx, DHL, UPS, and DPD. Track shipments automatically or request a shipping quote.',
    changefreq: 'weekly',
    priority: '1.0',
  },
  '/track': {
    path: '/track',
    label: 'Track Shipment',
    title: 'Track Your Shipment — Wera International Courier Services',
    description:
      'Enter your tracking number without selecting a carrier. Wera automatically detects and verifies live parcel status across FedEx, DHL, UPS, and DPD.',
    eyebrow: 'Live Multi-Carrier Tracking',
    h1: 'Track your international shipment.',
    lead: 'Enter your tracking number once — we automatically detect and verify your parcel across FedEx, DHL, UPS, and DPD.',
    changefreq: 'daily',
    priority: '0.9',
  },
  '/services': {
    path: '/services',
    label: 'Our Services',
    title: 'International Courier & Express Services — Wera Courier',
    description:
      'Explore Wera international courier services: express parcel delivery, documents, door-to-door shipping, commercial trade, and e-commerce logistics.',
    eyebrow: 'Courier Solutions',
    h1: 'International courier services built around every parcel.',
    lead: 'From urgent documents to commercial consignments, we match your shipment with trusted global express networks.',
    changefreq: 'weekly',
    priority: '0.9',
  },
  '/how-it-works': {
    path: '/how-it-works',
    label: 'How It Works',
    title: 'How International Shipping Works — Wera Courier',
    description:
      'See every step of a Wera international shipment: guided booking, doorstep collection, international air transit, customs clearance, and final delivery.',
    eyebrow: 'Shipment Journey',
    h1: 'From your doorstep to destinations worldwide.',
    lead: 'Every parcel follows a clear, carefully managed five-stage journey from pickup to final delivery.',
    changefreq: 'monthly',
    priority: '0.8',
  },
  '/network': {
    path: '/network',
    label: 'Global Network',
    title: 'Global Courier Network & Destinations — Wera Courier',
    description:
      'Ship from India, Australia, and Canada to North America, Europe, the Middle East, and Asia-Pacific with Wera International Courier Services.',
    eyebrow: 'Worldwide Reach',
    h1: 'Connecting India, Australia, and Canada to global destinations.',
    lead: 'Explore major international regions served through our trusted courier partner networks.',
    changefreq: 'monthly',
    priority: '0.8',
  },
  '/quote': {
    path: '/quote',
    label: 'Get a Quote',
    title: 'Request an International Shipping Quote — Wera Courier',
    description:
      'Request a custom international shipping quote in four quick steps. Share route, weight, and parcel dimensions for a clear price confirmation.',
    eyebrow: 'Shipping Quote',
    h1: 'Request your international shipping quote.',
    lead: 'Share your origin, destination, weight, and dimensions — our team prepares transparent pricing tailored to your shipment.',
    changefreq: 'weekly',
    priority: '0.9',
  },
  '/about': {
    path: '/about',
    label: 'About Us',
    title: 'About Wera International Courier Services — India, Australia & Canada',
    description:
      'Learn about Wera International Courier Services, operating from Punjab (India), Queensland (Australia), and Victoria (Canada) with clear guidance and dedicated care.',
    eyebrow: 'About Wera',
    h1: 'A new era of customer-focused international courier care.',
    lead: 'Operating from Punjab (India), Queensland (Australia), and Victoria (Canada) with transparent guidance from booking to delivery.',
    changefreq: 'monthly',
    priority: '0.7',
  },
  '/faq': {
    path: '/faq',
    label: 'FAQ',
    title: 'International Shipping FAQ — Wera Courier Services',
    description:
      'Answers to common questions about international courier booking, shipment tracking, customs paperwork, restricted items, and delivery timelines.',
    eyebrow: 'Help & Answers',
    h1: 'International courier questions, answered.',
    lead: 'Everything you need to know before booking an international parcel or document shipment.',
    changefreq: 'monthly',
    priority: '0.7',
  },
  '/contact': {
    path: '/contact',
    label: 'Contact',
    title: 'Contact Wera Courier — India, Australia & Canada Branches',
    description:
      'Contact Wera International Courier Services by phone, WhatsApp, or email, or reach our offices in Punjab (India), Carole Park (Australia), and Victoria (Canada).',
    eyebrow: 'Contact Our Team',
    h1: 'Speak directly with our shipping specialists.',
    lead: 'Reach our India office, Australia branch, or Canada branch for booking help, customs guidance, or parcel updates.',
    changefreq: 'monthly',
    priority: '0.8',
  },
};

export const ALL_ROUTE_PATHS = Object.keys(ROUTES) as RoutePath[];

export function normalizeRoutePath(pathname: string): RoutePath {
  const clean = pathname.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  return clean in ROUTES ? (clean as RoutePath) : '/';
}

export function getCanonicalUrl(routePath: RoutePath, baseUrl = siteUrl): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return routePath === '/' ? `${cleanBase}/` : `${cleanBase}${routePath}`;
}

export function buildJsonLdGraph(routePath: RoutePath, baseUrl = siteUrl) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const meta = ROUTES[routePath];
  const canonicalUrl = getCanonicalUrl(routePath, cleanBase);
  const india = offices[0];
  const australia = offices[1];
  const canada = offices[2];

  const graph: Record<string, unknown>[] = [
    {
      '@type': 'Organization',
      '@id': `${cleanBase}/#organization`,
      name: brand.legalName,
      alternateName: brand.name,
      url: `${cleanBase}/`,
      slogan: brand.tagline,
      logo: {
        '@type': 'ImageObject',
        '@id': `${cleanBase}/#logo`,
        url: `${cleanBase}/brand/icon-512.png`,
        width: 512,
        height: 512,
        caption: brand.legalName,
      },
      image: `${cleanBase}/media/og-image.jpg`,
      email: contact.email,
      telephone: contact.phone,
      sameAs: socials.map((s) => s.url).filter(Boolean),
      contactPoint: [
        {
          '@type': 'ContactPoint',
          telephone: india.phone,
          email: contact.email,
          contactType: 'customer service',
          areaServed: ['IN', 'GB', 'US', 'CA', 'AE', 'SG', 'DE', 'AU'],
          availableLanguage: ['en', 'pa', 'hi'],
        },
        {
          '@type': 'ContactPoint',
          telephone: australia.phone,
          email: contact.email,
          contactType: 'customer service',
          areaServed: 'AU',
          availableLanguage: ['en'],
        },
        {
          '@type': 'ContactPoint',
          telephone: canada.phone,
          email: contact.email,
          contactType: 'customer service',
          areaServed: 'CA',
          availableLanguage: ['en'],
        },
      ],
    },
    {
      '@type': 'LocalBusiness',
      '@id': `${cleanBase}/#india-office`,
      name: `${brand.legalName} — ${india.label}`,
      url: `${cleanBase}/contact`,
      image: `${cleanBase}/media/og-image.jpg`,
      telephone: india.phone,
      email: contact.email,
      parentOrganization: { '@id': `${cleanBase}/#organization` },
      geo: {
        '@type': 'GeoCoordinates',
        latitude: 31.3627987,
        longitude: 76.0350952,
      },
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Phagwara Road, near Nice Day Mall',
        addressRegion: 'Punjab',
        postalCode: '146105',
        addressCountry: 'IN',
      },
    },
    {
      '@type': 'LocalBusiness',
      '@id': `${cleanBase}/#australia-branch`,
      name: `${brand.legalName} — ${australia.label}`,
      url: `${cleanBase}/contact`,
      image: `${cleanBase}/media/og-image.jpg`,
      telephone: australia.phone,
      email: contact.email,
      parentOrganization: { '@id': `${cleanBase}/#organization` },
      address: {
        '@type': 'PostalAddress',
        streetAddress: '16 Cobalt Street',
        addressLocality: 'Carole Park',
        addressRegion: 'QLD',
        postalCode: '4300',
        addressCountry: 'AU',
      },
    },
    {
      '@type': 'LocalBusiness',
      '@id': `${cleanBase}/#canada-branch`,
      name: `${brand.legalName} — ${canada.label}`,
      url: `${cleanBase}/contact`,
      image: `${cleanBase}/media/og-image.jpg`,
      telephone: canada.phone,
      email: contact.email,
      parentOrganization: { '@id': `${cleanBase}/#organization` },
      address: {
        '@type': 'PostalAddress',
        streetAddress: '725 Queens Ave',
        addressLocality: 'Victoria',
        addressRegion: 'BC',
        postalCode: 'V8T 1M2',
        addressCountry: 'CA',
      },
    },
    {
      '@type': 'WebSite',
      '@id': `${cleanBase}/#website`,
      url: `${cleanBase}/`,
      name: brand.legalName,
      publisher: { '@id': `${cleanBase}/#organization` },
      inLanguage: 'en',
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${cleanBase}/track?number={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': routePath === '/contact' ? 'ContactPage' : routePath === '/about' ? 'AboutPage' : 'WebPage',
      '@id': `${canonicalUrl}#webpage`,
      url: canonicalUrl,
      name: meta.title,
      description: meta.description,
      isPartOf: { '@id': `${cleanBase}/#website` },
      about: { '@id': `${cleanBase}/#organization` },
      inLanguage: 'en',
    },
  ];

  if (routePath !== '/') {
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${canonicalUrl}#breadcrumb`,
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: `${cleanBase}/`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: meta.label,
          item: canonicalUrl,
        },
      ],
    });
  }

  if (routePath === '/' || routePath === '/services') {
    graph.push({
      '@type': 'Service',
      '@id': `${cleanBase}/#courier-services`,
      serviceType: 'International Courier Services',
      provider: { '@id': `${cleanBase}/#organization` },
      areaServed: 'Worldwide',
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: 'Wera International Courier Services',
        itemListElement: services.map((s) => ({
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Service',
            name: s.title,
            description: s.description,
          },
        })),
      },
    });
  }

  if (routePath === '/' || routePath === '/faq') {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${cleanBase}/#faq`,
      mainEntity: faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.a,
        },
      })),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
