import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  CloudRain,
  IndianRupee,
  Lock,
  MessageCircle,
  Palette,
  ScanLine,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  TrendingDown,
  Wand2,
} from 'lucide-react';
import { Link, Navigate } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { Logo } from '../components/Logo';
import { buttonClasses } from '../components/ui/button-classes';
import { cx } from '../lib/cx';

const IMAGES = {
  heroWardrobe: '/images/hero-wardrobe.jpg',
  snapTag: '/images/step-snap-tag.jpg',
  wardrobeInsights: '/images/step-wardrobe-insights.jpg',
  studioPalette: '/images/studio-palette.jpg',
  studioLookbook: '/images/studio-lookbook.jpg',
};

const MARQUEE_ITEMS = [
  'Kurtas & Sarees',
  'Denim & Sneakers',
  'Monsoon-Ready',
  'Cost Per Wear in ₹',
  'Zero Public Photo Links',
  'Open-Meteo Live Weather',
  'Rule-Checked Outfits',
];

const PILLARS = [
  {
    id: 'digitize',
    num: '01',
    tab: 'Digitize & Auto-Tag',
    eyebrow: 'Effortless Cataloguing',
    title: 'Turn a messy hanger shot into a searchable atelier.',
    body: 'Photograph a garment once. Your browser shrinks it privately and strips EXIF location data before Gemini suggests category, colours, pattern, season, and dressiness — ready for your one-tap confirmation.',
    image: IMAGES.snapTag,
    imageAlt: 'Top-down flatlay of an indigo handloom kurta, folded jeans, and tan leather loafers on cream linen',
    badge: 'Gemini Vision · EXIF Stripped',
    highlights: [
      { label: 'Category', value: 'Ethnic · Kurta' },
      { label: 'Palette', value: 'Indigo, Ivory' },
      { label: 'Season', value: 'Summer · Monsoon' },
      { label: 'Price Paid', value: '₹1,650' },
    ],
  },
  {
    id: 'style',
    num: '02',
    tab: 'Weather & Outfit Rules',
    eyebrow: 'Closet-First Intelligence',
    title: 'Daily looks built strictly from IDs in your own closet.',
    body: 'Pick an occasion and Styloom checks your city’s live weather via Open-Meteo. Our server constrains the AI to pieces you already own, enforces outfit rules in code, and guarantees “Show different looks” never repeats a combo.',
    image: IMAGES.studioLookbook,
    imageAlt: 'Modern Indian-fusion lookbook featuring a deep indigo overshirt layered over an ivory cotton kurta',
    badge: 'Open-Meteo · 0 Repeats',
    highlights: [
      { label: 'Weather Fit', value: '28°C · Humid' },
      { label: 'Rule Engine', value: 'Passed 4/4' },
      { label: 'Invented Items', value: '0% (Schema-locked)' },
      { label: 'Repeat Window', value: 'Skipped 14d' },
    ],
  },
  {
    id: 'insights',
    num: '03',
    tab: 'Planner & ₹ Insights',
    eyebrow: 'Mindful Wardrobe ROI',
    title: 'Plan your week and watch your cost-per-wear drop.',
    body: 'Schedule outfits on a weekly calendar and mark them worn with a race-safe atomic update. One MongoDB aggregation surfaces utilisation, most-worn staples, 30-day unworn pieces, and true cost per wear in rupees.',
    image: IMAGES.wardrobeInsights,
    imageAlt: 'Minimalist oak wardrobe shelf with neatly folded garments in indigo, saffron, olive, and ivory',
    badge: 'MongoDB Analytics · ₹ ROI',
    highlights: [
      { label: 'Utilisation', value: '74% (+18%)' },
      { label: 'Top Staple', value: '42 wears' },
      { label: 'Avg Cost / Wear', value: '₹94' },
      { label: '30d Unworn', value: '3 pieces' },
    ],
  },
] as const;

const OUTFIT_SCENARIOS = [
  {
    id: 'monsoon',
    label: 'Monsoon Office',
    city: 'Mumbai',
    weather: '27°C · Light Rain',
    icon: CloudRain,
    occasion: 'Smart Casual',
    pieces: [
      { role: 'Top', name: 'Indigo Handloom Kurta', meta: 'Cotton · ₹1,650 · 14 wears', swatch: '#2b3486' },
      { role: 'Bottom', name: 'Sand Tapered Chinos', meta: 'Twill · ₹2,200 · 22 wears', swatch: '#d9cbb8' },
      { role: 'Footwear', name: 'Tan Water-Safe Loafers', meta: 'Leather · ₹2,899 · 31 wears', swatch: '#9c6644' },
    ],
    checks: [
      'Breathable handloom cotton chosen for 84% humidity',
      'Tapered ankle hem clears monsoon puddles',
      'Zero repeats in the last 14 days',
    ],
    costPerWear: '₹98 / wear',
  },
  {
    id: 'festive',
    label: 'Festive Evening',
    city: 'Jaipur',
    weather: '24°C · Clear',
    icon: Sparkles,
    occasion: 'Festive',
    pieces: [
      { role: 'Top', name: 'Saffron Silk-Blend Kurta', meta: 'Silk · ₹3,400 · 5 wears', swatch: '#e8a33d' },
      { role: 'Bottom', name: 'Ivory Raw-Silk Trousers', meta: 'Raw Silk · ₹1,950 · 9 wears', swatch: '#f3eee6' },
      { role: 'Footwear', name: 'Handwoven Mojaris', meta: 'Craft · ₹1,600 · 11 wears', swatch: '#7f4f24' },
    ],
    checks: [
      'Warm saffron & ivory harmony verified',
      'Matched to your Warm Autumn colour palette',
      'Saved 100% of your ₹0 impulse budget',
    ],
    costPerWear: '₹278 / wear',
  },
  {
    id: 'weekend',
    label: 'Weekend Brunch',
    city: 'Bengaluru',
    weather: '29°C · Sunny',
    icon: Sun,
    occasion: 'Casual',
    pieces: [
      { role: 'Top', name: 'Olive Linen Camp Shirt', meta: 'Linen · ₹1,890 · 18 wears', swatch: '#556b2f' },
      { role: 'Bottom', name: 'Washed Indigo Denim', meta: 'Denim · ₹2,499 · 42 wears', swatch: '#3d5a80' },
      { role: 'Footwear', name: 'Chalk Canvas Sneakers', meta: 'Canvas · ₹2,999 · 37 wears', swatch: '#ede9e0' },
    ],
    checks: [
      'Lightweight linen for sunny afternoon',
      'Pairs an under-worn shirt with a staple jean',
      'Outfit rules passed · Never suggested before',
    ],
    costPerWear: '₹76 / wear',
  },
] as const;

export function Landing() {
  const { user } = useAuth();
  const [activePillarId, setActivePillarId] = useState<(typeof PILLARS)[number]['id']>('digitize');
  const [activeScenarioId, setActiveScenarioId] = useState<(typeof OUTFIT_SCENARIOS)[number]['id']>('monsoon');

  if (user) return <Navigate to="/wardrobe" replace />;

  const activePillar = PILLARS.find((p) => p.id === activePillarId) ?? PILLARS[0];
  const activeScenario = OUTFIT_SCENARIOS.find((s) => s.id === activeScenarioId) ?? OUTFIT_SCENARIOS[0];
  const ScenarioIcon = activeScenario.icon;

  return (
    <div className="min-h-dvh bg-canvas text-ink">
      {/* Editorial Glass Header */}
      <header className="sticky top-0 z-40 border-b border-line/80 bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-18 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <nav aria-label="Primary" className="hidden items-center gap-8 text-sm font-medium text-ink-muted md:flex">
            <a href="#atelier" className="transition-colors hover:text-ink">
              Atelier
            </a>
            <a href="#outfit-matcher" className="transition-colors hover:text-ink">
              Lookbook
            </a>
            <a href="#studio" className="transition-colors hover:text-ink">
              Studio
            </a>
            <a href="#wardrobe-os" className="transition-colors hover:text-ink">
              Wardrobe OS
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/login" className={buttonClasses('ghost', 'sm')}>
              Sign in
            </Link>
            <Link to="/register" className={buttonClasses('primary', 'sm')}>
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Asymmetric Magazine Hero */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 right-0 h-[560px] w-[560px] rounded-full opacity-35 blur-3xl"
            style={{
              background: 'radial-gradient(circle, var(--color-indigo-100) 0%, var(--color-saffron-300) 45%, transparent 72%)',
            }}
          />

          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-10 sm:px-6 lg:grid-cols-[1.06fr_0.94fr] lg:pb-28 lg:pt-16">
            <div>
              <div className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted shadow-card">
                <span className="size-2 rounded-full bg-saffron-500" aria-hidden="true" />
                Personal Wardrobe Atelier · India
              </div>

              <h1 className="font-display text-5xl leading-[1.02] tracking-tight sm:text-6xl lg:text-[4.25rem]">
                Wear more of
                <br />
                what you <em className="italic text-indigo-600">already own.</em>
              </h1>

              <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-muted">
                An AI stylist for Indian wardrobes. Photograph your clothes once — Styloom catalogues every kurta, saree, tee, and sneaker,
                builds weather-ready outfits from your own shelf, and tracks your cost per wear in rupees.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link to="/register" className={buttonClasses('primary', 'md')}>
                  Create your wardrobe
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link to="/login" className={buttonClasses('secondary', 'md')}>
                  I have an account
                </Link>
              </div>

              <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-line pt-6">
                <div>
                  <dt className="text-[11px] uppercase tracking-wider text-ink-subtle">Wardrobe DNA</dt>
                  <dd className="mt-1 font-display text-lg font-medium text-ink">Kurtas &amp; Denim</dd>
                </div>
                <div>
                  <dt className="text-[11px] uppercase tracking-wider text-ink-subtle">Live Context</dt>
                  <dd className="mt-1 font-display text-lg font-medium text-ink">Monsoon &amp; ₹</dd>
                </div>
                <div>
                  <dt className="text-[11px] uppercase tracking-wider text-ink-subtle">Architecture</dt>
                  <dd className="mt-1 font-display text-lg font-medium text-ink">Private by default</dd>
                </div>
              </dl>
            </div>

            {/* Framed Editorial Hero Photography + Floating Glassmorphic UI */}
            <div className="relative mx-auto w-full max-w-lg lg:max-w-none">
              <div className="relative aspect-[4/4.7] overflow-hidden rounded-xl border border-line bg-sunken shadow-raised">
                <img
                  src={IMAGES.heroWardrobe}
                  alt="Minimalist teakwood clothing rack holding an indigo linen kurta, olive cotton shirt, ivory trousers, and sand blazer"
                  className="h-full w-full object-cover object-right"
                  loading="eager"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-ink/65 via-ink/10 to-transparent"
                />

                {/* Top-right floating weather pill */}
                <div className="animate-float-slow absolute right-4 top-4 flex items-center gap-2 rounded-full border border-white/35 bg-surface/95 px-3.5 py-1.5 text-xs font-medium text-ink shadow-raised backdrop-blur-md">
                  <CloudRain className="size-3.5 text-indigo-600" aria-hidden="true" />
                  <span>Mumbai · 28°C Monsoon</span>
                </div>

                {/* Bottom floating AI-tagged garment & outfit card */}
                <div className="absolute bottom-4 left-4 right-4 rounded-lg border border-line/80 bg-surface/95 p-4 shadow-raised backdrop-blur-md">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-600">
                          <Sparkles className="size-3" aria-hidden="true" />
                          AI tagged · 0 repeats
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="size-2.5 rounded-full bg-indigo-600" aria-hidden="true" />
                          <span className="size-2.5 rounded-full bg-[#556b2f]" aria-hidden="true" />
                          <span className="size-2.5 rounded-full border border-line bg-[#f3eee6]" aria-hidden="true" />
                        </span>
                      </div>
                      <p className="mt-2 font-display text-xl leading-snug text-ink">Indigo linen kurta + Ivory trousers</p>
                      <p className="mt-0.5 text-xs text-ink-muted">Ethnic fusion · Indigo, ivory · Festive &amp; Monsoon</p>
                    </div>
                    <div className="shrink-0 rounded-md bg-sunken px-3 py-1.5 text-right tabular-nums">
                      <p className="text-[10px] uppercase tracking-wider text-ink-subtle">Cost / wear</p>
                      <p className="font-semibold text-indigo-600">₹132</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Tactile Editorial Marquee */}
        <div className="overflow-hidden border-y border-line bg-surface py-3.5" aria-hidden="true">
          <div className="animate-marquee items-center gap-8 text-xs font-medium uppercase tracking-[0.2em] text-ink-muted">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
              <span key={`${item}-${idx}`} className="inline-flex items-center gap-8 whitespace-nowrap">
                <span>{item}</span>
                <span className="size-1.5 rounded-full bg-saffron-500" />
              </span>
            ))}
          </div>
        </div>

        {/* 3-Pillar Interactive Product Showcase (Indyx / Alta inspired) */}
        <section id="atelier" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">How Styloom works</p>
              <h2 className="mt-2 font-display text-3xl leading-tight tracking-tight sm:text-4xl lg:text-[2.75rem]">
                Built for how you <em className="italic">actually</em> get dressed.
              </h2>
            </div>

            {/* Interactive Pillar Switcher */}
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Styloom workflow pillars">
              {PILLARS.map((pillar) => {
                const selected = pillar.id === activePillar.id;
                return (
                  <button
                    key={pillar.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActivePillarId(pillar.id)}
                    className={cx(
                      'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-all',
                      selected
                        ? 'border-indigo-600 bg-indigo-600 text-white shadow-card'
                        : 'border-line-strong bg-surface text-ink-muted hover:bg-sunken hover:text-ink',
                    )}
                  >
                    <span className={cx('font-mono text-xs', selected ? 'text-saffron-300' : 'text-ink-subtle')}>{pillar.num}</span>
                    <span>{pillar.tab}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editorial Spread */}
          <div className="mt-10 grid items-stretch overflow-hidden rounded-xl border border-line bg-surface shadow-raised lg:grid-cols-[1.05fr_0.95fr]">
            <div className="relative min-h-[340px] bg-sunken lg:min-h-[460px]">
              <img
                src={activePillar.image}
                alt={activePillar.imageAlt}
                className="h-full w-full object-cover"
              />
              <span className="absolute left-5 top-5 rounded-full border border-white/30 bg-surface/95 px-3.5 py-1.5 text-xs font-semibold text-indigo-600 shadow-card backdrop-blur-sm">
                {activePillar.badge}
              </span>
            </div>

            <div className="flex flex-col justify-between p-7 sm:p-10">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-subtle">
                  {activePillar.num} / {activePillar.eyebrow}
                </p>
                <h3 className="mt-3 font-display text-3xl leading-snug text-ink">{activePillar.title}</h3>
                <p className="mt-4 text-base leading-relaxed text-ink-muted">{activePillar.body}</p>
              </div>

              <div className="mt-8">
                <div className="grid grid-cols-2 gap-3 border-t border-line pt-6">
                  {activePillar.highlights.map((h) => (
                    <div key={h.label} className="rounded-lg border border-line bg-canvas px-3.5 py-2.5">
                      <p className="text-[11px] uppercase tracking-wider text-ink-subtle">{h.label}</p>
                      <p className="mt-0.5 font-medium tabular-nums text-ink">{h.value}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-6">
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:underline"
                  >
                    Try this with your own wardrobe
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Lookbook Canvas & Weather Matcher */}
        <section id="outfit-matcher" className="border-y border-line bg-sunken/75 py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">Interactive lookbook</p>
                <h2 className="mt-2 font-display text-3xl leading-tight tracking-tight sm:text-4xl">
                  Outfits checked by code, not just guessed by AI.
                </h2>
                <p className="mt-4 text-base leading-relaxed text-ink-muted">
                  Switch scenarios below. Styloom constrains Gemini to the exact IDs in your closet, then enforces outfit rules and repeat
                  checks on the server before showing a single look.
                </p>

                <div className="mt-7 flex flex-wrap gap-2" role="tablist" aria-label="Outfit scenarios">
                  {OUTFIT_SCENARIOS.map((scenario) => {
                    const Icon = scenario.icon;
                    const selected = scenario.id === activeScenario.id;
                    return (
                      <button
                        key={scenario.id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setActiveScenarioId(scenario.id)}
                        className={cx(
                          'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors',
                          selected
                            ? 'border-indigo-600 bg-indigo-600 text-white shadow-card'
                            : 'border-line-strong bg-surface text-ink hover:bg-canvas',
                        )}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                        {scenario.label}
                      </button>
                    );
                  })}
                </div>

                <ul className="mt-7 space-y-3">
                  {activeScenario.checks.map((check) => (
                    <li key={check} className="flex items-start gap-2.5 text-sm text-ink">
                      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-success-600/15 text-success-600">
                        <Check className="size-3.5" aria-hidden="true" />
                      </span>
                      <span>{check}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Editorial Lookbook Canvas Card */}
              <div className="rounded-xl border border-line bg-surface p-6 shadow-raised sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <ScenarioIcon className="size-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        {activeScenario.city} · {activeScenario.weather}
                      </p>
                      <p className="text-xs text-ink-muted">Occasion: {activeScenario.occasion}</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-sunken px-3 py-1 text-xs font-semibold tabular-nums text-indigo-600">
                    Avg {activeScenario.costPerWear}
                  </span>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  {activeScenario.pieces.map((piece) => (
                    <div
                      key={piece.name}
                      className="flex flex-col justify-between rounded-lg border border-line bg-canvas p-4"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-semibold uppercase tracking-widest text-ink-subtle">{piece.role}</span>
                          <span
                            className="size-5 rounded-full border border-black/10 shadow-card"
                            style={{ backgroundColor: piece.swatch }}
                            aria-hidden="true"
                          />
                        </div>
                        <p className="mt-4 font-display text-lg leading-snug text-ink">{piece.name}</p>
                      </div>
                      <p className="mt-3 border-t border-line pt-2.5 text-xs text-ink-muted">{piece.meta}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex items-center justify-between rounded-lg bg-indigo-50/75 px-4 py-3 text-xs text-indigo-700">
                  <span>All 3 pieces verified from your owned wardrobe</span>
                  <Link to="/register" className="inline-flex items-center gap-1 font-semibold hover:underline">
                    Build yours <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Asymmetrical Capsule Bento Grid (Wardrobe OS) */}
        <section id="wardrobe-os" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-24">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">Wardrobe OS</p>
              <h2 className="mt-2 font-display text-3xl tracking-tight sm:text-4xl">
                Every tool works off the same closet.
              </h2>
            </div>
            <p className="max-w-md text-sm text-ink-muted">
              From Sunday evening cataloguing to Monday morning dressing and month-end ₹ insights.
            </p>
          </div>

          <div className="mt-10 grid gap-5 lg:grid-cols-12">
            {/* Tall Featured Left Card: AI Stylist Chat */}
            <div className="flex flex-col justify-between rounded-xl border border-line bg-surface p-6 shadow-card lg:col-span-5 lg:row-span-2">
              <div>
                <span className="inline-flex size-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <MessageCircle className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-2xl text-ink">A stylist who knows your rack</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  Saved conversations with an AI stylist that already knows your pieces, local weather, and colour palette.
                </p>
              </div>

              {/* Simulated Stylist Chat Snippet */}
              <div className="mt-6 space-y-3 rounded-lg border border-line bg-canvas p-4 text-xs">
                <div className="ml-6 rounded-lg bg-indigo-600 px-3.5 py-2.5 text-white">
                  What should I wear to a humid evening sangeet in Mumbai?
                </div>
                <div className="mr-4 rounded-lg border border-line bg-surface px-3.5 py-2.5 text-ink">
                  <p className="font-semibold text-indigo-600">Styloom</p>
                  <p className="mt-1 leading-relaxed text-ink-muted">
                    Pair your <strong className="text-ink">Indigo Handloom Kurta</strong> with{' '}
                    <strong className="text-ink">Ivory Raw-Silk Trousers</strong> and <strong className="text-ink">Mojaris</strong> —
                    breathable for 29°C and untouched for 18 days.
                  </p>
                </div>
              </div>
            </div>

            {/* Top-right Wide Card: Wardrobe Insights */}
            <div className="flex flex-col justify-between rounded-xl border border-line bg-surface p-6 shadow-card sm:flex-row sm:items-center sm:gap-6 lg:col-span-7">
              <div className="max-w-sm">
                <span className="inline-flex size-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <TrendingDown className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-display text-2xl text-ink">Wardrobe insights in ₹</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  See total closet value, utilisation %, most-worn staples, 30-day unworn items, and true cost per wear.
                </p>
              </div>
              <div className="mt-5 shrink-0 rounded-lg border border-line bg-canvas p-4 sm:mt-0 sm:w-52">
                <p className="text-[11px] uppercase tracking-wider text-ink-subtle">Closet Utilisation</p>
                <p className="mt-1 font-display text-3xl tabular-nums text-indigo-600">74%</p>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-sunken">
                  <div className="h-full w-3/4 rounded-full bg-indigo-600" />
                </div>
                <p className="mt-2 text-[11px] text-ink-muted">38 of 51 pieces worn this month</p>
              </div>
            </div>

            {/* Bottom-right Trio */}
            <div className="rounded-xl border border-line bg-surface p-5 shadow-card lg:col-span-4">
              <span className="inline-flex size-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <CalendarDays className="size-4.5" aria-hidden="true" />
              </span>
              <h3 className="mt-3.5 font-semibold text-ink">Race-safe weekly planner</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                Plan your week and mark outfits worn once — atomic updates prevent double counting across tabs.
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5 shadow-card lg:col-span-3">
              <span className="inline-flex size-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <ScanLine className="size-4.5" aria-hidden="true" />
              </span>
              <h3 className="mt-3.5 font-semibold text-ink">Snap &amp; AI tag</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                Auto-fills category, colours, pattern, season &amp; dressiness.
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5 shadow-card lg:col-span-4">
              <span className="inline-flex size-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <Wand2 className="size-4.5" aria-hidden="true" />
              </span>
              <h3 className="mt-3.5 font-semibold text-ink">Zero-repeat outfit rules</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                Every look is validated in code so you never get awkward pairings or repeats.
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5 shadow-card lg:col-span-4">
              <span className="inline-flex size-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <ShoppingBag className="size-4.5" aria-hidden="true" />
              </span>
              <h3 className="mt-3.5 font-semibold text-ink">Budget-capped shopping</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                Set a ₹ budget and get prioritised gap-fillers linked to Myntra, AJIO &amp; Amazon.
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface p-5 shadow-card lg:col-span-4">
              <span className="inline-flex size-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <Sparkles className="size-4.5" aria-hidden="true" />
              </span>
              <h3 className="mt-3.5 font-semibold text-ink">Tuned for Indian closets</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                Kurtas &amp; sarees sit beside jeans &amp; sneakers, with monsoon as a first-class season.
              </p>
            </div>
          </div>
        </section>

        {/* Dark Indigo Editorial Studio Showcase */}
        <section id="studio" className="bg-indigo-700 text-white">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1.02fr_0.98fr] lg:py-24">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-medium text-saffron-300">
                <Palette className="size-3.5" aria-hidden="true" />
                Styloom Studio &amp; Smart Shopping
              </p>
              <h2 className="mt-4 font-display text-3xl leading-tight tracking-tight sm:text-4xl lg:text-[2.6rem]">
                A personal colour studio &amp; honest second opinion — without saving your selfies.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-indigo-100">
                Before you step out or click “buy”, run a quick check in Styloom Studio. Studio photos are analysed in memory and discarded
                immediately.
              </p>

              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-white/15 bg-white/5 p-4">
                  <p className="font-medium text-white">Outfit Check</p>
                  <p className="mt-1 text-sm text-indigo-100">
                    Upload a mirror photo for scored, kind feedback on silhouette, contrast, and footwear pairing.
                  </p>
                </div>
                <div className="rounded-lg border border-white/15 bg-white/5 p-4">
                  <p className="font-medium text-white">Colour Palette</p>
                  <p className="mt-1 text-sm text-indigo-100">
                    Discover your colour season, undertone, and wearable swatches from a single selfie.
                  </p>
                </div>
                <div className="rounded-lg border border-white/15 bg-white/5 p-4">
                  <p className="font-medium text-white">Virtual Try-On</p>
                  <p className="mt-1 text-sm text-indigo-100">
                    Generate an AI preview of you wearing any garment already sitting in your Styloom closet.
                  </p>
                </div>
                <div className="rounded-lg border border-white/15 bg-white/5 p-4">
                  <p className="flex items-center gap-1.5 font-medium text-white">
                    <IndianRupee className="size-4 text-saffron-300" aria-hidden="true" />
                    Budget Shopping Planner
                  </p>
                  <p className="mt-1 text-sm text-indigo-100">
                    Server-enforced ₹ budget that recommends only missing gaps, linked to Myntra, AJIO &amp; Amazon.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="overflow-hidden rounded-xl border border-white/20 bg-white/5 shadow-raised">
                <img
                  src={IMAGES.studioLookbook}
                  alt="Contemporary Indian-fusion lookbook featuring an indigo overshirt over an ivory kurta"
                  className="aspect-[3/4] h-full w-full object-cover"
                  loading="lazy"
                />
              </div>
              <div className="mt-8 overflow-hidden rounded-xl border border-white/20 bg-white/5 shadow-raised">
                <img
                  src={IMAGES.studioPalette}
                  alt="Handloom indigo cotton, saffron silk, olive linen, and ivory khadi fabric swatches on travertine stone"
                  className="aspect-[3/4] h-full w-full object-cover"
                  loading="lazy"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Privacy & Trust Banner */}
        <section className="border-b border-line bg-surface">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-12 sm:px-6 md:flex-row md:items-center">
            <div className="flex items-start gap-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <ShieldCheck className="size-6" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-2xl text-ink">Your wardrobe is personal. We keep it that way.</h2>
                <p className="mt-1 max-w-2xl text-sm text-ink-muted">
                  Photos are stripped of EXIF location data in your browser, served only through owner-checked routes, and never shared as public
                  links. Export everything as JSON or delete your account anytime.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 text-xs font-medium text-ink-muted">
              <Lock className="size-4 text-indigo-600" aria-hidden="true" />
              <span>Private by architecture</span>
            </div>
          </div>
        </section>

        {/* Final Editorial CTA */}
        <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="relative overflow-hidden rounded-xl border border-line bg-sunken shadow-raised">
            <img
              src={IMAGES.wardrobeInsights}
              alt="Neatly folded wardrobe essentials in indigo, saffron, olive, and ivory"
              className="absolute inset-0 h-full w-full object-cover opacity-20"
              loading="lazy"
            />
            <div className="relative flex flex-col items-start justify-between gap-6 p-8 sm:p-14 lg:flex-row lg:items-center">
              <div className="max-w-xl">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">Start in 60 seconds</p>
                <h2 className="mt-2 font-display text-3xl tracking-tight sm:text-4xl">
                  Ready to rediscover your own closet?
                </h2>
                <p className="mt-3 text-base text-ink-muted">
                  Add five pieces from your wardrobe today and get your first weather-ready outfit without buying a thing.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link to="/register" className={buttonClasses('primary', 'md')}>
                  Create free account
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
                <Link to="/login" className={buttonClasses('secondary', 'md')}>
                  Sign in
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-canvas">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-sm text-ink-muted sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="text-xs text-ink-subtle">Your AI wardrobe, woven together.</span>
          </div>
          <div className="flex items-center gap-6">
            <Link to="/login" className="hover:text-ink">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-ink">
              Get started
            </Link>
            <span>© {new Date().getFullYear()} Styloom</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
