import type { Job } from '@medea/rfd-jobs';
import { D1_DATABASE } from '@medea/rfd-db/resources';
import { DOCS_BUCKET, JOBS_QUEUE } from '@medea/rfd-jobs/resources';
import { bindings, defineConfig, defineWorker } from 'cf/config';
import * as entrypoint from './src/index.ts' with { type: 'cf-worker' };

/** exported so other workers (e.g. web) can bind to it with typed RPC. */
export const api = defineWorker({
  name: 'medea-rfd-api',
  compatibilityDate: '2026-12-08',
  entrypoint,
  workersDev: false,
  domains: [{ hostname: 'rfd-api.medea.systems', production: true, previews: false }],
  observability: {
    enabled: true,
    logs: { enabled: true, invocationLogs: true },
  },
  env: {
    DB: bindings.d1(D1_DATABASE),
    /** Images mirrored from RFD directories, at `assets/<git blob sha>`. */
    ASSETS: bindings.r2({ name: DOCS_BUCKET }),
    JOBS: bindings.queue<Job>({ name: JOBS_QUEUE }),
    GITHUB_APP_ID: bindings.secret(),
    GITHUB_APP_PRIVATE_KEY: bindings.secret(),
    GITHUB_WEBHOOK_SECRET: bindings.secret(),
  },
});

export default defineConfig({ worker: api });
