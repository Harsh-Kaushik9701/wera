# Wera International Courier Services — Website

Single-page, animated marketing site for **Wera — Next Era of International Courier Services**.

**Stack:** React 19 · TypeScript · Vite 8 · Tailwind CSS v4 · GSAP 3.15 + ScrollTrigger (all GSAP plugins are now free for commercial use) · Lenis smooth scroll · Three.js via React Three Fiber + drei · Motion (Framer Motion) · Lucide icons · self-hosted Sora + Manrope variable fonts.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build → dist/
npm run preview    # serve the production build
npm run format     # Prettier + Tailwind class sorting
```

Node 20+ recommended. `dist/` is a static site — deploy to Netlify, Vercel, Cloudflare Pages, S3, or any web host (`base: './'` makes it work from a sub-folder too).

---

## Before going live — checklist

Everything editable lives in **`src/config/site.ts`**. Nothing in the site invents business facts; empty values render as clearly-labelled placeholders.

| What | Where | Notes |
|---|---|---|
| **Logo** | `public/brand/` + `brand.logo` | ✅ Client logo in place (background removed, otherwise unaltered): `wera-logo-480/960.webp`, symbol crop `wera-mark.webp`, favicons and app icons. It is designed for light backgrounds, so on dark areas it sits on a white plate. A vector (SVG) master and a reversed/white version from the logo designer would improve sharpness and allow it on dark backgrounds directly. |
| **Phone, email, hours, WhatsApp** · **offices** | `contact`, `offices` | ✅ Phone, email, India office and Australia branch added. Still to confirm: opening hours (hidden until set) and that +91 77101 15199 is on WhatsApp. |
| **Social links** | `socials` | ✅ Instagram and Facebook added. |
| **Privacy Policy / Terms** | `legal` | Until set, the footer links open a small “will be published soon” dialog (no broken links). |
| **Photography** | `media`, `services[].image`, `journey[].image` | Demo images are hot-linked from Unsplash so the build looks complete. Replace with your own licensed, optimised images in `public/media/` (e.g. `'./media/hero.jpg'`). Any image that fails to load falls back to an on-brand navy panel. |
| **Hero video (optional)** | `media.heroVideo` | e.g. `'./media/hero.mp4'` — muted, looping, 6–12 s, under ~4 MB. The image is used as poster/fallback. |
| **Services** | `services` | Treated as configurable until confirmed — edit titles, copy, order, quote pre-selection. |
| **Globe routes** | `networkIllustration` | Illustrative only and labelled as such on the page. Set `hub` to your real origin; replace destinations once coverage is confirmed. |
| **FAQ copy** | `faqs` | Written to avoid unverified promises. |
| **Social preview image** | `public/media/og-image.jpg` | 1200×630, referenced in `index.html`. |

---

## Backend integrations

Copy `.env.example` → `.env` and set any of:

```
VITE_QUOTE_ENDPOINT=https://api.example.com/quote
VITE_CONTACT_ENDPOINT=https://api.example.com/contact
VITE_TRACKING_ENDPOINT=https://api.example.com/track
```

**Honesty rules built in:**

- **No endpoint →** forms say plainly *“Online submission isn’t connected yet, so your request has not been sent.”* The quote form offers *Copy summary* (and WhatsApp / email hand-off once those contacts are set).
- **Success is only shown on a 2xx response** from your server. Network errors and non-2xx responses show an error and keep the user’s input.
- **Tracking never fabricates results.** Without an endpoint it says live tracking is unavailable; the stage timeline is labelled “for reference only”.
- **No prices are shown.** The quote form collects details for a manual quotation. The only computed figure is an *indicative* volumetric weight (L×W×H ÷ 5000), labelled as to-be-confirmed.

### Quote / contact API contract
`POST` JSON. Quote body:
```json
{ "originCountry": "IN", "destCountry": "GB", "originPostal": "", "destPostal": "", "type": "Commercial goods",
  "weight": "3.2", "length": "40", "width": "30", "height": "20",
  "name": "…", "email": "…", "phone": "…", "submittedAt": "ISO date", "source": "website-quote" }
```
Contact body: `{ name, email, phone, topic, message, submittedAt, source: "website-contact" }`. Any 2xx = success.

No backend yet? Free/cheap options that accept JSON POSTs: a Netlify/Vercel/Cloudflare serverless function that emails you, Formspree, Basin, Getform, or a Google Apps Script web app. Remember CORS.

### Tracking API contract
`POST /api/track` with `{ "trackingNumber": "1Z999AA10123456784" }` (or configure `VITE_TRACKING_ENDPOINT`):
- `200` → `{ "ok": true, "data": NormalizedTrackingResponse }` containing `trackingNumber`, `carrier`, `status`, `location`, `estimatedDelivery`, and `history`.
- `400` → invalid tracking number / unsupported format (`INVALID_TRACKING_NUMBER`)
- `404` → shipment not found across matching carriers (`NOT_FOUND`)
- `429` → carrier rate limited (`RATE_LIMITED`)
- `502` / `504` → carrier auth error, API downtime, or timeout (`AUTH_ERROR`, `API_DOWNTIME`, `TIMEOUT`)
- `503` → no matching carrier credentials configured in `.env` (`CARRIER_NOT_CONFIGURED`)

#### Running the multi-carrier tracking backend locally
1. Copy `.env.example` → `.env` and fill in your backend API credentials for **FedEx**, **DHL**, **UPS**, and/or **DPD**.
2. Start both the tracking API server (`http://localhost:8787`) and Vite dev server (`http://localhost:5173`, proxying `/api/*`):
   ```bash
   npm run dev:all
   ```
   Or run the API server alone with `npm run dev:api`.

#### Adding future carriers (`ABCSTAR`, `Atlantic`, `ShipGlobal`, `M5`, `SME`)
1. Create `server/tracking/carriers/<carrier>.ts` implementing `CarrierTracker`.
2. Register the adapter in `server/tracking/registry.ts`.
3. Enable its detection rule(s) in `server/tracking/config/carrierDetection.ts`.

---

## Project structure

```
src/
  config/site.ts          ← all content, contacts, endpoints, media, routes
  lib/
    gsap.ts               GSAP + ScrollTrigger + useGSAP registration
    smooth-scroll.tsx     Lenis provider, synced to the GSAP ticker; scrollTo() for nav links
    api.ts                submit/tracking helpers, responsive Unsplash URLs, quote pre-fill event
    hooks.ts              media queries, reduced motion, in-view, WebGL detection
  components/
    Preloader.tsx         short branded intro (skipped for reduced motion)
    ui/                   Button (magnetic), RevealText/Stagger, SmartImage, Field inputs, Logo, social icons
  sections/               Header, Hero, TrackingPanel, Services, ParcelJourney, GlobalNetwork,
                          QuoteCalculator, WhyWera, About, FAQ, Contact, Footer
  three/
    JourneyScene3D.tsx    scroll-driven exploded-view scene (desktop + lighter phone mode)
    JourneyEffects.tsx    desktop-only post-processing (AO, bloom, tone mapping, vignette)
    textures.ts           procedural cardboard / Wera tape / label / bubble-wrap textures
    Globe3D.tsx           dotted-land globe (world-atlas), gold arcs, travelling particles, pulsing markers
```

Both 3D scenes are **lazy-loaded** (separate chunks), only mount near the viewport, and **pause rendering when off-screen**.

---

## Design & motion notes

What the build uses, and why — based on what’s current in late-2026 award-level sites:

- **Pinned scroll storytelling** (GSAP ScrollTrigger, `scrub` + `snap`): *From Your Doorstep to the World* pins for five stages; a 3D exploded-view stage tells the story: the parcel's layers (item, protective wrap, inner box, Wera carton) nest together, flaps fold, Wera tape seals and the label is scanned; other parcels stack under and around it inside an air container; the stack fans out onto a sorting grid with ours highlighted; finally it opens and the item rises out. Annotated labels and figure captions give it a technical-drawing feel. Stage dots are clickable. Without WebGL the stage falls back to photos.
- **Interactive dotted globe** (R3F): land sampled from Natural Earth data onto a Fibonacci sphere, fresnel atmosphere, bezier flight arcs with travelling particles, pulsing markers with hover labels, drag-to-rotate with damping on desktop, auto-spin on touch (so it never traps page scrolling).
- **Kinetic typography**: masked word-by-word heading reveals; marquee band in About.
- **Cinematic hero**: Ken-Burns drift, aircraft bob, drifting cloud layers, mouse-parallax depth on desktop, a gold flight-path with a travelling light (CSS `offset-path`), grain overlay, scroll-out parallax.
- **Micro-interactions**: magnetic CTAs, 3D-tilt service cards with cursor-tracked glow and rotating conic gold borders, arrow-swap transitions, cursor spotlight in *Why Wera*, frosted compact header with reading-progress line and spring-animated active pill, circular-reveal mobile menu.
- **Restraint**: navy/white alternation with gold as the only accent; no neon, no gradients-for-their-own-sake.

### Accessibility & performance
- Semantic landmarks, one `h1`, labelled sections, skip link, visible gold focus rings, `aria-live` status messages, accessible accordion and dialog, form errors linked via `aria-describedby`, Esc closes the menu and focus is restored.
- `prefers-reduced-motion`: Lenis off, no pinning (journey becomes a static timeline), static SVG globe, CSS animations disabled, preloader skipped.
- Phones/tablets (<1024px): the same 3D story in a sticky stage with the stage cards scrolling beneath it, rendered in a lighter phone mode (no post-processing, cheaper materials, capped resolution; the post-processing chunk is never downloaded). Phones with fewer than 4 CPU cores or under 3 GB RAM get the lightweight photo timeline instead.
- No WebGL → SVG globe fallback; journey still works without the 3D parcel.
- Self-hosted variable fonts, responsive `srcset` images, hero image `fetchpriority="high"`, everything else lazy; no horizontal overflow (verified at 390 px and 1440 px).

### Tuning
- Journey length: `end: '+=${N * 85}%'` in `ParcelJourney.tsx`.
- Smooth-scroll feel: `duration` / `easing` in `lib/smooth-scroll.tsx`.
- Globe look: dot colour/size in `dotMaterial`, arc height `lift` in `useRoutes`, rotation speed `autoRotateSpeed`.
- Brand colours/fonts: `@theme` block at the top of `src/index.css`.
