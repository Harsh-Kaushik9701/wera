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

    const offset = el && el.id === 'home' ? 0 : HEADER_OFFSET;
    const currentY = window.scrollY;
    const targetY = Math.max(0, el ? el.getBoundingClientRect().top + currentY + offset : (target as number));

    const lenis = lenisRef.current;
    if (lenis) {
      // Check if a section/tab jump crosses a pinned scroll-storytelling section (e.g. #how-it-works).
      // Skipping straight past the pinned span avoids replaying all 5 stages forward or backward.
      const isSectionJump = typeof target === 'string' && el !== null;
      const minY = Math.min(currentY, targetY);
      const maxY = Math.max(currentY, targetY);

      const crossedPinned = isSectionJump
        ? ScrollTrigger.getAll().filter((st) => {
            if (!st.pin) return false;
            const overlap = Math.min(maxY, st.end) - Math.max(minY, st.start);
            if (overlap <= 120) return false;
            // Allow normal scrolling if the user clicked "How It Works" while already inside it
            const alreadyInsideTarget = el.id === 'how-it-works' && currentY >= st.start - 100 && currentY <= st.end + 100;
            return !alreadyInsideTarget;
          })
        : [];

      if (crossedPinned.length > 0) {
        crossedPinned.forEach((st) => st.getTween(true)?.kill());
        const dir = targetY > currentY ? 1 : -1;
        const approach = Math.min(120, Math.abs(targetY - currentY));
        let preY = targetY - dir * approach;

        // If jumping UP to #how-it-works from below, keep preY above st.start so Stage 5->1 never replays.
        if (el?.id === 'how-it-works' && dir < 0) {
          const earliestStart = Math.min(...crossedPinned.map((st) => st.start));
          preY = Math.min(preY, Math.max(0, earliestStart - 4));
        }

        lenis.scrollTo(preY, { immediate: true });
        ScrollTrigger.update();
        lenis.scrollTo(targetY, { duration: 0.45 });
      } else {
        lenis.scrollTo(el ?? (target as number), { offset, duration: 0.95 });
      }
    } else {
      window.scrollTo({ top: targetY, behavior: 'auto' });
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
