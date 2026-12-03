import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Spinner } from '../components/ui/Spinner';
import { useAuth } from './useAuth';

function FullPageSpinner() {
  return (
    <div className="grid min-h-dvh place-items-center text-indigo-600">
      <Spinner label="Loading Styloom…" />
    </div>
  );
}

/** Only for signed-in users; others go to sign-in and come back afterwards. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const location = useLocation();
  if (user === undefined) return <FullPageSpinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

/** Only for signed-out users (sign-in and sign-up pages). */
export function GuestOnly({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user === undefined) return <FullPageSpinner />;
  if (user) return <Navigate to="/wardrobe" replace />;
  return children;
}
