import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vite';

/**
 * Isolated Vite build config for the Full Platform Prototype ONLY.
 * Outputs to dist-full-platform/ and leaves vite.config.ts and main dist/ untouched.
 */
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
    },
  },
  build: {
    outDir: 'dist-full-platform',
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(import.meta.dirname, 'full-platform.html'),
    },
  },
});
