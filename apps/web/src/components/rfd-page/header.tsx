import type { RfdRevisionSummary, RfdWithoutContent } from '@medea/rfd-types';
import { Badge } from '@/components/ui/badge';
import { Link } from '@tanstack/react-router';
import { RfdState } from '../rfd-state';
import { RevisionSwitcher } from './revisions';

export type RfdHeaderProps = {
  rfd: RfdWithoutContent;
  revisions: RfdRevisionSummary[];
};

export const RfdHeader = ({ rfd, revisions }: RfdHeaderProps) => {
  const { rfdNumber, authors, labels, ...revision } = rfd;
  return (
    <>
      <header className="w-full md:px-10 px-5">
        <div className="m-auto max-w-screen-xl md:mb-16 mb-12 md:gap-6 grid grid-cols-12 gap-4">
          <div className="col-span-12 lg:col-start-2 lg:col-span-11 xl:col-start-3 xl:col-span-10 print:hidden flex items-center justify-between gap-2">
            <RfdState
              link={revision.discussion!}
              state={revision.state ?? null}
            />
            <RevisionSwitcher
              rfd={rfd}
              revisions={revisions}
            />
          </div>
          <div className="col-span-12 grid grid-cols-12 items-baseline">
            <div className="font-mono text-lg font-bold text-primary lg:col-span-1 lg:block xl:col-span-2 hidden print:hidden">
              <span className="xl:inline hidden">RFD</span>
              {rfdNumber}
            </div>
            <div className="lg:col-span-11 xl:col-span-10 col-span-12 flex items-baseline">
              <h1 className="text-2xl font-display text-raise">{revision.title ?? 'Untitled'}</h1>
            </div>
          </div>
        </div>
      </header>

      <div className="border-b border-border print:m-auto print:max-w-300 print:rounded-lg print:border">
        {authors && (
          <div className="border-border print:border-default flex w-full items-center border-t print:py-2">
            <div className="md:px-10 w-full px-5">
              <div className="m-auto max-w-screen-xl md:gap-6 grid grid-cols-12 gap-4">
                <div className="font-mono text-sm text-muted-foreground lg:col-span-1 xl:col-span-2 print:text-raise relative col-span-4 flex h-10 items-center print:col-span-2">
                  Authors
                </div>
                <div className="font-sans text-md text-foreground lg:col-span-9 xl:col-span-8 col-span-8 flex min-h-10 flex-wrap items-center gap-x-2 gap-y-1 py-2 print:col-span-10">
                  {authors.map((author, idx) => (
                    <Link
                      to="/"
                      search={{ author: author.email }}
                      key={idx}
                      className="hover:text-foreground underline text-muted-foreground"
                    >
                      {author.name}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {labels && (
          <div className="border-border print:border-default flex w-full items-center border-t print:py-2">
            <div className="md:px-10 w-full px-5">
              <div className="m-auto max-w-screen-xl md:gap-6 grid grid-cols-12 gap-4">
                <div className="font-mono text-sm text-muted-foreground lg:col-span-1 xl:col-span-2 print:text-raise relative col-span-4 flex h-10 items-center print:col-span-2">
                  Labels
                </div>
                <div className="font-sans text-md text-foreground lg:col-span-9 xl:col-span-8 col-span-8 flex min-h-10 flex-wrap items-center gap-x-2 gap-y-1 py-2 print:col-span-10">
                  {labels.map((label, idx) => (
                    <Badge
                      key={idx}
                      variant="secondary"
                      render={
                        <Link
                          to="/"
                          search={{ label }}
                        />
                      }
                    >
                      {label}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="border-border print:border-default flex w-full items-center border-t print:py-2">
          <div className="md:px-10 w-full px-5">
            <div className="m-auto max-w-screen-xl md:gap-6 grid grid-cols-12 gap-4">
              <div className="font-mono text-sm text-muted-foreground lg:col-span-1 xl:col-span-2 print:text-raise relative col-span-4 flex h-10 items-center print:col-span-2">
                Updated
              </div>
              <div className="font-sans text-md text-foreground lg:col-span-9 xl:col-span-8 col-span-8 flex min-h-10 flex-wrap items-center gap-x-2 gap-y-1 py-2 print:col-span-10">
                {revision.committedAt ? new Date(revision.committedAt).toLocaleString() : 'Unknown'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
