import { defineConfig } from 'vite';
import { birrVitePlugin } from './vite-plugin-birr';

export default defineConfig({
  base: './',
  plugins: [birrVitePlugin()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    reportCompressedSize: true
  }
});
