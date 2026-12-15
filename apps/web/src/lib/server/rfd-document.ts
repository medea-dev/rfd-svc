import asciidoctor from '@asciidoctor/core';
import { prepareDocument } from '@oxide/react-asciidoc';
import { parseRev, type RfdWithRaw, type RfdWithoutContent } from '@medea/rfd-types';
import { createServerFn } from '@tanstack/react-start';
import { fetchRfd } from '#/lib/queries/rfds';
import { rewriteImages } from '#/lib/server/images';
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
  // server function input comes from the client: `rev` ends up in an API path, so it must be
  // one of the forms the API takes.
  .validator(({ num, rev }: { num: number; rev?: string }) => {
    if (!Number.isInteger(num) || num < 0) throw new Error('Invalid RFD number');
    return { num, rev, revValid: rev === undefined || parseRev(rev) !== null };
  })
  .handler(async ({ data: { num, rev, revValid } }) => {
    if (!revValid) return null;
    const rfd = await fetchRfd(num, rev);
    if (rfd === null) return null;
    // RFDs are untrusted, so the document is sanitised before it's rendered (see sanitise.ts).
    // `secure` also stops asciidoctor reading includes or files itself: the processor resolves includes.
    const loaded = ad.load(rfd.content ?? '', { safe: 'secure', backend: 'html5' });
    const prepared = deOpal(prepareDocument(loaded)) as ReturnType<typeof prepareDocument>;
    // relative images resolve to this exact revision's files, so they match its text.
    const imagesdir = loaded.getAttribute('imagesdir') as string | undefined;
    const withImages = rfd.rev ? rewriteImages(prepared, `/rfd/${num}/@${rfd.rev}`, imagesdir || undefined) : prepared;
    // rewritten first, so the sanitiser sees (and checks) the final image URLs.
    const doc = sanitiseDocument(withImages);
    // the raw source isn't rendered, and it's unsanitised: keep it out of the hydration payload.
    const meta: RfdWithoutContent = { ...rfd };
    delete (meta as RfdWithRaw).content;
    return { rfd: meta, doc };
  });
