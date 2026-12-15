import { RfdPage } from '#/components/rfd-page';
import { Shell } from '#/components/shell';
import { loadRfdPage, rfdPageHead } from '#/lib/rfd-page';
import { createFileRoute } from '@tanstack/react-router';

/**
 * An RFD at a specific revision: `@<sha prefix>`, or the aliases `@main` (the newest merged
 * revision) and `@pr-<number>` (a pull request's newest preview).
 */
export const Route = createFileRoute('/rfd/$num/@{$rev}')({
  component: RouteComponent,
  loader: ({ params, context }) => loadRfdPage(context.queryClient, Number(params.num), params.rev),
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
