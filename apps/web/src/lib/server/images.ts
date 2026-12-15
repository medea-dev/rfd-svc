import { normaliseRelativePath } from '@medea/rfd-types';

const isAbsoluteUrl = (url: string) => /^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('//');

/** `path` under `base` (a revision's URL), with each segment URL-encoded. Null if it isn't relative. */
const underBase = (base: string, path: string) => {
  const normalised = normaliseRelativePath(path);
  return normalised === null ? null : `${base}/${normalised.split('/').map(encodeURIComponent).join('/')}`;
};

/**
 * Points an RFD's relative images at its revision's files (`/rfd/42/@<rev>/<path>`), which
 * serve the copies mirrored at ingest. Absolute and root-relative URLs are left alone, so
 * external images still load from wherever they are.
 *
 * Block images carry `imageUri`, which asciidoctor already resolved against the document's
 * `imagesdir`. Inline image nodes carry the bare `target` (react-asciidoc re-parses inline
 * content without `imagesdir`), so it's resolved here the same way asciidoctor would.
 */
export const rewriteImages = <T>(doc: T, base: string, imagesdir: string | undefined): T => {
  const resolveInline = (target: string) => {
    if (isAbsoluteUrl(target) || target.startsWith('/') || !imagesdir) return target;
    return `${imagesdir.replace(/\/+$/, '')}/${target}`;
  };

  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk);
    if (value === null || typeof value !== 'object') return value;

    const node = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v)])) as Record<string, unknown>;
    if (typeof node.imageUri === 'string') {
      node.imageUri = underBase(base, node.imageUri) ?? node.imageUri;
    }
    if (node.type === 'image' && node.subtype === 'image' && typeof node.target === 'string') {
      const target = resolveInline(node.target);
      node.target = underBase(base, target) ?? target;
    }
    return node;
  };
  return walk(doc) as T;
};
