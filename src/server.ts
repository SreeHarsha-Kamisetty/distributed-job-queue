import { env } from "./config/env";
import { closeDb } from "./db/knex";
import { buildApp } from "./app";

async function main(): Promise<void> {
  const app = await buildApp();

  const shutdown = async () => {
    app.log.info("Shutting down API server");
    await app.close();
    await closeDb();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  await app.listen({
    host: env.host,
    port: env.port
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
