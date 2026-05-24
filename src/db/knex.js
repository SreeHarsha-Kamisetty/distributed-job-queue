import knex from "knex";
import { env } from "../config/env.js";

export const db = knex({
  client: "pg",
  connection: env.databaseUrl,
  pool: {
    min: 2,
    max: 10
  }
});

export async function closeDb() {
  await db.destroy();
}
