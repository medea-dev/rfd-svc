import { Context } from 'hono';
import {
  affectedRfds,
  changedFilesForPr,
  changedFilesForPush,
  committedAt,
  getRepoOctokit,
  github,
  isDefaultBranch,
} from '../github';
import type { EmitterWebhookEvent } from '@octokit/webhooks';
import { env } from 'cloudflare:workers';
import { PREVIEW_LABEL, type Job } from '@medea/rfd-jobs';

/** Queues `jobs`, in batches of 100: the most one `sendBatch` takes. */
const enqueue = async (jobs: Job[]) => {
  for (let i = 0; i < jobs.length; i += 100) {
    await env.JOBS.sendBatch(jobs.slice(i, i + 100).map(body => ({ body })));
  }
};

// Publishing: only pushes to the default branch. Merged PRs arrive here too, as the push of
// the merge, so `pull_request` closing never publishes anything itself. Direct pushes (an
// emergency edit on main) publish the same way.
github.webhooks.on('push', async ({ id, payload }) => {
  const { repository, head_commit } = payload;
  if (!isDefaultBranch(payload)) {
    console.log(`Ignoring push to ${payload.ref} for deliveryId=${id}: only the default branch publishes`);
    return;
  }
  if (payload.deleted || head_commit == null || repository.owner == null) {
    console.log(`Ignoring push without a head commit for deliveryId=${id}`);
    return;
  }

  const owner = repository.owner.login;
  const octokit = await getRepoOctokit(owner, repository.name);
  const rfds = affectedRfds(await changedFilesForPush(octokit, payload));
  if (rfds.length === 0) {
    console.log(`No RFDs affected for deliveryId=${id}`);
    return;
  }

  await enqueue(
    rfds.map(rfd => ({
      type: 'process-rfd',
      owner,
      repository: repository.name,
      ref: 'main',
      sha: head_commit.id,
      rfd,
      webhookDeliveryId: id,
      committedAt: head_commit.timestamp,
    })),
  );
  console.log(`Enqueued ${rfds.length} RFDs to publish for deliveryId=${id}`, { rfds });
});

// Previews: pull requests with the preview label, first-party and forks alike. Content is
// always read from the base repo at the PR's head commit, which GitHub mirrors into it.
github.webhooks.on(
  [
    'pull_request.opened',
    'pull_request.reopened',
    'pull_request.synchronize',
    'pull_request.labeled',
    'pull_request.unlabeled',
    'pull_request.closed',
  ],
  async ({ id, payload }) => {
    const { pull_request: pr, repository } = payload;
    const label = 'label' in payload ? payload.label?.name : undefined;
    const deletePreviews = async (reason: string) => {
      await enqueue([{ type: 'delete-preview', pr: pr.number, webhookDeliveryId: id }]);
      console.log(`Enqueued deleting PR #${pr.number}'s previews (${reason}) for deliveryId=${id}`);
    };

    // closing (merged or not) or removing the label deletes the previews outright. a merged
    // preview survives: the push of the merge publishes it, which moves it off the PR's ref.
    if (payload.action === 'closed') return deletePreviews('closed');
    if (payload.action === 'unlabeled') return label === PREVIEW_LABEL ? deletePreviews('unlabelled') : undefined;
    if (payload.action === 'labeled' && label !== PREVIEW_LABEL) return;
    if (!pr.labels.some(l => l.name === PREVIEW_LABEL)) {
      console.log(`Ignoring PR #${pr.number} ${payload.action} for deliveryId=${id}: no ${PREVIEW_LABEL} label`);
      return;
    }

    const owner = repository.owner.login;
    const repo = repository.name;
    const octokit = await getRepoOctokit(owner, repo);
    const rfds = affectedRfds(await changedFilesForPr(octokit, owner, repo, pr.number));
    const date = await committedAt(octokit, owner, repo, pr.head.sha);

    await enqueue([
      ...rfds.map(
        rfd =>
          ({
            type: 'process-rfd',
            owner,
            repository: repo,
            ref: `pr/${pr.number}`,
            sha: pr.head.sha,
            rfd,
            webhookDeliveryId: id,
            committedAt: date,
          }) satisfies Job,
      ),
      // previews of RFDs the PR no longer touches (e.g. a change that was reverted) are stale.
      { type: 'delete-preview', pr: pr.number, except: rfds, webhookDeliveryId: id },
    ]);
    console.log(`Enqueued ${rfds.length} RFD previews for PR #${pr.number} for deliveryId=${id}`, { rfds });
  },
);

export const handleGithubWebhook = async (c: Context<{ Bindings: Env }>) => {
  const deliveryId = c.req.header('x-github-delivery');
  if (!deliveryId) {
    return c.json({ error: 'Missing x-github-delivery header' }, { status: 400 });
  }
  const eventName = c.req.header('x-github-event') as EmitterWebhookEvent['name'] | null;
  if (!eventName) {
    return c.json({ error: 'Missing x-github-event header' }, { status: 400 });
  }

  const signature = c.req.header('x-hub-signature-256');
  if (!signature) {
    return c.json({ error: 'Missing x-hub-signature-256 header' }, { status: 400 });
  }

  const payload = await c.req.text();
  try {
    if (!(await github.webhooks.verify(payload, signature))) {
      console.error('Webhook signature invalid');
      return c.json({ error: 'Webhook signature invalid' }, { status: 401 });
    }
  } catch (error) {
    console.error('Webhook verification failed:', error);
    return c.json({ error: 'Webhook verification failed' }, { status: 401 });
  }

  // workers cancel anything still pending once the response is sent, so the handlers
  // (and their queue sends) must be kept alive with waitUntil.
  c.executionCtx.waitUntil(
    github.webhooks
      .receive({
        id: deliveryId,
        name: eventName,
        payload: JSON.parse(payload),
      } as EmitterWebhookEvent)
      .catch(error => console.error(`Webhook handling failed for deliveryId=${deliveryId}:`, error)),
  );

  return c.json({ ok: true }, { status: 202 });
};
