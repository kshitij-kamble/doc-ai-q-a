import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Same origin in dev, so the session cookie and SSE need no CORS (ADR 0009).
    proxy: { '/api': 'http://localhost:3000' },
  },
});
