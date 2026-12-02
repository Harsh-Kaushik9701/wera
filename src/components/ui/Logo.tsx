import { brand } from '../../config/site';

const heights = { sm: 'h-8 md:h-9', md: 'h-9 md:h-11', lg: 'h-14 md:h-16', xl: 'h-20 md:h-24' };

/**
 * The client's official logo, unaltered. It is designed for light backgrounds, so when it sits on a
 * dark surface (tone="light") it is placed on a white plate rather than being recoloured.
 */
export function Logo({
  tone = 'light',
  size = 'md',
  className = '',
}: {
  tone?: 'light' | 'dark';
  size?: keyof typeof heights;
  className?: string;
}) {
  const { logo } = brand;
  const img = (
    <img
      src={logo.src}
      srcSet={`${logo.src} 1x, ${logo.src2x} 2x`}
      width={logo.width}
      height={logo.height}
      alt={brand.legalName}
      decoding="async"
      className={`${heights[size]} w-auto max-w-none select-none`}
      draggable={false}
    />
  );
  if (tone === 'dark') return <span className={`inline-flex ${className}`}>{img}</span>;
  return (
    <span
      className={`inline-flex items-center rounded-xl bg-white px-2.5 py-1 shadow-[0_6px_20px_-10px_rgba(0,0,0,0.5)] ${className}`}
    >
      {img}
    </span>
  );
}
