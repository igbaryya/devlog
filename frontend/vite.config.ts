/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

// Proxy must hit the devlog backend (same host/port as PORT in backend/.env).
// If something else is bound to 4200, set DEVLOG_BACKEND_URL in frontend/.env.local
// e.g. DEVLOG_BACKEND_URL=http://127.0.0.1:4201
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backendUrl = env.DEVLOG_BACKEND_URL || 'http://127.0.0.1:4200';

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
    server: {
      // Local-only tool.
      host: '127.0.0.1',
      port: 5193,
      strictPort: true,
      proxy: {
        '/api': {
          target: backendUrl,
          changeOrigin: true,
        },
      },
    },
    test: {
      include: ['src/**/*.test.ts'],
    },
  };
});
