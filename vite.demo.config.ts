import {defineConfig} from 'vite';
import tailwindcss from '@tailwindcss/vite';

/* A double-clickable copy of the workbench. It shares the UI build, but the
 * flag makes every agent call return a local explanation instead of /api. */
export default defineConfig({
  plugins: [tailwindcss()],
  base: './',
  define: {__START_DEMO__: 'true'},
  resolve: {alias: {'@': new URL('./src', import.meta.url).pathname}},
  build: {
    outDir: 'demo',
    emptyOutDir: true,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: {
      output: {
        format: 'iife',
        inlineDynamicImports: true,
        entryFileNames: 'start-demo.js',
        assetFileNames: 'start-demo[extname]',
      },
    },
  },
});
