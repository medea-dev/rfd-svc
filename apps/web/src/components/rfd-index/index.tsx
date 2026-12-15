import type { RfdFilters, RfdWithoutContent } from '@medea/rfd-types';
import type { PropsWithChildren } from 'react';
import { RfdIndexHeader } from './header';
import { RfdIndex, RfdIndexFallback } from './table';

const RfdIndexLayout = ({ children }: PropsWithChildren) => (
  <div className="flex flex-col items-center gap-8 py-24 w-full md:px-10 px-5">
    <RfdIndexHeader />
    {children}
  </div>
);

export type RfdIndexPageProps = {
  rfds: RfdWithoutContent[];
  filters: RfdFilters;
};

export const RfdIndexPage = ({ rfds, filters }: RfdIndexPageProps) => (
  <RfdIndexLayout>
    <RfdIndex
      rfds={rfds}
      filters={filters}
    />
  </RfdIndexLayout>
);

/** Shown while the first load of the list is in flight. */
export const RfdIndexPagePending = () => (
  <RfdIndexLayout>
    <RfdIndexFallback />
  </RfdIndexLayout>
);
