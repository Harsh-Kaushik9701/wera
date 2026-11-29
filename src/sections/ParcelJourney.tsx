import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { journey } from '../config/site';
import { gsap, ScrollTrigger, useGSAP } from '../lib/gsap';
import { hasWebGL, useInView, useMediaQuery, useReducedMotion } from '../lib/hooks';
import { SmartImage } from '../components/ui/SmartImage';
import { RevealText } from '../components/ui/Reveal';
import { useSmoothScroll } from '../lib/smooth-scroll';

const JourneyScene3D = lazy(() => import('../three/JourneyScene3D'));
const N = journey.length;

/* ── Desktop: pinned, scroll-scrubbed storytelling ─────────────────────────── */
function PinnedJourney() {
  const section = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const st = useRef<ScrollTrigger | null>(null);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const [webgl] = useState(hasWebGL);
  const [viewRef, inView] = useInView<HTMLDivElement>('100px');
  const { scrollTo } = useSmoothScroll();

  useGSAP(
    () => {
      st.current = ScrollTrigger.create({
        trigger: section.current,
        pin: pin.current,
        start: 'top top',
        end: `+=${N * 100}%`,
        scrub: true,
        snap: { snapTo: 1 / (N - 1), duration: { min: 0.25, max: 0.7 }, delay: 0.08, ease: 'power2.inOut' },
        onUpdate: (self) => {
          progress.current = self.progress;
          if (fill.current) fill.current.style.transform = `scaleX(${self.progress})`;
          const idx = Math.round(self.progress * (N - 1));
          if (idx !== activeRef.current) {
            activeRef.current = idx;
            setActive(idx);
          }
        },
      });
      gsap.from('[data-journey-frame]', {
        clipPath: 'inset(18% 10% 18% 10% round 32px)',
        duration: 1.4,
        ease: 'expo.out',
        scrollTrigger: { trigger: section.current, start: 'top 70%', once: true },
      });
    },
    { scope: section },
  );

  const goTo = (i: number) => {
    const s = st.current;
    if (!s) return;
    scrollTo(s.start + ((s.end - s.start) * i) / (N - 1) + 2);
  };

  return (
    <section ref={section} id="how-it-works" aria-labelledby="journey-title" className="bg-snow relative">
      <div ref={pin} className="relative h-screen min-h-[680px] overflow-hidden">
        <div ref={viewRef} className="container-site grid h-full grid-cols-12 items-center gap-10 pt-24 pb-32">
          {/* Copy */}
          <div className="col-span-5">
            <p className="eyebrow text-gold-deep">How It Works</p>
            <RevealText id="journey-title" lines={['From Your Doorstep', 'to the World.']} className="h-section text-navy mt-5" />
            <div className="relative mt-12 h-[200px]">
              {journey.map((j, i) => (
                <div
                  key={j.title}
                  aria-hidden={i !== active}
                  className="absolute inset-0 transition-all duration-700 ease-[var(--ease-premium)]"
                  style={{
                    opacity: i === active ? 1 : 0,
                    transform: `translateY(${i === active ? 0 : i < active ? -24 : 24}px)`,
                    filter: i === active ? 'none' : 'blur(4px)',
                  }}
                >
                  <p className="font-display text-gold-deep text-sm font-semibold tracking-[0.2em]">
                    STAGE {String(i + 1).padStart(2, '0')}
                  </p>
                  <h3 className="font-display text-navy mt-3 text-[clamp(1.6rem,2.4vw,2.2rem)] font-semibold">{j.title}</h3>
                  <p className="text-mist mt-3 max-w-md leading-relaxed">{j.text}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Visual: 3D exploded-view stage (photo fallback without WebGL) */}
          <div className="relative col-span-7 h-[min(70vh,660px)]">
            <div
              data-journey-frame
              className="bg-navy absolute inset-0 overflow-hidden rounded-[32px] shadow-[0_50px_100px_-50px_rgba(3,16,32,0.6)]"
            >
              {webgl ? (
                <>
                  <div
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_70%_at_50%_30%,#123f6b_0%,#061B36_60%,#031020_100%)]"
                    aria-hidden
                  />
                  <div className="absolute inset-0">
                    <Suspense fallback={null}>
                      <JourneyScene3D progress={progress} stages={N} active={inView} />
                    </Suspense>
                  </div>
                </>
              ) : (
                journey.map((j, i) => (
                  <div
                    key={j.title}
                    className="absolute inset-0 transition-[clip-path] duration-[1100ms] ease-[var(--ease-premium)]"
                    style={{ clipPath: i <= active ? 'inset(0% 0% 0% 0%)' : 'inset(100% 0% 0% 0%)', zIndex: i }}
                  >
                    <SmartImage src={j.image} alt={j.alt} width={1400} sizes="60vw" className="h-full w-full" />
                  </div>
                ))
              )}

              {/* Figure caption (technical-drawing style) */}
              <div className="pointer-events-none absolute top-6 left-6 z-10">
                <p className="text-gold-light text-[0.65rem] font-semibold tracking-[0.3em] uppercase">
                  Fig. {String(active + 1).padStart(2, '0')} — Exploded view
                </p>
                <p
                  key={active}
                  className="font-display mt-1.5 text-lg font-semibold text-white motion-safe:animate-[fadeUp_.6s_var(--ease-premium)]"
                >
                  {journey[active].fig}
                </p>
              </div>
              <div className="bg-midnight/50 absolute right-6 bottom-6 z-10 flex items-center gap-3 rounded-full border border-white/15 px-4 py-2 text-xs font-semibold tracking-wider text-white backdrop-blur-md">
                <span className="text-gold-light">{String(active + 1).padStart(2, '0')}</span>
                <span className="h-px w-6 bg-white/30" />
                <span>{journey[active].title}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Progress indicator */}
        <div className="absolute inset-x-0 bottom-8 z-30">
          <div className="container-site">
            <div className="relative">
              <div className="bg-navy/12 absolute top-[7px] right-0 left-0 h-px" />
              <div
                ref={fill}
                className="bg-gold absolute top-[7px] right-0 left-0 h-px origin-left"
                style={{ transform: 'scaleX(0)' }}
              />
              <ol className="relative flex justify-between">
                {journey.map((j, i) => (
                  <li key={j.title} className={i === 0 ? 'text-left' : i === N - 1 ? 'text-right' : 'text-center'}>
                    <button
                      type="button"
                      onClick={() => goTo(i)}
                      className={`group flex flex-col gap-3 ${i === 0 ? 'items-start' : i === N - 1 ? 'items-end' : 'items-center'}`}
                      aria-label={`Go to stage ${i + 1}: ${j.title}`}
                      aria-current={i === active ? 'step' : undefined}
                    >
                      <span
                        className={`h-[15px] w-[15px] rounded-full border-2 transition-all duration-500 ${
                          i <= active ? 'border-gold bg-gold shadow-[0_0_0_5px_rgba(212,175,55,0.18)]' : 'border-navy/25 bg-snow'
                        }`}
                      />
                      <span
                        className={`text-xs font-semibold tracking-wide transition ${i === active ? 'text-navy' : 'text-navy/45 group-hover:text-navy/80'}`}
                      >
                        {j.title}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── Mobile / reduced motion: lightweight stacked timeline ─────────────────── */
function StackedJourney() {
  const section = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();

  useGSAP(
    () => {
      if (reduce) return;
      gsap.fromTo(
        '[data-line-fill]',
        { scaleY: 0 },
        { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '[data-line]', start: 'top 70%', end: 'bottom 70%', scrub: true } },
      );
      gsap.utils
        .toArray<HTMLElement>('[data-step]')
        .forEach((el) =>
          gsap.from(el, { y: 50, autoAlpha: 0, duration: 1, scrollTrigger: { trigger: el, start: 'top 85%', once: true } }),
        );
    },
    { scope: section, dependencies: [reduce] },
  );

  return (
    <section ref={section} id="how-it-works" aria-labelledby="journey-title" className="bg-snow py-24">
      <div className="container-site">
        <p className="eyebrow text-gold-deep">How It Works</p>
        <RevealText id="journey-title" lines={['From Your Doorstep', 'to the World.']} className="h-section text-navy mt-5" />
        <ol data-line className="relative mt-14 space-y-12 pl-10">
          <span className="bg-navy/12 absolute top-2 bottom-2 left-[7px] w-px" aria-hidden />
          <span data-line-fill className="bg-gold absolute top-2 bottom-2 left-[7px] w-px origin-top" aria-hidden />
          {journey.map((j, i) => (
            <li key={j.title} data-step className="relative">
              <span className="border-gold bg-snow absolute top-1 -left-10 h-[15px] w-[15px] rounded-full border-2" aria-hidden />
              <p className="font-display text-gold-deep text-xs font-semibold tracking-[0.2em]">
                STAGE {String(i + 1).padStart(2, '0')}
              </p>
              <h3 className="font-display text-navy mt-2 text-2xl font-semibold">{j.title}</h3>
              <p className="text-mist mt-2 leading-relaxed">{j.text}</p>
              <div className="bg-navy mt-5 aspect-[16/10] overflow-hidden rounded-2xl">
                <SmartImage src={j.image} alt={j.alt} width={900} sizes="100vw" className="h-full w-full" />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function ParcelJourney() {
  const desktop = useMediaQuery('(min-width: 1024px) and (min-height: 620px)');
  const reduce = useReducedMotion();
  const pinned = desktop && !reduce;
  // Recalculate other triggers when switching layouts
  useEffect(() => {
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [pinned]);
  return pinned ? <PinnedJourney /> : <StackedJourney />;
}
