import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Logo } from './ui/Logo';

/** Short branded loading transition. Skipped entirely for reduced-motion users. */
export function Preloader({ onDone }: { onDone: () => void }) {
  const [show, setShow] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    if (!show) {
      onDone();
      return;
    }
    const min = new Promise((r) => setTimeout(r, 900));
    const fonts = (document.fonts?.ready ?? Promise.resolve()).catch(() => {});
    const cap = new Promise((r) => setTimeout(r, 1800));
    Promise.race([Promise.all([min, fonts]), cap]).then(() => setShow(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AnimatePresence onExitComplete={onDone}>
      {show && (
        <motion.div
          className="bg-midnight fixed inset-0 z-[100] grid place-items-center"
          exit={{ clipPath: 'inset(0% 0% 100% 0%)' }}
          initial={{ clipPath: 'inset(0% 0% 0% 0%)' }}
          transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
          aria-hidden
        >
          <div className="flex flex-col items-center gap-6">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            >
              <Logo tone="light" className="scale-125" />
            </motion.div>
            <div className="h-px w-40 overflow-hidden bg-white/10">
              <motion.div
                className="bg-gold h-full"
                initial={{ x: '-100%' }}
                animate={{ x: '0%' }}
                transition={{ duration: 0.9, ease: [0.65, 0, 0.35, 1] }}
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
