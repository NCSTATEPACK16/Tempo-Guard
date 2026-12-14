import { defineConfig } from 'vite';

// Ports: Tempo Guard uses 5173/4173, Duel 5174/4174, Rift 5175/4175.
export default defineConfig({
  base: './',
  build: { target: 'es2022', sourcemap: true, chunkSizeWarningLimit: 900 },
  server: { port: 5175 },
  preview: { port: 4175 },
});
