import { listWorkers, upsertWorkerHeartbeat } from "./worker.repository.js";
import { workerSchemas } from "./worker.schemas.js";

export async function workerRoutes(app) {
  app.get("/workers", { schema: workerSchemas.listWorkers }, async () => {
    return { data: await listWorkers() };
  });

  app.post("/workers/heartbeat", { schema: workerSchemas.heartbeat }, async (request) => {
    const { workerId } = request.body;
    return { data: await upsertWorkerHeartbeat(workerId) };
  });
}
