import { setTimeout as sleep } from "node:timers/promises";
import { env } from "../config/env";
import { closeDb } from "../db/knex";
import {
  claimNextJob,
  markJobFailed,
  markJobSucceeded,
  recoverExpiredJobs,
  type Job
} from "../modules/jobs/job.repository";
import { markWorkerOffline, upsertWorkerHeartbeat } from "../modules/workers/worker.repository";

let shuttingDown = false;

async function executeJob(job: Job): Promise<void> {
  console.log(`processing job ${job.id} type=${job.type}`);

  // Replace this switch with real handlers as the project grows.
  switch (job.type) {
    case "email.send":
    case "demo.noop":
      return;
    case "demo.fail":
      throw new Error("Intentional demo failure");
    default:
      console.log(`no handler registered for ${job.type}; marking as succeeded for v1`);
  }
}

async function runWorker(): Promise<void> {
  console.log(`worker ${env.workerId} listening on queue ${env.workerQueue}`);

  while (!shuttingDown) {
    await upsertWorkerHeartbeat(env.workerId);
    await recoverExpiredJobs();

    const job = await claimNextJob(env.workerQueue, env.workerId);

    if (!job) {
      await sleep(env.workerPollIntervalMs);
      continue;
    }

    try {
      await executeJob(job);
      await markJobSucceeded(job.id, env.workerId);
    } catch (error) {
      await markJobFailed(job, env.workerId, error instanceof Error ? error : new Error(String(error)));
    }
  }
}

async function shutdown(): Promise<void> {
  shuttingDown = true;
  await markWorkerOffline(env.workerId);
  await closeDb();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

runWorker().catch(async (error) => {
  console.error(error);
  await shutdown();
});
