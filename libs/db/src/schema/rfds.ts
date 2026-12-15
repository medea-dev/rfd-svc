import { int, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { timestamps } from './_columns.ts';
import { ulid } from 'ulid';

export const RFD_STATES = ['prediscussion', 'ideation', 'discussion', 'published', 'committed', 'abandoned'] as const;
export type RfdState = (typeof RFD_STATES)[number];

export const rfd = sqliteTable(
  'rfd',
  {
    id: text().primaryKey().$default(ulid),
    number: int().notNull(),
    ...timestamps,
  },
  t => [uniqueIndex('rfd_number_idx').on(t.number)],
);

export type Rfd = typeof rfd.$inferSelect;
export type NewRfd = typeof rfd.$inferInsert;
