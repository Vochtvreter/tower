import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

export default defineConfig({
  base: './',
  plugins: [preact()],
  build: {
    rolldownOptions: {
      // The game, and the dials page (every tuning number; `?dials` on the game's address goes there).
      input: {
        index: 'index.html',
        dials: 'dials.html',
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // content.test.ts reads the stylesheet's text (?raw) to check every tower has a look.
    css: { include: [/styles\.css/] },
  },
});
