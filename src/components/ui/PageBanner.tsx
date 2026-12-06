import { ChevronRight } from 'lucide-react';
import { ROUTES, type RoutePath } from '../../config/seo';
import { useRouter } from '../../lib/router';
import { WorldMapBackdrop } from './WorldMapBackdrop';

export function PageBanner({ route }: { route: Exclude<RoutePath, '/'> }) {
  const { navigate } = useRouter();
  const meta = ROUTES[route];

  return (
    <section className="bg-midnight relative isolate overflow-hidden pt-32 pb-16 text-white md:pt-40 md:pb-20">
      <WorldMapBackdrop tone="dark" intensity="soft" parallax={false} />
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_70%_at_20%_10%,rgba(16,61,103,0.75),transparent_70%)]"
        aria-hidden
      />
      <div className="container-site">
        <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs font-medium text-white/60">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="hover:text-gold-light transition"
          >
            Home
          </a>
          <ChevronRight className="h-3.5 w-3.5 text-white/35" aria-hidden />
          <span className="text-gold-light" aria-current="page">
            {meta.label}
          </span>
        </nav>

        {meta.eyebrow && <p className="eyebrow text-gold-light">{meta.eyebrow}</p>}
        <h1 className="font-display mt-4 max-w-3xl text-[clamp(2.2rem,5vw,4.2rem)] leading-[1.04] font-semibold">
          {meta.h1 ?? meta.label}
        </h1>
        {meta.lead && <p className="lead mt-5 max-w-2xl text-white/75">{meta.lead}</p>}
      </div>
    </section>
  );
}
