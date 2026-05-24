import { db } from "../../db/knex.js";

export async function createQueue(input) {
  const [queue] = await db("queues")
    .insert({
      name: input.name,
      max_attempts: input.maxAttempts ?? 3,
      visibility_timeout_seconds: input.visibilityTimeoutSeconds ?? 60
    })
    .returning("*");

  return queue;
}

export async function listQueues() {
  return db("queues").orderBy("created_at", "asc");
}

export async function findQueueByName(name) {
  return db("queues").where({ name }).first();
}

export async function findQueueById(id) {
  return db("queues").where({ id }).first();
}
