import { db } from "../../db/knex.js";
import { findQueueByName } from "../queues/queue.repository.js";

export async function createJob(input) {
  const [job] = await db("jobs")
    .insert({
      queue_id: input.queue.id,
      type: input.type,
      payload: JSON.stringify(input.payload),
      priority: input.priority ?? 0,
      max_attempts: input.maxAttempts ?? input.queue.max_attempts,
      run_at: input.runAt ? new Date(input.runAt) : db.fn.now()
    })
    .returning("*");

  return job;
}

export async function findJobById(id) {
  return db("jobs").where({ id }).first();
}

export async function listJobsForQueue(queueId) {
  return db("jobs").where({ queue_id: queueId }).orderBy("created_at", "desc").limit(100);
}

export async function cancelJob(id) {
  const [job] = await db("jobs")
    .where({ id, status: "pending" })
    .update({
      status: "cancelled",
      updated_at: db.fn.now(),
      completed_at: db.fn.now()
    })
    .returning("*");

  return job;
}

export async function retryJob(id) {
  const [job] = await db("jobs")
    .whereIn("status", ["failed", "dead"])
    .andWhere({ id })
    .update({
      status: "pending",
      locked_by: null,
      locked_until: null,
      last_error: null,
      run_at: db.fn.now(),
      completed_at: null,
      updated_at: db.fn.now()
    })
    .returning("*");

  return job;
}

export async function claimNextJob(queueName, workerId) {
  return db.transaction(async (trx) => {
    const queue = await findQueueByName(queueName);

    if (!queue) {
      throw new Error(`Queue not found: ${queueName}`);
    }

    const job = await trx("jobs")
      .where({ queue_id: queue.id, status: "pending" })
      .andWhere("run_at", "<=", trx.fn.now())
      .orderBy("priority", "desc")
      .orderBy("created_at", "asc")
      .forUpdate()
      .skipLocked()
      .first();

    if (!job) {
      return undefined;
    }

    const [lockedJob] = await trx("jobs")
      .where({ id: job.id })
      .update({
        status: "running",
        locked_by: workerId,
        locked_until: trx.raw("now() + (? * interval '1 second')", [queue.visibility_timeout_seconds]),
        updated_at: trx.fn.now()
      })
      .returning("*");

    await trx("job_attempts").insert({
      job_id: job.id,
      worker_id: workerId,
      attempt_no: job.attempts + 1,
      status: "running"
    });

    return lockedJob;
  });
}

export async function markJobSucceeded(jobId, workerId) {
  await db.transaction(async (trx) => {
    await trx("jobs").where({ id: jobId, locked_by: workerId }).update({
      status: "succeeded",
      locked_by: null,
      locked_until: null,
      updated_at: trx.fn.now(),
      completed_at: trx.fn.now()
    });

    await trx("job_attempts")
      .where({ job_id: jobId, worker_id: workerId, status: "running" })
      .update({
        status: "succeeded",
        finished_at: trx.fn.now()
      });
  });
}

export async function markJobFailed(job, workerId, error) {
  await db.transaction(async (trx) => {
    const nextAttempts = job.attempts + 1;
    const shouldRetry = nextAttempts < job.max_attempts;
    const retryDelaySeconds = Math.min(300, 2 ** Math.max(0, nextAttempts - 1));

    await trx("jobs").where({ id: job.id, locked_by: workerId }).update({
      status: shouldRetry ? "pending" : "dead",
      attempts: nextAttempts,
      locked_by: null,
      locked_until: null,
      last_error: error.message,
      run_at: shouldRetry ? trx.raw("now() + (? * interval '1 second')", [retryDelaySeconds]) : trx.fn.now(),
      updated_at: trx.fn.now(),
      completed_at: shouldRetry ? null : trx.fn.now()
    });

    await trx("job_attempts")
      .where({ job_id: job.id, worker_id: workerId, status: "running" })
      .update({
        status: "failed",
        error: error.message,
        finished_at: trx.fn.now()
      });
  });
}

export async function recoverExpiredJobs() {
  return db("jobs")
    .where({ status: "running" })
    .andWhere("locked_until", "<", db.fn.now())
    .update({
      status: "pending",
      locked_by: null,
      locked_until: null,
      updated_at: db.fn.now()
    });
}
