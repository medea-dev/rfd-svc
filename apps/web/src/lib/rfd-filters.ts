import { RFD_SORTS, SORT_DIRS, type RfdFilters } from '@medea/rfd-types';
import { z } from 'zod';

// The router JSON-parses search values, so `?label=123` arrives as a number.
const filterValue = z
  .preprocess(v => (typeof v === 'number' ? String(v) : v), z.string().trim().min(1).max(320))
  .optional()
  .catch(undefined);

/**
 * The index page's search params. Lenient where the API is strict: a bad value in a
 * hand-edited URL is dropped rather than shown as an error.
 */
const rfdSearchSchema = z.object({
  label: filterValue,
  author: filterValue,
  sort: z.enum(RFD_SORTS).optional().catch(undefined),
  dir: z.enum(SORT_DIRS).optional().catch(undefined),
});

export const parseRfdSearch = (search: Record<string, unknown>): RfdFilters => rfdSearchSchema.parse(search);
