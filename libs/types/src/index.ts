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
  /** The revision's blob SHA, if known. */
  sha?: string;
  /** The revision's short id, for URLs: the first `REV_LENGTH` characters of `sha`. */
  rev?: string;
  /** Where the revision was last seen: `main` (published) or `pr/<number>` (a preview). */
  ref: string;
  /** Whether the revision is on the default branch, i.e. merged. */
  published: boolean;
  /** The RFD's commit SHA, if known. */
  commit?: string;
  /** The RFD's commit timestamp, if known. */
  committedAt?: string;
  /** The RFD's creation timestamp. */
  createdAt: string;
};

/** An RFD revision, without its raw content. */
export type RfdWithoutContent = Omit<RfdWithRaw, 'content'>;

/** One of an RFD's revisions, as the revision switcher lists them. */
export type RfdRevisionSummary = {
  /** The revision's short id, for URLs. */
  rev: string;
  sha: string;
  ref: string;
  published: boolean;
  /** The pull request the revision is a preview from, if it's not published. */
  pr?: number;
  title?: string;
  state?: string;
  commit: string;
  committedAt?: string;
};

/** How many characters of a revision's sha its URLs use. */
export const REV_LENGTH = 12;

export const revOf = (sha: string) => sha.slice(0, REV_LENGTH);

/** The ref published revisions are stored under: the default branch. */
export const PUBLISHED_REF = 'main';

/** `pr/<number>` → the number, or undefined for any other ref. */
export const prOfRef = (ref: string) => {
  const match = /^pr\/(\d+)$/.exec(ref);
  return match ? Number(match[1]) : undefined;
};

/**
 * What a revision in a URL (`/rfd/42/@<rev>`) names: the newest published revision
 * (`main`), the newest preview from a pull request (`pr-12`), or a revision by a prefix
 * of its sha (7 to 40 hex characters; `REV_LENGTH` is what links use).
 */
export type RevSpec = { kind: 'published' } | { kind: 'pr'; pr: number } | { kind: 'sha'; prefix: string };

export const parseRev = (rev: string): RevSpec | null => {
  if (rev === 'main') return { kind: 'published' };
  const pr = /^pr-([1-9]\d{0,9})$/.exec(rev);
  if (pr) return { kind: 'pr', pr: Number(pr[1]) };
  if (/^[0-9a-f]{7,40}$/.test(rev)) return { kind: 'sha', prefix: rev };
  return null;
};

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

/**
 * The files mirrored from an RFD's directory, and served from its revision pages, by
 * extension. The content type is always taken from here, never from the file.
 */
export const ASSET_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
};

/** The content type a path is served as, or undefined if it isn't an asset. */
export const assetType = (path: string): string | undefined => {
  const ext = /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase();
  return ext ? ASSET_TYPES[ext] : undefined;
};

/**
 * A relative path, normalised (`./a/../b` → `b`), or null if it isn't one that stays inside
 * its directory: absolute paths, URLs, `..` escapes, and `%`, `\\` or control characters.
 */
export const normaliseRelativePath = (path: string): string | null => {
  if (!path || path.startsWith('/') || /^[a-z][a-z0-9+.-]*:/i.test(path)) return null;
  // oxlint-disable-next-line no-control-regex
  if (/[%\\\u0000-\u001f\u007f]/.test(path)) return null;

  const segments: string[] = [];
  for (const segment of path.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') {
      if (segments.length === 0) return null;
      segments.pop();
    } else {
      segments.push(segment);
    }
  }
  return segments.length === 0 ? null : segments.join('/');
};

/**
 * Headers for every file served from an RFD's directory. Files are untrusted: an SVG can
 * carry scripts, which run if it's opened directly rather than through an `<img>`. The
 * sandbox CSP stops that, and the content type comes from the extension allowlist, with
 * sniffing off, so a file can't pass itself off as HTML.
 */
export const ASSET_HEADERS: Record<string, string> = {
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  'X-Content-Type-Options': 'nosniff',
  // previews are deleted when their PR closes, so even content-addressed files aren't
  // cached for long: a deleted preview's files stop being served soon after.
  'Cache-Control': 'public, max-age=300',
};
