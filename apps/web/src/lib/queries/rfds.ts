import { queryOptions } from '@tanstack/react-query';
import { getRfdDocument } from '#/lib/server/rfd-document';
import { normaliseFilters, type RfdFilters, type RfdWithRaw, type RfdWithoutContent } from '@medea/rfd-types';

export const GET_RFD_RQKEY = (num: number) => ['rfds', num];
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

export const fetchRfd = async (num: number) => {
  const url = new URL(`rfds/${num}`, import.meta.env.VITE_PUBLIC_API_URL);
  const res = await fetch(url);
  if (!res.ok) {
    if (res.status === 404) return null;
    throw new Error(`Failed to fetch RFDs for number ${num}`);
  }
  return res.json() as Promise<RfdWithRaw>;
};

export const getRfdOptions = (num: number) =>
  queryOptions({
    queryKey: GET_RFD_RQKEY(num),
    queryFn: () => fetchRfd(num),
  });

/** An RFD plus its asciidoc parsed into a renderable document. Parsing happens on the server only. */
export const getRfdDocumentOptions = (num: number) =>
  queryOptions({
    queryKey: [...GET_RFD_RQKEY(num), 'document'],
    queryFn: () => getRfdDocument({ data: num }),
  });

export const getRawRfd = async (num: number) => {
  const url = new URL(`rfds/${num}/raw`, import.meta.env.VITE_PUBLIC_API_URL);
  const res = await fetch(url);
  if (!res.ok) {
    if (res.status === 404) return null;
    throw new Error(`Failed to fetch raw RFD for number ${num}`);
  }
  return res.text() as Promise<string>;
};
