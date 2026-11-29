import Lenis from 'lenis';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { gsap, ScrollTrigger } from './gsap';

type Ctx = {
  scrollTo: (target: string | number) => void;
  stop: () => void;
  start: () => void;
};

const SmoothCtx = createContext<Ctx>({ scrollTo: () => {}, stop: () => {}, start: () => {} });
export const useSmoothScroll = () => useContext(SmoothCtx);

export const HEADER_OFFSET = -76;

export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const lenis = new Lenis({ duration: 1.15, smoothWheel: true, easing: (t) => 1 - Math.pow(1 - t, 4) });
    lenisRef.current = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  const scrollTo = useCallback((target: string | number) => {
    const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : null;
    if (typeof target === 'string' && !el) return;
    const lenis = lenisRef.current;
    if (lenis) {
      lenis.scrollTo(el ?? (target as number), { offset: el && el.id === 'home' ? 0 : HEADER_OFFSET, duration: 1.4 });
    } else {
      const y = el ? el.getBoundingClientRect().top + window.scrollY + HEADER_OFFSET : (target as number);
      window.scrollTo({ top: Math.max(0, y), behavior: 'auto' });
    }
    if (typeof target === 'string' && target.startsWith('#')) history.replaceState(null, '', target);
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      scrollTo,
      stop: () => lenisRef.current?.stop(),
      start: () => lenisRef.current?.start(),
    }),
    [scrollTo],
  );

  return <SmoothCtx.Provider value={value}>{children}</SmoothCtx.Provider>;
}
