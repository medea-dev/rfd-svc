import { Button } from '#/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '#/components/ui/sheet';
import { useTheme } from '#/components/theme-provider';
import { m } from '#/paraglide/messages';
import { IconDeviceDesktop, IconFileText, IconMenu2, IconMoon, IconSun } from '@tabler/icons-react';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { useEffect, useRef, useState } from 'react';
import { RfdSearch } from './rfd-search';

/** Below this the header collapses into the menu. Keep in step with the `md:` classes in Header. */
const COLLAPSED = '(width < 48rem)';

const THEMES = [
  { value: 'light', label: m.shell_menu_theme_light, Icon: IconSun },
  { value: 'dark', label: m.shell_menu_theme_dark, Icon: IconMoon },
  { value: 'system', label: m.shell_menu_theme_system, Icon: IconDeviceDesktop },
] as const;

/**
 * The header's search and theme switcher, folded into a drop-down sheet for
 * narrow screens, where the three-column header has no room for them.
 */
export const MobileMenu = () => {
  const [open, setOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const popup = useRef<HTMLDivElement>(null);
  // Opened with ⌘K: focus the search. Opened by tapping: don't, or the
  // on-screen keyboard covers the rest of the menu.
  const forSearch = useRef(false);

  // The header's own search is hidden down here, so ⌘K opens the menu instead.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey) && matchMedia(COLLAPSED).matches) {
        e.preventDefault();
        forSearch.current = true;
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Widening the window past the breakpoint hides the trigger; don't leave the sheet behind.
  useEffect(() => {
    if (!open) return;
    const query = matchMedia(COLLAPSED);
    const onChange = () => {
      if (!query.matches) setOpen(false);
    };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, [open]);

  const close = () => setOpen(false);

  return (
    <Sheet
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={isOpen => {
        if (!isOpen) forSearch.current = false;
      }}
    >
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
          />
        }
      >
        <IconMenu2 />
        <span className="sr-only">{m.shell_menu_open()}</span>
      </SheetTrigger>
      <SheetContent
        ref={popup}
        side="top"
        className="gap-0 pb-4"
        initialFocus={() => (forSearch.current ? popup.current?.querySelector<HTMLElement>('input') : popup.current)}
      >
        <SheetHeader className="pr-12">
          <SheetTitle>{m.shell_menu_title()}</SheetTitle>
          <SheetDescription className="sr-only">{m.shell_menu_description()}</SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-4 px-4">
          <RfdSearch
            shortcut={false}
            onNavigate={close}
          />

          <nav className="flex flex-col">
            <Button
              variant="ghost"
              size="lg"
              className="justify-start"
              render={<Link to="/" />}
              nativeButton={false}
              onClick={close}
            >
              <IconFileText />
              {m.shell_menu_all_rfds()}
            </Button>
          </nav>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 px-2.5 font-mono text-xs text-muted-foreground">{m.shell_menu_theme()}</legend>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
              {THEMES.map(({ value, label, Icon }) => (
                <Button
                  key={value}
                  aria-pressed={theme === value}
                  variant="ghost"
                  className={cn(
                    'hover:bg-background/60 dark:hover:bg-background/60',
                    theme === value && 'bg-background shadow-sm hover:bg-background dark:hover:bg-background',
                  )}
                  onClick={() => setTheme(value)}
                >
                  <Icon />
                  {label()}
                </Button>
              ))}
            </div>
          </fieldset>
        </div>
      </SheetContent>
    </Sheet>
  );
};
