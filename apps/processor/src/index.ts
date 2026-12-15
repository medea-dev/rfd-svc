import { assertNever, type Job } from '@medea/rfd-jobs';
import { processDocument } from './jobs/process-document.ts';

async function handle(job: Job, env: Env) {
  switch (job.type) {
    case 'process-document':
      return processDocument(job, env);
    default:
      return assertNever(job.type);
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
