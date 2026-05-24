import { createQueue, findQueueById, listQueues } from "./queue.repository.js";
import { queueSchemas } from "./queue.schemas.js";

export async function queueRoutes(app) {
  app.get("/queues", { schema: queueSchemas.listQueues }, async () => {
    return { data: await listQueues() };
  });

  app.get("/queues/:id", { schema: queueSchemas.getQueue }, async (request, reply) => {
    const { id } = request.params;
    const queue = await findQueueById(id);

    if (!queue) {
      return reply.notFound("Queue not found");
    }

    return { data: queue };
  });

  app.post("/queues", { schema: queueSchemas.createQueue }, async (request, reply) => {
    const queue = await createQueue(request.body);
    return reply.code(201).send({ data: queue });
  });
}
