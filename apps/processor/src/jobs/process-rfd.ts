import { type JobOf } from '@medea/rfd-jobs';
import { getGithub } from '../github.ts';
import type { RfdAuthor } from '@medea/rfd-types';
import { getAttr, getAuthorLine, getTitle, getTitleLine, parseAuthors, parseLabels } from '@medea/librfd';
import { createDb, upsertRfd } from '@medea/rfd-db';
import { expandIncludes, type ReadFile } from '../includes.ts';

/** The RFD document, inside its `rfd/NNNN` directory. Markdown RFDs aren't supported. */
const RFD_FILE = 'README.adoc';

export async function processRfd(job: JobOf<'process-rfd'>, env: Env) {
  const rfd = await fetchRfd(job, env);
  if (rfd.kind === 'not-found') {
    // TODO(phase 3): on the default branch, this means the RFD was deleted: hard-delete it.
    console.warn(`RFD ${job.rfd} has no ${rfd.path} in ${job.owner}/${job.repository}@${job.sha}; skipping`);
    return;
  }

  const parsed = parseRfd(rfd.content);
  const storedId = await upsertRfd(createDb(env.DB), {
    number: job.rfd,
    authors: parsed.authorList,
    labels: parsed.labels,
    revision: {
      branch: job.branch,
      sha: rfd.blobSha,
      title: parsed.title,
      discussion: parsed.discussion,
      state: parsed.state,
      commitSha: job.sha,
      content: rfd.content,
      committedAt: job.committedAt,
    },
  });

  console.log(`Processed RFD ${job.rfd} in ${job.owner}/${job.repository}@${job.sha}, stored revision id=${storedId}`);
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

type FetchedRfd =
  | { kind: 'found'; path: string; blobSha: string; content: string }
  | { kind: 'not-found'; path: string };

const fetchRfd = async (job: JobOf<'process-rfd'>, env: Env): Promise<FetchedRfd> => {
  const { owner, repository, sha } = job;

  const installationId = await getInstallationId(repository, owner, env);
  if (!installationId) {
    throw new Error(`No installation found for ${owner}/${repository}`);
  }

  const octokit = await getGithub(env).getInstallationOctokit(installationId);

  /** A repo path at the job's commit. Only a 404 is `not-found`: anything else throws, so the job retries. */
  const read: ReadFile = async path => {
    try {
      const { data } = await octokit.rest.repos.getContent({ owner, repo: repository, path, ref: sha });
      if (Array.isArray(data) || data.type !== 'file') return { kind: 'not-a-file' };
      // GitHub leaves `content` empty for files over 1 MB: those are only ever too large to include.
      return { kind: 'file', content: data.encoding === 'base64' ? decodeBase64(data.content) : '', size: data.size };
    } catch (err) {
      if (isNotFound(err)) return { kind: 'not-found' };
      throw err;
    }
  };

  const dir = rfdDir(job.rfd);
  const path = `${dir}/${RFD_FILE}`;
  const doc = await read(path);
  if (doc.kind !== 'file') return { kind: 'not-found', path };
  if (doc.content === '' && doc.size > 0) {
    throw new Error(`${path} is ${doc.size} bytes, more than GitHub's contents API returns`);
  }

  // A missing or rejected include becomes a warning in the document: it never drops the RFD.
  const content = await expandIncludes(doc.content, dir, read);

  return {
    kind: 'found',
    path,
    // The revision is deduped on this sha, so it's taken over the expanded text: it changes when
    // an include does. With nothing included it's the same value as GitHub's blob sha.
    blobSha: await gitBlobSha(content),
    content,
  };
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
