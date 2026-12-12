import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// base relativa: funciona no GitHub Pages (subcaminho do repositório) e em servidor local.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        presenter: resolve(__dirname, 'presenter.html'),
      },
    },
  },
});
