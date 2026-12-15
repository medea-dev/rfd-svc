import type { RfdWithRaw } from '@medea/rfd-types';
import { RfdHeader } from './header';
import { ScrollSpy } from './scroll-spy';
import { type DocumentBlock } from '@oxide/react-asciidoc';
import { RfdBodyToc } from './sidebar';
import { RfdBody } from './body';
import { RfdMobileToc } from './mobile-toc';

export type RfdPageProps = {
  rfd: RfdWithRaw;
  doc: DocumentBlock;
};

export const RfdPage = ({ rfd, doc }: RfdPageProps) => {
  return (
    <div className="mt-12 md:mt-16 relative pb-0 print:mt-0 w-full">
      <RfdHeader rfd={rfd} />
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
