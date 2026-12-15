import { type JobOf } from '@medea/rfd-jobs';
import { getGithub } from '../github.ts';
import type { RfdAuthor } from '@medea/rfd-types';

const RFD_FILES = ['README.adoc', 'README.md'];

export async function processRfd(job: JobOf<'process-rfd'>, env: Env) {
  const rfd = await fetchRfd(job, env);
  console.log('processRfd', { rfd, job });
}

export const rfdDir = (rfd: number) => `rfd/${String(rfd).padStart(4, '0')}`;

/** Decodes the base64 GitHub returns (wrapped at 60 chars) as UTF-8. */
const decodeBase64 = (b64: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), c => c.charCodeAt(0)));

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
      return {
        kind: 'found',
        path,
        blobSha: data.sha,
        content: decodeBase64(data.content),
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
