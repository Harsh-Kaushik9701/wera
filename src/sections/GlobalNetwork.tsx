import { lazy, Suspense, useState } from 'react';
import { Info } from 'lucide-react';
import { networkIllustration } from '../config/site';
import { hasWebGL, useFinePointer, useInView, useInViewOnce, useReducedMotion } from '../lib/hooks';
import { RevealText, Stagger } from '../components/ui/Reveal';

const Globe3D = lazy(() => import('../three/Globe3D'));
const regions = [...new Set(networkIllustration.destinations.map((d) => d.region))];

/** Lightweight SVG globe — used for reduced motion, no-WebGL and while the 3D chunk loads. */
export function GlobeFallback() {
  const arcs = [
    'M250 238 C 200 140, 140 120, 108 150',
    'M250 238 C 210 120, 120 80, 70 170',
    'M250 238 C 230 190, 200 200, 186 214',
    'M250 238 C 300 210, 320 250, 330 290',
    'M250 238 C 340 200, 400 280, 410 360',
    'M250 238 C 210 220, 170 220, 160 200',
    'M250 238 C 230 300, 210 330, 200 360',
  ];
  return (
    <svg
      viewBox="0 0 500 500"
      className="h-full w-full"
      role="img"
      aria-label="Illustration of a globe with golden routes connecting destinations"
    >
      <defs>
        <radialGradient id="gf-body" cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#123f6b" />
          <stop offset=".65" stopColor="#071f3e" />
          <stop offset="1" stopColor="#031020" />
        </radialGradient>
        <radialGradient id="gf-glow" cx="50%" cy="50%" r="50%">
          <stop offset=".78" stopColor="#3a78c2" stopOpacity="0" />
          <stop offset=".92" stopColor="#3a78c2" stopOpacity=".28" />
          <stop offset="1" stopColor="#3a78c2" stopOpacity="0" />
        </radialGradient>
        <clipPath id="gf-clip">
          <circle cx="250" cy="250" r="200" />
        </clipPath>
      </defs>
      <circle cx="250" cy="250" r="240" fill="url(#gf-glow)" />
      <circle cx="250" cy="250" r="200" fill="url(#gf-body)" />
      <g clipPath="url(#gf-clip)" stroke="#9fb7d3" strokeOpacity=".14" fill="none">
        {[-60, -30, 0, 30, 60].map((l) => (
          <ellipse
            key={l}
            cx="250"
            cy={250 - l * 2.6}
            rx={200 * Math.cos((l * Math.PI) / 180)}
            ry={22 * Math.cos((l * Math.PI) / 180)}
          />
        ))}
        {[0, 30, 60, 90, 120, 150].map((m) => (
          <ellipse key={m} cx="250" cy="250" rx={Math.abs(200 * Math.cos((m * Math.PI) / 180))} ry="200" />
        ))}
      </g>
      <g fill="none" stroke="#D4AF37" strokeWidth="1.4" strokeLinecap="round">
        {arcs.map((d, i) => (
          <path key={i} d={d} className="route-dash" style={{ animationDelay: `${-i * 2}s` }} />
        ))}
      </g>
      {[
        [108, 150],
        [70, 170],
        [186, 214],
        [330, 290],
        [410, 360],
        [160, 200],
        [200, 360],
      ].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="7" fill="#D4AF37" opacity=".18" />
          <circle cx={x} cy={y} r="2.6" fill="#E8CD73" />
        </g>
      ))}
      <circle cx="250" cy="238" r="10" fill="#D4AF37" opacity=".22" />
      <circle cx="250" cy="238" r="4" fill="#F3DC8A" />
    </svg>
  );
}

export function GlobalNetwork() {
  const reduce = useReducedMotion();
  const [webgl] = useState(hasWebGL);
  const [loadRef, near] = useInViewOnce<HTMLDivElement>('400px');
  const [viewRef, inView] = useInView<HTMLDivElement>('100px');
  const [hovered, setHovered] = useState<string | null>(null);
  const fine = useFinePointer();
  const use3D = webgl && !reduce;

  return (
    <section id="network" aria-labelledby="network-title" className="bg-navy relative overflow-hidden py-24 text-white md:py-32">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_75%_50%,rgba(16,61,103,0.75),transparent_70%)]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] [mask-image:radial-gradient(70%_70%_at_50%_50%,#000,transparent)] bg-[size:72px_72px]"
        aria-hidden
      />

      <div className="container-site relative grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div>
          <p className="eyebrow text-gold-light">Global Network</p>
          <RevealText id="network-title" lines={['Connecting You', 'Across Borders.']} className="h-section mt-5" />
          <p className="lead mt-6 max-w-lg text-white/70">
            From India to the places Indian families, students and businesses send to most — across North America, Europe, the
            Middle East and Asia-Pacific. Wera makes those connections simpler, wherever your parcel needs to go.
          </p>

          <Stagger className="mt-10 space-y-4" y={16} stagger={0.05}>
            {regions.map((region) => (
              <div data-stagger key={region} className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
                <p className="text-gold-light/80 w-32 shrink-0 pt-2 text-[0.68rem] font-semibold tracking-[0.2em] uppercase">
                  {region}
                </p>
                <div className="flex flex-wrap gap-2">
                  {networkIllustration.destinations
                    .filter((d) => d.region === region)
                    .map((d) => (
                      <span
                        key={d.name}
                        className={`rounded-full border px-3.5 py-1.5 text-[0.8rem] font-medium transition-colors duration-300 ${
                          hovered === d.name ? 'border-gold bg-gold/15 text-gold-light' : 'border-white/12 text-white/70'
                        }`}
                      >
                        {d.name}
                      </span>
                    ))}
                </div>
              </div>
            ))}
          </Stagger>

          {networkIllustration.showIllustrativeNote && (
            <p className="mt-8 flex max-w-lg items-start gap-2.5 text-[0.8rem] leading-relaxed text-white/50">
              <Info className="text-gold/70 mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              Routes on the globe are illustrative. Availability, timelines and requirements vary by destination — please contact
              us to confirm service for your shipment.
            </p>
          )}
        </div>

        <div ref={loadRef} className="relative mx-auto aspect-square w-full max-w-[640px]">
          <div ref={viewRef} className="absolute inset-0">
            {use3D && near ? (
              <Suspense fallback={<GlobeFallback />}>
                <Globe3D active={inView} onHover={setHovered} />
              </Suspense>
            ) : (
              <GlobeFallback />
            )}
          </div>
          {use3D && (
            <p className="pointer-events-none absolute right-0 bottom-2 left-0 text-center text-[0.7rem] tracking-[0.2em] text-white/35 uppercase">
              {hovered
                ? `India → ${hovered}${networkIllustration.showIllustrativeNote ? ' · illustrative' : ''}`
                : fine
                  ? 'Drag to rotate · hover a marker'
                  : `${networkIllustration.destinations.length} popular destinations from India`}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
