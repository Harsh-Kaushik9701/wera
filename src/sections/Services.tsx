import { useRef, type PointerEvent } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { courierPartners, services, type Service } from '../config/site';
import { SmartImage } from '../components/ui/SmartImage';
import { RevealText } from '../components/ui/Reveal';
import { gsap, useGSAP } from '../lib/gsap';
import { prefillQuote } from '../lib/api';
import { useSmoothScroll } from '../lib/smooth-scroll';
import { useFinePointer, useReducedMotion } from '../lib/hooks';

const layout = [
  'md:col-span-2 lg:col-span-7 lg:row-span-2 min-h-[420px] lg:min-h-0',
  'lg:col-span-5',
  'lg:col-span-5',
  'lg:col-span-4',
  'lg:col-span-4',
  'md:col-span-2 lg:col-span-4',
];

function ServiceCard({ s, index }: { s: Service; index: number }) {
  const fine = useFinePointer();
  const reduce = useReducedMotion();
  const tilt = fine && !reduce;
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rx = useSpring(useTransform(my, [0, 1], [5, -5]), { stiffness: 160, damping: 18 });
  const ry = useSpring(useTransform(mx, [0, 1], [-6, 6]), { stiffness: 160, damping: 18 });
  const glowX = useTransform(mx, (v) => `${v * 100}%`);
  const glowY = useTransform(my, (v) => `${v * 100}%`);
  const glow = useTransform(
    [glowX, glowY],
    ([x, y]) => `radial-gradient(420px circle at ${x} ${y}, rgba(212,175,55,0.16), transparent 60%)`,
  );
  const { scrollTo } = useSmoothScroll();
  const Icon = s.icon;
  const big = index === 0;

  const onMove = (e: PointerEvent<HTMLElement>) => {
    if (!tilt) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width);
    my.set((e.clientY - r.top) / r.height);
  };
  const reset = () => {
    mx.set(0.5);
    my.set(0.5);
  };

  return (
    <motion.article
      data-card
      onPointerMove={onMove}
      onPointerLeave={reset}
      style={tilt ? { rotateX: rx, rotateY: ry, transformPerspective: 1100 } : undefined}
      className={`group bg-navy relative isolate flex min-h-[330px] flex-col justify-end overflow-hidden rounded-[26px] text-white lg:min-h-0 ${layout[index] ?? ''}`}
    >
      <SmartImage
        src={s.image}
        alt={s.alt}
        width={big ? 1400 : 900}
        sizes={big ? '(min-width:1024px) 58vw, 100vw' : '(min-width:1024px) 34vw, 100vw'}
        className="absolute inset-0 -z-20 h-full w-full transition-transform duration-[1400ms] ease-[var(--ease-premium)] group-hover:scale-[1.07]"
      />
      <div className="from-midnight via-midnight/60 to-midnight/5 absolute inset-0 -z-10 bg-gradient-to-t transition-opacity duration-700 group-hover:opacity-90" />
      {tilt && (
        <motion.div
          className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-500 group-hover:opacity-100"
          style={{ background: glow }}
        />
      )}
      <span className="gold-border" aria-hidden />

      <div className="flex items-start justify-between p-6 sm:p-7">
        <span className="bg-midnight/30 grid h-11 w-11 place-items-center rounded-full border border-white/20 backdrop-blur-md">
          <Icon className="text-gold-light h-5 w-5" strokeWidth={1.6} aria-hidden />
        </span>
        <span className="font-display text-xs font-medium tracking-[0.2em] text-white/50">
          {String(index + 1).padStart(2, '0')}
        </span>
      </div>

      <div className="mt-auto p-6 pt-0 sm:p-7 sm:pt-0">
        <h3
          className={`font-display leading-tight font-semibold ${big ? 'text-[clamp(1.7rem,2.6vw,2.5rem)]' : 'text-[1.35rem]'}`}
        >
          {s.title}
        </h3>
        <p className={`mt-3 text-white/70 ${big ? 'max-w-md text-base' : 'text-[0.92rem]'} leading-relaxed`}>{s.description}</p>
        <a
          href="#quote"
          onClick={(e) => {
            e.preventDefault();
            prefillQuote(s.quoteType);
            scrollTo('#quote');
          }}
          className="mt-6 inline-flex items-center gap-3 text-sm font-semibold text-white"
          aria-label={`Enquire about ${s.title}`}
        >
          <span className="group-hover:border-gold group-hover:bg-gold relative grid h-10 w-10 place-items-center overflow-hidden rounded-full border border-white/25 transition-colors duration-500">
            <ArrowUpRight
              className="h-4 w-4 transition-transform duration-500 ease-[var(--ease-premium)] group-hover:translate-x-6 group-hover:-translate-y-6"
              aria-hidden
            />
            <ArrowUpRight
              className="text-midnight absolute h-4 w-4 -translate-x-6 translate-y-6 transition-transform duration-500 ease-[var(--ease-premium)] group-hover:translate-x-0 group-hover:translate-y-0"
              aria-hidden
            />
          </span>
          <span className="relative">
            Enquire now
            <span className="bg-gold absolute -bottom-1 left-0 h-px w-full origin-left scale-x-0 transition-transform duration-500 group-hover:scale-x-100" />
          </span>
        </a>
      </div>
    </motion.article>
  );
}

export function Services() {
  const grid = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('[data-card]', {
          y: 80,
          autoAlpha: 0,
          clipPath: 'inset(12% 0% 0% 0% round 26px)',
          duration: 1.3,
          ease: 'expo.out',
          stagger: 0.1,
          scrollTrigger: { trigger: grid.current, start: 'top 80%', once: true },
        });
      });
      return () => mm.revert();
    },
    { scope: grid },
  );

  return (
    <section id="services" aria-labelledby="services-title" className="relative bg-white pt-24 pb-24 md:pt-32 md:pb-32">
      <div className="container-site">
        <div className="grid gap-8 md:grid-cols-[1.3fr_1fr] md:items-end">
          <div>
            <p className="eyebrow text-gold-deep">Our Courier Services</p>
            <RevealText
              id="services-title"
              lines={['Courier services for', 'every kind of shipment.']}
              className="h-section text-navy mt-5"
            />
          </div>
          <p className="lead text-mist max-w-md md:justify-self-end">
            Whether it’s a single document or regular business consignments, choose the service that fits — we’ll confirm the
            details for your destination.
          </p>
        </div>

        <div ref={grid} className="mt-14 grid gap-4 md:grid-cols-2 md:gap-5 lg:auto-rows-[minmax(290px,auto)] lg:grid-cols-12">
          {services.map((s, i) => (
            <ServiceCard key={s.id} s={s} index={i} />
          ))}
        </div>

        <div className="border-ink/8 mt-12 flex flex-col gap-4 border-t pt-8 sm:flex-row sm:items-center sm:gap-8">
          <p className="text-mist max-w-xs text-sm">We book your shipments with leading international carriers:</p>
          <ul className="flex flex-wrap gap-2.5" aria-label="Courier partners">
            {courierPartners.map((c) => (
              <li
                key={c}
                className="font-display text-navy border-ink/12 rounded-full border px-5 py-2 text-sm font-semibold tracking-wide"
              >
                {c}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
