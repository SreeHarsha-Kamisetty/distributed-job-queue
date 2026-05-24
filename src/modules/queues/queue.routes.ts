import type { FastifyInstance } from "fastify";
import { createQueue, findQueueById, listQueues } from "./queue.repository";
import { queueSchemas } from "./queue.schemas";

export async function queueRoutes(app: FastifyInstance): Promise<void> {
  app.get("/queues", { schema: queueSchemas.listQueues }, async () => {
    return { data: await listQueues() };
  });

  app.get("/queues/:id", { schema: queueSchemas.getQueue }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const queue = await findQueueById(id);

    if (!queue) {
      return reply.notFound("Queue not found");
    }

    return { data: queue };
  });

  app.post("/queues", { schema: queueSchemas.createQueue }, async (request, reply) => {
    const queue = await createQueue(request.body as {
      name: string;
      maxAttempts?: number;
      visibilityTimeoutSeconds?: number;
    });

    return reply.code(201).send({ data: queue });
  });
}
