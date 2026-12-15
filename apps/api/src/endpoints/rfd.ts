import { createDb, getRfd, listRfds } from '@medea/rfd-db';
import { Context, Hono } from 'hono';

const handleListRfds = async (c: Context<{ Bindings: Env }>) => {
  const db = createDb(c.env.DB);
  const rfds = await listRfds(db);
  return c.json(rfds);
};

const handleGetRfd = async (c: Context<{ Bindings: Env }>) => {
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

export const rfdRoutes = new Hono<{ Bindings: Env }>().get('/', handleListRfds).get('/:num', handleGetRfd);
