import { type JobOf } from '@medea/rfd-jobs';
import { getGithub } from '../github.ts';
import type { RfdAuthor } from '@medea/rfd-types';
import { getAttr, getAuthorLine, getTitle, getTitleLine, parseAuthors, parseLabels } from '@medea/librfd';
import { createDb, upsertRfd } from '@medea/rfd-db';

const RFD_FILES = ['README.adoc', 'README.md'];
/** `include::path[]` on its own line. `matchAll` copies the regex, so the shared `lastIndex` is never an issue. */
const INCLUDE_REGEX = /^include::(.+?)\[[^\]]*\]\s*$/gm;

export async function processRfd(job: JobOf<'process-rfd'>, env: Env) {
  const db = createDb(env.DB);

  const rfd = await fetchRfd(job, env);
  if (!rfd) throw new Error(`RFD ${job.rfd} not found in ${job.owner}/${job.repository}@${job.sha}`);

  switch (rfd.kind) {
    case 'found':
      const parsed = parseRfd(rfd.content!);
      const storedId = await upsertRfd(db, {
        number: job.rfd,
        authors: parsed.authorList,
        labels: parsed.labels,
        revision: {
          branch: job.branch,
          sha: rfd.blobSha ?? '',
          title: parsed.title,
          discussion: parsed.discussion,
          state: parsed.state,
          commitSha: job.sha,
          content: rfd.content ?? '',
          committedAt: job.committedAt,
        },
      });

      console.log(
        `Processed RFD ${job.rfd} in ${job.owner}/${job.repository}@${job.sha}, stored revision id=${storedId}`,
      );
  }
}

export const rfdDir = (rfd: number) => `rfd/${String(rfd).padStart(4, '0')}`;

/** Decodes the base64 GitHub returns (wrapped at 60 chars) as UTF-8. */
const decodeBase64 = (b64: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));

const gitBlobSha = async (content: string) => {
  const body = new TextEncoder().encode(content);
  const header = new TextEncoder().encode(`blob ${body.byteLength}\0`);
  const blob = new Uint8Array(header.byteLength + body.byteLength);

  blob.set(header);
  blob.set(body, header.byteLength);

  const digest = new Uint8Array(await crypto.subtle.digest('SHA-1', blob));

  return Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
};

const isNotFound = (err: unknown) => typeof err === 'object' && err !== null && 'status' in err && err.status === 404;

const fetchRfd = async (job: JobOf<'process-rfd'>, env: Env) => {
  const { owner, repository, sha } = job;

  const installationId = await getInstallationId(repository, owner, env);
  if (!installationId) {
    throw new Error(`No installation found for ${owner}/${repository}`);
  }

  const octokit = await getGithub(env).getInstallationOctokit(installationId);

  for (const file of RFD_FILES) {
    const path = `${rfdDir(job.rfd)}/${file}`;
    try {
      const { data } = await octokit.rest.repos.getContent({
        owner,
        repo: repository,
        path,
        ref: sha,
      });
      if (Array.isArray(data) || data.type !== 'file') {
        continue;
      }

      let content = decodeBase64(data.content);
      let included = false;
      // Iterates the original text: reassigning `content` below doesn't affect it.
      for (const [directive, target] of content.matchAll(INCLUDE_REGEX)) {
        console.log(`Processing include: ${target}`);

        const { data: include } = await octokit.rest.repos.getContent({
          owner,
          repo: repository,
          path: `${rfdDir(job.rfd)}/${target}`,
          ref: sha,
        });

        if (Array.isArray(include) || include.type !== 'file') {
          console.warn(`Include ${target} was not a file.`);
          continue;
        }

        // A function, so `$&`/`$1` in the included text aren't treated as replacement patterns.
        content = content.replace(directive, () => decodeBase64(include.content));
        included = true;
      }

      return {
        kind: 'found',
        path,
        // The revision is deduped on this sha, so it must change when an include does. With nothing
        // included, keep GitHub's: it's the same value, without the decode/re-encode round trip.
        blobSha: included ? await gitBlobSha(content) : data.sha,
        content: content,
      };
    } catch (err: any) {
      if (!isNotFound(err)) throw err;
      return { kind: 'not-found', path };
    }
  }
};

const getInstallationId = async (repo: string, owner: string, env: Env) => {
  const { data } = await getGithub(env).octokit.rest.apps.getRepoInstallation({ owner, repo });
  return data.id;
};

export type ParsedRfd = {
  title: string | null;
  state: string | null;
  discussion: string | null;
  /** The raw author line, for display. */
  authors: string | null;
  /** `authors` split into people, for filtering and sorting. */
  authorList: RfdAuthor[];
  labels: string[];
};

export const parseRfd = (content: string): ParsedRfd => {
  // getAuthorLine assumes a title line exists, so guard it.
  const authors = getAttr(content, 'authors') || (getTitleLine(content) ? getAuthorLine(content) || null : null);
  return {
    title: getTitle(content),
    state: getAttr(content, 'state') || null,
    discussion: getAttr(content, 'discussion') || null,
    authors,
    authorList: authors ? parseAuthors(authors) : [],
    labels: parseLabels(getAttr(content, 'labels') ?? ''),
  };
};
