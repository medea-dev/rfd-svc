import { Asciidoc, Content, type DocumentBlock } from '@oxide/react-asciidoc';
import { AdocAnchor } from './anchor';
import { AdocFootnote, FootnotesProvider, RfdFootnotes } from './footnotes';
import { AdocSection } from './section';
import { AdocTable } from './table';

export type RfdBodyProps = {
  doc: DocumentBlock;
};

// The page renders the title, authors and state itself, so swap the built-in
// document shell (header, TOC) for just the body.
//
// prose only zeroes the top margin of its direct first child, but oxide wraps
// each block (`#preamble > .sectionbody > .paragraph > p`, `.sect1 > h2`), so
// clear it down the first-child chain as deep as that nesting goes.
const FIRST_CHILD_FLUSH = [
  '[&>:first-child]:mt-0',
  '[&>:first-child>:first-child]:mt-0',
  '[&>:first-child>:first-child>:first-child]:mt-0',
  '[&>:first-child>:first-child>:first-child>:first-child]:mt-0',
].join(' ');

const Body = ({ document }: { document: DocumentBlock }) => (
  <FootnotesProvider footnotes={document.footnotes}>
    <div
      className={`prose prose-zinc dark:prose-invert max-w-full ${FIRST_CHILD_FLUSH}`}
      id="content"
    >
      <Content blocks={document.blocks} />
      {!('nofootnotes' in document.attributes) && <RfdFootnotes footnotes={document.footnotes} />}
    </div>
  </FootnotesProvider>
);

export const RfdBody = ({ doc }: RfdBodyProps) => {
  return (
    <div className="rfd-content min-w-0 col-span-12 lg:col-start-2 lg:col-span-10 xl:col-start-3 xl:col-span-7 print:col-span-12 print:col-start-1">
      <Asciidoc
        document={doc}
        options={{
          customDocument: Body,
          overrides: {
            section: AdocSection,
            table: AdocTable,
          },
          inlineOverrides: {
            anchor: AdocAnchor,
            footnote: AdocFootnote,
          },
        }}
      />
    </div>
  );
};
