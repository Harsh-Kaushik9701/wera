import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { buildJsonLdGraph, getCanonicalUrl, normalizeRoutePath, ROUTES, type RoutePath } from '../config/seo';
import { ScrollTrigger } from './gsap';
import { useSmoothScroll } from './smooth-scroll';

type RouterCtx = {
  path: RoutePath;
  navigate: (to: string) => void;
};

const Ctx = createContext<RouterCtx>({
  path: '/',
  navigate: () => {},
});

export const useRouter = () => useContext(Ctx);

const HASH_TO_ROUTE: Record<string, RoutePath> = {
  '#home': '/',
  '#track': '/track',
  '#services': '/services',
  '#how-it-works': '/how-it-works',
  '#network': '/network',
  '#quote': '/quote',
  '#about': '/about',
  '#faq': '/faq',
  '#contact': '/contact',
};

function updateDocumentHead(path: RoutePath) {
  const meta = ROUTES[path];
  const canonical = getCanonicalUrl(path);

  document.title = meta.title;

  const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
    let el = document.head.querySelector<HTMLMetaElement>(selector);
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  setMeta('meta[name="description"]', 'name', 'description', meta.description);
  setMeta('meta[property="og:title"]', 'property', 'og:title', meta.title);
  setMeta('meta[property="og:description"]', 'property', 'og:description', meta.description);
  setMeta('meta[property="og:url"]', 'property', 'og:url', canonical);

  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'canonical';
    document.head.appendChild(link);
  }
  link.href = canonical;

  const ld = document.getElementById('wera-jsonld');
  if (ld) {
    ld.textContent = JSON.stringify(buildJsonLdGraph(path));
  }
}

export function RouterProvider({ initialPath = '/', children }: { initialPath?: RoutePath; children: ReactNode }) {
  const [path, setPath] = useState<RoutePath>(() =>
    typeof window !== 'undefined' ? normalizeRoutePath(window.location.pathname) : initialPath,
  );
  const { scrollTo } = useSmoothScroll();

  useEffect(() => {
    const onPopState = () => {
      const next = normalizeRoutePath(window.location.pathname);
      setPath(next);
      setTimeout(() => ScrollTrigger.refresh(), 80);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    updateDocumentHead(path);
  }, [path]);

  const navigate = useCallback(
    (to: string) => {
      if (to.startsWith('#')) {
        // Scroll directly if the section exists on the active page (e.g. Home or /quote)
        if (document.querySelector(to)) {
          scrollTo(to);
          return;
        }
        const mapped = HASH_TO_ROUTE[to];
        if (mapped) {
          to = mapped;
        } else {
          window.history.pushState({}, '', `/${to}`);
          setPath('/');
          setTimeout(() => scrollTo(to), 80);
          return;
        }
      }

      const url = new URL(to, window.location.origin);
      const nextPath = normalizeRoutePath(url.pathname);
      const fullTarget = `${nextPath}${url.search}${url.hash}`;

      if (nextPath !== path) {
        window.history.pushState({}, '', fullTarget);
        setPath(nextPath);
        if (url.hash) {
          setTimeout(() => {
            ScrollTrigger.refresh();
            scrollTo(url.hash);
          }, 80);
        } else {
          window.scrollTo({ top: 0, behavior: 'auto' });
          setTimeout(() => ScrollTrigger.refresh(), 80);
        }
      } else if (url.hash) {
        scrollTo(url.hash);
      } else {
        scrollTo(0);
      }
    },
    [path, scrollTo],
  );

  const value = useMemo(() => ({ path, navigate }), [path, navigate]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
