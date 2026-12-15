import { createElement, useEffect, useRef, useState, type MouseEvent } from 'react';
import { IconCheck, IconLink } from '@tabler/icons-react';
import { Content, parse, RenderInline, useConverterContext, type SectionBlock } from '@oxide/react-asciidoc';
import { cn } from '#/lib/utils';

export const AdocSection = ({ node }: { node: SectionBlock }) => {
  const { document } = useConverterContext();
  const attrs = document.attributes ?? {};
  const sectNumLevels = attrs.sectnumlevels ? parseInt(`${attrs.sectnumlevels}`) : 3;
  const num =
    node.numbered && node.num && node.num !== '.' && node.level <= sectNumLevels && !node.hasCaption
      ? `${node.num} `
      : '';

  const heading = createElement(
    `h${node.level + 1}`,
    {
      id: node.id || undefined,
      className: cn('group relative', node.level === 0 && cn('sect0', node.role)),
      ...(node.lineNumber ? { 'data-lineno': node.lineNumber } : {}),
    },
    node.id && <SectionLink id={node.id} />,
    node.hasCaption ? (
      parse(node.title)
    ) : (
      <>
        {num}
        <RenderInline nodes={node.titleInlines ?? []} />
      </>
    ),
  );

  if (node.level === 0) {
    return (
      <>
        {heading}
        <Content blocks={node.blocks} />
      </>
    );
  }

  return (
    <div
      className={cn(`sect${node.level}`, node.role)}
      {...(node.lineNumber ? { 'data-lineno': node.lineNumber } : {})}
    >
      {heading}
      {node.level === 1 ? (
        <div className="sectionbody">
          <Content blocks={node.blocks} />
        </div>
      ) : (
        <Content blocks={node.blocks} />
      )}
    </div>
  );
};

const SectionLink = ({ id }: { id: string }) => {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const onClick = async (e: MouseEvent<HTMLAnchorElement>) => {
    // Let modified clicks (new tab, etc.) and clipboard-less contexts fall back to a plain jump.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !navigator.clipboard) return;
    e.preventDefault();

    const url = new URL(window.location.href);
    url.hash = id;
    history.replaceState(history.state, '', url);
    try {
      await navigator.clipboard.writeText(url.href);
    } catch {
      return;
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1500);
  };

  const Icon = copied ? IconCheck : IconLink;
  return (
    <a
      href={`#${id}`}
      onClick={onClick}
      aria-label={copied ? 'Link copied' : 'Copy link to section'}
      title={copied ? 'Copied!' : 'Copy link to section'}
      className={cn(
        // Sits in the gutter, centred on the heading's first line.
        'absolute right-full top-0 mr-2 flex h-[1lh] items-center text-primary no-underline',
        'opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 print:hidden',
        copied && 'opacity-100',
      )}
    >
      <Icon
        aria-hidden
        className="size-[0.75em] min-w-4 min-h-4"
      />
    </a>
  );
};
