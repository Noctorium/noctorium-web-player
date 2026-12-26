/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/*
 * In development the page is served by Vite and everything under /api goes to a `noctorium web` already
 * running on this computer, so the page can be worked on against a real library and a real queue.
 * NOCTORIUM_PORT=7320 has the desktop app's page instead, as its front-ends show it.
 *
 * `--mode hosted` builds the hosted player instead, the one on Vercel, which has no Noctorium behind it; see
 * src/hosted/. `npm run dev:hosted` runs that one against `vercel dev` on :3000 for its API.
 */
export default defineConfig(({ mode }) => {
  const hosted = mode.startsWith('hosted');
  // tv.html is Noctorium on a television, built after the rest and into the same folder: a 2020 TV's browser is Chrome 69.
  const tv = mode === 'tv' || mode === 'hosted-tv';
  return {
  plugins: [react()],
  define: { __HOSTED__: JSON.stringify(hosted) },
  base: '/',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    ...(tv ? { emptyOutDir: false, target: 'chrome69', cssTarget: 'chrome69' } : {}),
    // remote.html is Noctorium Remote (Remote control v2), which Noctorium's desktop app opens in a window of its own.
    rollupOptions: tv ? { input: { tv: 'tv.html' } } : hosted ? undefined : { input: { main: 'index.html', remote: 'remote.html' } },
  },
  // The ports of Base's pieces have Base's own tests, case for case; `npm test` runs them. The page's stylesheet is
  // read whole by the tests of the rules it draws a Glow theme's light with, rather than passed over as CSS is.
  test: { include: ['src/**/*.test.ts'], environment: 'node', css: { include: [/\/styles\.css/] } },
  server: {
    port: 5173,
    proxy: {
      '/api': hosted
        ? { target: 'http://127.0.0.1:3000', changeOrigin: false }
        : { target: `http://127.0.0.1:${process.env.NOCTORIUM_PORT ?? 7300}`, ws: true, changeOrigin: false },
    },
  },
  };
});
