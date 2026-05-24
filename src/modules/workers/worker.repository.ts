import { hostname } from "node:os";
import { db } from "../../db/knex";

export type Worker = {
  id: string;
  hostname: string;
  status: "online" | "offline";
  last_heartbeat_at: Date;
  started_at: Date;
};

export async function upsertWorkerHeartbeat(workerId: string): Promise<Worker> {
  const [worker] = await db<Worker>("workers")
    .insert({
      id: workerId,
      hostname: hostname(),
      status: "online",
      last_heartbeat_at: db.fn.now()
    })
    .onConflict("id")
    .merge({
      hostname: hostname(),
      status: "online",
      last_heartbeat_at: db.fn.now()
    })
    .returning("*");

  return worker;
}

export async function markWorkerOffline(workerId: string): Promise<void> {
  await db<Worker>("workers").where({ id: workerId }).update({
    status: "offline",
    last_heartbeat_at: db.fn.now()
  });
}

export async function listWorkers(): Promise<Worker[]> {
  return db<Worker>("workers").orderBy("last_heartbeat_at", "desc");
}
