/// <reference types="vitest" />
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { getDevelopmentProxyOrigin } from './dev/proxy-origin';

const apiProxyTarget = process.env.VITE_API_PROXY_TARGET || 'https://api.diafanis.app.br';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    proxy: {
      '/api': {
        target: apiProxyTarget,
        changeOrigin: true,
        secure: true,
        configure(proxy) {
          proxy.on('proxyReq', (proxyRequest, request) => {
            const origin = getDevelopmentProxyOrigin(request.headers.origin, request.headers.host, apiProxyTarget);
            if (origin) proxyRequest.setHeader('Origin', origin);
          });
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: true,
  },
});
