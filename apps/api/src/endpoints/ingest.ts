import { Context } from 'hono';
import { getAffectedRfds, getBranchName, github } from '../github';
import type { EmitterWebhookEvent } from '@octokit/webhooks';
import { env } from 'cloudflare:workers';
import type { ProcessRfdJob } from '@medea/rfd-jobs';

github.webhooks.on('push', async ({ id, payload }) => {
  const {
    repository: { owner, name: repository },
    head_commit,
  } = payload;
  if (owner == null || head_commit == null) {
    throw new Error('Push event missing head commit');
  }

  const jobs = getAffectedRfds(payload)
    .map(
      rfd =>
        ({
          type: 'process-rfd',
          owner: owner.login,
          repository,
          branch: getBranchName(payload),
          sha: head_commit.id,
          rfd,
          webhookDeliveryId: id,
          committedAt: head_commit.timestamp,
        }) as ProcessRfdJob,
    )
    .map(
      job =>
        ({
          body: job,
          delaySeconds: 0,
        }) as MessageSendRequest<ProcessRfdJob>,
    );

  if (jobs.length === 0) {
    console.log(`No RFDs affected for deliveryId=${id}`);
    return;
  }

  await env.JOBS.sendBatch(jobs);
  console.log(`Enqueued ${jobs.length} jobs for deliveryId=${id}`, { jobs });
});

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
