'use client';

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';

/** The current section's id, for things that need it as React state (the mobile contents bar). */
const createStore = () => {
  let value: string | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (next: string | null) => {
      value = next;
      for (const listener of listeners) listener();
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

const ScrollSpyContext = createContext<ReturnType<typeof createStore> | null>(null);

/**
 * The id of the section being read, as `ScrollSpy` marks it. Only components
 * that call this re-render on a section change, not the document.
 */
export const useCurrentSection = () => {
  const store = useContext(ScrollSpyContext);
  return useSyncExternalStore(
    store?.subscribe ?? (() => () => {}),
    () => store?.get() ?? null,
    () => null,
  );
};

/** Section wrappers and their headings in oxide's markup: `.sect1 > h2[id]`, … */
const SECTION = '.sect1, .sect2, .sect3, .sect4, .sect5';
const HEADING = ':is(.sect1, .sect2, .sect3, .sect4, .sect5) > :is(h2, h3, h4, h5, h6)[id]';
const OWN_HEADING = ':scope > :is(h2, h3, h4, h5, h6)[id]';

/** A heading becomes current once its top passes this far down the viewport. */
export const ACTIVE_LINE = 0.25;

/**
 * Marks the table-of-contents entry for the section being read: the last
 * heading above the line at ACTIVE_LINE of the viewport, or the last heading
 * once the page can't scroll further (short final sections never reach the
 * line). TOC entries opt in with `data-toc-id="<heading id>"` and get
 * `aria-current="location"`, which is also what they're styled on.
 *
 * Sections deeper than the TOC goes (e.g. `====` when it lists two levels)
 * mark their nearest enclosing section that has an entry.
 *
 * Plain DOM attributes rather than React state, so scrolling never re-renders
 * the document. `display: contents` keeps the wrapper out of the page grid.
 */
export const ScrollSpy = ({ children }: { children: ReactNode }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [store] = useState(createStore);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    let current: string | null = null;
    let frame = 0;

    /** The heading the reader is in, at any depth. */
    const currentHeading = (): HTMLElement | null => {
      const headings = [...root.querySelectorAll<HTMLElement>(HEADING)];
      if (!headings.length) return null;
      const scrolledToEnd =
        window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      if (scrolledToEnd) return headings[headings.length - 1];

      const line = window.innerHeight * ACTIVE_LINE;
      let current: HTMLElement | null = null;
      // Document order, so tops only increase.
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top > line) break;
        current = heading;
      }
      return current;
    };

    /** That heading, or its nearest enclosing section's, that has a TOC entry. */
    const currentId = (): string | null => {
      const listed = new Set(
        [...root.querySelectorAll('[data-toc-id]')].map(entry => entry.getAttribute('data-toc-id')),
      );
      let section = currentHeading()?.closest(SECTION) ?? null;
      while (section) {
        const id = section.querySelector(OWN_HEADING)?.id;
        if (id && listed.has(id)) return id;
        section = section.parentElement?.closest(SECTION) ?? null;
      }
      return null;
    };

    /**
     * Scrolls the TOC's own scroll container (`data-toc-scroll`) just enough
     * to show the entry. Not `scrollIntoView`, which would scroll the window
     * too and fight the reader.
     */
    const reveal = (entry: HTMLElement) => {
      const box = entry.closest<HTMLElement>('[data-toc-scroll]');
      if (!box || box.scrollHeight <= box.clientHeight) return;
      const margin = 32;
      const { top: boxTop, bottom: boxBottom } = box.getBoundingClientRect();
      const { top, bottom } = entry.getBoundingClientRect();
      let delta = 0;
      if (top - margin < boxTop) delta = top - margin - boxTop;
      else if (bottom + margin > boxBottom) delta = bottom + margin - boxBottom;
      if (delta) box.scrollBy({ top: delta, behavior: 'smooth' });
    };

    const update = () => {
      frame = 0;
      const id = currentId();
      if (id === current) return;
      current = id;
      store.set(id);
      for (const entry of root.querySelectorAll<HTMLElement>('[data-toc-id]')) {
        if (entry.getAttribute('data-toc-id') === id) {
          entry.setAttribute('aria-current', 'location');
          reveal(entry);
        } else entry.removeAttribute('aria-current');
      }
    };
    // At most once a frame, however fast the scroll events come.
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [store]);

  return (
    <ScrollSpyContext value={store}>
      <div
        ref={ref}
        className="contents"
      >
        {children}
      </div>
    </ScrollSpyContext>
  );
};
