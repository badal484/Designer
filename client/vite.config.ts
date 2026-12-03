import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: Number(process.env.PORT ?? 5173),
    // The API runs separately in development; proxying keeps it same-origin,
    // so the session cookie works without any cross-site settings.
    proxy: {
      '/api': process.env.API_URL ?? 'http://localhost:4000',
    },
  },
});
