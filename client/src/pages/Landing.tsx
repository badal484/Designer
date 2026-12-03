import { CalendarDays, Lock, ScanLine, Sparkles } from 'lucide-react';
import { Link, Navigate } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { Logo } from '../components/Logo';
import { buttonClasses } from '../components/ui/button-classes';

const FEATURES = [
  {
    icon: ScanLine,
    title: 'Snap it, AI tags it',
    body: 'Photograph a piece and Styloom fills in the category, colours, season and occasion. You just check it.',
  },
  {
    icon: Sparkles,
    title: 'Built for Indian wardrobes',
    body: 'Kurtas and sarees sit next to jeans and sneakers, and monsoon counts as a season.',
  },
  {
    icon: Lock,
    title: 'Your photos stay yours',
    body: 'Photos are never public links. Only you can open them, and only while signed in.',
  },
  {
    icon: CalendarDays,
    title: 'Coming next: outfits',
    body: 'Outfit ideas from your own clothes, for the weather and the day you have planned.',
  },
];

export function Landing() {
  const { user } = useAuth();
  if (user) return <Navigate to="/wardrobe" replace />;

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex h-20 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <nav aria-label="Account" className="flex items-center gap-2">
          <Link to="/login" className={buttonClasses('ghost', 'sm')}>
            Sign in
          </Link>
          <Link to="/register" className={buttonClasses('primary', 'sm')}>
            Get started
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-16">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-sm text-ink-muted">
              <span className="size-2 rounded-full bg-saffron-500" aria-hidden="true" />
              Your AI wardrobe, woven together
            </p>
            <h1 className="font-display text-5xl leading-[1.05] tracking-tight sm:text-6xl">
              Wear more of
              <br />
              what you <em className="text-indigo-600">already own.</em>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-ink-muted">
              Styloom turns your closet into a searchable, AI-catalogued wardrobe, so getting dressed starts with what's on your shelf, not
              what's in your cart.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className={buttonClasses('primary', 'md')}>
                Create your wardrobe
              </Link>
              <Link to="/login" className={buttonClasses('secondary', 'md')}>
                I have an account
              </Link>
            </div>
          </div>

          {/* A woven pattern standing in for product photography. */}
          <div aria-hidden="true" className="relative mx-auto aspect-square w-full max-w-md">
            <div className="absolute inset-0 rotate-3 rounded-xl bg-indigo-600" />
            <div
              className="absolute inset-0 -rotate-2 rounded-xl border border-line bg-surface shadow-raised"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(90deg, var(--color-indigo-100) 0 14px, transparent 14px 28px), repeating-linear-gradient(0deg, color-mix(in srgb, var(--color-saffron-300) 55%, transparent) 0 14px, transparent 14px 28px)',
              }}
            />
            <div className="absolute bottom-6 left-6 right-6 rounded-lg bg-surface/95 p-4 shadow-raised">
              <p className="text-sm text-ink-muted">AI tagged</p>
              <p className="font-display text-xl">Olive cotton kurta</p>
              <p className="mt-1 text-sm text-ink-muted">Ethnic · olive, gold · festive · monsoon</p>
            </div>
          </div>
        </section>

        <section aria-labelledby="features" className="border-t border-line bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 id="features" className="font-display text-3xl">
              What Styloom does
            </h2>
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <li key={title} className="rounded-lg border border-line bg-canvas p-5">
                  <Icon className="size-6 text-indigo-600" aria-hidden="true" />
                  <h3 className="mt-3 font-medium">{title}</h3>
                  <p className="mt-1 text-sm text-ink-muted">{body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="mx-auto max-w-6xl px-4 py-8 text-sm text-ink-muted sm:px-6">© {new Date().getFullYear()} Styloom</footer>
    </div>
  );
}
