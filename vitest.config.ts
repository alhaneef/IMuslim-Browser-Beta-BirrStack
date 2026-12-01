import { defineConfig } from 'vitest/config';
import { birrVitePlugin } from './vite-plugin-birr';

export default defineConfig({
  plugins: [birrVitePlugin()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
    globals: false
  }
});
