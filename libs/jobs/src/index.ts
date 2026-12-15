/**
 * the contract between producers (api) and the consumer (processor).
 *
 * messages sit in the queue across deploys, so treat this like a db schema:
 * add new job types / optional fields freely, but don't change or remove
 * existing ones until nothing in flight can still carry the old shape.
 */

/** render an uploaded asciidoc source (already in R2 at `sourceKey`) and update the rfd. */
export interface ProcessDocumentJob {
  type: 'process-document';
  rfdNumber: number;
  sourceKey: string;
}

export type Job = ProcessDocumentJob;
export type JobType = Job['type'];
export type JobOf<T extends JobType> = Extract<Job, { type: T }>;

/** R2 key layout shared by api + processor. */
export const docKeys = {
  source: (rfdNumber: number) => `rfds/${rfdNumber}/source.adoc`,
  rendered: (rfdNumber: number) => `rfds/${rfdNumber}/rendered.html`,
};

/** compile-time exhaustiveness check for `switch (job.type)`. */
export function assertNever(value: never): never {
  throw new Error(`unhandled job: ${JSON.stringify(value)}`);
}
