import { bindings, defineConfig, defineWorker } from 'cf/config';
import * as entrypoint from '@tanstack/react-start/server-entry' with { type: 'cf-worker' };

/** exported so other workers (e.g. web) can bind to it with typed RPC. */
export const api = defineWorker({
  name: 'medea-rfd-web',
  compatibilityDate: '2026-12-08',
  compatibilityFlags: ['nodejs_compat'],
  entrypoint,
  workersDev: true,
  previewUrls: true,
  domains: [{ hostname: 'rfd.medea.systems', production: true, previews: false }],
  observability: {
    enabled: true,
    logs: { enabled: true, invocationLogs: true },
  },
  env: {
    API_URL: bindings.text('https://rfd-api.medea.systems'),
  },
});

export default defineConfig({ worker: api });
