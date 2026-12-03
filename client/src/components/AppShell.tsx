import { LogOut, Settings } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { cx } from '../lib/cx';
import { Logo } from './Logo';
import { Button } from './ui/Button';

const NAV = [
  { to: '/wardrobe', label: 'Wardrobe' },
  { to: '/outfits', label: 'Outfits' },
  { to: '/planner', label: 'Planner' },
  { to: '/stylist', label: 'Stylist' },
  { to: '/studio', label: 'Studio' },
  { to: '/insights', label: 'Insights' },
  { to: '/shopping', label: 'Shopping' },
];

function NavLinks({ className }: { className?: string }) {
  return (
    <nav aria-label="Main" className={className}>
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            cx(
              'shrink-0 rounded-md px-3 py-2 text-sm font-medium transition-colors',
              isActive ? 'bg-indigo-50 text-indigo-700' : 'text-ink-muted hover:bg-sunken hover:text-ink',
            )
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function AppShell() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      navigate('/', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6 xl:gap-6">
          <Logo to="/wardrobe" />
          <NavLinks className="hidden gap-1 lg:flex" />
          <div className="ml-auto flex items-center gap-3">
            <Link
              to="/settings"
              className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-ink-muted hover:bg-sunken hover:text-ink"
              aria-label="Settings"
            >
              <Settings className="size-4" aria-hidden="true" />
              <span className="hidden max-w-32 truncate font-medium text-ink sm:inline">{user?.name}</span>
            </Link>
            <Button variant="ghost" size="sm" onClick={handleSignOut} loading={signingOut}>
              {!signingOut && <LogOut className="size-4" aria-hidden="true" />}
              <span className="max-sm:sr-only">Sign out</span>
            </Button>
          </div>
        </div>
        {/* Below lg the sections scroll sideways in a second row. */}
        <NavLinks className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 pb-2 sm:px-5 lg:hidden" />
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>
    </div>
  );
}
