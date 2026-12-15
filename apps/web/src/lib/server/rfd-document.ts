import asciidoctor from '@asciidoctor/core';
import { prepareDocument } from '@oxide/react-asciidoc';
import { createServerFn } from '@tanstack/react-start';
import { fetchRfd } from '#/lib/queries/rfds';
import { sanitiseDocument } from '#/lib/server/sanitise';

// asciidoctor.js is ~1.7 MB of transpiled ruby. it must only ever be imported
// from server function handlers so the client bundle never sees it.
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

export const getRfdDocument = createServerFn({ method: 'GET' })
  .validator((num: number) => num)
  .handler(async ({ data: num }) => {
    const rfd = await fetchRfd(num);
    if (rfd === null) return null;
    // RFDs are untrusted, so the document is sanitised before it's rendered (see sanitise.ts).
    // `secure` also stops asciidoctor reading includes or files itself: the processor resolves includes.
    const doc = sanitiseDocument(
      deOpal(prepareDocument(ad.load(rfd.content ?? '', { safe: 'secure', backend: 'html5' }))) as ReturnType<
        typeof prepareDocument
      >,
    );
    return { rfd, doc };
  });
