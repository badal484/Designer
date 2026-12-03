import { Link } from 'react-router';
import { Logo } from '../components/Logo';
import { buttonClasses } from '../components/ui/button-classes';

export function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
      <Logo />
      <div>
        <h1 className="font-display text-4xl">This page isn't in the wardrobe</h1>
        <p className="mt-2 text-ink-muted">The link may be old or mistyped.</p>
      </div>
      <Link to="/" className={buttonClasses('primary', 'md')}>
        Go home
      </Link>
    </div>
  );
}
