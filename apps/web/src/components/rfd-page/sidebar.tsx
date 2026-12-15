import type { DocumentBlock } from '@oxide/react-asciidoc';
import type { MouseEvent } from 'react';

export type RfdBodyTocProps = {
  doc: DocumentBlock;
};

type TocListProps = {
  doc: DocumentBlock;
  /**
   * Marks the current entry from React. Leave it out where `ScrollSpy` marks
   * entries through the DOM instead (inside its subtree); setting both would
   * have React and the spy fighting over `aria-current`.
   */
  currentId?: string | null;
  /** Takes over a click on an entry, e.g. to close a sheet before scrolling. */
  onSelect?: (id: string, event: MouseEvent<HTMLAnchorElement>) => void;
};

const LINK =
  'text-sm text-foreground hover:text-primary hover:underline aria-[current=location]:text-primary aria-[current=location]:font-medium';

/** The document's first two section levels, as links to their headings. */
export const TocList = ({ doc, currentId, onSelect }: TocListProps) => {
  const entry = (id: string, title: string) => (
    <a
      href={`#${id}`}
      data-toc-id={id}
      aria-current={currentId === undefined ? undefined : currentId === id ? 'location' : undefined}
      onClick={onSelect && (e => onSelect(id, e))}
      className={LINK}
    >
      {title}
    </a>
  );

  return (
    <ul>
      {doc.sections.map((section, idx) => (
        <li
          key={idx}
          className="border-l border-border py-px px-4 transition-colors has-[a[aria-current]]:border-primary"
        >
          {entry(section.id, section.title)}
          {section.sections.length > 0 && (
            <ol className="ml-4">
              {section.sections.map((section, idx) => (
                <li
                  key={idx}
                  className="p-px"
                >
                  {entry(section.id, section.title)}
                </li>
              ))}
            </ol>
          )}
        </li>
      ))}
    </ul>
  );
};

/** The sticky contents sidebar, for screens wide enough to fit it beside the text. */
export const RfdBodyToc = ({ doc }: RfdBodyTocProps) => {
  return (
    <nav
      aria-label="Contents"
      data-toc-scroll
      className="hidden xl:flex xl:col-start-10 xl:col-span-3 xl:row-start-1 self-start sticky top-8 max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain flex-col gap-4 print:hidden"
    >
      <TocList doc={doc} />
    </nav>
  );
};
