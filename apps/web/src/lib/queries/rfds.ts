import { queryOptions } from '@tanstack/react-query';
import type { RfdWithRaw } from '@medea/rfd-types';

export const GET_RFD_RQKEY = (num: number) => ['rfds', num];

export const getRfdOptions = (num: number) =>
  queryOptions({
    queryKey: GET_RFD_RQKEY(num),
    queryFn: async () => {
      const url = new URL(`rfds/${num}`, import.meta.env.VITE_PUBLIC_API_URL);
      const res = await fetch(url);
      if (!res.ok) {
        if (res.status === 404) return null;
        throw new Error(`Failed to fetch RFDs for number ${num}`);
      }
      return res.json() as Promise<RfdWithRaw>;
    },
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
