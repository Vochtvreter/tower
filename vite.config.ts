import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import { roomReviewSignature } from './scripts/room-review-signature.mjs';

// The build's name in the usage data (src/store/usage.ts): the commit it was built from, so play can be told apart by tuning.
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env;
const BUILD = (env?.GITHUB_SHA ?? 'local').slice(0, 7);

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(BUILD), __ROOM_REVIEW_CANDIDATE__: JSON.stringify(roomReviewSignature()) },
  plugins: [preact()],
  build: {
    rolldownOptions: {
      // The game, and the dials page (every tuning number; `?dials` on the game's address goes there). The graphics
      // review pages (play, study, room-review, room-scene) are for `npm run dev` only and stay out of the live build.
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
