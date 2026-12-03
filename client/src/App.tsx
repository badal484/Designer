import { GoogleOAuthProvider } from '@react-oauth/google';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, Outlet, RouterProvider } from 'react-router';
import { AuthProvider } from './auth/AuthProvider';
import { GuestOnly, RequireAuth } from './auth/guards';
import { AppShell } from './components/AppShell';
import { ApiError } from './lib/api';
import { AuthPage } from './pages/AuthPage';
import { Insights } from './pages/Insights';
import { Landing } from './pages/Landing';
import { NotFound } from './pages/NotFound';
import { Outfits } from './pages/Outfits';
import { Planner } from './pages/Planner';
import { Settings } from './pages/Settings';
import { Shopping } from './pages/Shopping';
import { Studio } from './pages/Studio';
import { Stylist } from './pages/Stylist';
import { Wardrobe } from './pages/Wardrobe';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Retry network blips, but not answers like 401 or 404 that won't change.
      retry: (failures, error) => failures < 2 && (!(error instanceof ApiError) || error.status === 0 || error.status >= 500),
    },
  },
});

function Root() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  );
}

const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      { path: '/', element: <Landing /> },
      { path: '/login', element: <GuestOnly><AuthPage mode="login" /></GuestOnly> },
      { path: '/register', element: <GuestOnly><AuthPage mode="register" /></GuestOnly> },
      {
        element: <RequireAuth><AppShell /></RequireAuth>,
        children: [
          { path: '/wardrobe', element: <Wardrobe /> },
          { path: '/outfits', element: <Outfits /> },
          { path: '/planner', element: <Planner /> },
          { path: '/stylist', element: <Stylist /> },
          { path: '/studio', element: <Studio /> },
          { path: '/insights', element: <Insights /> },
          { path: '/shopping', element: <Shopping /> },
          { path: '/settings', element: <Settings /> },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';

export function App() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </GoogleOAuthProvider>
  );
}
