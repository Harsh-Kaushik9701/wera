import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, CircleAlert, Copy, Info, LoaderCircle, MapPin, Package, Send, User } from 'lucide-react';
import { contact, countryCodes, endpoints, shipmentTypes } from '../config/site';
import { PREFILL_EVENT, submitJson } from '../lib/api';
import { TextField, SelectField, isEmail, isPhone, isPostal } from '../components/ui/Field';
import { RevealText } from '../components/ui/Reveal';
import { WorldMapBackdrop } from '../components/ui/WorldMapBackdrop';
import { useRouter } from '../lib/router';

type Data = {
  originCountry: string;
  destCountry: string;
  originPostal: string;
  destPostal: string;
  type: string;
  weight: string;
  length: string;
  width: string;
  height: string;
  name: string;
  email: string;
  phone: string;
};
type Errors = Partial<Record<keyof Data, string>>;

const empty: Data = {
  originCountry: '',
  destCountry: '',
  originPostal: '',
  destPostal: '',
  type: '',
  weight: '',
  length: '',
  width: '',
  height: '',
  name: '',
  email: '',
  phone: '',
};

const steps = [
  { title: 'Route', icon: MapPin },
  { title: 'Parcel', icon: Package },
  { title: 'Contact', icon: User },
  { title: 'Review', icon: Check },
];

const num = (v: string) => Number(v.replace(',', '.'));
const positive = (v: string, max: number) => v.trim() !== '' && Number.isFinite(num(v)) && num(v) > 0 && num(v) <= max;

function validate(step: number, d: Data): Errors {
  const e: Errors = {};
  if (step === 0) {
    if (!d.originCountry) e.originCountry = 'Select the origin country.';
    if (!d.destCountry) e.destCountry = 'Select the destination country.';
    if (d.originPostal && !isPostal(d.originPostal)) e.originPostal = 'Enter a valid postal code.';
    if (d.destPostal && !isPostal(d.destPostal)) e.destPostal = 'Enter a valid postal code.';
  }
  if (step === 1) {
    if (!d.type) e.type = 'Choose a shipment type.';
    if (!positive(d.weight, 1000)) e.weight = 'Enter a weight between 0.01 and 1000 kg.';
    const dimsRequired = d.type !== 'Documents';
    (['length', 'width', 'height'] as const).forEach((k) => {
      if (dimsRequired || d[k]) if (!positive(d[k], 400)) e[k] = '1–400 cm';
    });
  }
  if (step === 2) {
    if (d.name.trim().length < 2) e.name = 'Please enter your full name.';
    if (!isEmail(d.email)) e.email = 'Enter a valid email address.';
    if (!isPhone(d.phone)) e.phone = 'Enter a valid phone number, including country code.';
  }
  return e;
}

type Outcome = { s: 'idle' } | { s: 'sending' } | { s: 'sent' } | { s: 'not-configured' } | { s: 'failed'; msg: string };

export function QuoteCalculator() {
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [d, setD] = useState<Data>(empty);
  const [errors, setErrors] = useState<Errors>({});
  const [outcome, setOutcome] = useState<Outcome>({ s: 'idle' });
  const [copied, setCopied] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const { navigate } = useRouter();

  const countries = useMemo(() => {
    let dn: Intl.DisplayNames | null = null;
    try {
      const lang = typeof navigator !== 'undefined' ? navigator.language || 'en' : 'en';
      dn = new Intl.DisplayNames([lang, 'en'], { type: 'region' });
    } catch {
      /* older browsers fall back to codes */
    }
    return countryCodes.map((c) => ({ value: c, label: dn?.of(c) ?? c })).sort((a, b) => a.label.localeCompare(b.label));
  }, []);
  const countryName = (c: string) => countries.find((x) => x.value === c)?.label ?? c;

  // Pre-fill from service cards (event on homepage, or ?type=... on /quote)
  useEffect(() => {
    const typeParam = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('type') : null;
    if (typeParam) setD((p) => ({ ...p, type: typeParam }));
    const on = (e: Event) => {
      const t = (e as CustomEvent<{ shipmentType: string }>).detail?.shipmentType;
      if (t) setD((p) => ({ ...p, type: t }));
    };
    window.addEventListener(PREFILL_EVENT, on);
    return () => window.removeEventListener(PREFILL_EVENT, on);
  }, []);

  const set = (k: keyof Data) => (v: string) => {
    setD((p) => ({ ...p, [k]: v }));
    if (errors[k]) setErrors((p) => ({ ...p, [k]: undefined }));
  };

  const volumetric = useMemo(() => {
    if (![d.length, d.width, d.height].every((v) => positive(v, 400))) return null;
    return (num(d.length) * num(d.width) * num(d.height)) / 5000;
  }, [d.length, d.width, d.height]);

  const focusFirstError = () =>
    requestAnimationFrame(() => card.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());

  const next = () => {
    const e = validate(step, d);
    setErrors(e);
    if (Object.keys(e).length) return focusFirstError();
    setDir(1);
    setStep((s) => Math.min(3, s + 1));
  };
  const back = () => {
    setDir(-1);
    setStep((s) => Math.max(0, s - 1));
    setOutcome({ s: 'idle' });
  };
  const jump = (i: number) => {
    if (i >= step) return;
    setDir(-1);
    setStep(i);
    setOutcome({ s: 'idle' });
  };

  const summaryRows: [string, string][] = [
    ['From', `${countryName(d.originCountry)}${d.originPostal ? ` · ${d.originPostal}` : ''}`],
    ['To', `${countryName(d.destCountry)}${d.destPostal ? ` · ${d.destPostal}` : ''}`],
    ['Shipment type', d.type],
    ['Weight', d.weight ? `${d.weight} kg` : '—'],
    ['Dimensions', d.length && d.width && d.height ? `${d.length} × ${d.width} × ${d.height} cm` : '—'],
    ['Name', d.name],
    ['Email', d.email],
    ['Phone', d.phone],
  ];
  const summaryText = `Wera shipping quote request\n${summaryRows.map(([k, v]) => `${k}: ${v}`).join('\n')}`;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (step < 3) return next();
    for (let i = 0; i < 3; i++) {
      const errs = validate(i, d);
      if (Object.keys(errs).length) {
        setErrors(errs);
        setStep(i);
        return focusFirstError();
      }
    }
    setOutcome({ s: 'sending' });
    const r = await submitJson(endpoints.quote, { ...d, submittedAt: new Date().toISOString(), source: 'website-quote' });
    if (r.kind === 'sent') setOutcome({ s: 'sent' });
    else if (r.kind === 'not-configured') setOutcome({ s: 'not-configured' });
    else setOutcome({ s: 'failed', msg: r.message });
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      /* clipboard blocked — the summary stays visible on screen */
    }
  };

  const variants = {
    enter: (dir: number) => ({ x: dir * 40, opacity: 0, filter: 'blur(6px)' }),
    center: { x: 0, opacity: 1, filter: 'blur(0px)' },
    exit: (dir: number) => ({ x: dir * -40, opacity: 0, filter: 'blur(6px)' }),
  };

  const reset = () => {
    setD(empty);
    setStep(0);
    setOutcome({ s: 'idle' });
  };

  return (
    <section id="quote" aria-labelledby="quote-title" className="relative isolate overflow-clip bg-white py-24 md:py-32">
      <WorldMapBackdrop tone="light" mapStyle="dotted" intensity="medium" />
      <div className="container-site grid gap-12 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16">
        {/* Intro + progress */}
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="eyebrow text-gold-deep">Shipping Quote</p>
          <RevealText id="quote-title" lines={['Request your', 'shipping quote.']} className="h-section text-navy mt-5" />
          <p className="lead text-mist mt-6 max-w-md">
            Every international shipment is priced for its route, weight and contents, so we don’t show fixed rates online. Share
            the details and our team will prepare a quote for you.
          </p>

          <ol className="mt-10 hidden space-y-1 lg:block" aria-label="Quote steps">
            {steps.map((s, i) => {
              const Icon = s.icon;
              const state = i < step ? 'done' : i === step ? 'current' : 'todo';
              return (
                <li key={s.title}>
                  <button
                    type="button"
                    onClick={() => jump(i)}
                    disabled={i >= step}
                    aria-current={state === 'current' ? 'step' : undefined}
                    className="group enabled:hover:bg-snow flex w-full items-center gap-4 rounded-2xl px-3 py-3 text-left transition disabled:cursor-default"
                  >
                    <span
                      className={`grid h-10 w-10 place-items-center rounded-full border transition-all duration-500 ${
                        state === 'done'
                          ? 'border-gold bg-gold text-midnight'
                          : state === 'current'
                            ? 'border-navy bg-navy text-gold-light'
                            : 'border-ink/12 text-ink/35'
                      }`}
                    >
                      {state === 'done' ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                    </span>
                    <span>
                      <span className="text-ink/40 block text-[0.7rem] font-semibold tracking-[0.2em] uppercase">
                        Step {i + 1}
                      </span>
                      <span className={`font-display block font-semibold ${state === 'todo' ? 'text-ink/40' : 'text-navy'}`}>
                        {s.title}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Form card */}
        <div
          ref={card}
          className="border-ink/8 bg-snow relative self-start rounded-[28px] border p-5 shadow-[0_30px_80px_-50px_rgba(3,16,32,0.45)] sm:p-8 lg:p-10"
        >
          {/* top progress bar */}
          <div className="mb-8">
            <div className="text-ink/50 flex items-center justify-between text-xs font-semibold tracking-wider">
              <span>
                Step {step + 1} of {steps.length} · <span className="text-navy">{steps[step].title}</span>
              </span>
              <span>{Math.round(((step + 1) / steps.length) * 100)}%</span>
            </div>
            <div
              className="bg-ink/8 mt-3 h-1 overflow-hidden rounded-full"
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={4}
              aria-valuenow={step + 1}
              aria-label="Quote progress"
            >
              <motion.div
                className="from-gold-deep to-gold h-full rounded-full bg-gradient-to-r"
                animate={{ width: `${((step + 1) / steps.length) * 100}%` }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          </div>

          <form onSubmit={submit} noValidate>
            <div className="relative -mx-1 min-h-[360px] overflow-hidden px-1 py-1">
              <AnimatePresence mode="wait" custom={dir} initial={false}>
                <motion.div
                  key={step}
                  custom={dir}
                  variants={variants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                >
                  {step === 0 && (
                    <fieldset className="grid gap-5 sm:grid-cols-2">
                      <legend className="sr-only">Shipment route</legend>
                      <SelectField
                        label="Origin country"
                        value={d.originCountry}
                        onChange={set('originCountry')}
                        options={countries}
                        error={errors.originCountry}
                        placeholder="Select country"
                      />
                      <SelectField
                        label="Destination country"
                        value={d.destCountry}
                        onChange={set('destCountry')}
                        options={countries}
                        error={errors.destCountry}
                        placeholder="Select country"
                      />
                      <TextField
                        label="Origin postal code"
                        optional
                        value={d.originPostal}
                        onChange={set('originPostal')}
                        error={errors.originPostal}
                        autoComplete="postal-code"
                        placeholder="Pickup postal code"
                        hint="Helps us confirm doorstep collection."
                      />
                      <TextField
                        label="Destination postal code"
                        optional
                        value={d.destPostal}
                        onChange={set('destPostal')}
                        error={errors.destPostal}
                        placeholder="Delivery postal code"
                      />
                    </fieldset>
                  )}

                  {step === 1 && (
                    <fieldset className="grid gap-5">
                      <legend className="sr-only">Parcel details</legend>
                      <div>
                        <span className="field-label">Shipment type</span>
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3" role="radiogroup" aria-label="Shipment type">
                          {shipmentTypes.map((t) => (
                            <button
                              key={t}
                              type="button"
                              role="radio"
                              aria-checked={d.type === t}
                              aria-invalid={!!errors.type && !d.type}
                              onClick={() => set('type')(t)}
                              className={`rounded-xl border px-3 py-3 text-left text-[0.85rem] font-semibold transition-all duration-300 ${
                                d.type === t
                                  ? 'border-gold text-navy bg-white shadow-[0_0_0_4px_rgba(212,175,55,0.15)]'
                                  : 'border-ink/10 text-ink/70 hover:border-ink/25 bg-white/60'
                              }`}
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                        {errors.type && (
                          <p className="field-error" role="alert">
                            {errors.type}
                          </p>
                        )}
                      </div>
                      <TextField
                        label="Parcel weight"
                        value={d.weight}
                        onChange={set('weight')}
                        error={errors.weight}
                        inputMode="decimal"
                        placeholder="e.g. 2.5"
                        suffix="kg"
                      />
                      <div>
                        <span className="field-label">
                          Dimensions{' '}
                          {d.type === 'Documents' && (
                            <span className="text-ink/40 ml-1.5 font-normal">(optional for documents)</span>
                          )}
                        </span>
                        <div className="grid grid-cols-3 gap-2 sm:gap-3">
                          <TextField
                            label="Length"
                            compact
                            value={d.length}
                            onChange={set('length')}
                            error={errors.length}
                            inputMode="decimal"
                            placeholder="L"
                            suffix="cm"
                          />
                          <TextField
                            label="Width"
                            compact
                            value={d.width}
                            onChange={set('width')}
                            error={errors.width}
                            inputMode="decimal"
                            placeholder="W"
                            suffix="cm"
                          />
                          <TextField
                            label="Height"
                            compact
                            value={d.height}
                            onChange={set('height')}
                            error={errors.height}
                            inputMode="decimal"
                            placeholder="H"
                            suffix="cm"
                          />
                        </div>
                        {volumetric !== null && (
                          <p className="text-mist mt-3 flex items-start gap-2 text-[0.78rem]">
                            <Info className="text-gold-deep mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                            <span>
                              Indicative volumetric weight: <strong className="text-navy">{volumetric.toFixed(2)} kg</strong>{' '}
                              (L×W×H ÷ 5000). The chargeable weight will be confirmed in your quote.
                            </span>
                          </p>
                        )}
                      </div>
                    </fieldset>
                  )}

                  {step === 2 && (
                    <fieldset className="grid gap-5 sm:grid-cols-2">
                      <legend className="sr-only">Your contact details</legend>
                      <TextField
                        className="sm:col-span-2"
                        label="Full name"
                        value={d.name}
                        onChange={set('name')}
                        error={errors.name}
                        autoComplete="name"
                        placeholder="Your name"
                      />
                      <TextField
                        label="Email address"
                        type="email"
                        value={d.email}
                        onChange={set('email')}
                        error={errors.email}
                        autoComplete="email"
                        inputMode="email"
                        placeholder="you@example.com"
                      />
                      <TextField
                        label="Phone number"
                        type="tel"
                        value={d.phone}
                        onChange={set('phone')}
                        error={errors.phone}
                        autoComplete="tel"
                        inputMode="tel"
                        placeholder="+00 000 000 0000"
                      />
                      <p className="text-mist text-[0.78rem] sm:col-span-2">
                        We’ll only use these details to respond to your quote request.
                      </p>
                    </fieldset>
                  )}

                  {step === 3 && (
                    <div>
                      <h3 className="font-display text-navy text-xl font-semibold">Shipment summary</h3>
                      <dl className="divide-ink/8 border-ink/8 mt-5 divide-y overflow-hidden rounded-2xl border bg-white">
                        {summaryRows.map(([k, v]) => (
                          <div key={k} className="grid grid-cols-[120px_1fr] gap-4 px-5 py-3 text-sm sm:grid-cols-[160px_1fr]">
                            <dt className="text-mist">{k}</dt>
                            <dd className="text-navy font-semibold break-words">{v || '—'}</dd>
                          </div>
                        ))}
                      </dl>

                      <div aria-live="polite">
                        {outcome.s === 'sent' && (
                          <div className="mt-5 flex gap-3 rounded-2xl border border-emerald-600/25 bg-emerald-50 p-4 text-sm text-emerald-900">
                            <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                            <p>
                              <strong>Thank you — your request has been received.</strong> Our team will review the details and
                              contact you with your quote.
                            </p>
                          </div>
                        )}
                        {outcome.s === 'not-configured' && (
                          <div className="border-gold/45 bg-gold/[0.08] text-ink mt-5 rounded-2xl border p-4 text-sm">
                            <p className="flex gap-3">
                              <Info className="text-gold-deep mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                              <span>
                                <strong>Online submission isn’t connected yet, so your request has not been sent.</strong> Copy
                                your summary and share it with us using the contact details below.
                              </span>
                            </p>
                            <div className="mt-4 flex flex-wrap gap-2 pl-7">
                              <button
                                type="button"
                                onClick={copy}
                                className="bg-navy hover:bg-ocean inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white transition"
                              >
                                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{' '}
                                {copied ? 'Copied' : 'Copy summary'}
                              </button>
                              {contact.whatsapp && (
                                <a
                                  href={`https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(summaryText)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="border-ink/15 text-navy hover:border-gold inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition"
                                >
                                  Send via WhatsApp
                                </a>
                              )}
                              {contact.email && (
                                <a
                                  href={`mailto:${contact.email}?subject=${encodeURIComponent('Shipping quote request')}&body=${encodeURIComponent(summaryText)}`}
                                  className="border-ink/15 text-navy hover:border-gold inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition"
                                >
                                  Send by email
                                </a>
                              )}
                              <a
                                href="/contact"
                                onClick={(e) => {
                                  e.preventDefault();
                                  navigate('#contact');
                                }}
                                className="border-ink/15 text-navy hover:border-gold inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition"
                              >
                                Contact details
                              </a>
                            </div>
                          </div>
                        )}
                        {outcome.s === 'failed' && (
                          <p className="mt-5 flex items-center gap-2 rounded-2xl border border-red-500/25 bg-red-50 p-4 text-sm font-medium text-red-700">
                            <CircleAlert className="h-4 w-4 shrink-0" aria-hidden /> {outcome.msg}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="border-ink/8 mt-8 flex items-center justify-between gap-3 border-t pt-6">
              {step > 0 && outcome.s !== 'sent' ? (
                <button
                  type="button"
                  onClick={back}
                  className="text-navy hover:text-gold-deep inline-flex h-12 items-center gap-2 rounded-full px-4 text-sm font-semibold transition"
                >
                  <ArrowLeft className="h-4 w-4" /> Back
                </button>
              ) : (
                <span />
              )}
              {outcome.s === 'sent' ? (
                <button
                  type="button"
                  onClick={reset}
                  className="bg-navy hover:bg-ocean inline-flex h-12 items-center gap-2 rounded-full px-6 text-sm font-semibold text-white transition"
                >
                  Start a new quote
                </button>
              ) : step < 3 ? (
                <button
                  type="submit"
                  className="bg-navy hover:bg-ocean inline-flex h-12 items-center gap-2 rounded-full px-7 text-sm font-semibold text-white transition"
                >
                  Continue <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={outcome.s === 'sending'}
                  className="bg-gold text-midnight hover:bg-gold-light inline-flex h-12 items-center gap-2 rounded-full px-5 text-sm font-semibold shadow-[0_10px_30px_-10px_rgba(212,175,55,0.7)] transition disabled:opacity-70 sm:px-7"
                >
                  {outcome.s === 'sending' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {outcome.s === 'sending' ? 'Sending…' : 'Request My Shipping Quote'}
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
