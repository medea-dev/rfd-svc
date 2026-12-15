import { RfdPage } from '#/components/rfd-page';
import { Shell } from '#/components/shell';
import { getRfdOptions } from '#/lib/queries/rfds';
import { createFileRoute, notFound } from '@tanstack/react-router';
import asciidoctor from '@asciidoctor/core';
import { prepareDocument } from '@oxide/react-asciidoc';

const ad = asciidoctor();

const opalNil = (globalThis as { Opal?: { nil?: unknown } }).Opal?.nil;

// prepareDocument leaks raw Opal values out of asciidoctor.js: `nil` (a truthy
// object, e.g. table captions) and class instances (e.g. AttributeEntry in
// attributes.attribute_entries). seroval can't dehydrate either, so convert
// nil to undefined and Opal instances to plain objects of their data fields.
// TODO: drop once fixed in @oxide/react-asciidoc.
function deOpal(value: unknown): unknown {
  if (value === opalNil) return undefined;
  if (Array.isArray(value)) return value.map(deOpal);
  if (value === null || typeof value !== 'object') return value;

  const isOpal = '$$id' in value;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) {
    if (isOpal && (k.startsWith('$$') || typeof v === 'function')) continue;
    out[k] = deOpal(v);
  }
  return out;
}

export const Route = createFileRoute('/rfd/$num')({
  component: RouteComponent,
  loader: async ({ params, context }) => {
    const num = Number(params.num);
    const rfd = await context.queryClient.query({ ...getRfdOptions(num), staleTime: 'static' });
    if (rfd === null) throw notFound();
    const doc = deOpal(prepareDocument(ad.load(rfd.content ?? '', { safe: 'safe', backend: 'html5' }))) as ReturnType<
      typeof prepareDocument
    >;
    return { rfd, doc };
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
