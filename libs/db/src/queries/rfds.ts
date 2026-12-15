import {
  DEFAULT_DIR,
  PUBLISHED_REF,
  prOfRef,
  revOf,
  type RevSpec,
  type RfdAuthor,
  type RfdFilters,
  type RfdRevisionSummary,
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

/** the ref a pull request's preview revisions are stored under. */
export const previewRef = (pr: number) => `pr/${pr}`;

/**
 * the revision an rfd is listed by: the newest published one if it's been merged, otherwise
 * the newest preview. correlated on the outer `rfd` row.
 */
function currentRevisionId(db: Database) {
  const r = alias(rfdRevision, 'current_revision');
  return db
    .select({ id: r.id })
    .from(r)
    .where(eq(r.rfdId, rfd.id))
    .orderBy(desc(sql`${r.ref} = ${PUBLISHED_REF}`), desc(r.committedAt), desc(r.createdAt), desc(r.id))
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

const isPublished = sql<boolean>`${rfdRevision.ref} = ${PUBLISHED_REF}`.mapWith(Boolean);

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
  ref: rfdRevision.ref,
  published: isPublished,
  commit: rfdRevision.commitSha,
  committedAt: rfdRevision.committedAt,
  createdAt: rfd.createdAt,
};

/** null → absent, `createdAt` as an ISO string, and the revision's short id, to fit the shared types. */
const toRfd = <T extends { createdAt: Date; sha: string }>({ createdAt, ...row }: T) =>
  compact({ ...row, rev: revOf(row.sha), createdAt: createdAt.toISOString() });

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

/** newest first; ties broken the same way as the current revision. */
const newestFirst = [desc(rfdRevision.committedAt), desc(rfdRevision.createdAt), desc(rfdRevision.id)];

/** the revisions `spec` names, newest first (see `getRfdRevision`). */
const revisionsMatching = (spec: RevSpec) =>
  spec.kind === 'published'
    ? eq(rfdRevision.ref, PUBLISHED_REF)
    : spec.kind === 'pr'
      ? eq(rfdRevision.ref, previewRef(spec.pr))
      : // the prefix is validated as hex, so it can't carry `like` wildcards.
        sql`${rfdRevision.sha} like ${`${spec.prefix}%`}`;

/**
 * an rfd at the revision `spec` names, with its raw content: the newest published one,
 * the newest preview from a pull request, or the one whose sha starts with a prefix.
 *
 * @returns `ambiguous` if a sha prefix matches more than one revision.
 */
export async function getRfdRevision(
  db: Database,
  number: number,
  spec: RevSpec,
): Promise<RfdWithRaw | 'ambiguous' | undefined> {
  const condition = revisionsMatching(spec);
  const rows = await db
    .select({ ...rfdFields, content: rfdRevision.content })
    .from(rfd)
    .innerJoin(rfdRevision, eq(rfdRevision.rfdId, rfd.id))
    .where(and(eq(rfd.number, number), condition))
    .orderBy(...newestFirst)
    .limit(2);
  if (spec.kind === 'sha' && rows.length > 1) return 'ambiguous';
  return rows[0] && toRfd(rows[0]);
}

/**
 * the assets bucket key of a file in the revision `spec` names, by its path within the
 * rfd's directory. undefined if there's no such revision or file.
 */
export async function getRevisionAsset(
  db: Database,
  number: number,
  spec: RevSpec,
  path: string,
): Promise<string | 'ambiguous' | undefined> {
  const rows = await db
    .select({ assets: rfdRevision.assets })
    .from(rfd)
    .innerJoin(rfdRevision, eq(rfdRevision.rfdId, rfd.id))
    .where(and(eq(rfd.number, number), revisionsMatching(spec)))
    .orderBy(...newestFirst)
    .limit(2);
  if (spec.kind === 'sha' && rows.length > 1) return 'ambiguous';
  // own properties only: a path like `__proto__` mustn't resolve to anything.
  const assets = rows[0]?.assets;
  return assets && Object.hasOwn(assets, path) ? assets[path] : undefined;
}

/** every revision of an rfd, newest first, or undefined if there's no such rfd. */
export async function listRevisions(db: Database, number: number): Promise<RfdRevisionSummary[] | undefined> {
  const rows = await db
    // a left join, so an rfd without revisions still gives a row (of nulls): it exists.
    .select({
      sha: rfdRevision.sha,
      ref: rfdRevision.ref,
      published: isPublished,
      title: rfdRevision.title,
      state: rfdRevision.state,
      commit: rfdRevision.commitSha,
      committedAt: rfdRevision.committedAt,
    })
    .from(rfd)
    .leftJoin(rfdRevision, eq(rfdRevision.rfdId, rfd.id))
    .where(eq(rfd.number, number))
    .orderBy(...newestFirst);
  if (rows.length === 0) return undefined;

  return rows.flatMap(({ sha, ref, commit, ...row }) =>
    sha && ref && commit ? [compact({ ...row, sha, ref, commit, rev: revOf(sha), pr: prOfRef(ref) })] : [],
  );
}

export interface UpsertRfdInput {
  number: number;
  revision: Omit<NewRfdRevision, 'id' | 'rfdId' | 'createdAt'>;
  labels: string[];
  authors: RfdAuthor[];
}

/**
 * whether an upsert that hits an existing revision (same rfd and blob sha) moves it to the
 * incoming ref and commit. in sqlite's `do update where`, bare columns are the existing row
 * and `excluded.*` the incoming one. `committed_at` is UTC ISO, so it compares as text.
 *
 * - published, seen on main again: only if newer, so a revert to old content makes that
 *   revision current again, but a late redelivery of an older push doesn't.
 * - a preview, seen on main: always. that's the merge publishing it.
 * - published, seen in a PR: never. a published revision doesn't become a preview again.
 * - a preview, seen in a PR (the same or another): if at least as new.
 */
const MOVES_REVISION = sql`case
  when excluded.ref = ${PUBLISHED_REF} then ref <> ${PUBLISHED_REF} or coalesce(excluded.committed_at, '') > coalesce(committed_at, '')
  else ref <> ${PUBLISHED_REF} and coalesce(excluded.committed_at, '') >= coalesce(committed_at, '')
end`;

/**
 * create the rfd if it's new, and record a revision of it with its labels and authors.
 *
 * one atomic D1 batch, so ids are resolved with subqueries rather than read back. revisions
 * are deduped by blob sha: if this document was seen before, the existing revision is moved
 * to the incoming ref and commit when `MOVES_REVISION` says so, and left alone otherwise
 * (e.g. a webhook redelivery). only a new revision bumps the rfd's `updatedAt`.
 *
 * @returns the revision's id if it was created or moved, `undefined` if it was left alone.
 */
export async function upsertRfd(db: Database, { number, revision, labels, authors }: UpsertRfdInput) {
  const { sha } = revision;
  const rfdId = rfdIdByNumber(number);
  const revisionId = sql`(select ${rfdRevision.id} from ${rfdRevision} where ${rfdRevision.rfdId} = ${rfdId} and ${rfdRevision.sha} = ${sha})`;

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
        setWhere: sql`not exists (select 1 from ${rfdRevision} where ${rfdRevision.rfdId} = ${rfd.id} and ${rfdRevision.sha} = ${sha})`,
      }),
    db
      .insert(rfdRevision)
      .values({ ...revision, rfdId })
      .onConflictDoUpdate({
        target: [rfdRevision.rfdId, rfdRevision.sha],
        set: {
          ref: sql`excluded.ref`,
          commitSha: sql`excluded.commit_sha`,
          committedAt: sql`excluded.committed_at`,
        },
        setWhere: MOVES_REVISION,
      })
      .returning({ id: rfdRevision.id }),
    // labels and authors come from the document, so a revision that already existed has
    // the same ones: these are no-ops for it.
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

/** rfds left with no revisions, e.g. a never-merged rfd whose PR closed. */
const deleteOrphanedRfds = (db: Database) =>
  db
    .delete(rfd)
    .where(sql`not exists (select 1 from ${rfdRevision} where ${rfdRevision.rfdId} = ${rfd.id})`)
    .returning({ number: rfd.number });

/**
 * delete a pull request's preview revisions, and any rfd that has no revisions left. a
 * preview that was merged is published (its ref is `main`), so it's never deleted here.
 *
 * @param only just this rfd's previews.
 * @param except not these rfds' previews: the ones the PR still touches.
 * @returns how many revisions were deleted, and the rfds deleted with them.
 */
export async function deletePreviews(
  db: Database,
  pr: number,
  { only, except }: { only?: number; except?: number[] } = {},
) {
  const conditions: SQL[] = [eq(rfdRevision.ref, previewRef(pr))];
  if (only !== undefined) conditions.push(eq(rfdRevision.rfdId, rfdIdByNumber(only)));
  if (except?.length) {
    // one JSON param, as D1 caps a statement at 100 bound params.
    conditions.push(
      sql`${rfdRevision.rfdId} not in (select ${rfd.id} from ${rfd} where ${rfd.number} in (select value from json_each(${JSON.stringify(except)})))`,
    );
  }

  const [revisions, rfds] = await db.batch([
    db
      .delete(rfdRevision)
      .where(and(...conditions))
      .returning({ id: rfdRevision.id }),
    deleteOrphanedRfds(db),
  ]);
  return { revisions: revisions.length, rfds: rfds.map(r => r.number) };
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
