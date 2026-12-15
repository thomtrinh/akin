import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // In live mode the /api routes and the password page run in Wrangler (npm run dev:api) on 8788.
    proxy: { '/api': 'http://127.0.0.1:8788', '/__auth': 'http://127.0.0.1:8788' },
  },
});
