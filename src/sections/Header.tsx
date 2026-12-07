import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Menu, Package, X } from 'lucide-react';
import { nav, brand } from '../config/site';
import { Logo } from '../components/ui/Logo';
import { Button } from '../components/ui/Button';
import { useRouter } from '../lib/router';

const SECTION_HASHES = [
  { href: '/', selector: '#home' },
  { href: '/services', selector: '#services' },
  { href: '/how-it-works', selector: '#how-it-works' },
  { href: '/network', selector: '#network' },
  { href: '/about', selector: '#about' },
  { href: '/contact', selector: '#contact' },
];

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [scrollActive, setScrollActive] = useState('/');
  const progress = useRef<HTMLDivElement>(null);
  const { path, navigate } = useRouter();
  const menuBtn = useRef<HTMLButtonElement>(null);
  const firstLink = useRef<HTMLAnchorElement>(null);

  // Compact frosted state + reading progress
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (progress.current) progress.current.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Active section highlight on homepage; on dedicated routes use current path
  useEffect(() => {
    if (path !== '/') {
      setScrollActive(path);
      return;
    }
    let raf = 0;
    const compute = () => {
      raf = 0;
      const line = window.innerHeight * 0.45;
      let current = '/';
      for (const s of SECTION_HASHES) {
        const el = document.querySelector(s.selector);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= line) {
          current = s.href;
        }
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8) {
        current = SECTION_HASHES[SECTION_HASHES.length - 1].href;
      }
      setScrollActive(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(compute);
    };
    compute();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [path]);

  const active = path === '/' ? scrollActive : path;

  // Mobile menu: lock scroll, Esc to close, focus management
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => firstLink.current?.focus(), 250);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
      menuBtn.current?.focus();
    };
  }, [open]);

  const go = (e: MouseEvent, href: string) => {
    e.preventDefault();
    const wasOpen = open;
    setOpen(false);
    setTimeout(() => navigate(href), wasOpen ? 320 : 0);
  };

  return (
    <>
      <a
        href="#main"
        className="bg-gold text-midnight sr-only rounded-full px-4 py-2 text-sm font-semibold focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70]"
      >
        Skip to content
      </a>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ease-[var(--ease-premium)] ${
          scrolled
            ? 'bg-navy/90 border-b border-white/10 py-2.5 shadow-[0_10px_40px_-20px_rgba(0,0,0,0.6)] backdrop-blur-xl backdrop-saturate-150'
            : 'py-5 md:py-7'
        }`}
      >
        <div className="container-site flex items-center justify-between gap-6">
          <a href="/" onClick={(e) => go(e, '/')} className="shrink-0" aria-label={`${brand.legalName} — home`}>
            <Logo tone="light" />
          </a>

          <nav aria-label="Primary" className="hidden xl:block">
            <ul className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] p-1 backdrop-blur-sm">
              {nav.map((n) => (
                <li key={n.href}>
                  <a
                    href={n.href}
                    onClick={(e) => go(e, n.href)}
                    aria-current={active === n.href ? 'true' : undefined}
                    className={`relative block rounded-full px-4 py-2 text-[0.84rem] font-medium transition-colors duration-300 ${
                      active === n.href ? 'text-midnight' : 'text-white/75 hover:text-white'
                    }`}
                  >
                    {active === n.href && (
                      <motion.span
                        layoutId="nav-pill"
                        className="absolute inset-0 rounded-full bg-white"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      />
                    )}
                    <span className="relative">{n.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-2">
            <a
              href="/track"
              onClick={(e) => go(e, '/track')}
              className="hover:text-gold-light hidden items-center gap-2 rounded-full px-4 py-2.5 text-[0.84rem] font-semibold text-white/85 transition md:inline-flex"
            >
              <Package className="h-4 w-4" aria-hidden /> Track Shipment
            </a>
            <div className="hidden sm:block">
              <Button href="/quote" size="sm" className="!h-10">
                Get a Quote <ArrowUpRight className="h-4 w-4" aria-hidden />
              </Button>
            </div>
            <button
              ref={menuBtn}
              type="button"
              onClick={() => setOpen(true)}
              className="hover:border-gold grid h-11 w-11 place-items-center rounded-full border border-white/15 text-white transition xl:hidden"
              aria-label="Open menu"
              aria-expanded={open}
              aria-controls="mobile-menu"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div
          ref={progress}
          className="from-gold/0 via-gold to-gold-light absolute bottom-0 left-0 h-px w-full origin-left bg-gradient-to-r"
          style={{ transform: 'scaleX(0)', opacity: scrolled ? 1 : 0 }}
          aria-hidden
        />
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
            data-lenis-prevent
            className="bg-midnight fixed inset-0 z-[60] flex flex-col overflow-y-auto overscroll-contain text-white"
            initial={{ clipPath: 'circle(0% at calc(100% - 44px) 44px)' }}
            animate={{ clipPath: 'circle(150% at calc(100% - 44px) 44px)' }}
            exit={{ clipPath: 'circle(0% at calc(100% - 44px) 44px)' }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(80%_60%_at_80%_0%,rgba(16,61,103,0.7),transparent)]" />
            <div className="container-site relative flex items-center justify-between py-5">
              <Logo tone="light" />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="hover:border-gold grid h-11 w-11 place-items-center rounded-full border border-white/15 transition"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav
              aria-label="Mobile"
              className="container-site relative flex flex-1 flex-col justify-center py-6 [@media(max-height:600px)]:justify-start [@media(max-height:600px)]:py-2"
            >
              <ul className="space-y-1">
                {[...nav, { label: 'Track Shipment', href: '/track' }].map((n, i) => (
                  <motion.li
                    key={n.href}
                    initial={{ y: 40, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: 20, opacity: 0 }}
                    transition={{ delay: 0.15 + i * 0.05, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <a
                      ref={i === 0 ? firstLink : undefined}
                      href={n.href}
                      onClick={(e) => go(e, n.href)}
                      className="group font-display flex items-center justify-between border-b border-white/10 py-4 text-[clamp(1.6rem,6vw,2.6rem)] font-semibold [@media(max-height:600px)]:py-2.5 [@media(max-height:600px)]:text-2xl"
                    >
                      <span className="flex items-baseline gap-4">
                        <span className="text-gold font-sans text-xs font-medium">{String(i + 1).padStart(2, '0')}</span>
                        {n.label}
                      </span>
                      <ArrowUpRight className="group-hover:text-gold h-6 w-6 text-white/30 transition group-hover:rotate-45" />
                    </a>
                  </motion.li>
                ))}
              </ul>
              <motion.div
                className="mt-10 [@media(max-height:600px)]:mt-6"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.55 }}
              >
                <a
                  href="/quote"
                  onClick={(e) => go(e, '/quote')}
                  className="bg-gold text-midnight hover:bg-gold-light inline-flex h-14 items-center gap-2.5 rounded-full px-8 text-[0.95rem] font-semibold transition"
                >
                  Get a Quote <ArrowUpRight className="h-4 w-4" />
                </a>
              </motion.div>
            </nav>
            <p className="container-site relative pb-8 text-xs tracking-[0.2em] text-white/40 uppercase">{brand.tagline}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
