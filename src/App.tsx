import { useCallback, useEffect, useState } from 'react';
import { SmoothScrollProvider } from './lib/smooth-scroll';
import { ScrollTrigger } from './lib/gsap';
import { Preloader } from './components/Preloader';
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

export default function App() {
  const [ready, setReady] = useState(false);
  const done = useCallback(() => setReady(true), []);

  useEffect(() => {
    if (!ready) return;
    // Recalculate scroll positions once fonts/images have settled
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener('load', refresh);
    const t = setTimeout(refresh, 600);
    // Honour deep links like /#quote
    if (location.hash) {
      const el = document.querySelector(location.hash);
      if (el) setTimeout(() => el.scrollIntoView(), 50);
    }
    return () => {
      window.removeEventListener('load', refresh);
      clearTimeout(t);
    };
  }, [ready]);

  return (
    <SmoothScrollProvider>
      <Preloader onDone={done} />
      <Header />
      <main id="main">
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
      </main>
      <Footer />
    </SmoothScrollProvider>
  );
}
