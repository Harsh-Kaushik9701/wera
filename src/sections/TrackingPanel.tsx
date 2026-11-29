import { useId, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, CircleAlert, Info, LoaderCircle, Package, Search } from 'lucide-react';
import { trackingStages } from '../config/site';
import { fetchTracking, type TrackingEvent } from '../lib/api';
import { useSmoothScroll } from '../lib/smooth-scroll';

type State =
  | { s: 'idle' }
  | { s: 'invalid'; msg: string }
  | { s: 'loading' }
  | { s: 'unavailable' }
  | { s: 'not-found' }
  | { s: 'error'; msg: string }
  | { s: 'found'; stageIndex: number; events: TrackingEvent[] };

const PATTERN = /^[A-Za-z0-9-]{6,30}$/;

export function TrackingPanel() {
  const [value, setValue] = useState('');
  const [state, setState] = useState<State>({ s: 'idle' });
  const [expanded, setExpanded] = useState(false);
  const inputId = useId();
  const msgId = useId();
  const { scrollTo } = useSmoothScroll();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    if (!v) return setState({ s: 'invalid', msg: 'Please enter your tracking number.' });
    if (!PATTERN.test(v)) return setState({ s: 'invalid', msg: 'Tracking numbers use 6–30 letters, numbers or dashes.' });
    setState({ s: 'loading' });
    const r = await fetchTracking(v);
    if (r.kind === 'not-configured') {
      setState({ s: 'unavailable' });
      setExpanded(true);
    } else if (r.kind === 'not-found') setState({ s: 'not-found' });
    else if (r.kind === 'failed') setState({ s: 'error', msg: r.message });
    else {
      setState({ s: 'found', stageIndex: r.stageIndex, events: r.events });
      setExpanded(true);
    }
  };

  const current = state.s === 'found' ? state.stageIndex : -1;
  const invalid = state.s === 'invalid';

  return (
    <div id="track" className="relative z-20 -mt-28 scroll-mt-28 md:-mt-20">
      <div className="container-site">
        <div className="relative overflow-hidden rounded-[28px] border border-white/60 bg-white/90 p-5 shadow-[0_40px_120px_-40px_rgba(3,16,32,0.55)] backdrop-blur-2xl sm:p-7 lg:p-8">
          <div
            className="bg-gold/10 pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full blur-3xl"
            aria-hidden
          />
          <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.6fr)] lg:items-center lg:gap-10">
            <div className="flex items-center gap-4">
              <span className="bg-navy text-gold grid h-14 w-14 shrink-0 place-items-center rounded-2xl shadow-inner">
                <Package className="h-6 w-6" strokeWidth={1.6} aria-hidden />
              </span>
              <div>
                <h2 className="font-display text-navy text-xl font-semibold sm:text-2xl">Track your shipment</h2>
                <p className="text-mist mt-1 text-sm">Enter the tracking number from your booking confirmation.</p>
              </div>
            </div>

            <form onSubmit={submit} noValidate className="flex flex-col gap-3 sm:flex-row" aria-describedby={msgId}>
              <label htmlFor={inputId} className="sr-only">
                Tracking number
              </label>
              <div className="relative flex-1">
                <Search
                  className="text-ink/40 pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2"
                  aria-hidden
                />
                <input
                  id={inputId}
                  value={value}
                  onChange={(e) => {
                    setValue(e.target.value.toUpperCase());
                    if (state.s === 'invalid') setState({ s: 'idle' });
                  }}
                  placeholder="e.g. WR12345678"
                  autoComplete="off"
                  spellCheck={false}
                  inputMode="text"
                  aria-invalid={invalid}
                  aria-describedby={msgId}
                  className="field h-14 pl-11 font-medium tracking-wider"
                />
              </div>
              <button
                type="submit"
                disabled={state.s === 'loading'}
                className="bg-navy hover:bg-ocean inline-flex h-14 items-center justify-center gap-2 rounded-xl px-7 font-semibold text-white transition disabled:opacity-70"
              >
                {state.s === 'loading' ? (
                  <>
                    <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden /> Checking…
                  </>
                ) : (
                  <>Track Shipment</>
                )}
              </button>
            </form>
          </div>

          {/* Messages */}
          <div id={msgId} aria-live="polite" className="empty:hidden">
            {invalid && (
              <p className="mt-4 flex items-center gap-2 text-sm font-medium text-red-600">
                <CircleAlert className="h-4 w-4" aria-hidden /> {state.msg}
              </p>
            )}
            {state.s === 'unavailable' && (
              <div className="border-gold/40 bg-gold/[0.08] text-ink mt-5 flex gap-3 rounded-2xl border p-4 text-sm">
                <Info className="text-gold-deep mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <p>
                  <strong className="font-semibold">Live tracking is not available yet.</strong> Our online tracking system hasn’t
                  been connected, so we can’t show a status for <span className="font-semibold">{value.trim()}</span>. Please{' '}
                  <a
                    href="#contact"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollTo('#contact');
                    }}
                    className="text-navy decoration-gold font-semibold underline underline-offset-4"
                  >
                    contact our team
                  </a>{' '}
                  with your tracking number for an update.
                </p>
              </div>
            )}
            {state.s === 'not-found' && (
              <p className="text-ink mt-4 flex items-center gap-2 text-sm font-medium">
                <CircleAlert className="text-gold-deep h-4 w-4" aria-hidden /> We couldn’t find a shipment with that number.
                Please check it and try again.
              </p>
            )}
            {state.s === 'error' && (
              <p className="mt-4 flex items-center gap-2 text-sm font-medium text-red-600">
                <CircleAlert className="h-4 w-4" aria-hidden /> {state.msg}
              </p>
            )}
          </div>

          {/* Expandable timeline */}
          <div className="border-ink/8 mt-5 border-t pt-4">
            <button
              type="button"
              onClick={() => setExpanded((x) => !x)}
              aria-expanded={expanded}
              className="text-navy/80 hover:text-navy -my-2 flex min-h-11 items-center gap-2 py-2 text-[0.82rem] font-semibold transition"
            >
              {state.s === 'found' ? 'Shipment progress' : 'How tracking stages appear'}
              <ChevronDown className={`h-4 w-4 transition-transform duration-500 ${expanded ? 'rotate-180' : ''}`} aria-hidden />
            </button>
            <AnimatePresence initial={false}>
              {expanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <ol className="relative mt-6 grid gap-6 pb-2 sm:grid-cols-5 sm:gap-3">
                    <span className="bg-ink/10 absolute top-[15px] right-[10%] left-[10%] hidden h-px sm:block" aria-hidden />
                    {current >= 0 && (
                      <motion.span
                        className="bg-gold absolute top-[15px] left-[10%] hidden h-px origin-left sm:block"
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        style={{ width: `${(current / (trackingStages.length - 1)) * 80}%` }}
                        transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
                        aria-hidden
                      />
                    )}
                    {trackingStages.map((st, i) => {
                      const done = i <= current;
                      const ev = state.s === 'found' ? state.events.find((e) => e.stage === st.key) : undefined;
                      return (
                        <li key={st.key} className="relative flex items-center gap-4 sm:flex-col sm:text-center">
                          <span
                            className={`relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full border text-xs font-semibold transition ${
                              done ? 'border-gold bg-gold text-midnight' : 'border-ink/15 text-ink/45 bg-white'
                            }`}
                          >
                            {done ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
                          </span>
                          <div>
                            <p className={`text-sm font-semibold ${done ? 'text-navy' : 'text-ink/60'}`}>{st.label}</p>
                            {ev && (
                              <p className="text-mist mt-0.5 text-xs">{[ev.time, ev.location].filter(Boolean).join(' · ')}</p>
                            )}
                            {done && i === current && <span className="sr-only">(current stage)</span>}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                  {state.s !== 'found' && (
                    <p className="text-mist mt-3 text-xs">
                      Stages shown for reference only. A real status will appear here once live tracking is connected.
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
