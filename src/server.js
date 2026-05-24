import { env } from "./config/env.js";
import { closeDb } from "./db/knex.js";
import { buildApp } from "./app.js";

async function main() {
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
