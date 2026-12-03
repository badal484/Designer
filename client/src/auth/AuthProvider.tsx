import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useMemo } from 'react';
import { api, ApiError } from '../lib/api';
import type { User } from '../lib/types';
import { AuthContext, type AuthValue, ME_KEY } from './auth-context';

/** Loads the signed-in user once and shares it with the whole app. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data: user } = useQuery({
    queryKey: ME_KEY,
    queryFn: async () => {
      try {
        return (await api<{ user: User }>('/auth/me')).user;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    staleTime: Infinity,
    retry: false,
  });

  const value = useMemo<AuthValue>(
    () => ({
      user,
      async signIn(credentials) {
        const { user: signedIn } = await api<{ user: User }>('/auth/login', { method: 'POST', json: credentials });
        queryClient.setQueryData(ME_KEY, signedIn);
        return signedIn;
      },
      async signUp(details) {
        const { user: created } = await api<{ user: User }>('/auth/register', { method: 'POST', json: details });
        queryClient.setQueryData(ME_KEY, created);
        return created;
      },
      async signInWithGoogle(credential) {
        const { user: signedIn } = await api<{ user: User }>('/auth/google', { method: 'POST', json: { credential } });
        queryClient.setQueryData(ME_KEY, signedIn);
        return signedIn;
      },
      async signOut() {
        await api('/auth/logout', { method: 'POST' });
        // Drop every cached response so the next person sees nothing of this one.
        queryClient.clear();
        queryClient.setQueryData(ME_KEY, null);
      },
    }),
    [user, queryClient],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
