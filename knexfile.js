import "dotenv/config";

const connection = process.env.DATABASE_URL || "postgres://jobqueue:jobqueue@localhost:5432/jobqueue";

/** @type {import('knex').Knex.Config} */
export default {
  client: "pg",
  connection,
  pool: {
    min: 2,
    max: 10
  },
  migrations: {
    directory: "./migrations",
    extension: "js"
  }
};
