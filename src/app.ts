import sensible from "@fastify/sensible";
import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import { healthRoutes } from "./modules/health/health.routes";
import { jobRoutes } from "./modules/jobs/job.routes";
import { queueRoutes } from "./modules/queues/queue.routes";
import { workerRoutes } from "./modules/workers/worker.routes";

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: true
  });

  await app.register(sensible);
  await app.register(healthRoutes);
  await app.register(queueRoutes);
  await app.register(jobRoutes);
  await app.register(workerRoutes);

  app.setErrorHandler((error: FastifyError, request, reply) => {
    request.log.error(error);

    if (error.statusCode) {
      return reply.status(error.statusCode).send({
        error: error.name,
        message: error.message
      });
    }

    return reply.status(500).send({
      error: "InternalServerError",
      message: "Unexpected server error"
    });
  });

  return app;
}
