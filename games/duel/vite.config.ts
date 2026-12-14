import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Ports: Tempo Guard uses 5173/4173, Duel 5174/4174, Rift 5175/4175.
export default defineConfig({
  base: './',
  build: { target: 'es2022', sourcemap: true },
  server: { port: 5174 },
  preview: { port: 4174 },
  plugins: [
    VitePWA({
      registerType: 'prompt', // never auto-reload mid-run; the update toast waits for a menu
      filename: 'sw.js',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'Clockwork Duel',
        short_name: 'Clockwork Duel',
        description: 'Climb the stopped Great Clock of Meridian one hour at a time.',
        theme_color: '#2a1638',
        background_color: '#2a1638',
        display: 'fullscreen',
        orientation: 'landscape',
        start_url: './',
        scope: './',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest,glb,woff2}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
