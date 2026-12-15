import { resolve } from 'node:path';
import { processor } from '@medea/rfd-processor/cloudflare.config';
import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    cloudflare({
      // shared with libs/db's `db:migrate` and any other worker's dev server
      persistState: { path: '../../.cloudflare/state' },
      // one miniflare for api + processor: shared queue, D1 and R2 in dev.
      // auxiliary workers need `entrypoint` as a path, not the cf-worker module import.
      auxiliaryWorkers: [
        { config: { ...processor, entrypoint: resolve(import.meta.dirname, '../processor/src/index.ts') } },
      ],
    }),
  ],
  build: {
    minify: true,
  },
});
