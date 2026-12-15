import type { EmitterWebhookEvent } from '@octokit/webhooks';
import { env } from 'cloudflare:workers';
import { App } from 'octokit';

export const github = new App({
  appId: env.GITHUB_APP_ID,
  privateKey: env.GITHUB_APP_PRIVATE_KEY,
  webhooks: {
    secret: env.GITHUB_WEBHOOK_SECRET,
  },
});

export const changedFiles = (payload: EmitterWebhookEvent<'push'>['payload']) => {
  return payload.commits.flatMap(commit => [
    ...(commit.added ?? []),
    ...(commit.modified ?? []),
    ...(commit.removed ?? []),
  ]);
};

export const isDefaultBranch = (payload: EmitterWebhookEvent<'push'>['payload']) => {
  return payload.ref === `refs/heads/${payload.repository.default_branch}`;
};

export const getBranchName = (payload: EmitterWebhookEvent<'push'>['payload']) => {
  return payload.ref.replace(/^refs\/heads\//, '');
};

export const getAffectedRfds = (payload: EmitterWebhookEvent<'push'>['payload']) => {
  const pattern = RegExp('^rfd/(\\d{4})');

  return changedFiles(payload)
    .filter(file => pattern.test(file))
    .map(file => {
      const match = file.match(pattern);
      if (match) {
        const rfdNum = parseInt(match[1]);
        if (isNaN(rfdNum)) return null;
        return rfdNum;
      } else {
        return null;
      }
    })
    .filter(file => file !== null);
};
