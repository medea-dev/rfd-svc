import { Badge } from '#/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu';
import { prOfRef, type RfdRevisionSummary, type RfdWithoutContent } from '@medea/rfd-types';
import { IconCheck, IconChevronDown, IconExternalLink } from '@tabler/icons-react';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';

/** Where RFDs live: pull request links point here. */
export const RFD_REPO_URL = 'https://github.com/medea-dev/rfd';

type RevisionLike = Pick<RfdRevisionSummary, 'ref' | 'published' | 'committedAt'>;

/** The revision an RFD's own page shows: the newest published one, otherwise the newest preview. */
export const currentRevision = (revisions: RfdRevisionSummary[]) => revisions.find(r => r.published) ?? revisions[0];

/** `main`, or the pull request a preview is from. */
const source = ({ ref, published }: RevisionLike) => (published ? 'main' : `#${prOfRef(ref) ?? '?'}`);

/** In UTC, so the server's render and the browser's hydration agree. */
const when = (iso?: string) => (iso ? `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC` : 'unknown time');

export const RevisionStatus = ({ published, className }: { published: boolean; className?: string }) => (
  <Badge
    variant={published ? 'secondary' : 'outline'}
    className={className}
  >
    {published ? 'Merged' : 'Preview'}
  </Badge>
);

/**
 * Lists every revision of the RFD: its source, its time and whether it's merged. The
 * current one links to the RFD's own page, the rest to their revision pages.
 */
export const RevisionSwitcher = ({ rfd, revisions }: { rfd: RfdWithoutContent; revisions: RfdRevisionSummary[] }) => {
  const current = currentRevision(revisions);
  const num = String(rfd.rfdNumber);
  if (revisions.length === 0) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="inline-flex h-7 items-center gap-1.5 rounded-md border border-border px-2 text-xs hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 outline-none"
        aria-label="Switch revision"
      >
        <span className="font-mono">{source(rfd)}</span>
        <span className="font-mono text-muted-foreground">{rfd.rev}</span>
        <IconChevronDown className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-80 max-w-[calc(100vw-2rem)]"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel>Revisions</DropdownMenuLabel>
          {revisions.map(r => (
            <DropdownMenuItem
              key={r.sha}
              render={
                r.sha === current?.sha ? (
                  <Link
                    to="/rfd/$num"
                    params={{ num }}
                  />
                ) : (
                  <Link
                    to="/rfd/$num/@{$rev}"
                    params={{ num, rev: r.rev }}
                  />
                )
              }
              className="items-start gap-2 py-1.5"
            >
              <IconCheck className={cn('mt-0.5 size-4', r.sha !== rfd.sha && 'invisible')} />
              <span className="flex min-w-0 flex-col">
                <span>
                  {source(r)} <span className="font-mono text-xs text-muted-foreground">{r.rev}</span>
                </span>
                <span className="text-xs text-muted-foreground">{when(r.committedAt)}</span>
              </span>
              <RevisionStatus
                published={r.published}
                className="ml-auto"
              />
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

/**
 * Says what's on the page when it isn't the RFD's merged, current revision: a preview from
 * an unmerged pull request, or an older revision.
 */
export const RevisionBanner = ({ rfd, revisions }: { rfd: RfdWithoutContent; revisions: RfdRevisionSummary[] }) => {
  const isCurrent = currentRevision(revisions)?.sha === rfd.sha;
  if (isCurrent && rfd.published) return null;
  const pr = prOfRef(rfd.ref);

  return (
    <div
      role="note"
      className="w-full border-y border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100 md:px-10 px-5 py-2.5 text-sm"
    >
      <div className="m-auto flex max-w-screen-xl flex-wrap items-center gap-x-3 gap-y-1">
        <span>
          {rfd.published
            ? `You're reading an older revision, from ${when(rfd.committedAt)}.`
            : isCurrent
              ? `This RFD hasn't been merged yet: you're reading a preview from pull request #${pr}.`
              : `You're reading a preview from pull request #${pr}, which hasn't been merged.`}
        </span>
        {pr !== undefined && (
          <a
            href={`${RFD_REPO_URL}/pull/${pr}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 underline underline-offset-4"
          >
            View #{pr} on GitHub
            <IconExternalLink className="size-3.5" />
          </a>
        )}
        {!isCurrent && (
          <Link
            to="/rfd/$num"
            params={{ num: String(rfd.rfdNumber) }}
            className="underline underline-offset-4"
          >
            Read the current version
          </Link>
        )}
      </div>
    </div>
  );
};
