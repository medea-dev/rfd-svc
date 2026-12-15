/** The author of an RFD revision, from `:authors:` or the author line. */
export type RfdAuthor = {
  /** The author's name. */
  name: string;
  /** The author's email address, if known. */
  email?: string;
};

/** An RFD revision, with its raw content. */
export type RfdWithRaw = {
  /** The RFD's unique ID. */
  id: string;
  /** The RFD's number, e.g. `42`. */
  rfdNumber: number;
  /** If known, the discussion thread URL. */
  discussion?: string;
  /** The RFD's title, if known. */
  title?: string;
  /** The RFD's state, if known. */
  state?: string;
  /** The RFD's authors, if known. */
  authors?: RfdAuthor[];
  /** The RFD's labels, if known. */
  labels?: string[];
  /** The RFD's raw content, if known. */
  content?: string;
  /** The RFD's blob SHA, if known. */
  sha?: string;
  /** The RFD's commit SHA, if known. */
  commit?: string;
  /** The RFD's commit timestamp, if known. */
  committedAt?: string;
  /** The RFD's creation timestamp. */
  createdAt: string;
};

/** An RFD revision, without its raw content. */
export type RfdWithoutContent = Omit<RfdWithRaw, 'content'>;

/** What the RFD list can be sorted by. */
export const RFD_SORTS = ['number', 'updated', 'title', 'author'] as const;
export type RfdSort = (typeof RFD_SORTS)[number];

export const SORT_DIRS = ['asc', 'desc'] as const;
export type SortDir = (typeof SORT_DIRS)[number];

/** Each sort's natural direction: newest first for numbers and dates, A to Z for text. */
export const DEFAULT_DIR: Record<RfdSort, SortDir> = {
  number: 'desc',
  updated: 'desc',
  title: 'asc',
  author: 'asc',
};

/** Filters and sorting for the RFD list, as `GET /rfds` takes them in its query string. */
export type RfdFilters = {
  /** Exact label, case-insensitive. */
  label?: string;
  /** Any author's email, exact, case-insensitive. */
  author?: string;
  /** Defaults to `number`. */
  sort?: RfdSort;
  /** Defaults to the sort's `DEFAULT_DIR`. */
  dir?: SortDir;
};

/**
 * `filters` with `change` applied, without defaults: for URLs and query keys. An undefined
 * value clears a filter, and changing the sort without a `dir` resets to its natural direction.
 */
export const normaliseFilters = (filters: RfdFilters, change: Partial<RfdFilters> = {}): RfdFilters => {
  const next = { ...filters, ...change };
  if ('sort' in change && !('dir' in change)) next.dir = undefined;
  const sort = next.sort ?? 'number';
  const out: RfdFilters = {};
  if (next.label) out.label = next.label;
  if (next.author) out.author = next.author;
  if (sort !== 'number') out.sort = sort;
  if (next.dir && next.dir !== DEFAULT_DIR[sort]) out.dir = next.dir;
  return out;
};
