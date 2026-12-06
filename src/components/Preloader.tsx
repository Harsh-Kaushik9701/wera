import { useEffect } from 'react';

/**
 * Non-blocking preloader hook preserved for intro timing without hiding LCP/SSR content
 * behind a fullscreen curtain.
 */
export function Preloader({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    onDone();
  }, [onDone]);

  return null;
}
