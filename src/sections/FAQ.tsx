import { useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Plus } from 'lucide-react';
import { faqs } from '../config/site';
import { RevealText, Stagger } from '../components/ui/Reveal';
import { Button } from '../components/ui/Button';
import { JetStreamWavesBackdrop } from '../components/ui/SectionBackdrops';

function Item({ q, a, open, onToggle, index }: { q: string; a: string; open: boolean; onToggle: () => void; index: number }) {
  const id = useId();
  return (
    <div data-stagger className={`border-ink/10 border-b transition-colors ${open ? 'border-gold/60' : ''}`}>
      <h3>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          id={`${id}-btn`}
          className="group flex w-full items-center gap-5 py-6 text-left"
        >
          <span className="font-display text-gold-deep text-xs font-medium tracking-[0.2em]">
            {String(index + 1).padStart(2, '0')}
          </span>
          <span
            className={`font-display flex-1 text-[1.08rem] font-semibold transition-colors md:text-xl ${open ? 'text-navy' : 'text-ink/80 group-hover:text-navy'}`}
          >
            {q}
          </span>
          <span
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border transition-all duration-500 ease-[var(--ease-premium)] ${
              open ? 'border-gold bg-gold text-midnight rotate-45' : 'border-ink/15 text-ink/60 group-hover:border-gold'
            }`}
          >
            <Plus className="h-4 w-4" aria-hidden />
          </span>
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={`${id}-panel`}
            role="region"
            aria-labelledby={`${id}-btn`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <p className="text-mist max-w-2xl pr-2 pb-7 pl-[2.9rem] leading-relaxed sm:pr-12">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function FAQ() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" aria-labelledby="faq-title" className="bg-snow relative isolate overflow-clip py-24 md:py-32">
      <JetStreamWavesBackdrop />
      <div className="container-site grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="eyebrow text-gold-deep">FAQ</p>
          <RevealText id="faq-title" lines={['Questions,', 'answered.']} className="h-section text-navy mt-5" />
          <p className="lead text-mist mt-6 max-w-sm">
            Requirements and delivery estimates vary by destination, so we confirm them for your specific shipment.
          </p>
          <div className="mt-8">
            <Button href="#contact" variant="navy">
              Ask our team
            </Button>
          </div>
        </div>
        <Stagger y={24} stagger={0.06}>
          {faqs.map((f, i) => (
            <Item key={f.q} q={f.q} a={f.a} index={i} open={open === i} onToggle={() => setOpen(open === i ? null : i)} />
          ))}
        </Stagger>
      </div>
    </section>
  );
}
