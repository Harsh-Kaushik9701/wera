import { useRef } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { media } from '../config/site';
import { gsap, useGSAP } from '../lib/gsap';
import { SmartImage } from '../components/ui/SmartImage';
import { Button } from '../components/ui/Button';
import { useSmoothScroll } from '../lib/smooth-scroll';

const clouds = [
  { top: '14%', w: '46vw', h: '14vw', dur: 95, delay: -20, o: 0.35 },
  { top: '52%', w: '60vw', h: '16vw', dur: 120, delay: -70, o: 0.28 },
  { top: '30%', w: '38vw', h: '10vw', dur: 80, delay: -45, o: 0.22 },
  { top: '70%', w: '70vw', h: '18vw', dur: 140, delay: -10, o: 0.3 },
];

export function Hero({ ready }: { ready: boolean }) {
  const root = useRef<HTMLElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const { scrollTo } = useSmoothScroll();

  // Intro timeline + scroll-out parallax + mouse parallax
  useGSAP(
    () => {
      if (!ready) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
        tl.from('[data-hero-media]', { scale: 1.18, duration: 2.4, ease: 'power2.out' }, 0)
          .from('[data-hero-line]', { scaleX: 0, duration: 1.4, stagger: 0.12, transformOrigin: 'left center' }, 0.2)
          .from('[data-hero-eyebrow]', { y: 20, autoAlpha: 0, duration: 1 }, 0.35)
          .from('.hero-word', { yPercent: 115, rotate: 3, duration: 1.3, stagger: 0.06 }, 0.45)
          .from('[data-hero-fade]', { y: 26, autoAlpha: 0, duration: 1.1, stagger: 0.1 }, 0.9);

        // Scroll-out: media drifts slower than content (cinematic depth)
        gsap.to(mediaRef.current, {
          yPercent: 18,
          ease: 'none',
          scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true },
        });
        gsap.to(contentRef.current, {
          yPercent: -12,
          autoAlpha: 0.15,
          ease: 'none',
          scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true },
        });
      });

      // Mouse-responsive parallax (desktop only)
      mm.add('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
        const layer = root.current!.querySelector<HTMLElement>('[data-parallax-media]')!;
        const clouds = root.current!.querySelector<HTMLElement>('[data-parallax-clouds]')!;
        const mx = gsap.quickTo(layer, 'x', { duration: 1.4, ease: 'power3.out' });
        const my = gsap.quickTo(layer, 'y', { duration: 1.4, ease: 'power3.out' });
        const cx = gsap.quickTo(clouds, 'x', { duration: 1.8, ease: 'power3.out' });
        const cy = gsap.quickTo(clouds, 'y', { duration: 1.8, ease: 'power3.out' });
        const onMove = (e: PointerEvent) => {
          const nx = e.clientX / window.innerWidth - 0.5;
          const ny = e.clientY / window.innerHeight - 0.5;
          mx(nx * -22);
          my(ny * -14);
          cx(nx * -48);
          cy(ny * -24);
        };
        window.addEventListener('pointermove', onMove);
        return () => window.removeEventListener('pointermove', onMove);
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [ready] },
  );

  const line1 = 'Beyond Borders.'.split(' ');
  const line2 = 'Delivered with Confidence.'.split(' ');

  return (
    <section
      id="home"
      ref={root}
      aria-labelledby="hero-title"
      className="bg-midnight relative isolate flex min-h-[100svh] items-end overflow-hidden pt-28 pb-36 text-white sm:pb-40 md:items-center md:pt-36 md:pb-32 [@media(max-height:520px)]:pt-24 [@media(max-height:520px)]:pb-32"
    >
      {/* Media */}
      <div ref={mediaRef} className="absolute inset-0 -z-20">
        <div data-parallax-media className="absolute -inset-[4%]">
          <div data-hero-media className="absolute inset-0">
            <div className="aircraft-bob absolute inset-0">
              {media.heroVideo ? (
                <video
                  className="h-full w-full object-cover"
                  src={media.heroVideo}
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  poster={media.heroImage}
                  aria-hidden
                />
              ) : (
                <SmartImage
                  src={media.heroImage}
                  alt={media.heroAlt}
                  priority
                  fallbackIcon={false}
                  width={2200}
                  className="ken-burns h-full w-full"
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Moving clouds */}
      <div data-parallax-clouds className="pointer-events-none absolute -inset-[6%] -z-10 opacity-80" aria-hidden>
        {clouds.map((c, i) => (
          <span
            key={i}
            className="cloud"
            style={{
              top: c.top,
              width: c.w,
              height: c.h,
              opacity: c.o,
              animationDuration: `${c.dur}s`,
              animationDelay: `${c.delay}s`,
            }}
          />
        ))}
      </div>

      {/* Cinematic overlay */}
      <div
        className="from-midnight via-midnight/55 to-midnight/25 pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t"
        aria-hidden
      />
      <div
        className="from-midnight/85 via-midnight/30 pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r to-transparent"
        aria-hidden
      />
      <div className="grain pointer-events-none absolute inset-0 -z-10" aria-hidden />

      {/* Gold flight path */}
      <svg
        className="pointer-events-none absolute inset-0 -z-10 hidden h-full w-full md:block"
        viewBox="0 0 1440 800"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden
      >
        <defs>
          <linearGradient id="hero-path" x1="0" x2="1">
            <stop offset="0" stopColor="#D4AF37" stopOpacity="0" />
            <stop offset=".5" stopColor="#D4AF37" stopOpacity=".55" />
            <stop offset="1" stopColor="#E8CD73" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M -40 520 C 380 300, 820 220, 1500 90"
          fill="none"
          stroke="url(#hero-path)"
          strokeWidth="1"
          strokeDasharray="3 7"
        />
      </svg>
      <div className="pointer-events-none absolute top-0 left-0 -z-10 hidden h-full w-full md:block" aria-hidden>
        <svg viewBox="0 0 1440 800" preserveAspectRatio="xMidYMid slice" className="h-full w-full overflow-visible">
          <g className="flight-dot">
            <circle r="9" fill="#D4AF37" opacity=".18" />
            <circle r="3" fill="#E8CD73" />
          </g>
        </svg>
      </div>

      {/* Content */}
      <div ref={contentRef} className="container-site relative">
        <div className="max-w-4xl">
          <div data-hero-eyebrow className="eyebrow text-gold-light">
            International Courier Services
          </div>
          <h1
            id="hero-title"
            className="font-display mt-6 text-[clamp(2.3rem,7.6vw,6.6rem)] leading-[0.98] font-semibold tracking-[-0.035em]"
          >
            <span className="reveal-line">
              {line1.map((w, i) => (
                <span key={i} className="hero-word reveal-word">
                  {w}
                  {i < line1.length - 1 ? ' ' : ''}
                </span>
              ))}
            </span>
            <span className="reveal-line">
              {line2.map((w, i) => (
                <span key={i} className={`hero-word reveal-word ${w.startsWith('Confidence') ? 'text-gold' : ''}`}>
                  {w}
                  {i < line2.length - 1 ? ' ' : ''}
                </span>
              ))}
            </span>
          </h1>
          <div className="mt-6 flex items-center gap-4 sm:mt-8" aria-hidden>
            <span data-hero-line className="bg-gold h-px w-24" />
            <span data-hero-line className="bg-gold/40 h-px w-10" />
          </div>
          <p data-hero-fade className="lead mt-5 max-w-xl text-white/75 sm:mt-7">
            Connecting people and businesses through reliable international courier solutions. From your doorstep to destinations
            around the world.
          </p>
          <div
            data-hero-fade
            className="mt-8 flex flex-col items-stretch gap-3 min-[420px]:flex-row min-[420px]:flex-wrap min-[420px]:items-center sm:mt-10 sm:gap-4"
          >
            <Button href="#quote" size="lg" wrapClassName="block min-[420px]:inline-block" className="w-full min-[420px]:w-auto">
              Get a Shipping Quote <ArrowUpRight className="h-4 w-4" aria-hidden />
            </Button>
            <Button
              href="#services"
              variant="ghost-light"
              size="lg"
              wrapClassName="block min-[420px]:inline-block"
              className="w-full min-[420px]:w-auto"
            >
              Explore Our Services <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </div>
      </div>

      {/* Scroll indicator */}
      <button
        type="button"
        onClick={() => scrollTo('#services')}
        data-hero-fade
        className="hover:text-gold-light absolute right-6 bottom-36 hidden flex-col items-center gap-3 text-[0.65rem] font-semibold tracking-[0.3em] text-white/60 uppercase transition md:flex lg:right-12 lg:bottom-32 [@media(max-height:620px)]:hidden"
        aria-label="Scroll to services"
      >
        <span className="relative h-11 w-6 rounded-full border border-white/35">
          <span className="scroll-dot bg-gold absolute top-2 left-1/2 h-2 w-[3px] -translate-x-1/2 rounded-full" />
        </span>
        <span className="[writing-mode:vertical-rl]">Scroll</span>
      </button>
    </section>
  );
}
