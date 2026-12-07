import { useRef } from 'react';
import { Check } from 'lucide-react';
import { media, brand } from '../config/site';
import { gsap, useGSAP } from '../lib/gsap';
import { SmartImage } from '../components/ui/SmartImage';
import { RevealText, Stagger } from '../components/ui/Reveal';
import { LogisticsBlueprintBackdrop } from '../components/ui/SectionBackdrops';

const commitments = [
  'Clear, honest information before you book',
  'Guidance on packing, paperwork and restrictions',
  'Responsive support from booking to delivery',
  'Careful handling at every hand-off',
];

const marquee = ['Documents', 'Personal Parcels', 'Business Shipments', 'E-commerce Orders', 'Door-to-Door', 'Express Parcels'];

export function About() {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          '[data-about-img]',
          { yPercent: -8 },
          {
            yPercent: 8,
            ease: 'none',
            scrollTrigger: { trigger: '[data-about-frame]', start: 'top bottom', end: 'bottom top', scrub: true },
          },
        );
        gsap.from('[data-about-frame]', {
          clipPath: 'inset(0% 0% 100% 0% round 28px)',
          duration: 1.6,
          ease: 'expo.inOut',
          scrollTrigger: { trigger: '[data-about-frame]', start: 'top 80%', once: true },
        });
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      id="about"
      aria-labelledby="about-title"
      className="relative isolate overflow-hidden bg-white pt-24 md:pt-32"
    >
      <LogisticsBlueprintBackdrop />
      <div className="container-site grid items-center gap-14 lg:grid-cols-2 lg:gap-20">
        <div className="relative">
          <div
            className="border-gold/60 absolute -top-5 -left-5 hidden h-40 w-40 rounded-tl-[32px] border-t border-l md:block"
            aria-hidden
          />
          <div
            data-about-frame
            className="bg-navy relative aspect-[4/5] overflow-hidden rounded-[28px] sm:aspect-[16/11] lg:aspect-[4/5]"
          >
            <div data-about-img className="absolute inset-x-0 -inset-y-[10%]">
              <SmartImage
                src={media.about}
                alt={media.aboutAlt}
                width={1200}
                sizes="(min-width:1024px) 45vw, 100vw"
                className="h-full w-full"
              />
            </div>
            <div className="from-midnight/70 absolute inset-0 bg-gradient-to-t via-transparent to-transparent" />
            <p className="font-display absolute bottom-6 left-6 max-w-[16rem] text-lg leading-snug font-semibold text-white">
              {brand.tagline}
            </p>
          </div>
        </div>

        <div>
          <p className="eyebrow text-gold-deep">About Wera</p>
          <RevealText
            id="about-title"
            lines={['A New Era of', 'International', 'Courier Services.']}
            className="h-section text-navy mt-5"
          />
          <p className="lead text-mist mt-7">
            Wera is a customer-focused international courier brand committed to making cross-border shipping simpler and more
            convenient for individuals and businesses. We operate from our office in Punjab, India and our branches in Queensland,
            Australia and Victoria, Canada, and book shipments with FedEx, DHL, UPS and DPD.
          </p>
          <div className="border-gold bg-snow mt-8 rounded-2xl border-l-2 p-6">
            <p className="text-gold-deep text-[0.7rem] font-semibold tracking-[0.25em] uppercase">Our mission</p>
            <p className="font-display text-navy mt-2 text-lg leading-snug font-medium">
              To take the uncertainty out of sending things abroad — with clear guidance, careful handling and people who care
              about your shipment as much as you do.
            </p>
          </div>
          <Stagger className="mt-8 grid gap-3 sm:grid-cols-2" y={20}>
            {commitments.map((c) => (
              <p data-stagger key={c} className="text-ink/80 flex items-start gap-3 text-[0.95rem]">
                <span className="bg-gold/15 text-gold-deep mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full">
                  <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
                </span>
                {c}
              </p>
            ))}
          </Stagger>
        </div>
      </div>

      {/* Kinetic marquee */}
      <div className="border-ink/8 mt-24 overflow-hidden border-y py-7 md:mt-32" aria-hidden>
        <div className="marquee flex w-max gap-12 whitespace-nowrap">
          {[...marquee, ...marquee].map((m, i) => (
            <span
              key={i}
              className="font-display text-navy/[0.12] flex items-center gap-12 text-[clamp(1.8rem,4vw,3.4rem)] font-semibold"
            >
              {m}
              <span className="bg-gold/70 h-2.5 w-2.5 rounded-full" />
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
