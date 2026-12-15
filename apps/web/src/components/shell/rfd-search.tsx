import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  useComboboxAnchor,
} from '#/components/ui/combobox';
import { InputGroupAddon } from '#/components/ui/input-group';
import { listRfdsOptions } from '#/lib/queries/rfds';
import type { RfdWithoutContent } from '@medea/rfd-types';
import { IconSearch } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';

const pad = (number: number) => String(number).padStart(4, '0');

const label = (rfd: RfdWithoutContent) => `RFD ${pad(rfd.rfdNumber)} ${rfd.title ?? 'Untitled'}`;

/** "rfd 3", "3", "0003" and title words all find RFD 3. */
const matches = (rfd: RfdWithoutContent, query: string) => {
  const q = query
    .trim()
    .toLowerCase()
    .replace(/^rfd\s*/, '');
  return !q || pad(rfd.rfdNumber).includes(q) || (rfd.title ?? '').toLowerCase().includes(q);
};

export type RfdSearchProps = {
  /** Called after picking an RFD, e.g. to close the menu the search lives in. */
  onNavigate?: () => void;
  /** Whether ⌘K focuses this search. Only one mounted instance should claim it. */
  shortcut?: boolean;
};

export const RfdSearch = ({ onNavigate, shortcut = true }: RfdSearchProps) => {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  // The popup sizes itself to its anchor. By default that's the bare <input>, which leaves
  // out the icon and ⌘K addons, so anchor to the whole group.
  const anchor = useComboboxAnchor();

  // The list loads on first open (or focus, so ⌘K gets a head start), not with the page:
  // most visits never search. It shares the index page's unfiltered query, so it's usually
  // already cached there. A failed load retries on the next open.
  const [wanted, setWanted] = useState(false);
  const { data: rfds = [], status, refetch } = useQuery({ ...listRfdsOptions(), enabled: wanted });
  const load = () => {
    if (!wanted) setWanted(true);
    else if (status === 'error') void refetch();
  };

  // ⌘K / Ctrl+K focuses the search from anywhere.
  useEffect(() => {
    if (!shortcut) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shortcut]);

  return (
    <Combobox<RfdWithoutContent>
      items={rfds}
      // Uncontrolled selection would leave a check mark on whatever was last picked; this is
      // a jump-to, not a form field.
      value={null}
      onValueChange={rfd => {
        if (!rfd) return;
        void navigate({ to: '/rfd/$num', params: { num: String(rfd.rfdNumber) } });
        inputRef.current?.blur();
        onNavigate?.();
      }}
      itemToStringLabel={label}
      isItemEqualToValue={(a, b) => a.rfdNumber === b.rfdNumber}
      filter={matches}
      onOpenChange={open => {
        if (open) load();
      }}
    >
      <div
        ref={anchor}
        className="w-full max-w-md"
      >
        <ComboboxInput
          ref={inputRef}
          placeholder="Jump to an RFD…"
          aria-label="Search RFDs"
          showTrigger={false}
          onFocus={load}
          className="w-full"
        >
          <InputGroupAddon>
            <IconSearch />
          </InputGroupAddon>
          <InputGroupAddon
            align="inline-end"
            className="hidden sm:flex"
          >
            <kbd className="pointer-events-none rounded border border-border px-1.5 font-mono text-[10px] text-muted-foreground">
              ⌘K
            </kbd>
          </InputGroupAddon>
        </ComboboxInput>
      </div>
      <ComboboxContent anchor={anchor}>
        <ComboboxEmpty>
          {status === 'error'
            ? "Couldn't load RFDs. Reopen to retry."
            : status === 'success'
              ? 'No RFDs found.'
              : 'Loading…'}
        </ComboboxEmpty>
        <ComboboxList>
          {(rfd: RfdWithoutContent) => (
            <ComboboxItem
              key={rfd.rfdNumber}
              value={rfd}
            >
              <span className="font-mono text-xs text-muted-foreground">{pad(rfd.rfdNumber)}</span>
              <span className="truncate">{rfd.title ?? 'Untitled'}</span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
};
