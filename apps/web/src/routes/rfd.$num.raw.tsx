import { getRawRfd } from '#/lib/queries/rfds';
import { createFileRoute, notFound } from '@tanstack/react-router';

export const Route = createFileRoute('/rfd/$num/raw')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const num = Number(params.num);
        const rfd = await getRawRfd(num);
        if (rfd === null) throw notFound();
        return new Response(rfd, { status: 200 });
      },
    },
  },
});
