import { RfdPage } from '#/components/rfd-page';
import { Shell } from '#/components/shell';
import { getRfdOptions } from '#/lib/queries/rfds';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { load } from '@asciidoctor/core';
import { prepareDocument } from '@oxide/react-asciidoc';

export const Route = createFileRoute('/rfd/$num')({
  component: RouteComponent,
  loader: async ({ params, context }) => {
    const num = Number(params.num);
    const rfd = await context.queryClient.query({ ...getRfdOptions(num), staleTime: 'static' });
    if (rfd === null) throw notFound();
    const doc = prepareDocument(await load(rfd.content ?? '', { safe: 'safe', backend: 'html5' }));
    return { rfd, doc };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `RFD ${loaderData?.rfd.rfdNumber}: ${loaderData?.rfd.title}` }],
  }),
});

function RouteComponent() {
  const { rfd, doc } = Route.useLoaderData();

  return (
    <Shell>
      <RfdPage
        rfd={rfd}
        doc={doc}
      />
    </Shell>
  );
}
