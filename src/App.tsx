import { useCallback, useEffect, useState } from 'react';
import type { RoutePath } from './config/seo';
import { RouterProvider, useRouter } from './lib/router';
import { SmoothScrollProvider } from './lib/smooth-scroll';
import { ScrollTrigger } from './lib/gsap';
import { Preloader } from './components/Preloader';
import { PageBanner } from './components/ui/PageBanner';
import { Header } from './sections/Header';
import { Hero } from './sections/Hero';
import { TrackingPanel } from './sections/TrackingPanel';
import { CarrierPartners } from './sections/CarrierPartners';
import { Services } from './sections/Services';
import { ParcelJourney } from './sections/ParcelJourney';
import { GlobalNetwork } from './sections/GlobalNetwork';
import { QuoteCalculator } from './sections/QuoteCalculator';
import { WhyWera } from './sections/WhyWera';
import { About } from './sections/About';
import { FAQ } from './sections/FAQ';
import { Contact } from './sections/Contact';
import { Footer } from './sections/Footer';

function AppRoutes({ ready }: { ready: boolean }) {
  const { path } = useRouter();

  useEffect(() => {
    if (!ready) return;
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener('load', refresh);
    const t = setTimeout(refresh, 400);
    if (location.hash) {
      const el = document.querySelector(location.hash);
      if (el) setTimeout(() => el.scrollIntoView(), 50);
    }
    return () => {
      window.removeEventListener('load', refresh);
      clearTimeout(t);
    };
  }, [ready, path]);

  return (
    <>
      <Header />
      <main id="main">
        {path === '/' && (
          <>
            <Hero ready={ready} />
            <TrackingPanel />
            <CarrierPartners />
            <Services />
            <ParcelJourney />
            <GlobalNetwork />
            <QuoteCalculator />
            <WhyWera />
            <About />
            <FAQ />
            <Contact />
          </>
        )}

        {path === '/track' && (
          <>
            <PageBanner route="/track" />
            <TrackingPanel standalone />
            <CarrierPartners />
            <FAQ />
          </>
        )}

        {path === '/services' && (
          <>
            <PageBanner route="/services" />
            <Services />
            <CarrierPartners />
            <WhyWera />
          </>
        )}

        {path === '/how-it-works' && (
          <>
            <PageBanner route="/how-it-works" />
            <ParcelJourney />
            <QuoteCalculator />
          </>
        )}

        {path === '/network' && (
          <>
            <PageBanner route="/network" />
            <GlobalNetwork />
            <CarrierPartners />
          </>
        )}

        {path === '/quote' && (
          <>
            <PageBanner route="/quote" />
            <QuoteCalculator />
            <FAQ />
          </>
        )}

        {path === '/about' && (
          <>
            <PageBanner route="/about" />
            <About />
            <WhyWera />
          </>
        )}

        {path === '/faq' && (
          <>
            <PageBanner route="/faq" />
            <FAQ />
            <Contact />
          </>
        )}

        {path === '/contact' && (
          <>
            <PageBanner route="/contact" />
            <Contact />
          </>
        )}
      </main>
      <Footer />
    </>
  );
}

export default function App({ initialPath = '/' }: { initialPath?: RoutePath }) {
  const [ready, setReady] = useState(true);
  const done = useCallback(() => setReady(true), []);

  return (
    <SmoothScrollProvider>
      <RouterProvider initialPath={initialPath}>
        <Preloader onDone={done} />
        <AppRoutes ready={ready} />
      </RouterProvider>
    </SmoothScrollProvider>
  );
}
