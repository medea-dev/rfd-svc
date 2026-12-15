import { prOfRef } from '@medea/rfd-types';
import type { QueryClient } from '@tanstack/react-query';
import { notFound } from '@tanstack/react-router';
import { getRfdDocumentOptions, listRevisionsOptions } from '#/lib/queries/rfds';

const SITE_URL = 'https://rfd.medea.systems';

/**
 * Everything an RFD page needs: the RFD and its document at its current revision, or at
 * `rev` (`main`, `pr-<number>` or a sha prefix), and every revision, for the switcher.
 */
export const loadRfdPage = async (queryClient: QueryClient, num: number, rev?: string) => {
  const [result, revisions] = await Promise.all([
    queryClient.query({ ...getRfdDocumentOptions(num, rev), staleTime: 'static' }),
    queryClient.query({ ...listRevisionsOptions(num), staleTime: 'static' }),
  ]);
  if (result === null) throw notFound();
  return { ...result, revisions, rev };
};

type RfdPageData = Awaited<ReturnType<typeof loadRfdPage>>;

/**
 * An RFD page's head. Every revision page points its canonical URL at the RFD's own page
 * and isn't indexed: previews are unreviewed, and old revisions are superseded.
 */
export const rfdPageHead = (data: RfdPageData | undefined) => {
  if (!data) return { meta: [{ title: 'Medea RFDs' }] };

  const { rfd, rev } = data;
  const url = `${SITE_URL}/rfd/${rfd.rfdNumber}`;
  const title = `RFD ${rfd.rfdNumber}: ${rfd.title ?? 'Untitled'}`;
  const pr = prOfRef(rfd.ref);
  const qualifier = rev ? (pr === undefined ? ` (revision ${rfd.rev})` : ` (preview from #${pr})`) : '';

  return {
    meta: [
      { title: `${title}${qualifier}` },
      { property: 'og:title', content: `${title} | Medea RFDs` },
      { property: 'og:url', content: url },
      { property: 'og:type', content: 'article' },
      ...(rev ? [{ name: 'robots', content: 'noindex' }] : []),
    ],
    links: [{ rel: 'canonical', href: url }],
  };
};
