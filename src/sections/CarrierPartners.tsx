import { carriers, showCarrierLogos } from '../config/carriers';
import { RevealText, Stagger } from '../components/ui/Reveal';
import { AirCorridorsBackdrop } from '../components/ui/SectionBackdrops';

/** "Ship with" band: the industry-standard carrier logo cloud, directly below the hero. */
export function CarrierPartners() {
  return (
    <section aria-labelledby="carriers-title" className="relative isolate overflow-hidden bg-white pt-20 pb-4 md:pt-24">
      <AirCorridorsBackdrop />
      <div className="container-site">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.5fr)] lg:items-center lg:gap-14">
          <div>
            <p className="eyebrow text-gold-deep">Our courier partners</p>
            <RevealText
              id="carriers-title"
              lines={['Your parcel travels on the', 'world’s most trusted networks.']}
              className="font-display text-navy mt-4 text-[clamp(1.6rem,2.7vw,2.4rem)] leading-[1.1] font-semibold"
            />
            <p className="text-mist mt-4 max-w-md leading-relaxed">
              Depending on your destination, timeline and budget, we book each shipment with the carrier that suits it best.
            </p>
          </div>

          <Stagger className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4" y={24} stagger={0.08}>
            {carriers.map((c) => (
              <div
                key={c.name}
                data-stagger
                className="group border-ink/8 bg-snow hover:border-gold/50 relative flex aspect-[5/4] flex-col items-center justify-center rounded-2xl border px-4 transition-[translate,background-color,border-color,box-shadow] duration-500 ease-[var(--ease-premium)] hover:-translate-y-1 hover:bg-white hover:shadow-[0_24px_50px_-28px_rgba(3,16,32,0.45)]"
              >
                <div className="grid h-14 place-items-center">
                  {showCarrierLogos ? (
                    <svg
                      viewBox={c.viewBox}
                      style={{ height: c.height }}
                      className="text-navy/70 group-hover:text-navy w-auto transition-colors duration-500"
                      fill="currentColor"
                      role="img"
                      aria-label={c.name}
                    >
                      <path d={c.path} />
                    </svg>
                  ) : (
                    <span className="font-display text-navy text-2xl font-bold tracking-tight">{c.name}</span>
                  )}
                </div>
                <span className="text-mist mt-3 text-center text-[0.72rem] leading-snug">{c.note}</span>
                <span
                  className="bg-gold absolute bottom-0 left-1/2 h-0.5 w-0 -translate-x-1/2 rounded-full transition-all duration-500 group-hover:w-10"
                  aria-hidden
                />
              </div>
            ))}
          </Stagger>
        </div>
        <p className="text-ink/35 mt-8 text-[0.68rem]">
          FedEx, DHL, UPS and DPD names and logos are trademarks of their respective owners.
        </p>
      </div>
    </section>
  );
}
