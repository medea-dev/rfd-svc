import { getRawRfd } from '#/lib/queries/rfds';
import { parseRev } from '@medea/rfd-types';
import { createFileRoute } from '@tanstack/react-router';

// a server-only route: a thrown notFound() here is a 500, so 404s are returned.
const notFound = () => new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });

export const Route = createFileRoute('/rfd/$num/@{$rev}/raw')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const num = Number(params.num);
        if (!Number.isInteger(num) || !parseRev(params.rev)) return notFound();
        const rfd = await getRawRfd(num, params.rev);
        if (rfd === null) return notFound();
        return new Response(rfd, { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      },
    },
  },
});
