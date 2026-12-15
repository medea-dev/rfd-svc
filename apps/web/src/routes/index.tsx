import { RfdIndexPage, RfdIndexPagePending } from '#/components/rfd-index';
import { Shell } from '#/components/shell';
import { listRfdsOptions } from '#/lib/queries/rfds';
import { parseRfdSearch } from '#/lib/rfd-filters';
import { m } from '#/paraglide/messages';
import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/')({
  component: Home,
  pendingComponent: Pending,
  validateSearch: parseRfdSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ deps, context }) => context.queryClient.query({ ...listRfdsOptions(deps), staleTime: 'static' }),
  head: () => ({
    meta: [
      { title: m.page_index_head_title() },
      {
        rel: 'canonical',
        href: 'https://rfd.medea.systems',
      },
    ],
  }),
});

function Home() {
  const filters = Route.useSearch();
  const { data: rfds } = useSuspenseQuery(listRfdsOptions(filters));

  return (
    <Shell>
      <RfdIndexPage
        rfds={rfds}
        filters={filters}
      />
    </Shell>
  );
}

function Pending() {
  return (
    <Shell>
      <RfdIndexPagePending />
    </Shell>
  );
}
