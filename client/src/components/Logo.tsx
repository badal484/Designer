import { Link } from 'react-router';

/** The Styloom wordmark with its woven-thread mark. */
export function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2 rounded-md" aria-label="Styloom home">
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="var(--color-indigo-600)" />
        <path d="M8 10h16M8 16h16M8 22h16" stroke="var(--color-canvas)" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M12 7v18M20 7v18" stroke="var(--color-saffron-500)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="3 3" />
      </svg>
      <span className="font-display text-2xl tracking-tight text-ink">Styloom</span>
    </Link>
  );
}
