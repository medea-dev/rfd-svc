import { inlineHtml } from '@oxide/react-asciidoc';
import sanitizeHtml from 'sanitize-html';

// RFDs are untrusted input (previews render whatever a labelled PR contains), and
// @oxide/react-asciidoc renders a lot of the prepared document with
// dangerouslySetInnerHTML: titles, block content, table cells, and any paragraph
// whose inlines hold raw HTML from a passthrough (`++++`, `pass:[]`, `+++…+++`).
// asciidoctor's safe modes don't strip passthroughs, so everything is sanitised here,
// on the server, before the document is hydrated.

/** What asciidoctor's html5 output and react-asciidoc's inline serialiser produce. */
const STRICT: sanitizeHtml.IOptions = {
  allowedTags: [
    'a',
    'abbr',
    'b',
    'blockquote',
    'br',
    'caption',
    'cite',
    'code',
    'col',
    'colgroup',
    'dd',
    'del',
    'details',
    'div',
    'dl',
    'dt',
    'em',
    'figcaption',
    'figure',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'hr',
    'i',
    'img',
    'ins',
    'kbd',
    'li',
    'mark',
    'ol',
    'p',
    'pre',
    'q',
    's',
    'samp',
    'small',
    'span',
    'strong',
    'sub',
    'summary',
    'sup',
    'table',
    'tbody',
    'td',
    'tfoot',
    'th',
    'thead',
    'tr',
    'u',
    'ul',
    'var',
  ],
  allowedAttributes: {
    '*': ['id', 'class', 'title', 'lang', 'dir'],
    a: ['href', 'name', 'rel', { name: 'target', values: ['_blank'] }],
    img: ['src', 'alt', 'width', 'height'],
    ol: ['start', 'type', 'reversed'],
    li: ['value'],
    td: ['colspan', 'rowspan'],
    th: ['colspan', 'rowspan', 'scope'],
    col: ['span'],
    colgroup: ['span'],
    blockquote: ['cite'],
    q: ['cite'],
  },
  // relative URLs and `#fragment`s are always allowed; these are the schemes on top.
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: { img: ['http', 'https'] },
  allowProtocolRelative: false,
};

/** Normalises the same way as `STRICT` but removes nothing, to tell whether `STRICT` did. */
const PERMISSIVE: sanitizeHtml.IOptions = {
  allowedTags: false,
  allowedAttributes: false,
  allowVulnerableTags: true,
  allowedSchemesAppliedToAttributes: [],
  nonTextTags: [],
};

export const sanitise = (html: string) => sanitizeHtml(html, STRICT);

/** Keys holding raw source code: rendered as text (or not at all), never as HTML. */
const SOURCE_KEYS = new Set(['source', 'subbedSource']);

const INLINE_TYPES = new Set([
  'text',
  'quoted',
  'anchor',
  'image',
  'footnote',
  'indexterm',
  'callout',
  'break',
  'button',
  'kbd',
  'menu',
]);

type InlineNode = { type: string; raw?: boolean; text?: unknown };

const isInlineArray = (value: unknown[]): value is InlineNode[] =>
  value.length > 0 &&
  value.every(
    n =>
      typeof n === 'object' && n !== null && 'type' in n && INLINE_TYPES.has((n as { type: unknown }).type as string),
  );

const hasRawText = (nodes: InlineNode[]): boolean =>
  nodes.some(
    n => (n.type === 'text' && n.raw) || (Array.isArray(n.text) && isInlineArray(n.text) && hasRawText(n.text)),
  );

/**
 * Inline nodes stay structured when they're harmless, so the page's own components
 * (anchors, footnotes) still render them. If they carry raw HTML, or sanitising their
 * serialised HTML removes anything (e.g. a `javascript:` link), they're swapped for one
 * raw text node of the sanitised HTML, which react-asciidoc renders as-is.
 */
const sanitiseInlines = (nodes: InlineNode[]): InlineNode[] => {
  const html = inlineHtml(nodes as never).__html;
  const clean = sanitizeHtml(html, STRICT);
  if (!hasRawText(nodes) && clean === sanitizeHtml(html, PERMISSIVE)) return nodes;
  return [{ type: 'text', raw: true, text: clean }];
};

const walk = (value: unknown, key?: string): unknown => {
  if (typeof value === 'string') {
    // without a `<` a string can't create elements, even through innerHTML.
    return key !== undefined && SOURCE_KEYS.has(key) ? value : value.includes('<') ? sanitise(value) : value;
  }
  if (Array.isArray(value)) {
    if (isInlineArray(value)) return sanitiseInlines(value);
    return value.map(v => walk(v));
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v, k)]));
  }
  return value;
};

/** A copy of a prepared (and de-Opal'd) document that's safe to render. */
export const sanitiseDocument = <T>(doc: T): T => walk(doc) as T;
