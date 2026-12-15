import { ASSET_HEADERS, assetType, normaliseRelativePath, parseRev } from '@medea/rfd-types';
import { createFileRoute } from '@tanstack/react-router';

const notFound = () => new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });

/**
 * A file from an RFD's directory at a revision, e.g. `/rfd/42/@3f9a1c0b7e2d/diagram.png`:
 * what relative images in the RFD point at. Proxied from the API, which serves the copy
 * mirrored to R2 at ingest.
 */
export const Route = createFileRoute('/rfd/$num/@{$rev}/$')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const num = Number(params.num);
        const path = normaliseRelativePath(params._splat ?? '');
        const type = path ? assetType(path) : undefined;
        if (!Number.isInteger(num) || !parseRev(params.rev) || !path || !type) return notFound();

        const encoded = path.split('/').map(encodeURIComponent).join('/');
        const url = new URL(
          `rfds/${num}/revisions/${encodeURIComponent(params.rev)}/files/${encoded}`,
          import.meta.env.VITE_PUBLIC_API_URL,
        );
        const res = await fetch(url);
        if (!res.ok) return res.status === 404 || res.status === 409 ? notFound() : new Response(null, { status: 502 });

        // set here too, not just passed through: this is the origin that has to be protected.
        const headers = new Headers({ ...ASSET_HEADERS, 'Content-Type': type });
        const etag = res.headers.get('ETag');
        if (etag) headers.set('ETag', etag);
        return new Response(res.body, { headers });
      },
    },
  },
});
