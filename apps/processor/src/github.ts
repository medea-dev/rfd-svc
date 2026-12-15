import { App } from 'octokit';

let _github: App | null = null;

export const getGithub = (env: Env) => {
  if (_github) return _github;

  const app = new App({
    appId: env.GITHUB_APP_ID,
    privateKey: env.GITHUB_APP_PRIVATE_KEY,
  });
  _github = app;

  return _github;
};
