# @medea/rfd-db

drizzle schema + query helpers for the rfd D1 database.

```ts
import { createDb, getRfd } from '@medea/rfd-db';

const db = createDb(env.DB);
const rfd = await getRfd(db, 42);
```

## migrations

1. edit `src/schema/*`
2. `mise run //libs/db:db:generate` → writes sql to `migrations/`
3. apply with `mise run //libs/db:db:migrate` (local, shared `.cloudflare/state` at the repo root) or `db:migrate:remote`

both read the database id from `src/resources.ts` (`cf` only takes a uuid, even locally).
