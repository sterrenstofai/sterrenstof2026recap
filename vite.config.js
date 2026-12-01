import { defineConfig } from 'vite';

// Alleen de map site/ wordt gebouwd. docs/, assets/echt-werk/ en prototypes/
// komen zo nooit in de uitvoer (dist/).
export default defineConfig({
  root: 'site',
  publicDir: 'public',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        main: 'site/index.html',
        labGolf: 'site/lab/golf/index.html',
        wrapped: 'site/wrapped/index.html',
      },
    },
  },
  server: {
    host: true,
    fs: { allow: ['..'] }, // lettertypes staan in assets/fonts
  },
});
