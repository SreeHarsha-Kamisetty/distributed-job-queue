import { hostname } from "node:os";
import { db } from "../../db/knex.js";

export async function upsertWorkerHeartbeat(workerId) {
  const [worker] = await db("workers")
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

export async function markWorkerOffline(workerId) {
  await db("workers").where({ id: workerId }).update({
    status: "offline",
    last_heartbeat_at: db.fn.now()
  });
}

export async function listWorkers() {
  return db("workers").orderBy("last_heartbeat_at", "desc");
}
