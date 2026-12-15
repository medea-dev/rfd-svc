import { Button } from '#/components/ui/button';
import { Separator } from '#/components/ui/separator';
import { m } from '#/paraglide/messages';
import { Link } from '@tanstack/react-router';

export const Footer = () => {
  return (
    <div className="flex flex-col items-center justify-center gap-6 px-4 py-12">
      <div className="flex flex-col items-center gap-2">
        <Button
          variant="ghost"
          size="lg"
          className="h-8"
          render={<Link to="/" />}
          nativeButton={false}
        >
          <img
            src="/logotype-mixed-dark-text-32h.png"
            width={93}
            height={32}
            alt={m.shell_header_logo_alt()}
            className="dark:hidden inline-flex h-6 w-auto"
          />
          <img
            src="/logotype-mixed-light-text-32h.png"
            width={93}
            height={32}
            alt={m.shell_header_logo_alt()}
            className="dark:inline-flex hidden h-6 w-auto"
          />
          <Separator
            orientation="vertical"
            className="h-6 my-auto"
          />
          <span className="text-display">{m.shell_header_logo_title()}</span>
        </Button>
      </div>

      <div className="text-xs text-muted-foreground text-center">
        <p>{m.shell_footer_copyright_medea()}</p>
        <p>{m.shell_footer_copyright_talos()}</p>
      </div>
    </div>
  );
};
