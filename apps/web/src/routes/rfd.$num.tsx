import { RfdPage } from '#/components/rfd-page';
import { Shell } from '#/components/shell';
import { getRfdDocumentOptions } from '#/lib/queries/rfds';
import { createFileRoute, notFound } from '@tanstack/react-router';

export const Route = createFileRoute('/rfd/$num')({
  component: RouteComponent,
  loader: async ({ params, context }) => {
    const num = Number(params.num);
    const result = await context.queryClient.query({ ...getRfdDocumentOptions(num), staleTime: 'static' });
    if (result === null) throw notFound();
    return result;
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData ? `RFD ${loaderData?.rfd.rfdNumber}: ${loaderData?.rfd.title}` : 'Medea',
      },
      {
        rel: 'canonical',
        href: 'https://rfd.medea.systems/rfd/' + (loaderData ? loaderData?.rfd.rfdNumber : '0000'),
      },
      {
        property: 'og:title',
        content: loaderData ? `RFD ${loaderData?.rfd.rfdNumber}: ${loaderData?.rfd.title} | Medea RFDs` : 'Medea RFD',
      },
      {
        property: 'og:url',
        content: 'https://rfd.medea.systems/rfd/' + (loaderData ? loaderData?.rfd.rfdNumber : '0000'),
      },
      {
        property: 'og:type',
        content: 'article',
      },
    ],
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
