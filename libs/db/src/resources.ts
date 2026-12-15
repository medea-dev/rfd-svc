/**
 * D1 binding options, for `cloudflare.config.ts` files ONLY — see the note in
 * libs/jobs/src/resources.ts on why config imports must stay out of runtime code.
 *
 * every worker must bind the same `id`: without one (a shared `name` is NOT enough), local
 * dev gives each worker its own private D1.
 */
export const D1_DATABASE = {
  name: 'medea-rfd',
  id: '2089c6bc-db3b-4962-a77f-6db914eb2ffe',
} as const;
