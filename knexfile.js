require("dotenv").config();

const connection = process.env.DATABASE_URL || "postgres://jobqueue:jobqueue@localhost:5432/jobqueue";

module.exports = {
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
