/**
 * the contract between producers (api) and the consumer (processor).
 *
 * messages sit in the queue across deploys, so treat this like a db schema:
 * add new job types / optional fields freely, but don't change or remove
 * existing ones until nothing in flight can still carry the old shape.
 */

/**
 * Process an RFD by GitHub reference, generating the relevant RFD Revision
 * data in GitHub.
 */
export interface ProcessRfdJob {
  type: 'process-rfd';
  owner: string;
  repository: string;
  branch: string;
  sha: string;
  rfd: number;
  webhookDeliveryId: string;
  committedAt: string;
}

export type Job = ProcessRfdJob;
export type JobType = Job['type'];
export type JobOf<T extends JobType> = Extract<Job, { type: T }>;
