import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';

// standalone dev/build. day-to-day, run it via the api's dev server instead,
// which loads this worker as an auxiliary worker (shared queue + D1 + R2).
export default defineConfig({
  plugins: [cloudflare({ persistState: { path: '../../.cloudflare/state' } })],
  build: {
    minify: true,
  },
});
