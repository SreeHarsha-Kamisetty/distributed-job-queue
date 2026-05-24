import { db } from "../../db/knex";

export type Queue = {
  id: string;
  name: string;
  max_attempts: number;
  visibility_timeout_seconds: number;
  created_at: Date;
};

export async function createQueue(input: {
  name: string;
  maxAttempts?: number;
  visibilityTimeoutSeconds?: number;
}): Promise<Queue> {
  const [queue] = await db<Queue>("queues")
    .insert({
      name: input.name,
      max_attempts: input.maxAttempts ?? 3,
      visibility_timeout_seconds: input.visibilityTimeoutSeconds ?? 60
    })
    .returning("*");

  return queue;
}

export async function listQueues(): Promise<Queue[]> {
  return db<Queue>("queues").orderBy("created_at", "asc");
}

export async function findQueueByName(name: string): Promise<Queue | undefined> {
  return db<Queue>("queues").where({ name }).first();
}

export async function findQueueById(id: string): Promise<Queue | undefined> {
  return db<Queue>("queues").where({ id }).first();
}
