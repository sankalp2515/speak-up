import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Multi-page build: the landing page (static HTML on the design kit plus one module for the
// playable demo and the race). The speaker app gets its own entry next to it.
export default defineConfig({
  root: __dirname,
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'index.html'),
        privacy: resolve(__dirname, 'privacy.html'),
        terms: resolve(__dirname, 'terms.html'),
        credits: resolve(__dirname, 'credits.html'),
        app: resolve(__dirname, 'app/index.html'),
      },
    },
  },
  esbuild: { jsx: 'automatic' },
  server: { port: 5173, strictPort: true },
});
