import { brand } from '../../config/site';

/**
 * Renders the official logo when its path is set in config/site.ts.
 * Until then, shows a neutral text wordmark PLACEHOLDER (not a redesign of the logo).
 */
export function Logo({ tone = 'light', className = '' }: { tone?: 'light' | 'dark'; className?: string }) {
  const src = tone === 'light' ? brand.logoLight || brand.logoDark : brand.logoDark || brand.logoLight;
  if (src) {
    return <img src={src} alt={brand.legalName} className={`h-9 w-auto md:h-10 ${className}`} decoding="async" />;
  }
  return (
    <span
      className={`font-display inline-flex items-baseline gap-1 text-[1.55rem] leading-none font-bold tracking-[0.18em] ${
        tone === 'light' ? 'text-white' : 'text-navy'
      } ${className}`}
      aria-label={brand.legalName}
      title="Logo placeholder — set brand.logoLight / brand.logoDark in src/config/site.ts"
    >
      WERA
      <span className="bg-gold h-1.5 w-1.5 rounded-full" aria-hidden />
    </span>
  );
}
