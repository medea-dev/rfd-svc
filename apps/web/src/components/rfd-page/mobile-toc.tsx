import { Button } from '#/components/ui/button';
import { Separator } from '#/components/ui/separator';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '#/components/ui/sheet';
import { m } from '#/paraglide/messages';
import type { DocumentBlock, DocumentSection } from '@oxide/react-asciidoc';
import { IconListDetails } from '@tabler/icons-react';
import { useEffect, useRef, useState } from 'react';
import { useCurrentSection } from './scroll-spy';
import { TocList } from './sidebar';

/** Below this the sidebar is hidden and this bar stands in. Keep in step with `xl:` in RfdBodyToc. */
const COLLAPSED = '(width < 80rem)';

const titles = (sections: DocumentSection[], into = new Map<string, string>()) => {
  for (const section of sections) {
    into.set(section.id, section.title);
    titles(section.sections, into);
  }
  return into;
};

export type RfdMobileTocProps = {
  doc: DocumentBlock;
};

/**
 * The contents sidebar for screens too narrow to fit it: a sticky bar naming
 * the section being read, which opens the contents in a sheet.
 *
 * Must sit inside `ScrollSpy`, which it reads the current section from.
 */
export const RfdMobileToc = ({ doc }: RfdMobileTocProps) => {
  const [open, setOpen] = useState(false);
  const currentId = useCurrentSection();
  const scroller = useRef<HTMLElement>(null);
  // Where to go once the sheet has closed. Jumping while it's open would fight
  // its scroll lock, which puts the page back where it was on release.
  const target = useRef<string | null>(null);

  const currentTitle = currentId ? titles(doc.sections).get(currentId) : undefined;

  // Widening the window past the breakpoint hides the bar; don't leave the sheet behind.
  useEffect(() => {
    if (!open) return;
    const query = matchMedia(COLLAPSED);
    const onChange = () => {
      if (!query.matches) setOpen(false);
    };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, [open]);

  if (doc.sections.length === 0) return null;

  return (
    <div className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur supports-backdrop-filter:bg-background/70 xl:hidden print:hidden">
      <div className="m-auto flex h-12 max-w-screen-xl items-center gap-2 px-3 md:px-8">
        <Sheet
          open={open}
          onOpenChange={setOpen}
          onOpenChangeComplete={isOpen => {
            if (isOpen) {
              // Start the list at the current entry. Not scrollIntoView, which
              // would scroll the (locked) page as well.
              const box = scroller.current;
              const entry = box?.querySelector<HTMLElement>('[aria-current]');
              if (box && entry) {
                const offset = entry.getBoundingClientRect().top - box.getBoundingClientRect().top;
                box.scrollTop += offset - box.clientHeight / 3;
              }
              return;
            }
            const id = target.current;
            target.current = null;
            if (!id) return;
            // Same hash again wouldn't scroll, so do it by hand.
            if (location.hash === `#${id}`) document.getElementById(id)?.scrollIntoView();
            else location.hash = id;
          }}
        >
          <SheetTrigger
            render={
              <Button
                variant="ghost"
                size="sm"
                className="shrink-0"
              />
            }
          >
            <IconListDetails />
            {m.rfd_page_toc_title()}
          </SheetTrigger>
          <SheetContent
            side="left"
            className="gap-0"
          >
            <SheetHeader className="pr-12">
              <SheetTitle>{m.rfd_page_toc_title()}</SheetTitle>
              <SheetDescription className="sr-only">{m.rfd_page_toc_description()}</SheetDescription>
            </SheetHeader>
            <nav
              ref={scroller}
              aria-label={m.rfd_page_toc_title()}
              className="flex-1 overflow-y-auto overscroll-contain px-4 pb-6"
            >
              <TocList
                doc={doc}
                currentId={currentId}
                onSelect={(id, e) => {
                  // Let modified clicks (new tab etc.) through untouched.
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  target.current = id;
                  setOpen(false);
                }}
              />
            </nav>
          </SheetContent>
        </Sheet>

        {currentTitle && (
          <>
            <Separator
              orientation="vertical"
              className="h-5 my-auto"
            />
            <span
              aria-hidden
              className="truncate text-sm text-muted-foreground"
            >
              {currentTitle}
            </span>
          </>
        )}
      </div>
    </div>
  );
};
