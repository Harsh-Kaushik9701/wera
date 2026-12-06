import { useId } from 'react';
import { carriers, showCarrierLogos, type Carrier } from '../config/carriers';
import { RevealText, Stagger } from '../components/ui/Reveal';
import { AirCorridorsBackdrop } from '../components/ui/SectionBackdrops';

const UPS_SHIELD_BACKING =
  'M22.12 2.295v11.723c0 2.516-.94 4.645-2.765 6.111-1.549 1.3-6.332 3.429-7.355 3.871-1.023-.442-5.806-2.571-7.355-3.843-1.797-1.465-2.765-3.594-2.765-6.111V2.295C4.756.747 8.074 0 12 0s7.244.747 10.12 2.295z';

function CarrierLogo({ carrier }: { carrier: Carrier }) {
  const uid = useId().replace(/:/g, '');

  if (carrier.id === 'fedex') {
    return (
      <svg
        viewBox={carrier.viewBox}
        style={{ height: carrier.height }}
        className="w-auto transition-transform duration-500 ease-[var(--ease-premium)] group-hover:scale-[1.04]"
        role="img"
        aria-label={carrier.name}
      >
        <defs>
          <clipPath id={`${uid}-fed`}>
            <rect x="0" y="8" width="10.84" height="8" />
          </clipPath>
          <clipPath id={`${uid}-ex`}>
            <rect x="10.84" y="8" width="13.5" height="8" />
          </clipPath>
        </defs>
        <path d={carrier.path} fill="#4D148C" clipPath={`url(#${uid}-fed)`} />
        <path d={carrier.path} fill="#FF6600" clipPath={`url(#${uid}-ex)`} />
      </svg>
    );
  }

  if (carrier.id === 'dhl') {
    return (
      <div className="rounded-lg bg-[#FFCC00] px-3.5 py-2 shadow-[inset_0_0_0_1px_rgba(212,5,17,0.08)] transition-transform duration-500 ease-[var(--ease-premium)] group-hover:scale-[1.04]">
        <svg
          viewBox={carrier.viewBox}
          style={{ height: carrier.height }}
          className="block w-auto"
          fill="#D40511"
          role="img"
          aria-label={carrier.name}
        >
          <path d={carrier.path} />
        </svg>
      </div>
    );
  }

  if (carrier.id === 'ups') {
    return (
      <svg
        viewBox={carrier.viewBox}
        style={{ height: carrier.height }}
        className="w-auto transition-transform duration-500 ease-[var(--ease-premium)] group-hover:scale-[1.04]"
        role="img"
        aria-label={carrier.name}
      >
        <path d={UPS_SHIELD_BACKING} fill="#FFB500" />
        <path d={carrier.path} fill="#351C15" />
      </svg>
    );
  }

  // DPD: signature crimson cube + lowercase wordmark
  return (
    <div
      className="flex items-center gap-2 transition-transform duration-500 ease-[var(--ease-premium)] group-hover:scale-[1.04]"
      role="img"
      aria-label={carrier.name}
    >
      <svg viewBox={carrier.viewBox} style={{ height: carrier.height }} className="w-auto" fill="#DC0032" aria-hidden>
        <path d={carrier.path} />
      </svg>
      <span className="font-display text-[1.65rem] leading-none font-bold tracking-tight text-[#414042]">dpd</span>
    </div>
  );
}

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
                    <CarrierLogo carrier={c} />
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
