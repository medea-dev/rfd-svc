/**
 * cloudflare resource names, for `cloudflare.config.ts` files ONLY.
 *
 * the cloudflare vite plugin adds a config's whole import graph to vite's
 * `fs.deny`, so anything imported here can't also be imported by worker code.
 * keep this file separate from the runtime entry (`./index.ts`) — don't
 * re-export it from there.
 */
export const JOBS_QUEUE = 'medea-rfd-jobs';
export const JOBS_DLQ = 'medea-rfd-jobs-dlq';
export const DOCS_BUCKET = 'medea-rfd-docs';
