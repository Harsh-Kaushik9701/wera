import { useState, type ImgHTMLAttributes } from 'react';
import { Package } from 'lucide-react';
import { imgSrcSet, imgUrl } from '../../lib/api';

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  src: string;
  alt: string;
  width?: number;
  priority?: boolean;
  fallbackIcon?: boolean;
};

/** Responsive, lazy image with an on-brand fallback if the file is missing. */
export function SmartImage({
  src,
  alt,
  width = 1600,
  priority,
  fallbackIcon = true,
  className = '',
  sizes = '100vw',
  ...rest
}: Props) {
  const [failed, setFailed] = useState(!src);
  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`grid place-items-center bg-[radial-gradient(120%_90%_at_30%_20%,#103D67_0%,#061B36_55%,#031020_100%)] ${className}`}
      >
        {fallbackIcon && <Package className="text-gold/40 h-10 w-10" strokeWidth={1.2} aria-hidden />}
      </div>
    );
  }
  return (
    <img
      src={imgUrl(src, width)}
      srcSet={imgSrcSet(src)}
      sizes={sizes}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : 'auto'}
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
      {...rest}
    />
  );
}
