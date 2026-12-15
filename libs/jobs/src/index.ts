/**
 * the contract between producers (api) and the consumer (processor).
 *
 * messages sit in the queue across deploys, so treat this like a db schema:
 * add new job types / optional fields freely, but don't change or remove
 * existing ones until nothing in flight can still carry the old shape.
 */

/** A PR with this label gets previews; removing it deletes them. */
export const PREVIEW_LABEL = 'rfd-preview';

/**
 * Read an RFD from GitHub at a commit and store it as a revision under `ref`. On the
 * default branch, an RFD whose document is gone is deleted.
 */
export interface ProcessRfdJob {
  type: 'process-rfd';
  owner: string;
  repository: string;
  /** `main` to publish, or `pr/<number>` for a preview. */
  ref?: string;
  /**
   * @deprecated replaced by `ref`. only messages enqueued before `ref` existed carry it;
   * the processor drops those, as the revisions they'd write predate the `ref` migration.
   */
  branch?: string;
  sha: string;
  rfd: number;
  webhookDeliveryId: string;
  /** The commit's committer date, from git. */
  committedAt: string;
}

/**
 * Delete a pull request's preview revisions, e.g. when it closes or loses the preview
 * label. RFDs left with no revisions (never merged) are deleted too.
 */
export interface DeletePreviewJob {
  type: 'delete-preview';
  pr: number;
  /** Keep these RFDs' previews: the ones the PR still touches. Omit to delete all of them. */
  except?: number[];
  webhookDeliveryId: string;
}

export type Job = ProcessRfdJob | DeletePreviewJob;
export type JobType = Job['type'];
export type JobOf<T extends JobType> = Extract<Job, { type: T }>;
