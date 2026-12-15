import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { resolve } from 'node:path';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    sourcemap: true,
    rollupOptions: {
      // Design-direction prototypes ship alongside the game (playable on PR previews).
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        protos: resolve(import.meta.dirname, 'prototypes/index.html'),
        duel: resolve(import.meta.dirname, 'prototypes/duel/index.html'),
        rift: resolve(import.meta.dirname, 'prototypes/rift/index.html'),
        ember: resolve(import.meta.dirname, 'prototypes/ember/index.html'),
      },
    },
  },
  server: { port: 5173 },
  preview: { port: 4173 },
  plugins: [
    VitePWA({
      registerType: 'prompt', // PRD §2.1: never auto-reload mid-run
      filename: 'sw.js',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'Tempo Guard',
        short_name: 'Tempo Guard',
        description: 'Parry, slow time, and battle through the Sky Temple.',
        theme_color: '#0b1026',
        background_color: '#0b1026',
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
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'],
        globIgnores: ['**/prototypes/**', '**/proto-*'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
