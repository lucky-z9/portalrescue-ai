import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const BACKEND_PROXY = {
  '/api': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
    timeout: 120000,
    proxyTimeout: 120000,
  },
  '/health': {
    target: 'http://127.0.0.1:8000',
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: BACKEND_PROXY,
  },
  preview: {
    proxy: BACKEND_PROXY,
  },
});
