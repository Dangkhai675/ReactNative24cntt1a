import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.GITHUB_PAGES === 'true' ? '/ReactNative24cntt1a/' : '/',
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: false,
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    cors: true,
    allowedHosts: true,
    proxy: {
      '/api/sync': {
        target: 'http://127.0.0.1:5174',
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
    proxy: {
      '/api/sync': {
        target: 'http://127.0.0.1:5174',
        changeOrigin: true,
      },
    },
  },
});
