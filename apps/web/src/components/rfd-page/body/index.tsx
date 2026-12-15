import { Asciidoc, Content, type DocumentBlock } from '@oxide/react-asciidoc';
import { AdocTable } from './table';
import './body.css';

export type RfdBodyProps = {
  doc: DocumentBlock;
};

// The page renders the title, authors and state itself, so swap the built-in
// document shell (header, TOC) for just the body.
const Body = ({ document }: { document: DocumentBlock }) => (
  <div id="content">
    <Content blocks={document.blocks} />
  </div>
);

export const RfdBody = ({ doc }: RfdBodyProps) => {
  return (
    <div className="rfd-content min-w-0 col-span-12 lg:col-start-2 lg:col-span-10 xl:col-start-3 xl:col-span-7 print:col-span-12 print:col-start-1">
      <Asciidoc
        document={doc}
        options={{
          customDocument: Body,
          overrides: {
            table: AdocTable,
          },
        }}
      />
    </div>
  );
};
