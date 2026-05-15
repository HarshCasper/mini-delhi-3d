import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    proxy: {
      '/vehicles': 'http://localhost:4000',
      '/snap': 'http://localhost:4000',
      '/health': 'http://localhost:4000',
      '/stats': 'http://localhost:4000',
    },
  },
});
