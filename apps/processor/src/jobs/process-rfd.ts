import { PREVIEW_LABEL, type JobOf } from '@medea/rfd-jobs';
import type { Octokit } from 'octokit';
import { getGithub } from '../github.ts';
import { PUBLISHED_REF, type RfdAuthor } from '@medea/rfd-types';
import { getAttr, getAuthorLine, getTitle, getTitleLine, parseAuthors, parseLabels } from '@medea/librfd';
import { createDb, deletePreviews, deleteRfd, upsertRfd } from '@medea/rfd-db';
import { mirrorAssets, revisionSha } from '../assets.ts';
import { expandIncludes, type ReadFile } from '../includes.ts';

/** The RFD document, inside its `rfd/NNNN` directory. Markdown RFDs aren't supported. */
const RFD_FILE = 'README.adoc';

/** `pr/<number>` → the number. */
const PREVIEW_REF = /^pr\/(\d+)$/;

export async function processRfd(job: JobOf<'process-rfd'>, env: Env) {
  const { ref } = job;
  const at = `${job.owner}/${job.repository}@${job.sha}`;
  const pr = ref?.match(PREVIEW_REF);
  if (!ref || (ref !== PUBLISHED_REF && !pr)) {
    // enqueued before `ref` existed (by branch), or malformed: storing it would mint a
    // revision under a ref nothing reads or cleans up.
    console.warn(`Dropping process-rfd for RFD ${job.rfd} at ${at}: unsupported ref ${JSON.stringify(ref)}`, { job });
    return;
  }

  const db = createDb(env.DB);
  const octokit = await getRepoOctokit(job, env);
  if (pr && !(await wantsPreview(octokit, job, Number(pr[1])))) {
    // the PR closed or lost its label after this was queued: its delete-preview job may
    // already have run, so storing this would leave a preview nothing cleans up.
    console.log(`Skipping RFD ${job.rfd} at ${at}: ${ref} is closed or no longer labelled ${PREVIEW_LABEL}`);
    return;
  }

  const rfd = await fetchRfd(job, octokit);
  if (rfd.kind === 'not-found') {
    if (ref === PUBLISHED_REF) {
      // the document is gone from the default branch: the RFD was deleted.
      const deleted = await deleteRfd(db, job.rfd);
      console.log(`RFD ${job.rfd} has no ${rfd.path} at ${at}: ${deleted ? 'deleted it' : 'it was not stored'}`);
    } else {
      // the PR deletes the RFD: its preview of it is stale.
      const deleted = await deletePreviews(db, Number(pr![1]), { only: job.rfd });
      console.log(`RFD ${job.rfd} has no ${rfd.path} at ${at}: deleted its ${ref} previews`, deleted);
    }
    return;
  }

  // mirrored before the revision is stored, so a stored revision never names a missing file.
  const assets = await mirrorAssets(octokit, env.ASSETS, {
    owner: job.owner,
    repo: job.repository,
    ref: job.sha,
    dir: rfdDir(job.rfd),
  });

  const parsed = parseRfd(rfd.content);
  const storedId = await upsertRfd(db, {
    number: job.rfd,
    authors: parsed.authorList,
    labels: parsed.labels,
    revision: {
      ref,
      sha: await revisionSha(rfd.blobSha, assets),
      assets: Object.keys(assets).length > 0 ? assets : null,
      title: parsed.title,
      discussion: parsed.discussion,
      state: parsed.state,
      commitSha: job.sha,
      content: rfd.content,
      // git dates carry the committer's offset: normalised so they compare as text.
      committedAt: new Date(job.committedAt).toISOString(),
    },
  });

  console.log(
    `Processed RFD ${job.rfd} at ${at} as ${ref}: ${storedId ? `stored revision id=${storedId}` : 'already stored'}`,
  );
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

const getRepoOctokit = async ({ owner, repository }: JobOf<'process-rfd'>, env: Env): Promise<Octokit> => {
  const installationId = await getInstallationId(repository, owner, env);
  if (!installationId) {
    throw new Error(`No installation found for ${owner}/${repository}`);
  }
  return getGithub(env).getInstallationOctokit(installationId);
};

/** Whether a PR should have previews right now: open, and labelled. */
const wantsPreview = async (octokit: Octokit, { owner, repository }: JobOf<'process-rfd'>, pr: number) => {
  const { data } = await octokit.rest.pulls.get({ owner, repo: repository, pull_number: pr });
  return data.state === 'open' && data.labels.some(l => l.name === PREVIEW_LABEL);
};

const fetchRfd = async (job: JobOf<'process-rfd'>, octokit: Octokit): Promise<FetchedRfd> => {
  const { owner, repository, sha } = job;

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
