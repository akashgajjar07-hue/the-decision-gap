import { defineConfig } from 'vite';
import { resolve } from 'node:path';
// Relative base so the same build works under any GitHub Pages path and from a local folder.
export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    rollupOptions: { input: { index: resolve(__dirname, 'index.html'), evidence: resolve(__dirname, 'evidence.html') } },
    chunkSizeWarningLimit: 800,
  },
});
