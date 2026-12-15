import { assetType } from '@medea/rfd-types';
import type { Octokit } from 'octokit';

/** Images over this size aren't mirrored. */
export const MAX_ASSET_BYTES = 5 * 1024 * 1024;
/** At most this many bytes of images are mirrored per RFD, all together. */
export const MAX_RFD_ASSET_BYTES = 25 * 1024 * 1024;
/** At most this many images are mirrored per RFD. */
export const MAX_ASSETS = 100;

/** An asset's key in the bucket: content-addressed, so a file is stored once however often it's used. */
export const assetKey = (blobSha: string) => `assets/${blobSha}`;

type RepoFile = { path: string; sha: string; size: number };

/**
 * Every file under `dir` at `ref`: its path within `dir`, git blob sha and size. The
 * directory is listed through the contents API, and its subdirectories as recursive trees.
 */
const listFiles = async (octokit: Octokit, owner: string, repo: string, ref: string, dir: string) => {
  const { data } = await octokit.rest.repos.getContent({ owner, repo, path: dir, ref });
  if (!Array.isArray(data)) return [];

  const files: RepoFile[] = [];
  for (const entry of data) {
    if (entry.type === 'file') {
      files.push({ path: entry.name, sha: entry.sha, size: entry.size });
    } else if (entry.type === 'dir') {
      const { data: tree } = await octokit.rest.git.getTree({ owner, repo, tree_sha: entry.sha, recursive: 'true' });
      if (tree.truncated) console.warn(`Tree of ${dir}/${entry.name} at ${ref} was truncated; some files are missing`);
      for (const item of tree.tree) {
        if (item.type === 'blob' && item.path && item.sha) {
          files.push({ path: `${entry.name}/${item.path}`, sha: item.sha, size: item.size ?? 0 });
        }
      }
    }
  }
  return files;
};

/**
 * Mirrors the images in an RFD's directory into the assets bucket, skipping those already
 * there, and returns the path → blob sha map the revision stores. Images over the limits
 * are left out (and so 404), with a warning: they never fail the job.
 */
export const mirrorAssets = async (
  octokit: Octokit,
  bucket: R2Bucket,
  { owner, repo, ref, dir }: { owner: string; repo: string; ref: string; dir: string },
): Promise<Record<string, string>> => {
  const images = (await listFiles(octokit, owner, repo, ref, dir))
    .filter(f => assetType(f.path))
    // code-unit order, not locale order: which images fit the limits mustn't depend on where this runs.
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

  const assets: Record<string, string> = {};
  let total = 0;
  for (const image of images) {
    const skip =
      Object.keys(assets).length >= MAX_ASSETS
        ? `an RFD can have at most ${MAX_ASSETS} images`
        : image.size > MAX_ASSET_BYTES
          ? `it is over ${MAX_ASSET_BYTES / 1024 / 1024} MiB`
          : total + image.size > MAX_RFD_ASSET_BYTES
            ? `an RFD can have at most ${MAX_RFD_ASSET_BYTES / 1024 / 1024} MiB of images`
            : null;
    if (skip) {
      console.warn(`Not mirroring ${dir}/${image.path} at ${ref}: ${skip}`);
      continue;
    }

    const key = assetKey(image.sha);
    if (!(await bucket.head(key))) {
      const { data } = await octokit.rest.git.getBlob({ owner, repo, file_sha: image.sha });
      const bytes = Uint8Array.from(atob(data.content.replace(/\s/g, '')), c => c.charCodeAt(0));
      await bucket.put(key, bytes);
    }
    assets[image.path] = image.sha;
    total += image.size;
  }
  return assets;
};

/**
 * The revision's identity: the document's blob sha alone when there are no assets, so
 * RFDs without images keep the identity they had before assets existed, and otherwise a
 * sha-1 over it and every asset, so changing only an image is a new revision too.
 */
export const revisionSha = async (documentSha: string, assets: Record<string, string>) => {
  const paths = Object.keys(assets).sort();
  if (paths.length === 0) return documentSha;
  const text = `rfd-revision\n${documentSha}\n${paths.map(p => `${assets[p]} ${p}\n`).join('')}`;
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text)));
  return Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
};
