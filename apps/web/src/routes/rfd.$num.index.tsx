import { RfdPage } from '#/components/rfd-page';
import { Shell } from '#/components/shell';
import { loadRfdPage, rfdPageHead } from '#/lib/rfd-page';
import { createFileRoute } from '@tanstack/react-router';

/** An RFD at its current revision: the newest merged one, or the newest preview if it's unmerged. */
export const Route = createFileRoute('/rfd/$num/')({
  component: RouteComponent,
  loader: ({ params, context }) => loadRfdPage(context.queryClient, Number(params.num)),
  head: ({ loaderData }) => rfdPageHead(loaderData),
});

function RouteComponent() {
  const { rfd, doc, revisions } = Route.useLoaderData();

  return (
    <Shell>
      <RfdPage
        rfd={rfd}
        doc={doc}
        revisions={revisions}
      />
    </Shell>
  );
}
