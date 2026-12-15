import { D1_DATABASE } from '@medea/rfd-db/resources';
import { DOCS_BUCKET, JOBS_DLQ, JOBS_QUEUE } from '@medea/rfd-jobs/resources';
import { bindings, defineConfig, defineWorker, triggers } from 'cf/config';
import * as entrypoint from './src/index.ts' with { type: 'cf-worker' };

/** exported so the api's vite dev server can run this as an auxiliary worker. */
export const processor = defineWorker({
  name: 'medea-rfd-processor',
  compatibilityDate: '2026-12-08',
  entrypoint,
  domains: [],
  workersDev: false,
  observability: {
    enabled: true,
    logs: { enabled: true, invocationLogs: true },
  },
  env: {
    DB: bindings.d1(D1_DATABASE),
    /** Images mirrored from RFD directories, at `assets/<git blob sha>`. */
    ASSETS: bindings.r2({ name: DOCS_BUCKET }),
    GITHUB_APP_ID: bindings.secret(),
    GITHUB_APP_PRIVATE_KEY: bindings.secret(),
  },
  triggers: [
    triggers.queue({
      name: JOBS_QUEUE,
      deadLetterQueue: JOBS_DLQ,
      maxBatchSize: 10,
      maxBatchTimeout: 5,
    }),
  ],
});

export default defineConfig({ worker: processor });
