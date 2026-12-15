import { createContext, use, type ReactNode } from 'react';
import { RenderInline, type DocumentBlock, type Inline } from '@oxide/react-asciidoc';
import { Popover, PopoverContent, PopoverTrigger } from '#/components/ui/popover';

type Footnotes = DocumentBlock['footnotes'];

/**
 * The document's footnote bodies by index. A repeated `footnote:id[]` only
 * carries its `refid`, so the popover looks the text up here rather than
 * trusting the node's own (empty) `text`.
 */
const FootnotesContext = createContext<ReadonlyMap<number, Inline.InlineNode[]>>(new Map());

export const FootnotesProvider = ({ footnotes, children }: { footnotes: Footnotes; children: ReactNode }) => (
  <FootnotesContext value={new Map(footnotes.map(f => [f.index, f.textInlines]))}>{children}</FootnotesContext>
);

/**
 * `inlineOverrides.footnote`: the `[n]` marker opens the footnote in a popover
 * on hover or tap. It's still an `<a href="#_footnotedef_n">`, so before
 * hydration (or without JS) it jumps to the list at the end like stock.
 */
export const AdocFootnote = ({ node }: { node: Inline.FootnoteNode; children: ReactNode }) => {
  const footnotes = use(FootnotesContext);
  const { index } = node;

  if (index === undefined) {
    // An inline footnote with no index (shouldn't happen) or an unresolved ref.
    return node.refid ? (
      <sup
        className="text-destructive"
        title="Unresolved footnote reference."
      >
        [{node.refid}]
      </sup>
    ) : null;
  }

  // Only the first occurrence owns the back-reference target.
  const isRef = !!node.refid && !node.text?.length;
  const body = footnotes.get(index) ?? node.text;

  return (
    <sup
      id={node.id ? `_footnote_${node.id}` : undefined}
      className="footnote"
    >
      <Popover>
        <PopoverTrigger
          openOnHover
          delay={150}
          nativeButton={false}
          render={
            <a
              id={isRef ? undefined : `_footnoteref_${index}`}
              href={`#_footnotedef_${index}`}
              aria-label={`Footnote ${index}`}
              className="no-underline font-mono px-0.5"
              // Tapping should open the popover, not jump to the bottom.
              onClick={e => e.preventDefault()}
            />
          }
        >
          [{index}]
        </PopoverTrigger>
        <PopoverContent
          side="top"
          className="w-80 leading-6"
        >
          <p>
            <RenderInline nodes={body} />
          </p>
        </PopoverContent>
      </Popover>
    </sup>
  );
};

/** The list at the end of the body, which the custom document shell otherwise drops. */
export const RfdFootnotes = ({ footnotes }: { footnotes: Footnotes }) => {
  if (!footnotes.length) return null;
  return (
    <section
      id="footnotes"
      aria-label="Footnotes"
      className="mt-16 border-t border-border pt-6 text-sm text-muted-foreground"
    >
      <ol className="list-none pl-0">
        {footnotes.map(({ index, textInlines }) => (
          <li
            key={index}
            id={`_footnotedef_${index}`}
            className="flex gap-2 pl-0 scroll-mt-24 target:text-foreground"
          >
            <a
              href={`#_footnoteref_${index}`}
              aria-label={`Back to reference ${index}`}
              className="font-mono no-underline shrink-0"
            >
              {index}.
            </a>
            <span>
              <RenderInline nodes={textInlines} />
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
};
