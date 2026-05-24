import sensible from "@fastify/sensible";
import Fastify from "fastify";
import { healthRoutes } from "./modules/health/health.routes.js";
import { jobRoutes } from "./modules/jobs/job.routes.js";
import { queueRoutes } from "./modules/queues/queue.routes.js";
import { workerRoutes } from "./modules/workers/worker.routes.js";

export async function buildApp() {
  const app = Fastify({
    logger: true
  });

  await app.register(sensible);
  await app.register(healthRoutes);
  await app.register(queueRoutes);
  await app.register(jobRoutes);
  await app.register(workerRoutes);

  app.setErrorHandler((error, request, reply) => {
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
