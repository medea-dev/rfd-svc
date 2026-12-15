import { index, int, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { timestamps } from './_columns.ts';
import { ulid } from 'ulid';
import { rfd } from './rfds.ts';

export const rfdRevision = sqliteTable(
  'rfd_revision',
  {
    id: text().primaryKey().$default(ulid),
    rfdId: text()
      .notNull()
      .references(() => rfd.id),
    /** Branch the revision was read from. */
    branch: text().notNull(),
    /** Whether `branch` was the repo's default branch, i.e. the RFD is merged. */
    onDefaultBranch: int({ mode: 'boolean' }).notNull().default(false),
    // Nullable so a draft with a malformed title line is still stored.
    title: text(),
    state: text(),
    discussion: text(),
    authors: text(),
    content: text().notNull(),
    /**
     * `content` run through Asciidoctor + `prepareDocument` at ingest, as JSON
     * (see `prepareRfd`), for `<RfdContent>` to hydrate. Prepared at ingest
     * because `@oxide/react-asciidoc` can't be imported in Server Components.
     * Null if preparing failed.
     */
    document: text(),
    /** Blob sha of the RFD document. */
    sha: text().notNull(),
    commitSha: text().notNull(),
    committedAt: text(),
    createdAt: timestamps.createdAt,
  },
  table => [
    // Same document on the same branch is the same revision: makes webhook
    // redeliveries and commits that only touch e.g. images no-ops.
    uniqueIndex('rfd_revision_sha_idx').on(table.rfdId, table.branch, table.sha),
  ],
);

/** A revision's labels, from `:labels:`. Lowercased, so filtering is exact. */
export const rfdRevisionLabel = sqliteTable(
  'rfd_revision_label',
  {
    revisionId: text()
      .notNull()
      .references(() => rfdRevision.id, { onDelete: 'cascade' }),
    label: text().notNull(),
  },
  table => [
    primaryKey({ columns: [table.revisionId, table.label] }),
    index('rfd_revision_label_label_idx').on(table.label),
  ],
);

/** A revision's authors, from `:authors:` or the author line, in order. */
export const rfdRevisionAuthor = sqliteTable(
  'rfd_revision_author',
  {
    revisionId: text()
      .notNull()
      .references(() => rfdRevision.id, { onDelete: 'cascade' }),
    /** 0 is the first-listed author, which sorting by author uses. */
    position: int().notNull(),
    name: text().notNull(),
    /** Lowercased at parse time; the author filter matches it exactly. */
    email: text(),
  },
  table => [
    primaryKey({ columns: [table.revisionId, table.position] }),
    index('rfd_revision_author_name_idx').on(table.name),
    index('rfd_revision_author_email_idx').on(table.email),
  ],
);
