import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vite';

/**
 * Isolated Vite build config for Stage 5 g7t2 preview ONLY.
 * Does NOT touch vite.config.ts or dist/ of the main platform.
 */
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  build: {
    outDir: 'dist-preview-g7t2',
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(__dirname, 'preview-g7t2.html'),
    },
  },
});
