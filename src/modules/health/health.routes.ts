import type { FastifyInstance } from "fastify";
import { db } from "../../db/knex";
import { healthSchemas } from "./health.schemas";

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get("/health", { schema: healthSchemas.healthCheck }, async () => {
    await db.raw("select 1");

    return {
      status: "ok",
      timestamp: new Date().toISOString()
    };
  });
}
