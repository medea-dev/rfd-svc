import { RFD_SORTS, SORT_DIRS, type RfdFilters } from '@medea/rfd-types';

// Hand-rolled rather than zod: this is the only validation the client does, and
// zod classic doesn't tree-shake, so it cost ~76 kB in the entry chunk.

/** A trimmed, non-empty string of at most 320 chars. The router JSON-parses search values, so `?label=123` arrives as a number. */
const filterValue = (v: unknown): string | undefined => {
  if (typeof v === 'number') v = String(v);
  if (typeof v !== 'string') return undefined;
  const s = v.trim();
  return s.length >= 1 && s.length <= 320 ? s : undefined;
};

const oneOf =
  <T extends string>(options: readonly T[]) =>
  (v: unknown): T | undefined =>
    options.includes(v as T) ? (v as T) : undefined;

const sortValue = oneOf(RFD_SORTS);
const dirValue = oneOf(SORT_DIRS);

/**
 * The index page's search params. Lenient where the API is strict: a bad value in a
 * hand-edited URL is dropped rather than shown as an error.
 *
 * Every key is returned, even when undefined: the router merges this over the
 * parent's raw search (`{ ...parent, ...validated }`), so omitting a key would let
 * the unvalidated value (e.g. `?sort=bogus`) leak through to the API.
 */
export const parseRfdSearch = (search: Record<string, unknown>): RfdFilters => ({
  label: filterValue(search.label),
  author: filterValue(search.author),
  sort: sortValue(search.sort),
  dir: dirValue(search.dir),
});
