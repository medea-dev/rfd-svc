import type { DocumentBlock } from '@oxide/react-asciidoc';

export type RfdBodyTocProps = {
  doc: DocumentBlock;
};

export const RfdBodyToc = ({ doc }: RfdBodyTocProps) => {
  return (
    <nav
      aria-label="Contents"
      data-toc-scroll
      className="hidden xl:flex xl:col-start-10 xl:col-span-3 xl:row-start-1 self-start sticky top-8 max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain flex-col gap-4 print:hidden"
    >
      <ul>
        {doc.sections.map((section, idx) => (
          <li
            key={idx}
            className="border-l border-border py-px px-4 transition-colors has-[a[aria-current]]:border-primary"
          >
            <a
              href={`#${section.id}`}
              data-toc-id={section.id}
              className="text-sm text-foreground hover:text-primary hover:underline aria-[current=location]:text-primary aria-[current=location]:font-medium"
            >
              {section.title}
            </a>
            {section.sections.length > 0 && (
              <ol className="ml-4">
                {section.sections.map((section, idx) => (
                  <li
                    key={idx}
                    className="p-px"
                  >
                    <a
                      href={`#${section.id}`}
                      data-toc-id={section.id}
                      className="text-sm text-foreground hover:text-primary hover:underline aria-[current=location]:text-primary aria-[current=location]:font-medium"
                    >
                      {section.title}
                    </a>
                  </li>
                ))}
              </ol>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
};
