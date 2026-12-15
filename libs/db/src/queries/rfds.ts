import {
  DEFAULT_DIR,
  type RfdAuthor,
  type RfdFilters,
  type RfdSort,
  type RfdWithRaw,
  type RfdWithoutContent,
} from '@medea/rfd-types';
import { and, asc, desc, eq, sql, type SQL, type SQLWrapper } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import type { Database } from '../client.ts';
import { rfd } from '../schema/rfds.ts';
import { rfdRevision, rfdRevisionAuthor, rfdRevisionLabel } from '../schema/rfdRevisions.ts';

export type RfdRevision = typeof rfdRevision.$inferSelect;
export type NewRfdRevision = typeof rfdRevision.$inferInsert;

/** `(select id from rfd where number = ?)`: resolves an rfd's id inside a batch, without a round trip. */
const rfdIdByNumber = (number: number) => sql`(select ${rfd.id} from ${rfd} where ${rfd.number} = ${number})`;

/**
 * the revision an rfd is listed by: the newest on the default branch if it's been merged,
 * otherwise the newest on any branch. correlated on the outer `rfd` row.
 */
function currentRevisionId(db: Database) {
  const r = alias(rfdRevision, 'current_revision');
  return db
    .select({ id: r.id })
    .from(r)
    .where(eq(r.rfdId, rfd.id))
    .orderBy(desc(r.onDefaultBranch), desc(r.committedAt), desc(r.createdAt), desc(r.id))
    .limit(1);
}

/** drops null/undefined props, as the shared types use optional fields rather than `| null`. */
function compact<T extends object>(obj: T): { [K in keyof T]: Exclude<T[K], null> } {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v != null)) as never;
}

// json_group_array aggregates in the subquery's order, so labels come out sorted and authors
// in their listed order.
const labelsOfCurrentRevision = sql<string[]>`(
  select json_group_array(label) from (
    select ${rfdRevisionLabel.label} as label from ${rfdRevisionLabel}
    where ${rfdRevisionLabel.revisionId} = ${rfdRevision.id}
    order by ${rfdRevisionLabel.label}
  )
)`.mapWith((v: string) => JSON.parse(v) as string[]);

const authorsOfCurrentRevision = sql<RfdAuthor[]>`(
  select json_group_array(json_object('name', name, 'email', email)) from (
    select ${rfdRevisionAuthor.name} as name, ${rfdRevisionAuthor.email} as email from ${rfdRevisionAuthor}
    where ${rfdRevisionAuthor.revisionId} = ${rfdRevision.id}
    order by ${rfdRevisionAuthor.position}
  )
)`.mapWith((v: string) => (JSON.parse(v) as { name: string; email: string | null }[]).map(compact));

/** an rfd's fields at its current revision, keyed as in `RfdWithoutContent`. */
const rfdFields = {
  id: rfd.id,
  rfdNumber: rfd.number,
  discussion: rfdRevision.discussion,
  title: rfdRevision.title,
  state: rfdRevision.state,
  authors: authorsOfCurrentRevision,
  labels: labelsOfCurrentRevision,
  sha: rfdRevision.sha,
  commit: rfdRevision.commitSha,
  committedAt: rfdRevision.committedAt,
  createdAt: rfd.createdAt,
};

/** null → absent, and `createdAt` as an ISO string, to fit the shared types. */
const toRfd = <T extends { createdAt: Date }>({ createdAt, ...row }: T) =>
  compact({ ...row, createdAt: createdAt.toISOString() });

/** the current revision's first-listed author, which sorting by author uses. */
const firstAuthorOfCurrentRevision = sql`(
  select ${rfdRevisionAuthor.name} from ${rfdRevisionAuthor}
  where ${rfdRevisionAuthor.revisionId} = ${rfdRevision.id} and ${rfdRevisionAuthor.position} = 0
)`;

/**
 * every rfd at its current revision, newest first by default. filters and sorting apply to
 * that revision: an old draft's labels don't make an rfd match.
 */
export async function listRfds(db: Database, filters: RfdFilters = {}): Promise<RfdWithoutContent[]> {
  const conditions: SQL[] = [];
  // labels and emails are stored lowercased, so these are exact, indexed matches.
  const label = filters.label?.trim().toLowerCase();
  if (label) {
    conditions.push(sql`exists (
      select 1 from ${rfdRevisionLabel}
      where ${rfdRevisionLabel.revisionId} = ${rfdRevision.id} and ${rfdRevisionLabel.label} = ${label}
    )`);
  }
  const author = filters.author?.trim().toLowerCase();
  if (author) {
    conditions.push(sql`exists (
      select 1 from ${rfdRevisionAuthor}
      where ${rfdRevisionAuthor.revisionId} = ${rfdRevision.id} and ${rfdRevisionAuthor.email} = ${author}
    )`);
  }

  const sort = filters.sort ?? 'number';
  const by = (expr: SQLWrapper) => ((filters.dir ?? DEFAULT_DIR[sort]) === 'asc' ? asc(expr) : desc(expr));
  // missing values sort last in both directions; number breaks ties.
  const orderBy: Record<RfdSort, SQL[]> = {
    number: [by(rfd.number)],
    updated: [sql`${rfdRevision.committedAt} is null`, by(rfdRevision.committedAt), desc(rfd.number)],
    title: [sql`${rfdRevision.title} is null`, by(sql`${rfdRevision.title} collate nocase`), desc(rfd.number)],
    author: [
      sql`${firstAuthorOfCurrentRevision} is null`,
      by(sql`${firstAuthorOfCurrentRevision} collate nocase`),
      desc(rfd.number),
    ],
  };

  const rows = await db
    .select(rfdFields)
    .from(rfd)
    .innerJoin(rfdRevision, eq(rfdRevision.id, currentRevisionId(db)))
    .where(and(...conditions))
    .orderBy(...orderBy[sort]);
  return rows.map(toRfd);
}

/** an rfd at its current revision, with its raw content. */
export async function getRfd(db: Database, number: number): Promise<RfdWithRaw | undefined> {
  const [row] = await db
    .select({ ...rfdFields, content: rfdRevision.content })
    .from(rfd)
    .innerJoin(rfdRevision, eq(rfdRevision.id, currentRevisionId(db)))
    .where(eq(rfd.number, number))
    .limit(1);
  return row && toRfd(row);
}

export interface UpsertRfdInput {
  number: number;
  revision: Omit<NewRfdRevision, 'id' | 'rfdId' | 'createdAt'>;
  labels: string[];
  authors: RfdAuthor[];
}

/**
 * create the rfd if it's new, and record a revision of it with its labels and authors.
 *
 * one atomic D1 batch, so ids are resolved with subqueries rather than read back. a revision
 * that already exists (same rfd, branch and blob sha — e.g. a webhook redelivery) is a no-op,
 * and doesn't bump the rfd's `updatedAt`.
 *
 * @returns the new revision's id, or `undefined` if it already existed.
 */
export async function upsertRfd(db: Database, { number, revision, labels, authors }: UpsertRfdInput) {
  const { branch, sha } = revision;
  const rfdId = rfdIdByNumber(number);
  const revisionId = sql`(select ${rfdRevision.id} from ${rfdRevision} where ${rfdRevision.rfdId} = ${rfdId} and ${rfdRevision.branch} = ${branch} and ${rfdRevision.sha} = ${sha})`;

  // labels and authors go in as one JSON param each via json_each, as D1 caps a statement
  // at 100 bound params and a row-per-value insert would blow through that.
  const labelsJson = JSON.stringify([...new Set(labels.map(l => l.trim().toLowerCase()).filter(Boolean))]);
  const authorsJson = JSON.stringify(authors.map(a => ({ name: a.name, email: a.email?.toLowerCase() ?? null })));

  const [, inserted] = await db.batch([
    db
      .insert(rfd)
      .values({ number })
      .onConflictDoUpdate({
        target: rfd.number,
        set: { updatedAt: sql`(unixepoch())` },
        setWhere: sql`not exists (select 1 from ${rfdRevision} where ${rfdRevision.rfdId} = ${rfd.id} and ${rfdRevision.branch} = ${branch} and ${rfdRevision.sha} = ${sha})`,
      }),
    db
      .insert(rfdRevision)
      .values({ ...revision, rfdId })
      .onConflictDoNothing({ target: [rfdRevision.rfdId, rfdRevision.branch, rfdRevision.sha] })
      .returning({ id: rfdRevision.id }),
    // NB: not `db.run(sql`...`)` — drizzle's D1 batch crashes on raw queries with params.
    // selects must list every column in table order. `where true` dodges sqlite's parse
    // ambiguity between `on conflict` and a join's `on`.
    db
      .insert(rfdRevisionLabel)
      .select(sql`select ${revisionId}, value from json_each(${labelsJson}) where true`)
      .onConflictDoNothing(),
    db
      .insert(rfdRevisionAuthor)
      .select(
        sql`select ${revisionId}, key, json_extract(value, '$.name'), json_extract(value, '$.email') from json_each(${authorsJson}) where true`,
      )
      .onConflictDoNothing(),
  ]);

  return inserted[0]?.id;
}

/**
 * delete an rfd and everything hanging off it. revisions are deleted explicitly (their fk
 * doesn't cascade); their labels and authors cascade from there.
 *
 * @returns whether the rfd existed.
 */
export async function deleteRfd(db: Database, number: number) {
  const [, deleted] = await db.batch([
    db.delete(rfdRevision).where(eq(rfdRevision.rfdId, rfdIdByNumber(number))),
    db.delete(rfd).where(eq(rfd.number, number)).returning({ id: rfd.id }),
  ]);
  return deleted.length > 0;
}
