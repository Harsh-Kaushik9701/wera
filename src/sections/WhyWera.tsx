import { useRef, type PointerEvent } from 'react';
import { reasons } from '../config/site';
import { RevealText, Stagger } from '../components/ui/Reveal';
import { OrbitalRadarBackdrop } from '../components/ui/SectionBackdrops';

export function WhyWera() {
  const grid = useRef<HTMLDivElement>(null);

  // Soft spotlight that follows the cursor across the grid
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = grid.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  };

  return (
    <section
      id="why-wera"
      aria-labelledby="why-title"
      className="bg-midnight relative isolate overflow-hidden py-24 text-white md:py-32"
    >
      <OrbitalRadarBackdrop />
      <div className="grain pointer-events-none absolute inset-0" aria-hidden />
      <div className="container-site relative">
        <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-end">
          <div>
            <p className="eyebrow text-gold-light">Why Choose Wera</p>
            <RevealText id="why-title" lines={['Built around the', 'way you ship.']} className="h-section mt-5" />
          </div>
          <p className="lead max-w-md text-white/65 lg:justify-self-end">
            Sending something abroad should feel simple and well looked after. These are the principles behind every Wera
            shipment.
          </p>
        </div>

        <div
          ref={grid}
          onPointerMove={onMove}
          className="group/grid relative mt-16 overflow-hidden rounded-[28px] border border-white/10"
          style={{ ['--mx' as string]: '50%', ['--my' as string]: '50%' }}
        >
          <Stagger className="relative grid gap-px bg-white/10 sm:grid-cols-2 lg:grid-cols-3" y={30}>
            {reasons.map((r, i) => {
              const Icon = r.icon;
              return (
                <article data-stagger key={r.title} className="group bg-midnight relative p-8 sm:p-10">
                  <span
                    className="bg-gold absolute top-0 left-0 h-px w-0 transition-all duration-700 ease-[var(--ease-premium)] group-hover:w-full"
                    aria-hidden
                  />
                  <div className="flex items-center justify-between">
                    <span className="border-gold/30 text-gold grid h-12 w-12 place-items-center rounded-full border transition-transform duration-700 ease-[var(--ease-premium)] group-hover:-translate-y-1 group-hover:rotate-[-8deg]">
                      <Icon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
                    </span>
                    <span className="font-display text-xs tracking-[0.2em] text-white/30">{String(i + 1).padStart(2, '0')}</span>
                  </div>
                  <h3 className="font-display mt-8 text-xl font-semibold">{r.title}</h3>
                  <p className="mt-3 leading-relaxed text-white/60">{r.text}</p>
                </article>
              );
            })}
          </Stagger>
          <div
            className="pointer-events-none absolute inset-0 z-10 opacity-0 transition-opacity duration-500 group-hover/grid:opacity-100"
            style={{ background: 'radial-gradient(520px circle at var(--mx) var(--my), rgba(212,175,55,0.09), transparent 60%)' }}
            aria-hidden
          />
        </div>
      </div>
    </section>
  );
}
