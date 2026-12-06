import { useEffect, useRef, type ReactNode, type MouseEvent } from 'react';
import { gsap } from '../../lib/gsap';
import { useRouter } from '../../lib/router';

type Variant = 'gold' | 'ghost-light' | 'ghost-dark' | 'navy';

const styles: Record<Variant, string> = {
  gold: 'bg-gold text-midnight hover:bg-gold-light shadow-[0_10px_30px_-10px_rgba(212,175,55,0.6)]',
  'ghost-light': 'border border-white/25 text-white hover:border-gold hover:text-gold-light backdrop-blur-sm bg-white/[0.03]',
  'ghost-dark': 'border border-ink/15 text-ink hover:border-gold hover:text-gold-deep',
  navy: 'bg-navy text-white hover:bg-ocean',
};

type Props = {
  children: ReactNode;
  variant?: Variant;
  href?: string;
  onClick?: (e: MouseEvent) => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  className?: string;
  /** Classes for the outer (magnetic) wrapper, e.g. to make the button full-width on phones */
  wrapClassName?: string;
  magnetic?: boolean;
  size?: 'md' | 'lg' | 'sm';
  ariaLabel?: string;
};

/**
 * Pill button with an optional magnetic hover (desktop, fine pointer, motion allowed).
 * `href="#section"` scrolls smoothly to that section.
 */
export function Button({
  children,
  variant = 'gold',
  href,
  onClick,
  type = 'button',
  disabled,
  className = '',
  wrapClassName = 'inline-block',
  magnetic = true,
  size = 'md',
  ariaLabel,
}: Props) {
  const wrap = useRef<HTMLSpanElement>(null);
  const { navigate } = useRouter();

  useEffect(() => {
    const el = wrap.current;
    if (!el || !magnetic) return;
    const ok = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches;
    if (!ok) return;
    const inner = el.firstElementChild as HTMLElement;
    const xTo = gsap.quickTo(inner, 'x', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
    const yTo = gsap.quickTo(inner, 'y', { duration: 0.6, ease: 'elastic.out(1, 0.4)' });
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - (r.left + r.width / 2)) * 0.28);
      yTo((e.clientY - (r.top + r.height / 2)) * 0.38);
    };
    const leave = () => {
      xTo(0);
      yTo(0);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
    };
  }, [magnetic]);

  const sizes = { sm: 'h-10 px-4 text-[0.82rem]', md: 'h-12 px-6 text-[0.9rem]', lg: 'h-14 px-8 text-[0.95rem]' };
  const cls = `inline-flex items-center justify-center gap-2.5 rounded-full font-semibold tracking-wide whitespace-nowrap transition-[background,color,border-color,transform,opacity] duration-300 ease-[var(--ease-premium)] disabled:cursor-not-allowed disabled:opacity-50 ${sizes[size]} ${styles[variant]} ${className}`;

  const handleAnchor = (e: MouseEvent) => {
    onClick?.(e);
    if (href && (href.startsWith('#') || href.startsWith('/'))) {
      e.preventDefault();
      navigate(href);
    }
  };

  return (
    <span ref={wrap} className={`-m-1.5 p-1.5 ${wrapClassName}`}>
      {href ? (
        <a
          href={href}
          onClick={handleAnchor}
          className={cls}
          aria-label={ariaLabel}
          {...(href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        >
          {children}
        </a>
      ) : (
        <button type={type} onClick={onClick} disabled={disabled} className={cls} aria-label={ariaLabel}>
          {children}
        </button>
      )}
    </span>
  );
}
