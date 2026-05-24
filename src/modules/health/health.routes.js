import { db } from "../../db/knex.js";
import { healthSchemas } from "./health.schemas.js";

export async function healthRoutes(app) {
  app.get("/health", { schema: healthSchemas.healthCheck }, async () => {
    await db.raw("select 1");

    return {
      status: "ok",
      timestamp: new Date().toISOString()
    };
  });
}
