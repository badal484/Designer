import { GoogleLogin } from '@react-oauth/google';
import { type FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth/useAuth';
import { Logo } from '../components/Logo';
import { Button } from '../components/ui/Button';
import { TextField } from '../components/ui/Field';
import { InlineError } from '../components/ui/States';
import { ApiError, errorMessage } from '../lib/api';

/** Sign-in and sign-up share one layout; `mode` decides which. */
export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { signIn, signUp, signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);

  const isRegister = mode === 'register';
  const from = (location.state as { from?: string } | null)?.from;
  const fieldErrors = error instanceof ApiError ? error.fieldErrors() : {};

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (isRegister) await signUp({ name, email, password });
      else await signIn({ email, password });
      navigate(from ?? '/wardrobe', { replace: true });
    } catch (err) {
      setError(err);
      setSubmitting(false);
    }
  };

  // Field problems are shown next to the field; anything else goes on top.
  const showGeneralError = error !== null && Object.keys(fieldErrors).length === 0;

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <Logo />
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <h1 className="font-display text-4xl tracking-tight">{isRegister ? 'Create your wardrobe' : 'Welcome back'}</h1>
          <p className="mt-2 text-ink-muted">
            {isRegister ? 'It takes a minute. Your photos stay private.' : 'Sign in to open your wardrobe.'}
          </p>

          <form onSubmit={submit} className="mt-8 flex flex-col gap-4" noValidate>
            {showGeneralError && <InlineError>{errorMessage(error)}</InlineError>}
            {isRegister && (
              <TextField label="Name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} error={fieldErrors.name} />
            )}
            <TextField
              label="Email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              error={fieldErrors.email}
            />
            <TextField
              label="Password"
              type="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={isRegister ? 8 : undefined}
              hint={isRegister ? 'At least 8 characters.' : undefined}
              error={fieldErrors.password}
            />
            <Button type="submit" loading={submitting} className="mt-2 w-full">
              {isRegister ? 'Create account' : 'Sign in'}
            </Button>
          </form>

          {import.meta.env.VITE_GOOGLE_CLIENT_ID && (
            <>
              <div className="my-5 flex items-center gap-3 text-xs text-ink-muted">
                <div className="h-px flex-1 bg-line" />
                <span>or</span>
                <div className="h-px flex-1 bg-line" />
              </div>
              <div className="flex justify-center">
                <GoogleLogin
                  onSuccess={async (response) => {
                    if (!response.credential) return;
                    setSubmitting(true);
                    setError(null);
                    try {
                      await signInWithGoogle(response.credential);
                      navigate(from ?? '/wardrobe', { replace: true });
                    } catch (err) {
                      setError(err);
                      setSubmitting(false);
                    }
                  }}
                  onError={() => setError(new Error('Google sign-in was cancelled or failed.'))}
                  text={isRegister ? 'signup_with' : 'continue_with'}
                  shape="pill"
                  width="320"
                />
              </div>
            </>
          )}

          <p className="mt-6 text-sm text-ink-muted">
            {isRegister ? 'Already have an account? ' : 'New to Styloom? '}
            <Link to={isRegister ? '/login' : '/register'} state={location.state} className="font-medium text-indigo-600 underline-offset-4 hover:underline">
              {isRegister ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </main>
      </div>

      <aside aria-hidden="true" className="relative hidden overflow-hidden bg-indigo-600 lg:block">
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgb(255 255 255 / 0.18) 0 18px, transparent 18px 36px), repeating-linear-gradient(0deg, color-mix(in srgb, var(--color-saffron-500) 60%, transparent) 0 18px, transparent 18px 36px)',
          }}
        />
        <div className="absolute inset-x-12 bottom-12 text-white">
          <p className="font-display text-4xl leading-tight">“Getting dressed should start with what's already on your shelf.”</p>
        </div>
      </aside>
    </div>
  );
}
