import type { RfdRevisionSummary, RfdWithoutContent } from '@medea/rfd-types';
import { RfdHeader } from './header';
import { ScrollSpy } from './scroll-spy';
import { type DocumentBlock } from '@oxide/react-asciidoc';
import { RfdBodyToc } from './sidebar';
import { RfdBody } from './body';
import { RfdMobileToc } from './mobile-toc';
import { RevisionBanner } from './revisions';

export type RfdPageProps = {
  rfd: RfdWithoutContent;
  doc: DocumentBlock;
  revisions: RfdRevisionSummary[];
};

export const RfdPage = ({ rfd, doc, revisions }: RfdPageProps) => {
  return (
    <div className="relative pb-0 w-full">
      <RevisionBanner
        rfd={rfd}
        revisions={revisions}
      />
      <div className="mt-12 md:mt-16 print:mt-0" />
      <RfdHeader
        rfd={rfd}
        revisions={revisions}
      />
      <ScrollSpy>
        <RfdMobileToc doc={doc} />
        <article className="w-full md:px-10 px-5">
          <div className="max-w-screen-xl m-auto md:gap-6 grid grid-cols-12 gap-4 py-12">
            <RfdBody doc={doc} />
            <RfdBodyToc doc={doc} />
          </div>
        </article>
      </ScrollSpy>
    </div>
  );
};
