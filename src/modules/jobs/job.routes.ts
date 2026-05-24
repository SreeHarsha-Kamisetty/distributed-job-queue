import type { FastifyInstance } from "fastify";
import { findQueueByName } from "../queues/queue.repository";
import { cancelJob, createJob, findJobById, listJobsForQueue, retryJob } from "./job.repository";
import { jobSchemas } from "./job.schemas";

export async function jobRoutes(app: FastifyInstance): Promise<void> {
  app.post("/queues/:queueName/jobs", { schema: jobSchemas.createJob }, async (request, reply) => {
    const { queueName } = request.params as { queueName: string };
    const queue = await findQueueByName(queueName);

    if (!queue) {
      return reply.notFound("Queue not found");
    }

    const body = request.body as {
      type: string;
      payload?: Record<string, unknown>;
      priority?: number;
      runAt?: string;
      maxAttempts?: number;
    };

    const job = await createJob({
      queue,
      type: body.type,
      payload: body.payload ?? {},
      priority: body.priority,
      runAt: body.runAt,
      maxAttempts: body.maxAttempts
    });

    return reply.code(201).send({ data: job });
  });

  app.get("/queues/:queueName/jobs", { schema: jobSchemas.listJobsForQueue }, async (request, reply) => {
    const { queueName } = request.params as { queueName: string };
    const queue = await findQueueByName(queueName);

    if (!queue) {
      return reply.notFound("Queue not found");
    }

    return { data: await listJobsForQueue(queue.id) };
  });

  app.get("/jobs/:id", { schema: jobSchemas.getJob }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const job = await findJobById(id);

    if (!job) {
      return reply.notFound("Job not found");
    }

    return { data: job };
  });

  app.post("/jobs/:id/retry", { schema: jobSchemas.retryJob }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const job = await retryJob(id);

    if (!job) {
      return reply.badRequest("Job cannot be retried");
    }

    return { data: job };
  });

  app.post("/jobs/:id/cancel", { schema: jobSchemas.cancelJob }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const job = await cancelJob(id);

    if (!job) {
      return reply.badRequest("Only pending jobs can be cancelled");
    }

    return { data: job };
  });
}
