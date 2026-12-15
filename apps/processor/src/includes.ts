/**
 * `include::path[]` on its own line. `\include::` (escaped) doesn't match. The bracketed
 * attributes (`leveloffset`, `tag`, `lines`…) aren't supported, and are dropped.
 */
const INCLUDE_REGEX = /^include::(.+?)\[[^\]]*\]\s*$/gm;

/** At most this many includes are resolved per RFD; the rest become warnings. */
export const MAX_INCLUDES = 20;
/** At most this many bytes of included text per RFD, all includes together. */
export const MAX_INCLUDE_BYTES = 1024 * 1024;

/** An included file, or why it couldn't be read. */
export type IncludeFile =
  | { kind: 'file'; content: string; size: number }
  | { kind: 'not-found' }
  | { kind: 'not-a-file' };

/**
 * Reads a repo path at the RFD's commit. Missing paths resolve to `not-found`; any
 * other failure (rate limits, 5xx) should throw, so the job retries rather than storing
 * a document with a warning in it.
 */
export type ReadFile = (path: string) => Promise<IncludeFile>;

/**
 * `target` as a repo path inside `dir`, or null if it isn't one: no absolute paths, no
 * URLs, no `..` that climbs out of `dir`, and none of `%`, `\` or control characters,
 * which legitimate includes don't need and which could be decoded differently downstream.
 */
export const resolveIncludePath = (dir: string, target: string): string | null => {
  if (!target || target.startsWith('/') || /^[a-z][a-z0-9+.-]*:/i.test(target)) return null;
  // eslint-disable-next-line no-control-regex
  if (/[%\\\u0000-\u001f\u007f]/.test(target)) return null;

  const segments: string[] = [];
  for (const segment of target.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') {
      if (segments.length === 0) return null;
      segments.pop();
    } else {
      segments.push(segment);
    }
  }
  return segments.length === 0 ? null : `${dir}/${segments.join('/')}`;
};

/**
 * A warning admonition in place of an include that wasn't loaded, so the RFD is still
 * stored and the problem is visible on the page. The target is reduced to plain path
 * characters, so it can't smuggle AsciiDoc markup into the document.
 */
const includeWarning = (target: string, reason: string) =>
  // blank lines around it, as a paragraph only ends at one: otherwise the next line joins the warning.
  `\nWARNING: Include \`${target.replace(/[^\w./-]/g, '?').slice(0, 200)}\` was not loaded: ${reason}.\n`;

/**
 * `content` with its include directives replaced by the files they name, read from
 * within `dir`. Not recursive: directives inside included files stay as they are.
 *
 */
export const expandIncludes = async (content: string, dir: string, read: ReadFile): Promise<string> => {
  const directives = [...content.matchAll(INCLUDE_REGEX)].map(([, target]) => target.trim());
  if (directives.length === 0) return content;

  const encoder = new TextEncoder();
  let bytes = 0;
  const replacements: string[] = [];
  for (const [i, target] of directives.entries()) {
    if (i >= MAX_INCLUDES) {
      replacements.push(includeWarning(target, `an RFD can include at most ${MAX_INCLUDES} files`));
      continue;
    }

    const path = resolveIncludePath(dir, target);
    if (!path) {
      replacements.push(includeWarning(target, "only paths inside the RFD's own directory can be included"));
      continue;
    }

    const file = await read(path);
    if (file.kind === 'not-found') {
      replacements.push(includeWarning(target, 'the file does not exist'));
    } else if (file.kind === 'not-a-file') {
      replacements.push(includeWarning(target, 'it is not a file'));
    } else {
      // `size` is what GitHub reports, so oversized files are rejected before decoding.
      const size = Math.max(file.size, encoder.encode(file.content).byteLength);
      if (bytes + size > MAX_INCLUDE_BYTES) {
        replacements.push(includeWarning(target, `an RFD can include at most ${MAX_INCLUDE_BYTES / 1024 / 1024} MiB`));
      } else {
        bytes += size;
        replacements.push(file.content);
      }
    }
  }

  // one pass over the original text, so included content is never searched for directives.
  let index = 0;
  return content.replace(INCLUDE_REGEX, () => replacements[index++]);
};
