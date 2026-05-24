import { setTimeout as sleep } from "node:timers/promises";
import { env } from "../config/env.js";
import { closeDb } from "../db/knex.js";
import {
  claimNextJob,
  markJobFailed,
  markJobSucceeded,
  recoverExpiredJobs
} from "../modules/jobs/job.repository.js";
import { markWorkerOffline, upsertWorkerHeartbeat } from "../modules/workers/worker.repository.js";

let shuttingDown = false;

async function executeJob(job) {
  console.log(`processing job ${job.id} type=${job.type}`);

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

async function runWorker() {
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

async function shutdown() {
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
