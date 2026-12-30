import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Uses the .env in the project root. Only names starting with these can reach the site.
  envDir: '..',
  envPrefix: ['VITE_', 'SITE_URL'],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:3000' },
  },
});
