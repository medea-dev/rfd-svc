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
    /**
     * Where the revision was last seen: `main` (the default branch, i.e. published) or
     * `pr/<number>` (a preview). A revision is published if and only if this is `main`,
     * and once it is, a PR that contains the same document never moves it back.
     */
    ref: text().notNull(),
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
    /**
     * The revision's identity: the git blob sha of the RFD document with its includes
     * expanded, or, if its directory has images, a hash of that and of `assets`, so a
     * changed image is a new revision too.
     */
    sha: text().notNull(),
    /**
     * The images mirrored from the RFD's directory: path within it → git blob sha, the
     * file's key in the assets bucket. Null if there are none.
     */
    assets: text({ mode: 'json' }).$type<Record<string, string>>(),
    /** The commit the revision was last seen at (see `ref`). */
    commitSha: text().notNull(),
    /** `commitSha`'s committer date, as a UTC ISO string so it sorts as text. */
    committedAt: text(),
    createdAt: timestamps.createdAt,
  },
  table => [
    // The same document is the same revision, wherever it's seen: a PR's preview becomes
    // the published revision when it merges, and redeliveries are no-ops.
    uniqueIndex('rfd_revision_sha_idx').on(table.rfdId, table.sha),
    index('rfd_revision_ref_idx').on(table.ref),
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
