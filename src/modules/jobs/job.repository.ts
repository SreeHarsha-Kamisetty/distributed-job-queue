import { db } from "../../db/knex";
import { findQueueByName, type Queue } from "../queues/queue.repository";

export type JobStatus = "pending" | "running" | "succeeded" | "failed" | "dead" | "cancelled";

export type Job = {
  id: string;
  queue_id: string;
  type: string;
  payload: unknown;
  status: JobStatus;
  priority: number;
  attempts: number;
  max_attempts: number;
  run_at: Date;
  locked_by: string | null;
  locked_until: Date | null;
  last_error: string | null;
  created_at: Date;
  updated_at: Date;
  completed_at: Date | null;
};

export async function createJob(input: {
  queue: Queue;
  type: string;
  payload: unknown;
  priority?: number;
  runAt?: string;
  maxAttempts?: number;
}): Promise<Job> {
  const [job] = await db<Job>("jobs")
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

export async function findJobById(id: string): Promise<Job | undefined> {
  return db<Job>("jobs").where({ id }).first();
}

export async function listJobsForQueue(queueId: string): Promise<Job[]> {
  return db<Job>("jobs").where({ queue_id: queueId }).orderBy("created_at", "desc").limit(100);
}

export async function cancelJob(id: string): Promise<Job | undefined> {
  const [job] = await db<Job>("jobs")
    .where({ id, status: "pending" })
    .update({
      status: "cancelled",
      updated_at: db.fn.now(),
      completed_at: db.fn.now()
    })
    .returning("*");

  return job;
}

export async function retryJob(id: string): Promise<Job | undefined> {
  const [job] = await db<Job>("jobs")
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

export async function claimNextJob(queueName: string, workerId: string): Promise<Job | undefined> {
  return db.transaction(async (trx) => {
    const queue = await findQueueByName(queueName);

    if (!queue) {
      throw new Error(`Queue not found: ${queueName}`);
    }

    const job = await trx<Job>("jobs")
      .where({
        queue_id: queue.id,
        status: "pending"
      })
      .andWhere("run_at", "<=", trx.fn.now())
      .orderBy("priority", "desc")
      .orderBy("created_at", "asc")
      .forUpdate()
      .skipLocked()
      .first();

    if (!job) {
      return undefined;
    }

    const [lockedJob] = await trx<Job>("jobs")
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

export async function markJobSucceeded(jobId: string, workerId: string): Promise<void> {
  await db.transaction(async (trx) => {
    await trx<Job>("jobs").where({ id: jobId, locked_by: workerId }).update({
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

export async function markJobFailed(job: Job, workerId: string, error: Error): Promise<void> {
  await db.transaction(async (trx) => {
    const nextAttempts = job.attempts + 1;
    const shouldRetry = nextAttempts < job.max_attempts;
    const retryDelaySeconds = Math.min(300, 2 ** Math.max(0, nextAttempts - 1));

    await trx<Job>("jobs").where({ id: job.id, locked_by: workerId }).update({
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

export async function recoverExpiredJobs(): Promise<number> {
  return db<Job>("jobs")
    .where({ status: "running" })
    .andWhere("locked_until", "<", db.fn.now())
    .update({
      status: "pending",
      locked_by: null,
      locked_until: null,
      updated_at: db.fn.now()
    });
}
