import { queryOptions } from '@tanstack/react-query';
import { getRfdDocument } from '#/lib/server/rfd-document';
import {
  normaliseFilters,
  type RfdFilters,
  type RfdRevisionSummary,
  type RfdWithRaw,
  type RfdWithoutContent,
} from '@medea/rfd-types';

/** An RFD at its current revision, or at `rev` (`main`, `pr-<number>` or a sha prefix). */
export const GET_RFD_RQKEY = (num: number, rev?: string) => (rev ? ['rfds', num, 'rev', rev] : ['rfds', num]);
export const LIST_REVISIONS_RQKEY = (num: number) => ['rfds', num, 'revisions'];
export const LIST_RFDS_RQKEY = (filters: RfdFilters) => ['rfds', 'list', normaliseFilters(filters)];

/** Every RFD at its current revision, filtered and sorted by the API. */
export const listRfdsOptions = (filters: RfdFilters = {}) =>
  queryOptions({
    queryKey: LIST_RFDS_RQKEY(filters),
    queryFn: async () => {
      const url = new URL('rfds', import.meta.env.VITE_PUBLIC_API_URL);
      for (const [key, value] of Object.entries(normaliseFilters(filters))) url.searchParams.set(key, value);
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Failed to list RFDs: ${res.status}`);
      return res.json() as Promise<RfdWithoutContent[]>;
    },
  });

/** The API path of an RFD, at its current revision or at `rev`. */
const rfdPath = (num: number, rev?: string) =>
  rev ? `rfds/${num}/revisions/${encodeURIComponent(rev)}` : `rfds/${num}`;

/** Null if there's no such RFD or revision (404), or a sha prefix matches several (409). */
export const fetchRfd = async (num: number, rev?: string) => {
  const url = new URL(rfdPath(num, rev), import.meta.env.VITE_PUBLIC_API_URL);
  const res = await fetch(url);
  if (!res.ok) {
    if (res.status === 404 || res.status === 409) return null;
    throw new Error(`Failed to fetch RFD ${num}${rev ? ` at ${rev}` : ''}: ${res.status}`);
  }
  return res.json() as Promise<RfdWithRaw>;
};

export const getRfdOptions = (num: number, rev?: string) =>
  queryOptions({
    queryKey: GET_RFD_RQKEY(num, rev),
    queryFn: () => fetchRfd(num, rev),
  });

/** Every revision of an RFD, newest first: empty if there's no such RFD. */
export const listRevisionsOptions = (num: number) =>
  queryOptions({
    queryKey: LIST_REVISIONS_RQKEY(num),
    queryFn: async () => {
      const url = new URL(`rfds/${num}/revisions`, import.meta.env.VITE_PUBLIC_API_URL);
      const res = await fetch(url);
      if (res.status === 404) return [];
      if (!res.ok) throw new Error(`Failed to list revisions of RFD ${num}: ${res.status}`);
      return res.json() as Promise<RfdRevisionSummary[]>;
    },
  });

/** An RFD plus its asciidoc parsed into a renderable document. Parsing happens on the server only. */
export const getRfdDocumentOptions = (num: number, rev?: string) =>
  queryOptions({
    queryKey: [...GET_RFD_RQKEY(num, rev), 'document'],
    queryFn: () => getRfdDocument({ data: { num, rev } }),
  });

export const getRawRfd = async (num: number, rev?: string) => {
  const url = new URL(`${rfdPath(num, rev)}/raw`, import.meta.env.VITE_PUBLIC_API_URL);
  const res = await fetch(url);
  if (!res.ok) {
    if (res.status === 404 || res.status === 409) return null;
    throw new Error(`Failed to fetch raw RFD ${num}${rev ? ` at ${rev}` : ''}: ${res.status}`);
  }
  return res.text() as Promise<string>;
};
