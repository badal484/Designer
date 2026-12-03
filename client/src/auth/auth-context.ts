import { createContext } from 'react';
import type { User } from '../lib/types';

export interface Credentials {
  email: string;
  password: string;
}

export interface AuthValue {
  /** undefined while the session is being checked, null when signed out. */
  user: User | null | undefined;
  signIn(credentials: Credentials): Promise<User>;
  signUp(details: Credentials & { name: string }): Promise<User>;
  signInWithGoogle(credential: string): Promise<User>;
  signOut(): Promise<void>;
}

export const ME_KEY = ['me'] as const;

export const AuthContext = createContext<AuthValue | null>(null);
