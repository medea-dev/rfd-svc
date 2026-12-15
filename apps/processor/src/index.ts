import { type Job } from '@medea/rfd-jobs';
import { deletePreview } from './jobs/delete-preview.ts';
import { processRfd } from './jobs/process-rfd.ts';

async function handle(job: Job, env: Env) {
  switch (job.type) {
    case 'process-rfd':
      return processRfd(job, env);
    case 'delete-preview':
      return deletePreview(job, env);
    default:
      console.error('unknown job type', { job });
  }
}

export default {
  async queue(batch, env) {
    // ack/retry per message so one bad document doesn't retry the whole batch.
    // after the consumer's max retries, messages land in the DLQ.
    await Promise.all(
      batch.messages.map(async msg => {
        try {
          await handle(msg.body, env);
          msg.ack();
        } catch (err) {
          console.error('job failed', { id: msg.id, attempts: msg.attempts, job: msg.body, err });
          msg.retry({ delaySeconds: Math.min(2 ** msg.attempts, 300) });
        }
      }),
    );
  },
} satisfies ExportedHandler<Env, Job>;
