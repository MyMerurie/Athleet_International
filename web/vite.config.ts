import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// The dev server proxies /api to the backend so the refresh cookie stays same-origin (SameSite=Strict).
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // ATHLEET_API_URL points elsewhere when another app already holds port 8080.
    proxy: { '/api': { target: loadEnv(mode, '.', 'ATHLEET_').ATHLEET_API_URL ?? 'http://localhost:8080', changeOrigin: false } },
  },
  build: { sourcemap: false },
}));
