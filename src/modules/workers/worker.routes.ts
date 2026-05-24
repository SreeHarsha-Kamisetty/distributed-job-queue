import type { FastifyInstance } from "fastify";
import { listWorkers, upsertWorkerHeartbeat } from "./worker.repository";
import { workerSchemas } from "./worker.schemas";

export async function workerRoutes(app: FastifyInstance): Promise<void> {
  app.get("/workers", { schema: workerSchemas.listWorkers }, async () => {
    return { data: await listWorkers() };
  });

  app.post("/workers/heartbeat", { schema: workerSchemas.heartbeat }, async (request) => {
    const { workerId } = request.body as { workerId: string };

    return { data: await upsertWorkerHeartbeat(workerId) };
  });
}
