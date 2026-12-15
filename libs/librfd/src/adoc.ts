import type { RfdAuthor } from '@medea/rfd-types';

const TITLE_PATTERN = RegExp(/^[=#][ ]+(?:RFD ?)?(?:\d+:? )(.*)\n/mu);

const getAttrPattern = (attr: string) => {
  switch (attr) {
    case 'state':
      return RegExp(/^:state:(.*)$\n/gmu);
    case 'discussion':
      return RegExp(/^:discussion:(.*)$\n/gmu);
    case 'authors':
      return RegExp(/^:authors:(.*)$\n/gmu);
    case 'labels':
      return RegExp(/^:labels:(.*)$\n/gmu);
    default:
      return RegExp(`^:${attr}:(.*)$\n`, 'gmu');
  }
};

export const getTitleLine = (content: string) => {
  const title = TITLE_PATTERN.exec(content);
  if (title && title[0]) return title[0];
  return null;
};

/** The bare title, e.g. "Project Identity" from "= RFD 3 Project Identity". */
export const getTitle = (content: string) => TITLE_PATTERN.exec(content)?.[1]?.trim() || null;

export const getHeader = (content: string) => content.split(getTitleLine(content) ?? '', 1)[0];

export const getBody = (content: string) => content.split(getTitleLine(content) ?? '', 2)[1];
export const getAuthorLine = (content: string) => getBody(content).split('\n', 1)[0];
export const getAttr = (content: string, attr: string) =>
  (getAttrPattern(attr).exec(content) ?? []).map(v => v.replace(RegExp(`^:${attr}:`, 'gmu'), '').trim())[0];

export type Author = { name: string; email: string | null };

const AUTHOR_PATTERN = /^(.*?)\s*<([^<>]*)>\s*$/u;

/**
 * Splits an AsciiDoc author line or `:authors:` value into authors:
 * "Jane Doe <jane@example.com>; John Smith" → two authors, the second
 * without an email. Asciidoctor separates authors with `;`. Emails are
 * lowercased: they identify authors, and filtering matches them exactly.
 */
export const parseAuthors = (line: string): RfdAuthor[] =>
  line
    .split(';')
    .map(entry => entry.trim())
    .filter(Boolean)
    .map(entry => {
      const match = AUTHOR_PATTERN.exec(entry);
      return match
        ? { name: match[1].trim(), email: match[2].trim().toLowerCase() || undefined }
        : { name: entry, email: undefined };
    })
    .filter(author => author.name);

/** Splits a `:labels:` value on commas: trimmed, lowercased, deduped, in order. */
export const parseLabels = (value: string): string[] => [
  ...new Set(
    value
      .split(',')
      .map(label => label.trim().toLowerCase())
      .filter(Boolean),
  ),
];
