import { Button } from '#/components/ui/button';
import { Separator } from '#/components/ui/separator';
import { ModeToggle } from './theme-button';
import { RfdSearch } from './rfd-search';
import { Link } from '@tanstack/react-router';
import { m } from '#/paraglide/messages';

export const Header = () => {
  return (
    <div className="flex h-16 items-center px-4">
      <div className="grid grid-cols-3 justify-center gap-2 items-center justify-between w-full">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="lg"
            className="h-12"
            render={<Link to="/" />}
            nativeButton={false}
          >
            <img
              src="/logotype-mixed-dark-text-32h.png"
              width={93}
              height={32}
              alt={m.shell_header_logo_alt()}
              className="dark:hidden inline-flex"
            />
            <img
              src="/logotype-mixed-light-text-32h.png"
              width={93}
              height={32}
              alt={m.shell_header_logo_alt()}
              className="dark:inline-flex hidden"
            />
            <Separator
              orientation="vertical"
              className="h-6 my-auto"
            />
            <span className="text-display">{m.shell_header_logo_title()}</span>
          </Button>
        </div>

        <div className="flex items-center justify-center gap-2">
          <RfdSearch />
        </div>

        <div className="flex items-center justify-end gap-2">
          <ModeToggle />
        </div>
      </div>
    </div>
  );
};
