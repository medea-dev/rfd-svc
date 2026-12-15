import { createDb, getRevisionAsset, getRfd, getRfdRevision, listRevisions, listRfds } from '@medea/rfd-db';
import {
  ASSET_HEADERS,
  assetType,
  normaliseRelativePath,
  parseRev,
  RFD_SORTS,
  SORT_DIRS,
  type RfdFilters,
} from '@medea/rfd-types';
import { Context } from 'hono';
import { z } from 'zod';

const filterValue = z.string().trim().min(1).max(320).optional();

/** `GET /rfds`'s query string. Unknown params are ignored; bad values are a 400. */
const listRfdsQuery = z.object({
  label: filterValue,
  author: filterValue,
  sort: z.enum(RFD_SORTS).optional(),
  dir: z.enum(SORT_DIRS).optional(),
}) satisfies z.ZodType<RfdFilters>;

export const handleListRfds = async (c: Context<{ Bindings: Env }>) => {
  const query = listRfdsQuery.safeParse(c.req.query());
  if (!query.success) {
    return c.json({ error: 'Invalid query', issues: z.flattenError(query.error).fieldErrors }, 400);
  }

  const db = createDb(c.env.DB);
  const rfds = await listRfds(db, query.data);
  return c.json(rfds);
};

export const handleGetRfd = async (c: Context<{ Bindings: Env }>) => {
  const rfdNum = parseInt(c.req.param('num')!);
  if (isNaN(rfdNum)) {
    return c.json({ error: 'Invalid RFD number' }, 400);
  }

  const db = createDb(c.env.DB);
  const rfd = await getRfd(db, rfdNum);
  if (!rfd) {
    return c.json({ error: 'RFD not found' }, 404);
  }

  return c.json(rfd);
};

export const handleRawRfd = async (c: Context<{ Bindings: Env }>) => {
  const rfdNum = parseInt(c.req.param('num')!);
  if (isNaN(rfdNum)) {
    return c.json({ error: 'Invalid RFD number' }, 400);
  }

  const db = createDb(c.env.DB);
  const rfd = await getRfd(db, rfdNum);
  if (!rfd) {
    return c.json({ error: 'RFD not found' }, 404);
  }

  return c.text(rfd.content ?? 'No content available');
};

/**
 * The RFD at the revision `:rev` names: `main`, `pr-<number>`, or a sha prefix. Returns
 * the response to send on failure, or the RFD.
 */
const findRevision = async (c: Context<{ Bindings: Env }>) => {
  const rfdNum = parseInt(c.req.param('num')!);
  if (isNaN(rfdNum)) {
    return c.json({ error: 'Invalid RFD number' }, 400);
  }
  const spec = parseRev(c.req.param('rev')!);
  if (!spec) {
    return c.json({ error: 'Invalid revision: expected main, pr-<number> or a sha prefix' }, 400);
  }

  const rfd = await getRfdRevision(createDb(c.env.DB), rfdNum, spec);
  if (rfd === 'ambiguous') {
    return c.json({ error: 'Revision prefix matches more than one revision' }, 409);
  }
  if (!rfd) {
    return c.json({ error: 'Revision not found' }, 404);
  }
  return rfd;
};

export const handleListRevisions = async (c: Context<{ Bindings: Env }>) => {
  const rfdNum = parseInt(c.req.param('num')!);
  if (isNaN(rfdNum)) {
    return c.json({ error: 'Invalid RFD number' }, 400);
  }

  const revisions = await listRevisions(createDb(c.env.DB), rfdNum);
  if (!revisions) {
    return c.json({ error: 'RFD not found' }, 404);
  }
  return c.json(revisions);
};

export const handleGetRevision = async (c: Context<{ Bindings: Env }>) => {
  const rfd = await findRevision(c);
  return rfd instanceof Response ? rfd : c.json(rfd);
};

export const handleRawRevision = async (c: Context<{ Bindings: Env }>) => {
  const rfd = await findRevision(c);
  return rfd instanceof Response ? rfd : c.text(rfd.content ?? 'No content available');
};

/** A file from an RFD's directory, at a revision: `GET /rfds/:num/revisions/:rev/files/<path>`. */
export const handleRevisionFile = async (c: Context<{ Bindings: Env }>) => {
  const rfdNum = parseInt(c.req.param('num')!);
  const spec = parseRev(c.req.param('rev')!);
  const path = normaliseRelativePath(c.req.param('path') ?? '');
  const type = path ? assetType(path) : undefined;
  if (isNaN(rfdNum) || !spec || !path || !type) {
    return c.json({ error: 'Not found' }, 404);
  }

  const key = await getRevisionAsset(createDb(c.env.DB), rfdNum, spec, path);
  if (key === 'ambiguous') {
    return c.json({ error: 'Revision prefix matches more than one revision' }, 409);
  }
  const object = key && (await c.env.ASSETS.get(`assets/${key}`));
  if (!object) {
    return c.json({ error: 'Not found' }, 404);
  }

  return new Response(object.body, {
    headers: { ...ASSET_HEADERS, 'Content-Type': type, 'Content-Length': String(object.size), ETag: `"${key}"` },
  });
};
