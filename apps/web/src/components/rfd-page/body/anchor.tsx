import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { IconArrowUpRight } from '@tabler/icons-react';
import { RenderInline, type Inline } from '@oxide/react-asciidoc';
import { Popover, PopoverContent, PopoverTrigger } from '#/components/ui/popover';

/** `/rfd/12`, `/rfd/0012#some-section`: another RFD on this site. */
const RFD_PATH = /^\/rfd\/(\d+)\/?(?:#(.*))?$/;
const EXTERNAL = /^[a-z][a-z\d+.-]*:/i;

/**
 * `inlineOverrides.anchor`:
 * - links to other RFDs go through the router (client-side, preloaded on hover)
 * - external links get a small ↗ and `rel="noopener noreferrer"`
 * - xrefs to a `[bibliography]` entry show the citation in a popover
 * - everything else (in-page xrefs, ids) renders as stock
 */
export const AdocAnchor = ({ node, children }: { node: Inline.AnchorNode; children: ReactNode }) => {
  switch (node.subtype) {
    case 'link':
      return <AdocLink node={node}>{children}</AdocLink>;
    case 'xref':
      return <AdocXref node={node}>{children}</AdocXref>;
    // `ref` and `bibref` are bare targets for xrefs to land on, not links.
    case 'ref':
      // oxlint-disable-next-line jsx-a11y/anchor-is-valid, jsx-a11y/anchor-has-content
      return <a id={node.id || node.target} />;
    case 'bibref':
      // Matches stock: a bibref outside its own list item is just its target.
      return (
        <>
          {/* oxlint-disable-next-line jsx-a11y/anchor-is-valid, jsx-a11y/anchor-has-content */}
          [<a id={node.id || node.target} />]
        </>
      );
  }
};

const AdocLink = ({ node, children }: { node: Inline.AnchorNode; children: ReactNode }) => {
  const rfd = RFD_PATH.exec(node.target);
  if (rfd) {
    return (
      <Link
        to="/rfd/$num"
        params={{ num: String(Number(rfd[1])) }}
        hash={rfd[2]}
        id={node.id}
        className={node.role}
      >
        {children}
      </Link>
    );
  }

  const external = EXTERNAL.test(node.target) && !node.target.startsWith('mailto:');
  return (
    <a
      href={node.target}
      id={node.id}
      className={node.role}
      target={node.window}
      rel={external || node.window === '_blank' ? 'noopener noreferrer' : undefined}
    >
      {children}
      {external && (
        <IconArrowUpRight
          aria-hidden
          className="inline size-[0.9em] align-[-0.05em] opacity-60"
        />
      )}
    </a>
  );
};

const AdocXref = ({ node, children }: { node: Inline.AnchorNode; children: ReactNode }) => {
  const t = node.target;
  // Same resolution as stock: bare ids are in-page, anything with `#` or `/` is a path.
  const href = t.startsWith('#') || t.includes('#') || t.includes('/') ? t : `#${t}`;

  if (!node.referenceInlines?.length) {
    return (
      <a
        href={href}
        id={node.id}
        className={node.role}
      >
        {children}
      </a>
    );
  }

  // A citation: hover for the reference, click still jumps to the bibliography.
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={150}
        nativeButton={false}
        render={
          // oxlint-disable-next-line jsx-a11y/anchor-has-content, jsx-a11y/control-has-associated-label -- children come from the trigger
          <a
            href={href}
            id={node.id}
            className={node.role}
          />
        }
      >
        {children}
      </PopoverTrigger>
      <PopoverContent
        side="top"
        className="w-96 leading-6"
      >
        <p>
          <RenderInline nodes={node.referenceInlines} />
        </p>
        {node.externalHref && (
          <a
            href={node.externalHref}
            rel="noopener noreferrer"
            className="text-primary underline truncate"
          >
            {node.externalHref}
          </a>
        )}
      </PopoverContent>
    </Popover>
  );
};
