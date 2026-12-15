import type { EmitterWebhookEvent } from '@octokit/webhooks';
import { env } from 'cloudflare:workers';
import { App, type Octokit } from 'octokit';

export const github = new App({
  appId: env.GITHUB_APP_ID,
  privateKey: env.GITHUB_APP_PRIVATE_KEY,
  webhooks: {
    secret: env.GITHUB_WEBHOOK_SECRET,
  },
});

type PushPayload = EmitterWebhookEvent<'push'>['payload'];

const NULL_SHA = /^0+$/;

/**
 * An octokit for the App's installation on a repo. Webhooks aren't delivered through the
 * App, so payloads don't carry the installation: it's looked up.
 */
export const getRepoOctokit = async (owner: string, repo: string): Promise<Octokit> => {
  const { data } = await github.octokit.rest.apps.getRepoInstallation({ owner, repo });
  return github.getInstallationOctokit(data.id);
};

export const isDefaultBranch = (payload: PushPayload) => {
  return payload.ref === `refs/heads/${payload.repository.default_branch}`;
};

/** Every path a push's commits added, modified or removed, from the payload alone. */
const payloadFiles = (payload: PushPayload) =>
  payload.commits.flatMap(commit => [...(commit.added ?? []), ...(commit.modified ?? []), ...(commit.removed ?? [])]);

/**
 * Every path a push changed. The payload lists at most 20 commits, so the files come from
 * comparing `before...after`, which also gets force-pushes right. If there's nothing to
 * compare against (a new branch) or the comparison fails, it falls back to the payload.
 */
export const changedFilesForPush = async (octokit: Octokit, payload: PushPayload) => {
  const fallback = payloadFiles(payload);
  if (NULL_SHA.test(payload.before)) return fallback;

  try {
    const { data } = await octokit.rest.repos.compareCommitsWithBasehead({
      owner: payload.repository.owner!.login,
      repo: payload.repository.name,
      basehead: `${payload.before}...${payload.after}`,
    });
    const files = (data.files ?? []).flatMap(f =>
      f.previous_filename ? [f.filename, f.previous_filename] : [f.filename],
    );
    // a comparison lists at most 300 files: past that, add the payload's to what it has.
    return files.length >= 300 ? [...files, ...fallback] : files;
  } catch (error) {
    console.warn(`Comparing ${payload.before}...${payload.after} failed; using the push payload's files`, error);
    return fallback;
  }
};

/** Every path a pull request changes, renames' old paths included. Up to 3000 files. */
export const changedFilesForPr = async (octokit: Octokit, owner: string, repo: string, pr: number) => {
  const files = await octokit.paginate(octokit.rest.pulls.listFiles, { owner, repo, pull_number: pr, per_page: 100 });
  return files.flatMap(f => (f.previous_filename ? [f.filename, f.previous_filename] : [f.filename]));
};

/** A commit's committer date. Fork PRs' commits are readable through the base repo. */
export const committedAt = async (octokit: Octokit, owner: string, repo: string, sha: string) => {
  const { data } = await octokit.rest.repos.getCommit({ owner, repo, ref: sha });
  const date = data.commit.committer?.date ?? data.commit.author?.date;
  if (!date) throw new Error(`Commit ${owner}/${repo}@${sha} has no date`);
  return date;
};

const RFD_PATH = /^rfd\/(\d{4})\//;

/** The RFD numbers that `files` touch, each once, in ascending order. */
export const affectedRfds = (files: string[]) =>
  [
    ...new Set(
      files.flatMap(file => {
        const match = RFD_PATH.exec(file);
        return match ? [parseInt(match[1], 10)] : [];
      }),
    ),
  ].sort((a, b) => a - b);
