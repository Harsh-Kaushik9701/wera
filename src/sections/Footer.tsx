import { useRef, useState, type MouseEvent } from 'react';
import { ArrowUp, X } from 'lucide-react';
import { brand, contact, legal, nav, offices, services, socials, telLink } from '../config/site';
import { Logo } from '../components/ui/Logo';
import { SocialIcon } from '../components/ui/SocialIcon';
import { useRouter } from '../lib/router';
import { useSmoothScroll } from '../lib/smooth-scroll';

export function Footer() {
  const { scrollTo } = useSmoothScroll();
  const { navigate } = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [doc, setDoc] = useState('');
  const go = (e: MouseEvent, href: string) => {
    e.preventDefault();
    navigate(href);
  };
  const openLegal = (name: string, url: string) => (e: MouseEvent) => {
    if (url) return;
    e.preventDefault();
    setDoc(name);
    dialog.current?.showModal();
  };

  return (
    <footer className="bg-midnight relative pt-20 pb-10 text-white/70">
      <div className="container-site">
        <div className="border-gold/20 grid gap-12 border-b pb-14 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1.2fr_1.2fr]">
          <div>
            <Logo tone="light" size="lg" />
            <p className="font-display mt-5 max-w-xs text-lg leading-snug text-white">{brand.tagline}</p>
            <div className="mt-6 flex gap-2">
              {socials.map((s) =>
                s.url ? (
                  <a
                    key={s.label}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    className="hover:border-gold hover:text-gold grid h-10 w-10 place-items-center rounded-full border border-white/12 transition"
                  >
                    <SocialIcon name={s.label} />
                  </a>
                ) : (
                  <span
                    key={s.label}
                    role="img"
                    aria-label={`${s.label} (link to be added)`}
                    title={`${s.label} — link to be added`}
                    className="grid h-10 w-10 place-items-center rounded-full border border-dashed border-white/12 text-white/25"
                  >
                    <SocialIcon name={s.label} />
                  </span>
                ),
              )}
            </div>
          </div>

          <nav aria-label="Footer">
            <p className="text-gold text-[0.7rem] font-semibold tracking-[0.25em] uppercase">Explore</p>
            <ul className="mt-3 grid grid-cols-2 gap-x-6 text-sm sm:block">
              {[
                ...nav,
                { label: 'Track Shipment', href: '/track' },
                { label: 'Get a Quote', href: '/quote' },
                { label: 'FAQ', href: '/faq' },
              ].map((n) => (
                <li key={n.href}>
                  <a href={n.href} onClick={(e) => go(e, n.href)} className="hover:text-gold-light inline-block py-2 transition">
                    {n.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <p className="text-gold text-[0.7rem] font-semibold tracking-[0.25em] uppercase">Courier Services</p>
            <ul className="mt-3 text-sm">
              {services.map((s) => (
                <li key={s.id}>
                  <a
                    href="/services"
                    onClick={(e) => go(e, '/services')}
                    className="hover:text-gold-light inline-block py-2 transition"
                  >
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-gold text-[0.7rem] font-semibold tracking-[0.25em] uppercase">Contact</p>
            <ul className="mt-5 space-y-4 text-sm break-words">
              <li>
                <a href={`mailto:${contact.email}`} className="hover:text-gold-light">
                  {contact.email}
                </a>
              </li>
              {offices.map((o) => (
                <li key={o.label}>
                  <span className="block text-xs font-semibold text-white/45">{o.label}</span>
                  <a href={telLink(o.phone)} className="hover:text-gold-light block">
                    {o.phone}
                  </a>
                  <span className="block text-white/55">{o.lines.join(', ')}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex flex-col gap-4 pt-8 text-xs md:flex-row md:items-center md:justify-between md:gap-6">
          <p>
            © {new Date().getFullYear()} {brand.legalName}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <a
              href={legal.privacyUrl || '#'}
              onClick={openLegal('Privacy Policy', legal.privacyUrl)}
              className="hover:text-gold-light py-2 whitespace-nowrap transition"
            >
              Privacy Policy
            </a>
            <span className="bg-gold/30 h-3 w-px" aria-hidden />
            <a
              href={legal.termsUrl || '#'}
              onClick={openLegal('Terms and Conditions', legal.termsUrl)}
              className="hover:text-gold-light py-2 whitespace-nowrap transition"
            >
              Terms and Conditions
            </a>
            <button
              type="button"
              onClick={() => scrollTo(0)}
              className="hover:border-gold hover:text-gold ml-auto grid h-11 w-11 place-items-center rounded-full border border-white/15 transition md:ml-2"
              aria-label="Back to top"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <dialog
        ref={dialog}
        className="text-ink backdrop:bg-midnight/70 m-auto w-[min(92vw,460px)] rounded-3xl bg-white p-0 backdrop:backdrop-blur-sm"
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      >
        <div className="p-7">
          <div className="flex items-start justify-between gap-4">
            <h2 className="font-display text-navy text-xl font-semibold">{doc}</h2>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="border-ink/10 grid h-9 w-9 place-items-center rounded-full border"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-mist mt-3 text-sm leading-relaxed">
            Our {doc.toLowerCase()} will be published here soon. For any questions in the meantime, please contact our team.
          </p>
        </div>
      </dialog>
    </footer>
  );
}
