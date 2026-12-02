import { useState, type FormEvent, type ReactNode } from 'react';
import { ArrowUpRight, Check, CircleAlert, Clock, Info, LoaderCircle, Mail, MapPin, Phone, Send } from 'lucide-react';
import { contact, endpoints, mapsLink, offices, socials, telLink } from '../config/site';
import { submitJson } from '../lib/api';
import { TextField, TextArea, SelectField, isEmail } from '../components/ui/Field';
import { RevealText } from '../components/ui/Reveal';
import { Button } from '../components/ui/Button';
import { SocialIcon, WhatsAppIcon } from '../components/ui/SocialIcon';

function Detail({
  icon,
  label,
  value,
  href,
  placeholder,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  href?: string;
  placeholder: string;
}) {
  const content = value ? (
    href ? (
      <a href={href} className="hover:text-gold-light font-semibold text-white transition">
        {value}
      </a>
    ) : (
      <span className="font-semibold text-white">{value}</span>
    )
  ) : (
    <span className="text-white/40 italic">{placeholder}</span>
  );
  return (
    <li className="flex items-start gap-4 border-b border-white/10 py-5 last:border-b-0">
      <span className="border-gold/30 text-gold grid h-10 w-10 shrink-0 place-items-center rounded-full border">{icon}</span>
      <div className="min-w-0">
        <p className="text-[0.7rem] font-semibold tracking-[0.22em] text-white/45 uppercase">{label}</p>
        <p className="mt-1 break-words">{content}</p>
      </div>
    </li>
  );
}

type Outcome = { s: 'idle' } | { s: 'sending' } | { s: 'sent' } | { s: 'not-configured' } | { s: 'failed'; msg: string };

export function Contact() {
  const [f, setF] = useState({ name: '', email: '', phone: '', topic: '', message: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [outcome, setOutcome] = useState<Outcome>({ s: 'idle' });
  const set = (k: keyof typeof f) => (v: string) => {
    setF((p) => ({ ...p, [k]: v }));
    if (errors[k]) setErrors((p) => ({ ...p, [k]: '' }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (f.name.trim().length < 2) er.name = 'Please enter your name.';
    if (!isEmail(f.email)) er.email = 'Enter a valid email address.';
    if (f.message.trim().length < 10) er.message = 'Please tell us a little more (at least 10 characters).';
    setErrors(er);
    if (Object.values(er).some(Boolean)) return;
    setOutcome({ s: 'sending' });
    const r = await submitJson(endpoints.contact, { ...f, submittedAt: new Date().toISOString(), source: 'website-contact' });
    setOutcome(
      r.kind === 'sent' ? { s: 'sent' } : r.kind === 'not-configured' ? { s: 'not-configured' } : { s: 'failed', msg: r.message },
    );
    if (r.kind === 'sent') setF({ name: '', email: '', phone: '', topic: '', message: '' });
  };

  const wa = contact.whatsapp
    ? `https://wa.me/${contact.whatsapp}?text=${encodeURIComponent('Hello Wera, I would like help with an international shipment.')}`
    : '';

  return (
    <section
      id="contact"
      aria-labelledby="contact-title"
      className="bg-navy relative isolate overflow-hidden py-24 text-white md:py-32"
    >
      {/* Animated global routes */}
      <svg
        className="pointer-events-none absolute inset-0 -z-10 h-full w-full opacity-60"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden
      >
        <g fill="none" stroke="#D4AF37" strokeWidth="1" strokeOpacity=".35">
          <path className="route-dash" d="M-50 700 C 300 420, 700 380, 1500 160" />
          <path className="route-dash" style={{ animationDelay: '-6s' }} d="M-50 820 C 420 600, 900 640, 1500 420" />
          <path className="route-dash" style={{ animationDelay: '-12s' }} d="M200 950 C 420 500, 980 300, 1300 -40" />
        </g>
        <g fill="#E8CD73">
          <circle cx="720" cy="392" r="3" />
          <circle cx="1160" cy="252" r="3" />
          <circle cx="560" cy="644" r="3" />
        </g>
      </svg>
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_60%_at_20%_10%,rgba(16,61,103,0.8),transparent_70%)]"
        aria-hidden
      />

      <div className="container-site">
        <div className="max-w-3xl">
          <p className="eyebrow text-gold-light">Contact</p>
          <RevealText
            id="contact-title"
            lines={['Your Parcel.', 'Our Priority.']}
            className="font-display mt-5 text-[clamp(2.6rem,6.6vw,5.6rem)] leading-[1] font-semibold"
          />
          <p className="lead mt-6 max-w-xl text-white/70">Let Wera help you with your next international shipment.</p>
          <div className="mt-9 flex flex-wrap gap-4">
            <Button href="#quote" size="lg">
              Get a Quote <ArrowUpRight className="h-4 w-4" />
            </Button>
            {wa ? (
              <Button href={wa} variant="ghost-light" size="lg">
                <WhatsAppIcon className="h-5 w-5" /> Chat on WhatsApp
              </Button>
            ) : (
              <span
                className="inline-flex min-h-14 items-center gap-2.5 rounded-[28px] border border-dashed border-white/20 px-6 py-3 text-[0.9rem] font-semibold text-white/45 sm:px-7"
                title="Add contact.whatsapp in src/config/site.ts"
              >
                <WhatsAppIcon className="h-5 w-5" /> WhatsApp — number to be added
              </span>
            )}
          </div>
        </div>

        <div className="mt-16 grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14">
          <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-6 backdrop-blur-sm sm:p-8">
            <ul>
              <Detail
                icon={<Phone className="h-4 w-4" />}
                label="Phone & WhatsApp"
                value={contact.phone}
                href={telLink(contact.phone)}
                placeholder="Phone number — to be added"
              />
              <Detail
                icon={<Mail className="h-4 w-4" />}
                label="Email"
                value={contact.email}
                href={`mailto:${contact.email}`}
                placeholder="Email address — to be added"
              />
              {offices.map((o) => (
                <li key={o.label} className="flex items-start gap-4 border-b border-white/10 py-5 last:border-b-0">
                  <span className="border-gold/30 text-gold grid h-10 w-10 shrink-0 place-items-center rounded-full border">
                    <MapPin className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[0.7rem] font-semibold tracking-[0.22em] text-white/45 uppercase">{o.label}</p>
                    <address className="mt-1 font-semibold text-white not-italic">
                      {o.lines.map((l) => (
                        <span key={l} className="block">
                          {l}
                        </span>
                      ))}
                    </address>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      <a href={telLink(o.phone)} className="hover:text-gold-light text-white/80 transition">
                        {o.phone}
                      </a>
                      <a
                        href={mapsLink(o.mapQuery)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-gold-light hover:text-gold transition"
                      >
                        Get directions ↗
                      </a>
                    </div>
                  </div>
                </li>
              ))}
              {contact.hours && (
                <Detail icon={<Clock className="h-4 w-4" />} label="Hours" value={contact.hours} placeholder="" />
              )}
            </ul>
            <div className="mt-6 flex flex-wrap gap-2.5">
              {socials.map((s) =>
                s.url ? (
                  <a
                    key={s.label}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    className="hover:border-gold hover:bg-gold hover:text-midnight grid h-11 w-11 place-items-center rounded-full border border-white/15 text-white/75 transition"
                  >
                    <SocialIcon name={s.label} />
                  </a>
                ) : (
                  <span
                    key={s.label}
                    role="img"
                    aria-label={`${s.label} (link to be added)`}
                    title={`${s.label} — add link in src/config/site.ts`}
                    className="grid h-11 w-11 place-items-center rounded-full border border-dashed border-white/15 text-white/30"
                  >
                    <SocialIcon name={s.label} />
                  </span>
                ),
              )}
            </div>
          </div>

          <form
            onSubmit={submit}
            noValidate
            className="bg-midnight/50 rounded-[28px] border border-white/10 p-6 backdrop-blur-sm sm:p-8"
          >
            <h3 className="font-display text-2xl font-semibold">Send us an enquiry</h3>
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <TextField
                dark
                label="Name"
                value={f.name}
                onChange={set('name')}
                error={errors.name}
                autoComplete="name"
                placeholder="Your name"
              />
              <TextField
                dark
                label="Email"
                type="email"
                value={f.email}
                onChange={set('email')}
                error={errors.email}
                autoComplete="email"
                inputMode="email"
                placeholder="you@example.com"
              />
              <TextField
                dark
                optional
                label="Phone"
                type="tel"
                value={f.phone}
                onChange={set('phone')}
                autoComplete="tel"
                inputMode="tel"
                placeholder="+00 000 000 0000"
              />
              <SelectField
                dark
                optional
                label="Topic"
                value={f.topic}
                onChange={set('topic')}
                placeholder="Select a topic"
                options={['New shipment', 'Existing shipment', 'Business shipping', 'Documents & requirements', 'Other'].map(
                  (v) => ({ value: v, label: v }),
                )}
              />
              <TextArea
                dark
                className="sm:col-span-2"
                label="Message"
                value={f.message}
                onChange={set('message')}
                error={errors.message}
                placeholder="How can we help?"
              />
            </div>
            <div aria-live="polite">
              {outcome.s === 'sent' && (
                <p className="mt-5 flex items-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4 text-sm text-emerald-100">
                  <Check className="h-4 w-4 shrink-0" /> Thank you — your message has been received. We’ll be in touch soon.
                </p>
              )}
              {outcome.s === 'not-configured' && (
                <p className="border-gold/35 bg-gold/10 mt-5 flex items-start gap-2 rounded-2xl border p-4 text-sm text-white/85">
                  <Info className="text-gold mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    <strong>Online messaging isn’t connected yet, so your message has not been sent.</strong> Please{' '}
                    <a
                      className="underline"
                      href={`https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(f.message)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      send it on WhatsApp
                    </a>
                    , call {contact.phone} or email{' '}
                    <a
                      className="underline"
                      href={`mailto:${contact.email}?subject=${encodeURIComponent('Website enquiry')}&body=${encodeURIComponent(f.message)}`}
                    >
                      {contact.email}
                    </a>
                    .
                  </span>
                </p>
              )}
              {outcome.s === 'failed' && (
                <p className="mt-5 flex items-center gap-2 rounded-2xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-100">
                  <CircleAlert className="h-4 w-4 shrink-0" /> {outcome.msg}
                </p>
              )}
            </div>
            <div className="mt-6 flex justify-end">
              <button
                type="submit"
                disabled={outcome.s === 'sending'}
                className="bg-gold text-midnight hover:bg-gold-light inline-flex h-12 items-center gap-2 rounded-full px-7 text-sm font-semibold transition disabled:opacity-70"
              >
                {outcome.s === 'sending' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {outcome.s === 'sending' ? 'Sending…' : 'Send enquiry'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
