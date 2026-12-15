import { drizzle } from 'drizzle-orm/d1';
import * as schema from './schema/index.ts';

/** wrap a D1 binding in a drizzle client. cheap — call it per request. */
export function createDb(d1: D1Database) {
  return drizzle(d1, { schema, casing: 'snake_case' });
}

export type Database = ReturnType<typeof createDb>;
