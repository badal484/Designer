import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, Outlet, RouterProvider } from 'react-router';
import { AuthProvider } from './auth/AuthProvider';
import { GuestOnly, RequireAuth } from './auth/guards';
import { AppShell } from './components/AppShell';
import { ApiError } from './lib/api';
import { AuthPage } from './pages/AuthPage';
import { Landing } from './pages/Landing';
import { NotFound } from './pages/NotFound';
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
        children: [{ path: '/wardrobe', element: <Wardrobe /> }],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
