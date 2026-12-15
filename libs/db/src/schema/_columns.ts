import { sql } from 'drizzle-orm';
import { integer } from 'drizzle-orm/sqlite-core';

/** created/updated timestamps, stored as unix epoch seconds. spread into a table. */
export const timestamps = {
  createdAt: integer({ mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer({ mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`)
    .$onUpdate(() => new Date()),
};
