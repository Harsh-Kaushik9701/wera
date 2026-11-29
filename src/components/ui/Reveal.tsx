import { useRef, type ElementType, type ReactNode } from 'react';
import { gsap, useGSAP } from '../../lib/gsap';

/**
 * Masked line-by-line word reveal on scroll. Pass `lines` as an array of strings.
 * Screen readers get the full text once via aria-label.
 */
export function RevealText({
  lines,
  as: Tag = 'h2',
  className = '',
  id,
  delay = 0,
  trigger = 'scroll',
}: {
  lines: string[];
  as?: ElementType;
  className?: string;
  id?: string;
  delay?: number;
  trigger?: 'scroll' | 'none';
}) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (trigger === 'none') return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from(ref.current!.querySelectorAll('.reveal-word'), {
          yPercent: 110,
          rotate: 2,
          duration: 1.1,
          ease: 'expo.out',
          stagger: 0.045,
          delay,
          scrollTrigger: { trigger: ref.current, start: 'top 85%', once: true },
        });
      });
      return () => mm.revert();
    },
    { scope: ref },
  );

  return (
    <Tag ref={ref} id={id} className={className} aria-label={lines.join(' ')}>
      {lines.map((line, i) => (
        <span key={i} className="reveal-line" aria-hidden>
          {line.split(' ').map((w, j) => (
            <span key={j} className="reveal-word">
              {w}
              {j < line.split(' ').length - 1 ? ' ' : ''}
            </span>
          ))}
        </span>
      ))}
    </Tag>
  );
}

/** Fades/slides children in (staggered) when scrolled into view. */
export function Stagger({
  children,
  className = '',
  selector = '[data-stagger]',
  y = 40,
  stagger = 0.08,
}: {
  children: ReactNode;
  className?: string;
  selector?: string;
  y?: number;
  stagger?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from(ref.current!.querySelectorAll(selector), {
          y,
          autoAlpha: 0,
          duration: 1,
          ease: 'power3.out',
          stagger,
          scrollTrigger: { trigger: ref.current, start: 'top 82%', once: true },
        });
      });
      return () => mm.revert();
    },
    { scope: ref },
  );
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
