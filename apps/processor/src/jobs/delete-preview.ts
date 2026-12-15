import { type JobOf } from '@medea/rfd-jobs';
import { createDb, deletePreviews } from '@medea/rfd-db';

export async function deletePreview(job: JobOf<'delete-preview'>, env: Env) {
  const deleted = await deletePreviews(createDb(env.DB), job.pr, { except: job.except });
  console.log(`Deleted PR #${job.pr}'s previews${job.except?.length ? ` except RFDs ${job.except.join(', ')}` : ''}`, {
    ...deleted,
    webhookDeliveryId: job.webhookDeliveryId,
  });
}
